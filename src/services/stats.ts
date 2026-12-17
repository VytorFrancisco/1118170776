import type { Materia, RegistroErro, RegistroFixacao, RevisaoAgendada, SessaoEstudo } from '@/types';
import { chaveDia, clamp, diaCurto, inicioSemana } from '@/lib/utils';
import { estaVencida } from './scheduler';

/** Minutos líquidos de uma data específica. */
export function minutosNoDia(sessoes: SessaoEstudo[], chave: string): number {
  return sessoes
    .filter((s) => chaveDia(s.finalizada_em) === chave)
    .reduce((acc, s) => acc + s.minutos, 0);
}

export function resumoHoje(sessoes: SessaoEstudo[], metaMin: number) {
  const chave = chaveDia(new Date());
  const minutos = minutosNoDia(sessoes, chave);
  return {
    chave,
    minutos,
    meta: metaMin,
    progresso: metaMin > 0 ? clamp(minutos / metaMin, 0, 1) : 0,
    restante: Math.max(0, metaMin - minutos),
  };
}

export function errosNaSemana(erros: RegistroErro[]): number {
  const corte = inicioSemana().getTime();
  return erros.filter((e) => Date.parse(e.created_at) >= corte).length;
}

export function contarVencidas(revisoes: RevisaoAgendada[]): number {
  const agora = Date.now();
  return revisoes.filter((r) => estaVencida(r, agora)).length;
}

/** Série dos últimos 7 dias para o gráfico de barras. */
export function serie7Dias(sessoes: SessaoEstudo[], metaMin: number) {
  const out: { chave: string; dia: string; minutos: number; meta: number }[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const chave = chaveDia(d);
    out.push({ chave, dia: diaCurto(d.toISOString()), minutos: minutosNoDia(sessoes, chave), meta: metaMin });
  }
  return out;
}

/** Série dos últimos N dias com erros registrados (compara esforço x erro). */
export function errosPorDia(erros: RegistroErro[], dias = 7) {
  const mapa = new Map<string, number>();
  for (let i = dias - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - i);
    mapa.set(chaveDia(d), 0);
  }
  for (const e of erros) {
    const c = chaveDia(e.created_at);
    if (mapa.has(c)) mapa.set(c, (mapa.get(c) ?? 0) + 1);
  }
  return [...mapa.entries()].map(([chave, qtd]) => ({ chave, dia: diaCurto(`${chave}T12:00:00`), erros: qtd }));
}

export interface EstatisticaMateria {
  materia: Materia;
  erros: number;
  fixacoes: number;
  acertos: number;
  /** 0-100: share de interações que terminaram em erro */
  indice_erro: number;
  vencidas: number;
  minutos_acumulados: number;
}

export function estatisticasPorMateria(
  materias: Materia[],
  erros: RegistroErro[],
  fixacoes: RegistroFixacao[],
  revisoes: RevisaoAgendada[],
  sessoes: SessaoEstudo[],
): EstatisticaMateria[] {
  const agora = Date.now();
  return materias.map((materia) => {
    const meusErros = erros.filter((e) => e.materia_id === materia.id);
    const minhasFix = fixacoes.filter((f) => f.materia_id === materia.id);
    const acertos = minhasFix.filter((f) => f.acertou).length;
    const interacoes = meusErros.length + minhasFix.length;
    const falhas = meusErros.length + (minhasFix.length - acertos);
    return {
      materia,
      erros: meusErros.length,
      fixacoes: minhasFix.length,
      acertos,
      indice_erro: interacoes === 0 ? 0 : Math.round((falhas / interacoes) * 100),
      vencidas: revisoes.filter((r) => r.materia_id === materia.id && estaVencida(r, agora)).length,
      minutos_acumulados: sessoes.filter((s) => s.materia_id === materia.id).reduce((a, s) => a + s.minutos, 0),
    };
  });
}

/** Nível de alerta traduzido em faixa visual. */
export function faixaAlerta(nivel: number): 'baixo' | 'medio' | 'alto' | 'critico' {
  if (nivel <= 3) return 'baixo';
  if (nivel <= 6) return 'medio';
  if (nivel <= 8) return 'alto';
  return 'critico';
}

export const CORES_FAIXA: Record<string, string> = {
  baixo: '#10b981',
  medio: '#f59e0b',
  alto: '#fb7185',
  critico: '#e11d48',
};

/** Sequência de matérias para o ciclo Pomodoro do dashboard. */
export function ordemDoCiclo(materias: Materia[], erros: RegistroErro[], revisoes: RevisaoAgendada[]): Materia[] {
  const stats = estatisticasPorMateria(materias, erros, [], revisoes, []);
  return [...stats]
    .sort(
      (a, b) =>
        b.materia.nivel_alerta - a.materia.nivel_alerta ||
        b.vencidas - a.vencidas ||
        b.erros - a.erros ||
        b.materia.peso - a.materia.peso,
    )
    .map((s) => s.materia);
}
