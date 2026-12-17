/**
 * VALIDAÇÃO DA RESPOSTA DA IA — server-only.
 *
 * A saída do modelo é dado não confiável: pode vir truncada, com id de matéria
 * inventado, com "correta" fora das alternativas ou com HTML no texto. Esta
 * camada não deixa campo cru do modelo chegar ao navegador:
 *
 * - tudo é limitado em quantidade e tamanho;
 * - caracteres de controle são removidos e o texto é aparado;
 * - questão malformada é descartada (não "consertada" por chute);
 * - campo ausente ou inválido cai no valor do motor LOCAL, que é sempre válido.
 *
 * Assim o caminho remoto não pode quebrar o cartão de resultado nem o cadastro.
 */

import type {
  Analise,
  Alternativa,
  FormatoQuestao,
  Materia,
  NovoErroInput,
  QuestaoFixacao,
  TipoErro,
} from '@/types';
import { uid } from '@/lib/utils';
import { CHAVES_ALTERNATIVA, FORMATOS, TIPOS_ERRO, type RespostaBruta } from './schema';

const LIMITE = {
  topico: 4,
  topico_chars: 90,
  palavra: 10,
  palavra_chars: 40,
  diagnostico: 400,
  paragrafo: 1200,
  paragrafos: 8,
  pegadinha: 400,
  passo: 5,
  passo_chars: 260,
  frente: 220,
  verso: 600,
  dica: 220,
  questao: 2,
  enunciado: 900,
  opcao_texto: 300,
  opcao_explicacao: 600,
} as const;

const CHAVES_MULTIPLA: Alternativa[] = ['A', 'B', 'C', 'D', 'E'];
const CHAVES_JULGAMENTO: Alternativa[] = ['CERTO', 'ERRADO'];

const CONTROLE = new RegExp('[\\u0000-\\u001F\\u007F]', 'g');

