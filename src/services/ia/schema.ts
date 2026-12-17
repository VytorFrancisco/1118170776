/**
 * CONTRATO DA RESPOSTA DA IA — usado só no servidor (rota /api/analise).
 *
 * O mesmo objeto vira JSON Schema "strict" no OpenAI e `responseSchema` no
 * Gemini, então os dois provedores são forçados a devolver exatamente esta
 * forma. Nada aqui é confiável por natureza: `normalizar.ts` valida e limita
 * cada campo antes de virar um `Analise` do app.
 *
 * ⚠️ Este diretório (`src/services/ia/`) é server-only. Componentes de cliente
 * importam apenas `src/services/analyzer.ts`, que conversa com a rota por fetch.
 */

import type { Analise, Alternativa, FormatoQuestao, TipoErro } from '@/types';

export const CHAVES_ALTERNATIVA: Alternativa[] = ['A', 'B', 'C', 'D', 'E', 'CERTO', 'ERRADO'];
export const TIPOS_ERRO: TipoErro[] = ['interpretacao', 'pegadinha', 'memorizacao', 'conceito', 'atencao'];
export const FORMATOS: FormatoQuestao[] = ['multipla', 'certo_errado'];

/** Forma bruta que exigimos do modelo. */
export interface RespostaBruta {
  materia_id: string;
  confianca: number;
  topicos: string[];
  palavras_chave: string[];
  tipo_erro: string;
  diagnostico: string;
  explicacao: string[];
  pegadinha: string;
  proximos_passos: string[];
  flashcard: { frente: string; verso: string; dica: string };
  questoes: {
    formato: string;
    enunciado: string;
    opcoes: { chave: string; texto: string }[];
    correta: string;
    explicacao: string;
  }[];
}

const texto = { type: 'string' } as const;
const listaTexto = { type: 'array', items: texto } as const;

/** JSON Schema no dialeto aceito pelo `response_format.json_schema` do OpenAI. */
export const RESPOSTA_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [
    'materia_id',
    'confianca',
    'topicos',
    'palavras_chave',
    'tipo_erro',
    'diagnostico',
    'explicacao',
    'pegadinha',
    'proximos_passos',
    'flashcard',
    'questoes',
  ],
  properties: {
    materia_id: texto,
    confianca: { type: 'number' },
    topicos: listaTexto,
    palavras_chave: listaTexto,
    tipo_erro: { type: 'string', enum: TIPOS_ERRO },
    diagnostico: texto,
    explicacao: listaTexto,
    pegadinha: texto,
    proximos_passos: listaTexto,
    flashcard: {
      type: 'object',
      additionalProperties: false,
      required: ['frente', 'verso', 'dica'],
      properties: { frente: texto, verso: texto, dica: texto },
    },
    questoes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['formato', 'enunciado', 'opcoes', 'correta', 'explicacao'],
        properties: {
          formato: { type: 'string', enum: FORMATOS },
          enunciado: texto,
          opcoes: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              required: ['chave', 'texto'],
              properties: { chave: { type: 'string', enum: CHAVES_ALTERNATIVA }, texto },
            },
          },
          correta: { type: 'string', enum: CHAVES_ALTERNATIVA },
          explicacao: texto,
        },
      },
    },
  },
} as const;

/** O que a rota devolve para o cliente. `Analise` já é o tipo do app. */
export interface RespostaRota {
  analise: Analise;
  modelo: string;
  provedor: string;
}
