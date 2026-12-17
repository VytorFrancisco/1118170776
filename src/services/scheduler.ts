import type {
  BlocoCiclo,
  CicloDia,
  ConfigApp,
  IntervaloRevisao,
  Materia,
  RegistroErro,
  RevisaoAgendada,
} from '@/types';
import { INTERVALOS, PESOS_ALGORITMO } from '@/lib/constants';
import { TOPICOS } from '@/lib/lexical';
import { arredondar, chaveDia, clamp, uid } from '@/lib/utils';

/* ═══════════════════════════════════════════════════════════════════════════
   REVISÃO ESPAÇADA + GERADOR DE CICLO DINÂMICO
   ═══════════════════════════════════════════════════════════════════════════
   É aqui que a "regra de ouro" vira número: o nível de alerta de cada matéria
   e as revisões vencidas entram no cálculo da ordem e da duração dos blocos. */

/** Cria a fila 24h / 7d / 30d de um erro recém-registrado. */
export function criarRevisoes(
  erro_id: string,
  materia_id: string,
  topico: string,
  agora = new Date(),
): RevisaoAgendada[] {
  return (Object.keys(INTERVALOS) as IntervaloRevisao[]).map((intervalo) => {
    const { dias } = INTERVALOS[intervalo];
    const due = new Date(agora.getTime() + dias * 24 * 60 * 60 * 1000);
    return {
      id: uid('rev'),
      erro_id,
      materia_id,
      topico,
      intervalo,
      criada_em: agora.toISOString(),
      due_em: due.toISOString(),
      concluida_em: null,
    };
  });
}

export function estaVencida(r: RevisaoAgendada, agora = Date.now()): boolean {
  return !r.concluida_em && Date.parse(r.due_em) <= agora;
}

export function revisoesPendentes(revisoes: RevisaoAgendada[], agora = Date.now()): RevisaoAgendada[] {
  return revisoes
    .filter((r) => estaVencida(r, agora))
    .sort((a, b) => Date.parse(a.due_em) - Date.parse(b.due_em));
}

export function diasDeAtraso(r: RevisaoAgendada, agora = Date.now()): number {
  return Math.max(0, Math.round((agora - Date.parse(r.due_em)) / 86400000));
}

/** Índice de risco de uma matéria: combina alerta, erros e atraso das revisões. */
export function calcularScore(
  m: Materia,
  erros: RegistroErro[],
  vencidas: RevisaoAgendada[],
  janelaDias = 30,
): { score: number; erros_janela: number; atraso: number } {
  const corte = Date.now() - janelaDias * 86400000;
  const erros_janela = erros.filter(
    (e) => e.materia_id === m.id && Date.parse(e.created_at) >= corte,
  ).length;
  const minhas = vencidas.filter((r) => r.materia_id === m.id);
  const atraso = minhas.reduce((acc, r) => acc + diasDeAtraso(r), 0);
  const score =
    m.peso * PESOS_ALGORITMO.peso_edital +
    m.dificuldade * PESOS_ALGORITMO.dificuldade +
    m.nivel_alerta * PESOS_ALGORITMO.alerta +
    erros_janela * PESOS_ALGORITMO.erro_recente +
    Math.min(atraso, 10) * 0.4;
  return { score, erros_janela, atraso };
}

interface InsumoCiclo {
  materias: Materia[];
  erros: RegistroErro[];
  revisoes: RevisaoAgendada[];
  config: ConfigApp;
  agora?: Date;
}

type ItemPrioritario = {
  materia: Materia;
  tipo: BlocoCiclo['tipo'];
  minutos: number;
  motivo: string;
  topico: string | null;
  revisao_id: string | null;
  prioridade: number;
};

/** Tópico mais citado nas questões de erro daquela matéria (para a etiqueta do bloco). */
function topicoDaMateria(materia_id: string, erros: RegistroErro[]): string | null {
  const contagem = new Map<string, number>();
  for (const e of erros.filter((x) => x.materia_id === materia_id)) {
    for (const t of e.analise.topicos) contagem.set(t, (contagem.get(t) ?? 0) + 1);
  }
  const ordenado = [...contagem.entries()].sort((a, b) => b[1] - a[1]);
  if (ordenado[0]) return ordenado[0][0];
  const lex = TOPICOS.find((t) => materia_id.includes(t.materia.replace('direito-', 'dir-')));
  return lex ? lex.nome : null;
}