/** Tira caracteres de controle, colapsa linhas vazias e apara no limite. */
function limpar(valor: unknown, max: number): string {
  if (typeof valor !== 'string') return '';
  return valor
    .replace(CONTROLE, ' ')
    .replace(/ {2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

function lista(valor: unknown, max: number, porItem: number): string[] {
  if (!Array.isArray(valor)) return [];
  return valor
    .map((v) => limpar(v, porItem))
    .filter(Boolean)
    .slice(0, max);
}

function eAlternativa(valor: unknown): valor is Alternativa {
  return typeof valor === 'string' && (CHAVES_ALTERNATIVA as string[]).includes(valor);
}

/**
 * Aceita a questão só se ela puder ser respondida na tela: formato válido,
 * alternativas coerentes com o formato e gabarito presente entre elas.
 */
function validarQuestao(bruta: unknown, formatoEsperado: FormatoQuestao): QuestaoFixacao | null {
  if (!bruta || typeof bruta !== 'object') return null;
  const q = bruta as RespostaBruta['questoes'][number];

  const formato = (FORMATOS as string[]).includes(String(q.formato))
    ? (q.formato as FormatoQuestao)
    : formatoEsperado;
  const permitidas = formato === 'certo_errado' ? CHAVES_JULGAMENTO : CHAVES_MULTIPLA;

  const brutas = Array.isArray(q.opcoes) ? q.opcoes : [];
  const vistas = new Set<string>();
  const opcoes: { chave: Alternativa; texto: string }[] = [];
  for (const o of brutas) {
    if (!o || typeof o !== 'object') continue;
    const chave = String((o as { chave: unknown }).chave).toUpperCase().trim();
    const texto = limpar((o as { texto: unknown }).texto, LIMITE.opcao_texto);
    if (!eAlternativa(chave) || !permitidas.includes(chave) || !texto) continue;
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    opcoes.push({ chave, texto });
  }

  const minima = formato === 'certo_errado' ? 2 : 3;
  if (opcoes.length < minima) return null;
  if (formato === 'certo_errado' && opcoes.length !== 2) return null;

  const correta = String(q.correta).toUpperCase().trim();
  if (!eAlternativa(correta) || !opcoes.some((o) => o.chave === correta)) return null;

  const enunciado = limpar(q.enunciado, LIMITE.enunciado);
  if (enunciado.length < 12) return null;

  return {
    id: uid('q'),
    template_id: 'llm',
    topicos: [],
    formato,
    enunciado,
    opcoes,
    correta,
    explicacao: limpar(q.explicacao, LIMITE.opcao_explicacao),
    respondida: false,
    resposta: null,
    acertou: null,
  };
}

export interface CtxNormalizacao {
  input: NovoErroInput;
  materias: Materia[];
  modelo: string;
  /** análise do motor local: fonte de verdade para qualquer campo rejeitado */
  local: Analise;
}

export interface ResultadoNormalizacao {
  analise: Analise;
  /** o que foi descartado — devolvido ao cliente como aviso discreto */
  ajustes: string[];
}

export function normalizarResposta(bruto: unknown, ctx: CtxNormalizacao): ResultadoNormalizacao {
  const { input, materias, local } = ctx;
  const ajustes: string[] = [];
  const r = (bruto && typeof bruto === 'object' ? bruto : {}) as Partial<RespostaBruta>;

  // ── matéria: id precisa existir no edital do aluno ──────────────────────
  let materia = materias.find((m) => m.id === String(r.materia_id ?? ''));
  if (!materia && typeof r.materia_id === 'string') {
    const alvo = r.materia_id.trim().toLowerCase();
    materia = materias.find(
      (m) => m.nome.toLowerCase() === alvo || m.sigla.toLowerCase() === alvo || m.nome.toLowerCase().includes(alvo),
    );
    if (materia) ajustes.push('materia_id reconciliado pelo nome');
  }
  if (!materia) {
    materia = materias.find((m) => m.id === local.materia_id) ?? materias[0];
    if (materia) ajustes.push('materia_id da IA rejeitado; usamos o do motor local');
  }

  // o aluno mandou fixar a matéria → a IA não tem autoridade para discordar
  if (input.materia_id) {
    const fixada = materias.find((m) => m.id === input.materia_id);
    if (fixada) materia = fixada;
  }

  // ── tópicos ─────────────────────────────────────────────────────────────
  let topicos = lista(r.topicos, LIMITE.topico, LIMITE.topico_chars);
  if (!topicos.length) {
    topicos = local.topicos;
    ajustes.push('topicos ausentes');
  }

  // ── classificação ───────────────────────────────────────────────────────
  const tipo_erro = (TIPOS_ERRO as string[]).includes(String(r.tipo_erro))
    ? (r.tipo_erro as TipoErro)
    : local.tipo_erro;
  if (tipo_erro !== r.tipo_erro) ajustes.push('tipo_erro invalido');

  // ── textos ──────────────────────────────────────────────────────────────
  const diagnostico = limpar(r.diagnostico, LIMITE.diagnostico) || local.diagnostico;
  let explicacao = lista(r.explicacao, LIMITE.paragrafos, LIMITE.paragrafo);
  if (explicacao.length < 2) {
    explicacao = explicacao.length === 1 ? [...explicacao, ...local.explicacao].slice(0, LIMITE.paragrafos) : local.explicacao;
    ajustes.push('explicacao curta; complementada pelo motor local');
  }
  const pegadinha = limpar(r.pegadinha, LIMITE.pegadinha) || local.pegadinha;
  let proximos_passos = lista(r.proximos_passos, LIMITE.passo, LIMITE.passo_chars);
  if (!proximos_passos.length) proximos_passos = local.proximos_passos;

  const frente = limpar(r.flashcard?.frente, LIMITE.frente);
  const verso = limpar(r.flashcard?.verso, LIMITE.verso);
  const flashcard =
    frente && verso
      ? { frente, verso, dica: limpar(r.flashcard?.dica, LIMITE.dica) }
      : local.flashcard;
  if (flashcard === local.flashcard) ajustes.push('flashcard invalido');

  // ── questões de fixação: IA primeiro, local completa até 2 ──────────────
  const questoes: QuestaoFixacao[] = [];
  for (const q of Array.isArray(r.questoes) ? r.questoes : []) {
    if (questoes.length >= LIMITE.questao) break;
    const valida = validarQuestao(q, input.formato);
    if (!valida) {
      ajustes.push('questao de fixacao descartada (alternativas ou gabarito inconsistentes)');
      continue;
    }
    if (questoes.some((existente) => existente.enunciado === valida.enunciado)) continue;
    questoes.push({ ...valida, topicos });
  }
  for (const reserva of local.questoes) {
    if (questoes.length >= LIMITE.questao) break;
    if (questoes.some((q) => q.enunciado === reserva.enunciado)) continue;
    questoes.push({ ...reserva, id: uid('q') });
  }

  // ── confiança ───────────────────────────────────────────────────────────
  const bruta = typeof r.confianca === 'number' && Number.isFinite(r.confianca) ? r.confianca : local.confianca;
  const confianca = input.materia_id ? 100 : Math.min(100, Math.max(0, Math.round(bruta)));

  const palavras = lista(r.palavras_chave, LIMITE.palavra, LIMITE.palavra_chars);

  const analise: Analise = {
    materia_id: materia?.id ?? '',
    materia_nome: materia?.nome ?? 'Matéria',
    metodo_deteccao: input.materia_id ? 'manual' : 'heuristica',
    confianca,
    topicos,
    palavras_chave: palavras.length ? palavras : local.palavras_chave,
    tipo_erro,
    diagnostico,
    explicacao,
    pegadinha,
    proximos_passos,
    flashcard,
    questoes,
    motor: 'llm-remoto',
    modelo: ctx.modelo,
  };

  return { analise, ajustes };
}
