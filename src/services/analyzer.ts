import type {
  Alternativa,
  Analise,
  FormatoQuestao,
  Materia,
  NovoErroInput,
  QuestaoFixacao,
  TipoErro,
} from '@/types';
import {
  EXCLUDENTES,
  MATERIAS_LEXICAS,
  RESTRITIVAS,
  SINALIZADORES_MEMORIA,
  STOPWORDS,
  TOPICOS,
  type TopicoDef,
} from '@/lib/lexical';
import { BANCO_QUESTOES } from '@/lib/questionBank';
import { clamp, embaralharSeed, normalizar, titleCase, uid } from '@/lib/utils';

/* ═══════════════════════════════════════════════════════════════════════════
   MOTOR DE ANÁLISE LOCAL ("IA sem API")
   ═══════════════════════════════════════════════════════════════════════════
   Nenhuma chamada de rede: a "inteligência" vem de três heurísticas somadas —
   1) tokenização sem acento + dicionário lexical de tópicos (`lexical.ts`);
   2) votação ponderada de matérias (alias do nome + densidade de tópicos);
   3) leitura dos sinais do enunciado (restritivas, excludentes, marcadores de
      memória) + comparação entre a alternativa marcada e o gabarito.

   ─────────────────────────────────────────────────────────────────────────
   ⚠️  MOTOR REMOTO (IA REAL) — JÁ IMPLEMENTADO, COM FALLBACK LOCAL
   ─────────────────────────────────────────────────────────────────────────
   A chave fica no servidor (`OPENAI_API_KEY` / `GEMINI_API_KEY` em .env.local)
   e nunca chega ao navegador. A integração é feita em três peças:

     • `src/app/api/analise/route.ts`  → valida o payload, chama o provedor,
       normaliza e devolve um `Analise` pronto. 503 quando não há chave.
     • `src/services/ia/`              → prompt, schema, provedores e a
       validação da resposta (server-only).
     • `analisarErroComLlm()` abaixo   → cliente: POST + timeout próprio.

   `analisarErroHibrido()` é o que as telas devem chamar: tenta a IA e, em
   qualquer falha (sem chave, 429, timeout, JSON inválido), devolve a análise
   heurística local com um `aviso` explicando o motivo. O cadastro do aluno
   nunca depende da rede estar de pé.
   ───────────────────────────────────────────────────────────────────────── */

export type MotorAnalise = 'heuristico-local' | 'llm-remoto';

const norm = (s: string) => normalizar(s);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ── 1. Detecção de tópicos ────────────────────────────────────────────────

interface CandidatoTopico {
  topico: TopicoDef;
  hits: number;
  palavras: string[];
}

