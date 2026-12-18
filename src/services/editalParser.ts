/**
 * Analisador Estratégico de Edital.
 *
 * Recebe o "Conteúdo Programático" bruto colado pelo aluno e devolve matérias,
 * tópicos, relevância estratégica e recomendação de estudo. Tudo com regex e
 * heurística de texto: sem rede, sem chave de API, determinístico. O resultado
 * é JSON puro (igual ao resto do domínio), então pode virar linha do storage.
 *
 * Heurística de cabeçalho de matéria, na ordem:
 *   1. linha inteira em MAIÚSCULAS (título de seção em edital real);
 *   2. prefixo até dois-pontos em MAIÚSCULAS ou nome de disciplina conhecida
 *      ("LÍNGUA PORTUGUESA: crase; concordância…" → o resto da linha é conteúdo);
 *   3. linha curta que começa com maiúscula e casa uma disciplina conhecida.
 * Linhas de conteúdo nunca viram matéria: só os três padrões acima abrem bloco.
 */
import type { EstrategiaEdital } from '@/types';

export interface TopicoExtraido {
  /** texto legível, como aparece no edital */
  texto: string;
  /** slug estável para deduplicar e chavear o checklist */
  chave: string;
}

export interface MateriaExtraida {
  nome: string;
  sigla: string;
  topicos: TopicoExtraido[];
  /** 0-100: tamanho da lista + peso das palavras que as bancas mais cobram */
  relevancia: number;
  estrategia: EstrategiaEdital;
  /** 1-5, mesmo contrato de `Materia.peso` */
  peso: number;
  /** 1-5, estimado pelas palavras da matéria */
  dificuldade: number;
  dica: string;
}

export interface ResultadoEdital {
  semanas: number;
  /** texto bruto, guardado junto para reabrir a tela sem colar de novo */
  texto: string;
  analisado_em: string;
  total_materias: number;
  total_topicos: number;
  /** tópicos que precisam ser vencidos por semana até a prova */
  topicos_por_semana: number;
  materias: MateriaExtraida[];
}

/* ── utilidades de texto ─────────────────────────────────────────────────── */

export function slugTexto(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
/** Chave do checklist: estável antes e depois de a matéria virar `Materia`. */
export function chaveProgresso(materia: string, topico: string): string {
  return `${slugTexto(materia)}::${slugTexto(topico)}`;
}

/* ── heurísticas ─────────────────────────────────────────────────────────── */

const CONHECIDAS =
  /l[íi]ngua portuguesa|portugu[eê]s|racioc[íi]nio l[óo]gico|l[óo]gica|matem[áa]tica|inform[áa]tica|arquivologia|gest[ãa]o de (documentos|arquivos)|direito constitucional|direito administrativo|direito penal|direito civil|legisla[çc][ãa]o|licita[çc][oõ]es|processo administrativo|reda[çc][ãa]o oficial|[ée]tica (publica|servidor)|administra[çc][ãa]o (geral|p[úu]blica)|contabilidade|auditoria/i;

const CONTEUDO_TITULO = /conte[úu]do program[áa]tico|discrimina[çc][ãa]o (do|das) (conte[úu]do|mat[ée]rias|conhecimentos)|conhecimentos (espec[íi]ficos|b[áa]sicos|complementares)/i;

const NUMERICO = /^\s*(?:\d{1,2}|[a-e])[\.\)]\s*|^\s*[-•▪*]\s+/;

const PALAVRAS_SIGLA = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'no', 'na', 'nos', 'nas']);

interface Sinal {
  termo: RegExp;
  pontos: number;
  rotulo: string;
}

/** Palavras que as bancas mais cobram; cada acerto pesa na relevância. */
const SINAIS: Sinal[] = [
  { termo: /constitui[cç][aã]o|cf[- ]?88|carta constitucional|constitucional/i, pontos: 12, rotulo: 'Constituição' },
  { termo: /atos administrativos|poderes administrativos|princ[íi]pios administrativos/i, pontos: 10, rotulo: 'atos administrativos' },
  { termo: /licita[cç][oõ]es?|lei 14\.133|lei 8\.666|contratos administrativos?/i, pontos: 12, rotulo: 'Licitações' },
  { termo: /improbidade|lei 8\.112|servidores p[úu]blicos|estatut[óo]rio/i, pontos: 11, rotulo: 'regime dos servidores' },
  { termo: /direitos? (e )?individuais|garantias fundamentais|art\.? ?5/i, pontos: 10, rotulo: 'direitos fundamentais' },
  { termo: /probabilidade|estat[íi]stica|an[áa]lise combinat[óo]ria|porcentagem/i, pontos: 9, rotulo: 'Probabilidade' },
  { termo: /racioc[íi]nio l[óo]gico|l[óo]gica formal|estruturas? proposicionais?/i, pontos: 8, rotulo: 'Raciocínio lógico' },
  { termo: /inform[áa]tica|seguran[çc]a da informa[çc][aã]o|rede|protocolo tcp/i, pontos: 8, rotulo: 'Informática' },
  { termo: /crase|concord[âa]ncia|reg[êe]ncia|interpreta[çc][aã]o de texto|reda[çc][aã]o oficial/i, pontos: 8, rotulo: 'Português normativo' },
  { termo: /arquivologia|protocolos?|classifica[çc][aã]o de documentos?|gest[ãa]o de documentos?/i, pontos: 6, rotulo: 'Gestão de documentos' },
  { termo: /adm(?:in)?istrativa|gest[ãa]o p[úu]blica|pol[íi]ticas p[úu]blicas/i, pontos: 6, rotulo: 'Administração aplicada' },
];