function montarMotivo(m: Materia, score: number, erros_janela: number, atraso: number, tipo: BlocoCiclo['tipo'], topico: string | null): string {
  const partes: string[] = [];
  if (tipo === 'revisao') {
    partes.push(`revisão vencida${atraso > 0 ? ` há ${atraso}d` : ''}`);
    if (topico) partes.push(`"${topico}"`);
    partes.push(`alerta ${m.nivel_alerta}/10`);
  } else {
    partes.push(`alerta ${m.nivel_alerta}/10`);
    if (erros_janela > 0) partes.push(`${erros_janela} erro${erros_janela > 1 ? 's' : ''} em 30d`);
    partes.push(`peso ${m.peso}/5 · dificuldade ${m.dificuldade}/5`);
    if (topico) partes.push(`foco: ${topico.toLowerCase()}`);
  }
  partes.push(`índice ${score.toFixed(1)}`);
  return partes.join(' · ');
}

/**
 * Gera o ciclo do dia.
 *
 * 1. pontua cada matéria (peso + dificuldade + alerta + erros + atraso);
 * 2. distribui o tempo disponível de forma proporcional, em passos de 5 min;
 * 3. reserva blocos de revisão para as pendências vencidas, descontando da
 *    própria matéria (o dia inteiro continua dentro da carga informada);
 * 4. ordena por prioridade, evitando repetir a mesma matéria 3x seguidas.
 */
export function gerarCiclo({ materias, erros, revisoes, config, agora = new Date() }: InsumoCiclo): CicloDia {
  const totalDisponivel = Math.max(60, Math.round(config.horas_por_dia * 60));
  const vencidas = revisoesPendentes(revisoes, agora.getTime());
  const ativas = materias.length ? materias : [];

  const scores = ativas.map((m) => ({
    m,
    ...calcularScore(m, erros, vencidas),
  }));
  const soma = scores.reduce((acc, s) => acc + s.score, 0) || 1;

  const baseMin = clamp(config.bloco_base_min, PESOS_ALGORITMO.min_bloco, PESOS_ALGORITMO.max_bloco);

  // ── distribuição proporcional do tempo ────────────────────────────────
  const brutos = scores.map((s) => ({
    ...s,
    minutos: arredondar((s.score / soma) * totalDisponivel, 5),
  }));
  let usados = brutos.reduce((acc, b) => acc + b.minutos, 0);

  // teto/piso por matéria
  for (const b of brutos) {
    const topo = Math.min(PESOS_ALGORITMO.max_bloco, Math.max(baseMin * 2, b.minutos));
    if (b.minutos > topo) {
      usados -= b.minutos - topo;
      b.minutos = topo;
    }
    const minimo = Math.min(PESOS_ALGORITMO.min_bloco, Math.floor(totalDisponivel / Math.max(1, brutos.length)));
    if (b.minutos < minimo) {
      usados += minimo - b.minutos;
      b.minutos = minimo;
    }
  }

  // ajuste fino para fechar exatamente a carga do dia
  let guarda = 24;
  while (usados !== totalDisponivel && guarda > 0) {
    guarda -= 1;
    const ordenados = [...brutos].sort((a, b) => b.score - a.score);
    const alvo = usados < totalDisponivel
      ? ordenados.find((b) => b.minutos + 5 <= PESOS_ALGORITMO.max_bloco)
      : ordenados.find((b) => b.minutos - 5 >= PESOS_ALGORITMO.min_bloco);
    if (!alvo) break;
    alvo.minutos += usados < totalDisponivel ? 5 : -5;
    usados += usados < totalDisponivel ? 5 : -5;
  }

  // ── blocos de estudo ──────────────────────────────────────────────────
  const itens: ItemPrioritario[] = [];
  const reservaPorMateria = new Map<string, number>();

  // revisões vencidas viram blocos próprios (máx. 1 por matéria, máx. 3 no dia)
  const materiasComRevisao = [...new Set(vencidas.map((r) => r.materia_id))].slice(0, 3);
  for (const id of materiasComRevisao) {
    const b = brutos.find((x) => x.m.id === id);
    if (!b) continue;
    const rev = vencidas.find((r) => r.materia_id === id);
    if (!rev) continue;
    const minutos = clamp(
      arredondar(baseMin * PESOS_ALGORITMO.revisao_ratio, 5),
      20,
      Math.max(20, b.minutos - PESOS_ALGORITMO.min_bloco),
    );
    reservaPorMateria.set(id, (reservaPorMateria.get(id) ?? 0) + minutos);
    itens.push({
      materia: b.m,
      tipo: 'revisao',
      minutos,
      topico: rev.topico,
      revisao_id: rev.id,
      motivo: montarMotivo(b.m, b.score, b.erros_janela, b.atraso, 'revisao', rev.topico),
      prioridade: 100 + b.m.nivel_alerta * 4 + b.atraso * 3,
    });
  }

  for (const b of brutos) {
    const reservado = reservaPorMateria.get(b.m.id) ?? 0;
    const minutos = b.minutos - reservado;
    if (minutos < 10) continue;
    const quebrar = minutos > baseMin * 1.6;
    const partes = quebrar ? 2 : 1;
    for (let i = 0; i < partes; i += 1) {
      itens.push({
        materia: b.m,
        tipo: 'estudo',
        minutos: arredondar(minutos / partes, 5),
        topico: i === 0 ? topicoDaMateria(b.m.id, erros) : null,
        revisao_id: null,
        motivo: montarMotivo(b.m, b.score, b.erros_janela, b.atraso, 'estudo', topicoDaMateria(b.m.id, erros)),
        prioridade: b.score * 10 + (partes === 2 ? 1 - i * 0.5 : 0),
      });
    }
  }

  // ── ordenação com anti-repetição ──────────────────────────────────────
  itens.sort((a, b) => b.prioridade - a.prioridade);
  const ordenado: ItemPrioritario[] = [];
  const fila = [...itens];
  while (fila.length) {
    let idx = fila.findIndex((x) => {
      const n = ordenado.length;
      return !(n >= 2 && ordenado[n - 1]?.materia.id === x.materia.id && ordenado[n - 2]?.materia.id === x.materia.id);
    });
    if (idx === -1) idx = 0;
    ordenado.push(fila.splice(idx, 1)[0] as ItemPrioritario);
  }

  const blocos: BlocoCiclo[] = ordenado.map((it, i) => ({
    id: uid('bloco'),
    ordem: i + 1,
    materia_id: it.materia.id,
    tipo: it.tipo,
    minutos: it.minutos,
    motivo: it.motivo,
    topico: it.topico,
    revisao_id: it.revisao_id,
    concluido: false,
    concluido_em: null,
  }));

  return {
    data_chave: chaveDia(agora),
    gerado_em: agora.toISOString(),
    horas_disponiveis: config.horas_por_dia,
    total_minutos: blocos.reduce((acc, b) => acc + b.minutos, 0),
    blocos,
    cursor: 0,
  };
}

