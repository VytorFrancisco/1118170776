/**
 * FocoEdital — modelo de domínio.
 *
 * Todas as entidades são serializáveis em JSON (nada de Date/Map), para que a
 * mesma forma sirva para LocalStorage hoje e para linhas do Supabase amanhã.
 */

export type Alternativa = 'A' | 'B' | 'C' | 'D' | 'E' | 'CERTO' | 'ERRADO';

export type FormatoQuestao = 'multipla' | 'certo_errado';

export type IntervaloRevisao = '24h' | '7d' | '30d';

export type TipoBloco = 'estudo' | 'revisao';

export type Niveis = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Heurística do motor local sobre a natureza do erro. */
export type TipoErro =
  | 'interpretacao'
  | 'pegadinha'
  | 'memorizacao'
  | 'conceito'
  | 'atencao';

/** Qual motor produziu a análise. `llm-remoto` exige rota /api/analise + chave no servidor. */
export type MotorAnalise = 'heuristico-local' | 'llm-remoto';

/** Classificação estratégica do Analisador de Edital sobre cada matéria. */
export type EstrategiaEdital = 'prioridade_alta' | 'tiro_curto' | 'base';

export interface Materia {
  id: string;
  nome: string;
  sigla: string;
  /** hex, usado em badges, gráficos e no anel do cronômetro */
  cor: string;
  /** 1-5 relevância no edital */
  peso: number;
  /** 1-5 autoavaliação de dificuldade */
  dificuldade: number;
  /** 1-10 — regra de ouro: sobe +2 a cada erro registrado, cap 10 */
  nivel_alerta: number;
  /** tópicos extraídos do edital colado; alimentam o checklist e o Caderno */
  topicos_edital?: string[];
  created_at: string;
}

export interface OpcaoAlternativa {
  chave: Alternativa;
  texto: string;
}

export interface QuestaoFixacao {
  id: string;
  /** id original no banco de questões (antes da variação) */
  template_id: string;
  topicos: string[];
  formato: FormatoQuestao;
  enunciado: string;
  opcoes: OpcaoAlternativa[];
  correta: Alternativa;
  explicacao: string;
  /** preenchidos em runtime e persistidos */
  respondida: boolean;
  resposta: Alternativa | null;
  acertou: boolean | null;
}

export interface Flashcard {
  frente: string;
  verso: string;
  dica: string;
}

export interface Analise {
  materia_id: string;
  materia_nome: string;
  /** 'manual' quando o aluno escolheu a matéria; 'heuristica' quando o app detectou */
  metodo_deteccao: 'manual' | 'heuristica';
  /** 0-100 */
  confianca: number;
  topicos: string[];
  palavras_chave: string[];
  tipo_erro: TipoErro;
  diagnostico: string;
  explicacao: string[];
  pegadinha: string;
  proximos_passos: string[];
  flashcard: Flashcard;
  questoes: QuestaoFixacao[];
  /** qual motor produziu esta análise — o local é sempre o fallback */
  motor: MotorAnalise;
  /** id do modelo quando motor === 'llm-remoto' */
  modelo?: string | null;
}

export interface RegistroErro {
  id: string;
  created_at: string;
  materia_id: string;
  /** null => detecção automática */
  materia_informada_id: string | null;
  formato: FormatoQuestao;
  enunciado: string;
  resposta_marcada: Alternativa;
  gabarito: Alternativa;
  banca: string;
  analise: Analise;
  status: 'novo' | 'revisando' | 'dominado';
  /** quantas vezes o aluno reabriu este erro */
  revisoes_feitas: number;
}

export interface RevisaoAgendada {
  id: string;
  erro_id: string;
  materia_id: string;
  topico: string;
  intervalo: IntervaloRevisao;
  criada_em: string;
  due_em: string;
  concluida_em: string | null;
}

export interface SessaoEstudo {
  id: string;
  materia_id: string;
  tipo: TipoBloco;
  minutos: number;
  iniciada_em: string;
  finalizada_em: string;
  origem: 'pomodoro' | 'manual';
}

export interface RegistroFixacao {
  id: string;
  erro_id: string;
  materia_id: string;
  questao_id: string;
  acertou: boolean;
  respondida_em: string;
}