const DIFICULDADE_ALTA =
  /racioc[íi]nio|l[óo]gica|probabilidade|estat[íi]stica|combinat[óo]ria|inform[áa]tica|licita[çc][ãa]o|14\.133|constitucional|administrativ|improbidade/i;

function limparMarcadores(linha: string): string {
  return linha.replace(NUMERICO, '').trim();
}

interface Cabecalho {
  nome: string;
  /** conteúdo que veio na mesma linha, depois dos dois-pontos */
  resto: string;
}

function detectarCabecalho(linhaBruta: string): Cabecalho | null {
  const l = limparMarcadores(linhaBruta);
  if (l.length < 4) return null;

  const idx = l.indexOf(':');
  if (idx > 0) {
    // título + conteúdo na mesma linha ("LÍNGUA PORTUGUESA: crase; …"): o limite
    // de tamanho vale só para o título, nunca para a linha inteira
    const prefixo = l.slice(0, idx).trim();
    if (prefixo.length > 60) return null;
    const letras = prefixo.replace(/[^A-Za-zÀ-ÿ]/g, '');
    const maiusculas = letras.length >= 4 && letras === letras.toUpperCase();
    if (/^[\p{Lu}]/u.test(prefixo) && (maiusculas || CONHECIDAS.test(prefixo))) {
      return { nome: prefixo, resto: l.slice(idx + 1).trim() };
    }
    return null;
  }

  if (l.length > 90) return null;
  const letras = l.replace(/[^A-Za-zÀ-ÿ]/g, '');
  const maiusculas = letras.length >= 4 && letras === letras.toUpperCase();
  if (maiusculas) return { nome: l.trim(), resto: '' };
  if (/^[\p{Lu}]/u.test(l) && l.length <= 60 && CONHECIDAS.test(l) && !/[;]$/.test(l)) {
    return { nome: l.trim(), resto: '' };
  }
  return null;
}

function quebrarTopicos(linhas: string[]): TopicoExtraido[] {
  const vistos = new Set<string>();
  const out: TopicoExtraido[] = [];
  const partes = linhas
    .join('\n')
    .split(/;|\n/)
    // ponto só quebra tópico quando seguido de maiúscula: preserva "Lei 14.133", "art. 5"
    .flatMap((parte) => parte.split(/\.\s+(?=[A-ZÀ-Ú])/))
    .map((p) => limparMarcadores(p).replace(/[.\s]+$/, '').trim());

  for (const p of partes) {
    if (p.length < 4 || /^(etc\.?|e\.?t\.?c\.?|o\.?c\.?|s\.?n\.?a\.?)$/i.test(p)) continue;
    const chave = slugTexto(p);
    if (chave.length < 3 || vistos.has(chave)) continue;
    vistos.add(chave);
    out.push({ texto: p.replace(/\s+/g, ' '), chave });
    if (out.length >= 40) break;
  }
  return out;
}

function siglaDe(nome: string): string {
  const palavras = nome.split(/[\s–—-]+/).filter((p) => p && !PALAVRAS_SIGLA.has(p.toLowerCase()));
  const inicial = palavras
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  if (inicial.length >= 2) return inicial;
  return nome.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 2).toUpperCase() || 'ED';
}

function relevanciaDe(nome: string, topicos: TopicoExtraido[]): { pontos: number; sinais: Sinal[] } {
  const alvo = `${nome} ${topicos.map((t) => t.texto).join(' ')}`;
  const sinais = SINAIS.filter((s) => s.termo.test(alvo));
  // tamanho da lista e peso das bancas pesam igual: edital longo com pouca
  // cobrança não pode vencer edital curto e muito cobrado.
  const pontos = Math.min(topicos.length, 30) * 2 + sinais.reduce((a, s) => a + s.pontos, 0) * 2;
  return { pontos: Math.min(100, pontos), sinais };
}

function estrategiaDe(relevancia: number, totalTopicos: number): EstrategiaEdital {
  if (relevancia >= 55) return 'prioridade_alta';
  if (relevancia >= 35 && totalTopicos <= 8) return 'tiro_curto';
  return 'base';
}