export function detectarTopicos(texto: string, limite = 3): CandidatoTopico[] {
  const t = normalizar(texto);
  const lista = t.replace(/[^a-z0-9\s-]/g, ' ');
  const palavras = lista.split(/\s+/).filter((p) => p.length > 2 && !STOPWORDS.has(p));
  const conjunto = new Set(palavras);

  const marcados = TOPICOS.map((topico) => {
    let hits = 0;
    const palavrasEncontradas: string[] = [];
    for (const kw of topico.keywords) {
      // mesma limpeza aplicada ao texto: "ou...ou" vira "ou ou", "14.133" vira "14 133"
      const k = norm(kw)
        .replace(/[^a-z0-9\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (!k) continue;
      if (k.includes(' ')) {
        // expressão multi-token vale mais (ex.: "se entao", "poder de policia")
        // exige fronteira de palavra: "da ação" não pode casar com a expressão "a a"
        if (new RegExp(`(?:^|[^a-z0-9])${escapeRe(k)}(?:[^a-z0-9]|$)`).test(lista)) {
          hits += 2;
          palavrasEncontradas.push(kw);
        }
      } else if (conjunto.has(k)) {
        hits += 1;
        palavrasEncontradas.push(kw);
      } else if (k.length > 5 && lista.includes(k)) {
        hits += 1;
        palavrasEncontradas.push(kw);
      }
    }
    return { topico, hits, palavras: palavrasEncontradas };
  }).filter((c) => c.hits > 0);

  return marcados.sort((a, b) => b.hits - a.hits).slice(0, limite);
}

// ── 2. Detecção de matéria ────────────────────────────────────────────────

interface CandidatoMateria {
  materia: Materia;
  score: number;
  alias: string | null;
}

/** Casa uma matéria lexical (slug) com a matéria cadastrada correspondente. */
function casarMateriaLexica(slug: string, materias: Materia[]): Materia | null {
  const def = MATERIAS_LEXICAS.find((m) => m.slug === slug);
  if (!def) return null;
  const alvo = norm(def.nome);
  return (
    materias.find((m) => norm(m.nome) === alvo) ??
    materias.find((m) => norm(m.nome).includes(alvo) || alvo.includes(norm(m.nome))) ??
    materias.find((m) => m.id === `mat-${slug}`) ??
    null
  );
}

export function detectarMateria(
  texto: string,
  topicos: CandidatoTopico[],
  materias: Materia[],
): CandidatoMateria | null {
  const t = normalizar(texto);
  const pontuacao = new Map<string, CandidatoMateria>();

  const registrar = (m: Materia, delta: number, alias: string | null) => {
    const atual = pontuacao.get(m.id);
    if (atual) {
      atual.score += delta;
      atual.alias = atual.alias ?? alias;
    } else {
      pontuacao.set(m.id, { materia: m, score: delta, alias });
    }
  };

  // 2a. Matéria cadastrada citada nominalmente no enunciado (peso alto: é o sinal mais forte)
  for (const m of materias) {
    const nome = norm(m.nome);
    if (nome.length > 3 && t.includes(nome)) registrar(m, 6, m.nome);
    const sigla = norm(m.sigla);
    if (sigla.length > 2 && new RegExp(`\\b${sigla}\\b`).test(t)) registrar(m, 4, m.sigla);
    const def = MATERIAS_LEXICAS.find((d) => casarMateriaLexica(d.slug, [m])?.id === m.id);
    for (const alias of def?.aliases ?? []) {
      if (alias.length > 3 && t.includes(norm(alias))) registrar(m, 3, alias);
    }
  }

  // 2b. Votação via tópicos detectados
  for (const c of topicos) {
    const m = casarMateriaLexica(c.topico.materia, materias);
    if (!m) continue;
    registrar(m, c.hits * 2, c.topico.nome);
  }

  const lista = [...pontuacao.values()].sort((a, b) => b.score - a.score);
  return lista[0] ?? null;
}

// ── 3. Classificação do tipo de erro ──────────────────────────────────────

function temRestritiva(texto: string): string[] {
  const t = normalizar(texto);
  return RESTRITIVAS.filter((p) => t.includes(norm(p)));
}

function temExcludente(texto: string): string[] {
  const t = normalizar(texto);
  return EXCLUDENTES.filter((p) => t.includes(norm(p)));
}

function temMarcadorMemoria(texto: string): string[] {
  const t = normalizar(texto);
  const palavras = SINALIZADORES_MEMORIA.filter((p) => t.includes(norm(p)));
  const temNumero = /\d/.test(texto);
  return temNumero && palavras.length === 0 ? ['número/prazo no enunciado'] : palavras;
}

function classificarErro(
  input: NovoErroInput,
  restritivas: string[],
  excludentes: string[],
  memoria: string[],
): TipoErro {
  if (excludentes.length) return 'interpretacao';
  if (restritivas.length) return 'pegadinha';
  if (memoria.length) return 'memorizacao';
  if (input.enunciado.trim().length < 90) return 'atencao';
  return 'conceito';
}

const ROTULOS_ALTERNATIVA = (a: Alternativa): string =>
  a === 'CERTO' ? 'Certo' : a === 'ERRADO' ? 'Errado' : `letra ${a}`;

// ── 4. Redação da análise ─────────────────────────────────────────────────

function montarDiagnostico(
  tipo: TipoErro,
  topicos: TopicoDef[],
  input: NovoErroInput,
  restritivas: string[],
): string {
  const topico = topicos[0]?.nome ?? 'conteúdo não mapeado';
  const marca = ROTULOS_ALTERNATIVA(input.resposta_marcada);
  const gab = ROTULOS_ALTERNATIVA(input.gabarito);
  const ganchos: Record<TipoErro, string> = {
    interpretacao:
      'O enunciado pedia a alternativa que NÃO se encaixa — você respondeu a que estava correta.',
    pegadinha: `Há termo absoluto no texto (${restritivas.slice(0, 2).join(', ')}). A banca usa isso para transformar uma regra em exceção.`,
    memorizacao:
      'A questão cobrava memória exata (prazo, artigo ou quórum), não raciocínio. Esse tipo de erro se resolve com repetição espaçada, não com releitura.',
    conceito:
      `Você marcou ${marca} e o gabarito é ${gab}: a confusão é de base teórica, o item exigia dominar ${topico.toLowerCase()}.`,
    atencao: `Enunciado curto e direto: a diferença entre ${marca} e o gabarito (${gab}) indica leitura apressada, não lacuna de conteúdo.`,
  };
  return ganchos[tipo];
}

function montarExplicacao(
  input: NovoErroInput,
  topicos: TopicoDef[],
  tipo: TipoErro,
  questaoProximo: QuestaoFixacao | null,
): string[] {
  const blocos: string[] = [];
  const principal = topicos[0];

  if (principal) {
    blocos.push(`**O que a questão cobrava.** ${principal.resumo}`);
  } else {
    blocos.push(
      '**O que a questão cobrava.** O enunciado não casou com nenhum tópico mapeado no léxico. Registre a matéria manualmente no formulário para o app aprender o vocabulário dessa disciplina.',
    );
  }

  if (input.resposta_marcada === input.gabarito) {
    blocos.push(
      '**Comparação com o gabarito.** Você informou a mesma alternativa do gabarito. Se houve erro real, é provavelmente de justificativa (acertou por eliminação) — vale reescrever por quê a sua opção está certa.',
    );
  } else if (principal) {
    blocos.push(
      `**Sua resposta vs. gabarito.** Você marcou ${ROTULOS_ALTERNATIVA(input.resposta_marcada)}; o gabarito é ${ROTULOS_ALTERNATIVA(
        input.gabarito,
      )}. A afirmação que costuma enganar neste tópico é: "${principal.afirmacao_incorreta}" — ela parece correta porque aproveita exatamente a exceção que a banca esconde.`,
    );
  } else {
    blocos.push(
      `**Sua resposta vs. gabarito.** Você marcou ${ROTULOS_ALTERNATIVA(input.resposta_marcada)} e o gabarito é ${ROTULOS_ALTERNATIVA(input.gabarito)}.`,
    );
  }

  if (questaoProximo && questaoProximo.opcoes.length > 2) {
    const errada = questaoProximo.opcoes.find((o) => o.chave === input.resposta_marcada);
    const certa = questaoProximo.opcoes.find((o) => o.chave === questaoProximo.correta);
    if (errada && certa && errada.chave !== certa.chave) {
      blocos.push(
        `**Por que a alternativa ${errada.chave} não fecha.** ${errada.texto}\n**Por que a ${certa.chave} fecha.** ${certa.texto}`,
      );
    }
  }

  const regras: Record<TipoErro, string> = {
    interpretacao:
      'Regra prática: circule a palavra "exceto/incorreta" antes de ler as alternativas e responda mentalmente o que o texto pede antes de olhar as opções.',
    pegadinha:
      'Regra prática: palavra restritiva ("sempre", "somente", "prescinde") quase sempre marca alternativa falsa. Procure o contraexemplo antes de marcar.',
    memorizacao:
      'Regra prática: transforme o número em frase-âncora ("9.784 = 10 dias") e revise em flashcard nos próximos 24h.',
    conceito:
      'Regra prática: refaça o tópico do zero em uma página — definição, exceção e um exemplo. Depois refaça esta questão sem olhar.',
    atencao:
      'Regra prática: releia o enunciado depois de ler as alternativas. Em questões curtas, o erro costuma estar na pressa, não no conteúdo.',
  };
  blocos.push(regras[tipo]);
  return blocos;
}

function montarFlashcard(topicos: TopicoDef[], tipo: TipoErro, input: NovoErroInput) {
  const p = topicos[0];
  const perguntas: Record<TipoErro, (t: string) => string> = {
    interpretacao: (t) => `${t}: como reconhecer o enunciado que pede a exceção?`,
    pegadinha: (t) => `${t}: qual palavra da banca transforma a regra em armadilha?`,
    memorizacao: (t) => `${t}: qual é o número/prazo/artigo que devo lembrar?`,
    conceito: (t) => `${t}: definições, requisito essencial e a exceção.`,
    atencao: (t) => `${t}: enuncie a regra em uma frase antes de ver as alternativas.`,
  };
  const frente = p
    ? perguntas[tipo](p.nome)
    : `Resuma em uma frase o ponto cobrado em: "${input.enunciado.slice(0, 60)}…"`;
  const verso = p
    ? `${p.resumo}\n\n⚠️ Pegadinha: ${p.pegadinha}`
    : 'Tópico fora do léxico. Revisite a teoria e reescreva o ponto central com suas palavras.';
  return {
    frente,
    verso,
    dica: p ? p.mnemonico : 'Sem correspondência no léxico — vale cadastrar o tópico em lexical.ts.',
  };
}

// ── 5. Questões de fixação (seleção + variação) ───────────────────────────

const STEM_MULTIPLA = [
  (t: string) => `Sobre ${t.toLowerCase()}, assinale a alternativa correta.`,
  (t: string) => `Considere ${t.toLowerCase()}. Está correto afirmar que:`,
  (t: string) => `A respeito de ${t.toLowerCase()}, é verdadeiro que:`,
];

const STEM_JULGUE = [
  (t: string) => `Julgue o item a seguir, relativo a ${t.toLowerCase()}.`,
  (t: string) => `No que se refere a ${t.toLowerCase()}, o item abaixo está correto?`,
];

/** Embaralha a ordem das alternativas e devolve as chaves renumeradas. */
function embaralharOpcoes(opcoes: { chave: Alternativa; texto: string }[], seed: string) {
  const chaves: Alternativa[] =
    opcoes.length === 2
      ? (['CERTO', 'ERRADO'] as Alternativa[])
      : (['A', 'B', 'C', 'D', 'E'] as Alternativa[]).slice(0, opcoes.length);
  const textos = embaralharSeed(
    opcoes.map((o) => o.texto),
    seed,
  );
  return textos.map((texto, i) => ({ chave: chaves[i] as Alternativa, texto }));
}

function questaoDoBanco(q: (typeof BANCO_QUESTOES)[number], seed: string): QuestaoFixacao {
  const corretaTexto = q.opcoes.find((o) => o.chave === q.correta)?.texto as string;
  const opcoes = embaralharOpcoes(q.opcoes, seed);
  const novaCorreta = opcoes.find((o) => o.texto === corretaTexto)?.chave ?? q.correta;
  return {
    id: uid('q'),
    template_id: q.id,
    topicos: q.topicos,
    formato: q.formato,
    enunciado: q.enunciado,
    opcoes,
    correta: novaCorreta,
    explicacao: q.explicacao,
    respondida: false,
    resposta: null,
    acertou: null,
  };
}

/** Gera um item inédito a partir do conteúdo do tópico (variação dinâmica). */
function gerarQuestaoDeTopico(
  topico: TopicoDef,
  formato: FormatoQuestao,
  seed: string,
  mesmaMateria: TopicoDef[],
): QuestaoFixacao {
  if (formato === 'certo_errado') {
    // 50/50 determinístico: às vezes o item é verdadeiro, às vezes é a pegadinha
    const deveSerFalso = embaralharSeed([0, 1], seed)[0] === 1;
    const texto = deveSerFalso ? topico.afirmacao_incorreta : topico.afirmacao_correta;
    const st = STEM_JULGUE;
    return {
      id: uid('q'),
      template_id: `gen-ce-${topico.id}`,
      topicos: [topico.id],
      formato: 'certo_errado',
      enunciado: `${st[0](topico.nome)}\n\n${texto}`,
      opcoes: [
        { chave: 'CERTO', texto: 'Certo' },
        { chave: 'ERRADO', texto: 'Errado' },
      ],
      correta: deveSerFalso ? 'ERRADO' : 'CERTO',
      explicacao: deveSerFalso
        ? `O item reproduz a armadilha clássica do tópico. Correto mesmo: ${topico.afirmacao_correta}`
        : `Item verdadeiro. ${topico.pegadinha}`,
      respondida: false,
      resposta: null,
      acertou: null,
    };
  }

  const distratores = embaralharSeed(
    mesmaMateria.filter((t) => t.id !== topico.id).map((t) => t.afirmacao_correta),
    `${seed}-d`,
  ).slice(0, 3);
  const Incorreta = topico.afirmacao_incorreta;
  const textos = [topico.afirmacao_correta, Incorreta, ...distratores].slice(0, 4);
  const embaralhadas = embaralharSeed(textos, `${seed}-o`);
  const chaves: Alternativa[] = ['A', 'B', 'C', 'D', 'E'];
  const opcoes = embaralhadas.map((texto, i) => ({ chave: chaves[i] as Alternativa, texto }));
  const correta = (opcoes.find((o) => o.texto === topico.afirmacao_correta)?.chave ?? 'A') as Alternativa;
  const stems = STEM_MULTIPLA;
  return {
    id: uid('q'),
    template_id: `gen-mc-${topico.id}`,
    topicos: [topico.id],
    formato: 'multipla',
    enunciado: `${stems[0](topico.nome)}\n\n(Considere apenas o que se aplica a ${topico.nome.toLowerCase()}.)`,
    opcoes,
    correta,
    explicacao: `${topico.resumo} ${topico.pegadinha}`,
    respondida: false,
    resposta: null,
    acertou: null,
  };
}

function escolherFixacao(
  topicos: TopicoDef[],
  materiaSlug: string,
  formato: FormatoQuestao,
  seed: string,
  quantidade = 2,
): QuestaoFixacao[] {
  const ids = new Set(topicos.map((t) => t.id));
  const prontas = BANCO_QUESTOES.filter((q) => q.topicos.some((t) => ids.has(t)));
  // prioriza o formato da questão original; se faltar, aceita o outro
  const mesmoFormato = embaralharSeed(
    prontas.filter((q) => q.formato === formato),
    seed,
  );
  const outroFormato = embaralharSeed(
    prontas.filter((q) => q.formato !== formato),
    `${seed}-b`,
  );
  const fila = [...mesmoFormato, ...outroFormato];
  const usadas = new Set<string>();
  const out: QuestaoFixacao[] = [];

  for (const q of fila) {
    if (out.length >= quantidade) break;
    if (usadas.has(q.id)) continue;
    usadas.add(q.id);
    out.push(questaoDoBanco(q, `${seed}-${q.id}`));
  }

  const mesmo = TOPICOS.filter((t) => t.materia === materiaSlug);
  let i = 0;
  while (out.length < quantidade && i < topicos.length) {
    out.push(gerarQuestaoDeTopico(topicos[i] as TopicoDef, formato, `${seed}-g${i}`, mesmo));
    i += 1;
  }
  // última linha de fuga: tópico de qualquer matéria
  while (out.length < quantidade) {
    const alvo = TOPICOS[(out.length + seed.length) % TOPICOS.length] as TopicoDef;
    out.push(gerarQuestaoDeTopico(alvo, alvo.keywords.length > 6 ? 'certo_errado' : formato, `${seed}-x${out.length}`, mesmo));
  }
  return out;
}

// ── 6. API pública do serviço ─────────────────────────────────────────────

export interface ResultadoAnalise {
  analise: Analise;
  /** nomes legíveis para exibição durante a digitação */
  alternativas_materia: { materia_id: string; nome: string; score: number }[];
}

export function analisarErro(input: NovoErroInput, materias: Materia[]): ResultadoAnalise {
  const materiaIdInformada = input.materia_id;
  const candidatos = detectarTopicos(input.enunciado);
  const detected = detectarMateria(input.enunciado, candidatos, materias);

  let materia: Materia | undefined;
  let metodo: Analise['metodo_deteccao'] = 'heuristica';

  if (materiaIdInformada) {
    materia = materias.find((m) => m.id === materiaIdInformada);
    metodo = 'manual';
  }
  if (!materia) materia = detected?.materia;
  materia = materia ?? materias[0];

  const restritivas = temRestritiva(input.enunciado);
  const excludentes = temExcludente(input.enunciado);
  const memoria = temMarcadorMemoria(input.enunciado);
  const tipo = classificarErro(input, restritivas, excludentes, memoria);

  // Matéria informada manualmente: restringimos os tópicos àquela disciplina.
  const slugDaMateria =
    MATERIAS_LEXICAS.find((d) => casarMateriaLexica(d.slug, materias)?.id === materia?.id)?.slug ?? null;

  let topicos = candidatos.map((c) => c.topico);
  if (metodo === 'manual' && slugDaMateria) {
    const filtrados = topicos.filter((t) => t.materia === slugDaMateria);
    if (filtrados.length) {
      topicos = filtrados;
    } else {
      topicos = TOPICOS.filter((t) => t.materia === slugDaMateria).slice(0, 1);
    }
  }

  const palavras_chave = [...new Set(candidatos.flatMap((c) => c.palavras))].slice(0, 8);

  const bruto = detected?.score ?? 0;
  const soma = (candidatos[0]?.hits ?? 0) * 2 + bruto;
  const confianca = materiaIdInformada
    ? 100
    : clamp(Math.round(38 + soma * 7 + topicos.length * 6 + (excludentes.length ? 4 : 0)), 22, 96);

  // seed determinística pelo enunciado: o mesmo erro reapresenta as mesmas
  // questões de fixação, o que é desejável para revisão espaçada.
  const seed = `${input.enunciado.slice(0, 80)}|${input.gabarito}|${input.resposta_marcada}`;
  const questoes = escolherFixacao(
    topicos,
    slugDaMateria ?? MATERIAS_LEXICAS[0]?.slug ?? 'portugues',
    input.formato,
    seed,
    2,
  );
  const proxima = questaoProxima(questoes);

  const analise: Analise = {
    materia_id: materia?.id ?? '',
    materia_nome: materia?.nome ?? 'Matéria',
    metodo_deteccao: metodo,
    confianca,
    topicos: topicos.map((t) => t.nome),
    palavras_chave,
    tipo_erro: tipo,
    diagnostico: montarDiagnostico(tipo, topicos, input, restritivas),
    explicacao: montarExplicacao(input, topicos, tipo, proxima),
    pegadinha:
      topicos[0]?.pegadinha ??
      'Nenhuma armadilha mapeada: releia o comando da questão e identifique se ele pede a correta ou a incorreta.',
    proximos_passos: montarProximosPassos(tipo, topicos, materia?.nome ?? 'a matéria'),
    flashcard: montarFlashcard(topicos, tipo, input),
    questoes,
    motor: 'heuristico-local',
  };

  return {
    analise,
    alternativas_materia: [
      ...(detected ? [{ materia_id: detected.materia.id, nome: detected.materia.nome, score: detected.score }] : []),
      ...candidatos.slice(0, 2).map((c) => ({
        materia_id: casarMateriaLexica(c.topico.materia, materias)?.id ?? '',
        nome: MATERIAS_LEXICAS.find((m) => m.slug === c.topico.materia)?.nome ?? titleCase(c.topico.materia),
        score: c.hits,
      })),
    ].filter((a) => a.materia_id),
  };
}

function questaoProxima(qs: QuestaoFixacao[]): QuestaoFixacao | null {
  return qs.find((q) => q.formato === 'multipla') ?? qs[0] ?? null;
}

function montarProximosPassos(tipo: TipoErro, topicos: TopicoDef[], materia: string): string[] {
  const nome = topicos[0]?.nome ?? 'o tópico identificado';
  const base: Record<TipoErro, string[]> = {
    interpretacao: [
      'Releia a questão sublinhando o comando ("exceto", "incorreta") antes das alternativas.',
      `Resolva 5 questões do tema ${nome} só de comandos invertidos.`,
    ],
    pegadinha: [
      `Monte uma lista das palavras restritivas desta banca e revise antes da prova.`,
      `Faça 3 questões de ${nome} cronometrando 45s por item.`,
    ],
    memorizacao: [
      'Transforme o número cobrado em frase-âncora e cole no topo da página de resumo.',
      `Faça a revisão espaçada de ${nome} em 24h, 7d e 30d (já agendada).`,
    ],
    conceito: [
      `Reescreva em uma página: definição, requisito e exceção de ${nome}.`,
      'Refaz a esta questão sem consultar e explique em voz alta o porquê de cada alternativa.',
    ],
    atencao: [
      'Leia o enunciado duas vezes: uma para o comando, outra para os detalhes.',
      `Marque ${nome} como item de conferência na véspera da prova.`,
    ],
  };
  return [...base[tipo], `Blocos de ${materia} foram recalculados automaticamente no ciclo de hoje.`];
}

/** Pré-visualização instantânea usada enquanto o aluno digita o enunciado. */
export function previsualizar(texto: string, materias: Materia[]) {
  const candidatos = detectarTopicos(texto);
  const materia = detectarMateria(texto, candidatos, materias);
  return {
    materia: materia?.materia ?? null,
    topicos: candidatos.map((c) => c.topico.nome),
    palavras_chave: [...new Set(candidatos.flatMap((c) => c.palavras))].slice(0, 6),
    score: materia?.score ?? 0,
  };
}

/** Reanálise sob demanda (ex.: depois de cadastrar um tópico novo no léxico). */
export function reanalisar(erro: { enunciado: string; formato: FormatoQuestao; resposta_marcada: Alternativa; gabarito: Alternativa; banca?: string; materia_informada_id: string | null }, materias: Materia[]): Analise {
  return analisarErro(
    {
      enunciado: erro.enunciado,
      formato: erro.formato,
      resposta_marcada: erro.resposta_marcada,
      gabarito: erro.gabarito,
      materia_id: erro.materia_informada_id,
      banca: erro.banca,
    },
    materias,
  ).analise;
}

// ── 7. Ponte com a rota de IA (o único fetch do app) ──────────────────────

const ROTA_IA = '/api/analise';
/** Margem do navegador: o servidor já aborta o provedor antes, em FOCOEDITAL_IA_TIMEOUT_MS. */
const TIMEOUT_CLIENTE_MS = 40_000;

export interface StatusMotorIA {
  ativo: boolean;
  provedor: string | null;
  modelo: string | null;
}

/**
 * Descoberta barata (GET /api/analise) para as telas decidirem entre
 * "Analisar com IA" e "Analisar agora". O app funciona com o resultado em
 * cache, falha ou pendurado: em qualquer um dos casos o valor é "IA ausente"
 * e o fluxo heurístico assume, sem pedir chave nem mostrar erro.
 */
let cacheStatus: StatusMotorIA | null = null;
let promissaStatus: Promise<StatusMotorIA> | null = null;

export function consultarMotorIA(forcar = false): Promise<StatusMotorIA> {
  const inativo: StatusMotorIA = { ativo: false, provedor: null, modelo: null };
  if (typeof window === 'undefined') return Promise.resolve(inativo);
  if (cacheStatus && !forcar) return Promise.resolve(cacheStatus);
  if (promissaStatus && !forcar) return promissaStatus;

  promissaStatus = fetch(ROTA_IA, { method: 'GET', signal: AbortSignal.timeout(6000) })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('status'))) as Promise<StatusMotorIA>)
    .then((s) => {
      cacheStatus = { ativo: !!s.ativo, provedor: s.provedor ?? null, modelo: s.modelo ?? null };
      return cacheStatus;
    })
    .catch(() => {
      cacheStatus = inativo;
      return inativo;
    })
    .finally(() => {
      promissaStatus = null;
    });
  return promissaStatus;
}