export interface BlocoCiclo {
  id: string;
  ordem: number;
  materia_id: string;
  tipo: TipoBloco;
  minutos: number;
  /** justificativa legível gerada pelo algoritmo */
  motivo: string;
  topico: string | null;
  revisao_id: string | null;
  concluido: boolean;
  concluido_em: string | null;
}

export interface CicloDia {
  /** YYYY-MM-DD do dia a que o ciclo se refere */
  data_chave: string;
  gerado_em: string;
  horas_disponiveis: number;
  total_minutos: number;
  blocos: BlocoCiclo[];
  /** índice do bloco em andamento */
  cursor: number;
}

export interface PomodoroState {
  fase: 'foco' | 'pausa';
  minutos: number;
  segundos: number;
  rodando: boolean;
  /** blocos de foco concluídos na sessão atual (para pausa longa) */
  ciclos_completos: number;
  bloco_id: string | null;
}

export interface ConfigApp {
  nome_concurso: string;
  /** meta diária de horas líquidas em minutos (ex: 180 = 03h00) */
  meta_diaria_min: number;
  /** horas que o aluno tem disponíveis por dia para montar o ciclo */
  horas_por_dia: number;
  /** duração base de um bloco de estudo, em minutos */
  bloco_base_min: number;
  pomodoro: {
    foco_min: number;
    pausa_min: number;
    pausa_longa_min: number;
    a_cada: number;
  };
  /** limite do nivel_alerta */
  alerta_max: number;
  /** quantos pontos o erro adiciona ao nível de alerta */
  incremento_alerta: number;
}

export interface MetaApp {
  versao: number;
  seeded_em: string;
  atualizado_em: string;
}

/**
 * Estado do Analisador Estratégico de Edital: o texto colado, o prazo e o
 * progresso do checklist. `importado_em` null = analisado, mas ainda não
 * virou matéria do cronograma.
 */
export interface EstadoEdital {
  semanas: number;
  texto: string;
  analisado_em: string;
  importado_em: string | null;
  /** chave `slug(matéria)::slug(tópico)` → true quando o aluno marca como estudado */
  progresso: Record<string, boolean>;
}

export interface AppState {
  materias: Materia[];
  erros: RegistroErro[];
  revisoes: RevisaoAgendada[];
  sessoes: SessaoEstudo[];
  fixacoes: RegistroFixacao[];
  ciclo: CicloDia | null;
  config: ConfigApp;
  edital: EstadoEdital | null;
  meta: MetaApp;
}

export type Colecao = Exclude<keyof AppState, 'meta'> | 'meta';

/** Payload mínimo que o formulário do Caderno envia para o motor de análise. */
export interface NovoErroInput {
  enunciado: string;
  formato: FormatoQuestao;
  resposta_marcada: Alternativa;
  gabarito: Alternativa;
  materia_id: string | null;
  banca?: string;
  /** tópico escolhido no Caderno a partir do edital importado (opcional) */
  topico_edital?: string | null;
}

/** Resposta da rota /api/analisar-erro */
export interface AnaliseErroIA {
  materia: string;
  subtopico: string;
  explicacao: string;
  pegadinha: string;
  flashcard: { frente: string; verso: string };
  questoes_treino: Array<{
    enunciado: string;
    alternativas: Alternativa[];
    correta: Alternativa;
    comentario: string;
  }>;
}

/** Resposta da rota /api/analisar-edital */
export interface AnaliseEditalIA {
  nome_concurso: string;
  area_concurso: 'Policial' | 'Tribunais' | 'Fiscal e Controle' | 'Administrativa' | 'Bancária' | 'Saúde' | 'Geral';
  banca: string;
  materias: Array<{
    nome: string;
    peso_sugerido: number;
    estrategia: 'Prioridade Alta' | 'Tiro Curto' | 'Base';
    dica_estudo: string;
    topicos: string[];
  }>;
  plano_geral: string;
}

/** Resposta da rota /api/otimizar-ciclo */
export interface OtimizacaoCicloIA {
  blocos: Array<{
    materia_id: string;
    materia_nome: string;
    tipo: 'estudo' | 'revisao';
    minutos: number;
    motivo: string;
    topico: string | null;
  }>;
  resumo: string;
}