/** O ciclo guardado ainda vale para hoje? */
export function cicloEstaVigente(ciclo: CicloDia | null, agora = new Date()): boolean {
  return !!ciclo && ciclo.data_chave === chaveDia(agora);
}

/** Próximo bloco não concluído (o "Bloco Atual" do Dashboard). */
export function blocoAtual(ciclo: CicloDia | null): BlocoCiclo | null {
  if (!ciclo) return null;
  return ciclo.blocos.find((b) => !b.concluido) ?? null;
}

export function progressoCiclo(ciclo: CicloDia | null): { feitos: number; total: number; minutos: number; minutosFeitos: number } {
  if (!ciclo) return { feitos: 0, total: 0, minutos: 0, minutosFeitos: 0 };
  const feitos = ciclo.blocos.filter((b) => b.concluido);
  return {
    feitos: feitos.length,
    total: ciclo.blocos.length,
    minutos: ciclo.total_minutos,
    minutosFeitos: feitos.reduce((a, b) => a + b.minutos, 0),
  };
}

/** Explicação resumida do recálculo, exibida após clicar em "Recalcular Ciclo". */
export function explicarRecalculo(anterior: CicloDia | null, novo: CicloDia, materias: Materia[]): string[] {
  const out: string[] = [];
  const porMateria = (c: CicloDia) => {
    const m = new Map<string, number>();
    for (const b of c.blocos) m.set(b.materia_id, (m.get(b.materia_id) ?? 0) + b.minutos);
    return m;
  };
  if (!anterior) {
    out.push(`Ciclo criado com ${novo.blocos.length} blocos e ${novo.total_minutos}min de carga.`);
    return out;
  }
  const antes = porMateria(anterior);
  const depois = porMateria(novo);
  const nomes = new Map(materias.map((m) => [m.id, m.nome]));
  const diffs = [...depois.entries()]
    .map(([id, mins]) => ({ id, antes: antes.get(id) ?? 0, depois: mins }))
    .filter((d) => d.depois !== d.antes)
    .sort((a, b) => Math.abs(b.depois - b.antes) - Math.abs(a.depois - a.antes));

  out.push(
    `Carga ${novo.total_minutos}min em ${novo.blocos.length} blocos (antes: ${anterior.total_minutos}min em ${anterior.blocos.length}).`,
  );
  for (const d of diffs.slice(0, 4)) {
    const delta = d.depois - d.antes;
    const nome = nomes.get(d.id) ?? 'Matéria';
    out.push(
      `${nome}: ${d.antes}min → ${d.depois}min (${delta > 0 ? '+' : ''}${delta}min) por causa do nível de alerta atual.`,
    );
  }
  const revisoes = novo.blocos.filter((b) => b.tipo === 'revisao');
  if (revisoes.length) {
    out.push(
      `Revisões priorizadas: ${revisoes.map((r) => `${nomes.get(r.materia_id) ?? '?'} (${r.minutos}min)`).join(', ')}.`,
    );
  }
  return out;
}
