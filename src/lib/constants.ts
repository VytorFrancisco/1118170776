import type { ConfigApp, IntervaloRevisao } from '@/types';

export const APP_NOME = 'FocoEdital';
export const SCHEMA_VERSAO = 1;
export const STORAGE_PREFIX = 'focoedital:v1';

export const PALETA = [
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#14b8a6',
  '#ec4899',
  '#84cc16',
  '#f97316',
];

export const INTERVALOS: Record<IntervaloRevisao, { dias: number; rotulo: string }> = {
  '24h': { dias: 1, rotulo: '24 horas' },
  '7d': { dias: 7, rotulo: '7 dias' },
  '30d': { dias: 30, rotulo: '30 dias' },
};

export const CONFIG_PADRAO: ConfigApp = {
  nome_concurso: 'Analista Administrativo — Area Central',
  meta_diaria_min: 180,
  horas_por_dia: 4,
  bloco_base_min: 50,
  pomodoro: { foco_min: 25, pausa_min: 5, pausa_longa_min: 15, a_cada: 4 },
  alerta_max: 10,
  incremento_alerta: 2,
};

export const ROTULO_TIPO_ERRO: Record<string, string> = {
  interpretacao: 'Leitura do enunciado',
  pegadinha: 'Palavra restritiva',
  memorizacao: 'Memória pura',
  conceito: 'Base teórica',
  atencao: 'Desatenção',
};

/** Pesos do algoritmo do ciclo — expostos para permitir ajuste fino sem tocar no código. */
export const PESOS_ALGORITMO = {
  peso_edital: 2,
  dificuldade: 1.5,
  alerta: 3,
  erro_recente: 0.6,
  /** fração do bloco de estudo usada para blocos de revisão */
  revisao_ratio: 0.6,
  min_bloco: 20,
  max_bloco: 90,
  passo_bloco: 5,
};

export const FORMATOS = [
  { valor: 'multipla', rotulo: 'Múltipla escolha (A-E)' },
  { valor: 'certo_errado', rotulo: 'Certo / Errado' },
] as const;
