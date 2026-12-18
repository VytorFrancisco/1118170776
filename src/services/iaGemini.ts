/**
 * Cliente para as rotas de API do Gemini.
 *
 * Centraliza chamadas, tratamento de erro e tipos de resposta.
 */

import type { AnaliseErroIA, AnaliseEditalIA, OtimizacaoCicloIA, Materia, RegistroErro, SessaoEstudo } from '@/types';

export interface RespostaAPI<T> {
  dados: T;
  modelo: string;
}

export interface ErroAPI {
  erro: {
    codigo: string;
    mensagem: string;
  };
}

/**
 * POST /api/analisar-erro
 */
export async function analisarErroComIA(
  enunciado: string,
  formato: 'certo_errado' | 'multipla',
  resposta_marcada: string,
  gabarito: string,
  materia?: string,
  banca?: string,
): Promise<RespostaAPI<AnaliseErroIA>> {
  const res = await fetch('/api/analisar-erro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      enunciado,
      formato,
      resposta_marcada,
      gabarito,
      materia,
      banca,
    }),
  });

  if (!res.ok) {
    const erro = (await res.json()) as ErroAPI;
    throw new Error(erro.erro?.mensagem ?? 'Erro ao analisar questão.');
  }

  return (await res.json()) as RespostaAPI<AnaliseErroIA>;
}

/**
 * POST /api/analisar-edital
 */
export async function analisarEditalComIA(
  texto: string,
  semanas: number,
): Promise<RespostaAPI<AnaliseEditalIA>> {
  const res = await fetch('/api/analisar-edital', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto, semanas }),
  });

  if (!res.ok) {
    const erro = (await res.json()) as ErroAPI;
    throw new Error(erro.erro?.mensagem ?? 'Erro ao analisar edital.');
  }

  return (await res.json()) as RespostaAPI<AnaliseEditalIA>;
}

/**
 * POST /api/otimizar-ciclo
 */
export async function otimizarCicloComIA(
  materias: Materia[],
  erros: RegistroErro[],
  sessoes: SessaoEstudo[],
  horas_por_dia: number,
  meta_diaria_min: number,
): Promise<RespostaAPI<OtimizacaoCicloIA>> {
  const res = await fetch('/api/otimizar-ciclo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      materias,
      erros,
      sessoes,
      horas_por_dia,
      meta_diaria_min,
    }),
  });

  if (!res.ok) {
    const erro = (await res.json()) as ErroAPI;
    throw new Error(erro.erro?.mensagem ?? 'Erro ao otimizar ciclo.');
  }

  return (await res.json()) as RespostaAPI<OtimizacaoCicloIA>;
}