/** Razão legível para o aviso que acompanha o fallback. */
const MOTIVOS: Record<string, string> = {
  ia_indisponivel: 'A IA ainda não foi configurada neste ambiente, então a análise saiu do motor local.',
  payload_invalido: 'A IA não aceitou o conteúdo enviado; confira se o enunciado está completo.',
  tempo_esgotado: 'A IA demorou demais para responder e o motor local assumiu.',
  limite_provedor: 'Muitas análises com IA em sequência; aguarde um minuto.',
  limite_local: 'Muitas análises com IA em sequência; aguarde um minuto.',
  resposta_invalida: 'A resposta da IA veio fora do formato esperado e foi descartada.',
  falha_provedor: 'O provedor de IA está indisponível no momento.',
  padrao: 'A análise com IA não pôde ser concluída; valeu o motor local.',
};

export function motivoFallbackIA(codigo: string | null | undefined): string {
  return MOTIVOS[codigo ?? 'padrao'] ?? MOTIVOS.padrao;
}

/** Falha da IA com código estável — a mensagem do servidor fica só no console. */
export class AnaliseIAError extends Error {
  constructor(
    readonly codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'AnaliseIAError';
  }
}

/**
 * Chamada real à IA. Sempre lança em falha — quem quer fallback usa
 * `analisarErroHibrido`. Manter o throw explícito deixa visível no console
 * qual etapa caiu (rede, HTTP, JSON) em vez de silenciar para o heurístico.
 */