function pesoDe(relevancia: number): number {
  if (relevancia < 30) return 1;
  if (relevancia < 45) return 2;
  if (relevancia < 55) return 3;
  if (relevancia < 75) return 4;
  return 5;
}

function dicaDe(nome: string, topicos: TopicoExtraido[], estrategia: EstrategiaEdital, sinais: Sinal[]): string {
  const n = topicos.length;
  const extensa = n >= 14;
  let base: string;
  if (extensa) {
    base = `Matéria extensa (${n} tópicos): divida em blocos de 50 min, um subtema por bloco, alternando lei seca e questões comentadas.`;
  } else if (estrategia === 'tiro_curto') {
    base = 'Matéria curta de alto retorno: feche a teoria em até 3 dias e dedique 80% do tempo a exercícios.';
  } else if (estrategia === 'prioridade_alta') {
    base = `Alta incidência (${n} tópicos): estude pelo topo da lista e só avance após 10 questões por tópico.`;
  } else {
    base = `Matéria de base (${n} tópicos): ritmo constante de 2 blocos por semana e revisão espaçada do checklist.`;
  }
  const sinal = sinais[0];
  if (!sinal) return base;
  return `${base} Comece pela lei seca de ${sinal.rotulo}: é onde a banca monta a maioria das pegadinhas.`;
}

/* ── API pública ─────────────────────────────────────────────────────────── */

export function analisarEdital(textoBruto: string, semanas: number): ResultadoEdital {
  const linhas = textoBruto.replace(/\r/g, '').split('\n');
  const blocos: { nome: string; linhas: string[] }[] = [];
  let atual: { nome: string; linhas: string[] } | null = null;

  for (const linha of linhas) {
    const cab = detectarCabecalho(linha);
    if (!cab) {
      if (atual) atual.linhas.push(linha);
      continue;
    }
    // a primeira linha do edital costuma ser o título geral ("CONTEÚDO PROGRAMÁTICO")
    if (blocos.length === 0 && CONTEUDO_TITULO.test(cab.nome)) {
      atual = null;
      continue;
    }
    atual = { nome: cab.nome.replace(/:$/, '').trim(), linhas: [] };
    blocos.push(atual);
    if (cab.resto) atual.linhas.push(cab.resto);
  }

  const materias: MateriaExtraida[] = [];
  for (const bloco of blocos) {
    const topicos = quebrarTopicos(bloco.linhas);
    if (!topicos.length) continue;
    const { pontos, sinais } = relevanciaDe(bloco.nome, topicos);
    const estrategia = estrategiaDe(pontos, topicos.length);
    materias.push({
      nome: bloco.nome,
      sigla: siglaDe(bloco.nome),
      topicos,
      relevancia: pontos,
      estrategia,
      peso: pesoDe(pontos),
      dificuldade: DIFICULDADE_ALTA.test(bloco.nome) ? 4 : 3,
      dica: dicaDe(bloco.nome, topicos, estrategia, sinais),
    });
  }

  const totalTopicos = materias.reduce((a, m) => a + m.topicos.length, 0);
  const prazo = Math.max(1, Math.round(semanas) || 1);

  return {
    semanas: prazo,
    texto: textoBruto,
    analisado_em: new Date().toISOString(),
    total_materias: materias.length,
    total_topicos: totalTopicos,
    topicos_por_semana: Math.ceil(totalTopicos / prazo),
    materias,
  };
}

/**
 * Trecho de edital no formato real (seções em maiúsculas, tópicos separados por
 * ponto e vírgula), inspirado em certames de agente administrativo/agente de
 * polícia. Serve para o botão "Carregar edital de exemplo" da tela.
 */
export const EDITAL_EXEMPLO = `CONTEÚDO PROGRAMÁTICO — AGENTE ADMINISTRATIVO / AGENTE DE EXECUÇÃO (MODELO)

1. LÍNGUA PORTUGUESA: interpretação de texto; crase; concordância verbal e nominal; regência nominal e verbal; pontuação; redação oficial; tipos de texto; figuras de linguagem; verbos e tempos;

2. RACIOCÍNIO LÓGICO: estruturas proposicionais; conectivos; tabelas-verdade; equiválências; negações; análise combinatória; probabilidade; porcentagem; regra de três;

3. NOÇÕES DE DIREITO CONSTITUCIONAL: Constituição Cidadã de 1988; direitos e garantias fundamentais; art. 5º; organização do Estado; poderes da República; administração pública no texto constitucional;

4. NOÇÕES DE DIREITO ADMINISTRATIVO: princípios administrativos; atos administrativos; poderes administrativos; licitações e contratos (Lei 14.133); improbidade administrativa; servidores públicos (Lei 8.112); responsabilidade civil do Estado;

5. INFORMÁTICA: conceito de rede; protocolo TCP/IP; segurança da informação; editores de texto e planilhas; noções de nuvem;

6. ARQUIVOLOGIA E GESTÃO DE DOCUMENTOS: classificação e avaliação de documentos; protocolos; tipos documentais;`;