export async function analisarErroComLlm(
  input: NovoErroInput,
  materias: Materia[],
): Promise<{ analise: Analise; modelo: string | null; ajustes?: string[] }> {
  const corpo = {
    enunciado: input.enunciado,
    formato: input.formato,
    resposta_marcada: input.resposta_marcada,
    gabarito: input.gabarito,
    materia_id: input.materia_id ?? null,
    banca: input.banca ?? '',
    materias: materias.map((m) => ({ id: m.id, nome: m.nome, sigla: m.sigla })),
  };

  let res: Response;
  try {
    res = await fetch(ROTA_IA, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(corpo),
      signal: AbortSignal.timeout(TIMEOUT_CLIENTE_MS),
    });
  } catch (e) {
    const nome = (e as { name?: string })?.name;
    if (nome === 'TimeoutError' || nome === 'AbortError') throw new AnaliseIAError('tempo_esgotado', 'timeout do navegador');
    throw new AnaliseIAError('ia_indisponivel', 'rede indisponível');
  }

  const dados = (await res.json().catch(() => null)) as {
    analise?: Analise;
    modelo?: string | null;
    ajustes?: string[];
    erro?: { codigo?: string; mensagem?: string };
  } | null;

  if (!res.ok) {
    throw new AnaliseIAError(
      dados?.erro?.codigo ?? (res.status === 503 ? 'ia_indisponivel' : 'falha_provedor'),
      dados?.erro?.mensagem ?? `HTTP ${res.status}`,
    );
  }
  if (!dados?.analise) throw new AnaliseIAError('resposta_invalida', 'resposta sem analise');
  if (dados.analise.motor !== 'llm-remoto' || !Array.isArray(dados.analise.questoes)) {
    throw new AnaliseIAError('resposta_invalida', 'analise fora do contrato do domínio');
  }
  return { analise: dados.analise, modelo: dados.modelo ?? null, ajustes: dados.ajustes };
}

export interface ResultadoHibrido extends ResultadoAnalise {
  /** 'llm' quando a IA produziu a análise; 'local' quando o heurístico cobriu. */
  fonte: 'llm' | 'local';
  /** explicação do motivo quando houve fallback (para exibir na tela) */
  aviso?: string;
  /** modelo que produziu a análise quando fonte === 'llm' */
  modelo?: string | null;
}

/**
 * Porta de entrada recomendada para as telas: tenta a IA e nunca deixa o
 * aluno sem análise. O motor local roda primeiro, então a reserva já está
 * pronta antes de a rede responder.
 */
export async function analisarErroHibrido(
  input: NovoErroInput,
  materias: Materia[],
): Promise<ResultadoHibrido> {
  const local = analisarErro(input, materias);

  const status = await consultarMotorIA();
  if (!status.ativo) return { ...local, fonte: 'local' };

  try {
    const { analise, modelo, ajustes } = await analisarErroComLlm(input, materias);
    return {
      analise,
      alternativas_materia: local.alternativas_materia,
      fonte: 'llm',
      modelo,
      aviso: ajustes?.length ? `A IA precisou de ajustes locais: ${ajustes.join(' ')}` : undefined,
    };
  } catch (e) {
    const codigo = e instanceof AnaliseIAError ? e.codigo : 'falha_provedor';
    console.warn(`[ia] usando motor local (${codigo}): ${(e as Error).message}`);
    return { ...local, fonte: 'local', aviso: motivoFallbackIA(codigo) };
  }
}
