'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock3,
  Flame,
  NotebookPen,
  Plus,
  RefreshCcw,
  Target,
  TriangleAlert,
} from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Card, Esqueleto, SectionCard, Vazio } from '@/components/ui';
import { CartaoMetrica } from '@/components/dashboard/CartaoMetrica';
import { BlocoAtual, ProximoDaFila } from '@/components/dashboard/BlocoAtual';
import { errosNaSemana, resumoHoje } from '@/services/stats';
import { diasDeAtraso, estaVencida } from '@/services/scheduler';
import { cn, desdeQuando, formatarDuracao, formatarMinutos, paraQuando } from '@/lib/utils';

function Saudacao() {
  const { estado } = useApp();
  const h = new Date().getHours();
  const ola = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
  const dias = new Set(
    estado.sessoes.filter((s) => s.minutos >= 25).map((s) => s.finalizada_em.slice(0, 10)),
  );
  let streak = 0;
  const cursor = new Date();
  for (;;) {
    const chave = `${cursor.getFullYear()}-${`${cursor.getMonth() + 1}`.padStart(2, '0')}-${`${cursor.getDate()}`.padStart(2, '0')}`;
    if (dias.has(chave)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else break;
  }
  return (
    <div>
      <h1 className="text-[22px] font-semibold tracking-[-0.03em]">
        {ola}
        {streak > 1 ? <span className="ml-2 align-middle"><Badge cor="aviso"><Flame size={11} />{streak} dias seguidos</Badge></span> : null}
      </h1>
      <p className="mt-1 text-[13px] text-ink-soft">
        {estado.config.nome_concurso || 'Seu concurso'} ·{' '}
        {estado.ciclo?.blocos.length ?? 0} blocos montados para {estado.config.horas_por_dia}h de hoje
      </p>
    </div>
  );
}

export default function HojePage() {
  const { estado, pronto, bloco_atual, materiaPorId, concluirRevisao, adiarRevisao } = useApp();

  if (!pronto) {
    return (
      <div className="space-y-4">
        <Esqueleto className="h-8 w-56" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Esqueleto className="h-[122px]" />
          <Esqueleto className="h-[122px]" />
          <Esqueleto className="h-[122px]" />
        </div>
        <Esqueleto className="h-[280px]" />
      </div>
    );
  }

  const hoje = resumoHoje(estado.sessoes, estado.config.meta_diaria_min);
  const vencidas = estado.revisoes
    .filter((r) => estaVencida(r))
    .sort((a, b) => Date.parse(a.due_em) - Date.parse(b.due_em));
  const proximas = estado.revisoes
    .filter((r) => !r.concluida_em && !estaVencida(r))
    .sort((a, b) => Date.parse(a.due_em) - Date.parse(b.due_em))
    .slice(0, 3);
  const errosSemana = errosNaSemana(estado.erros);
  const materiaBloco = bloco_atual ? materiaPorId.get(bloco_atual.materia_id) : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Saudacao />
        <Link
          href="/caderno?novo=1"
          className="focus-ring inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-4 text-[14px] font-semibold text-white shadow-sm transition-all hover:bg-brand-700 active:scale-[0.985]"
        >
          <Plus size={17} strokeWidth={2.6} />
          Registrar Novo Erro
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <CartaoMetrica
          rotulo="Horas líquidas hoje"
          valor={formatarMinutos(hoje.minutos)}
          legenda={`meta ${formatarMinutos(hoje.meta)} · ${
            hoje.restante > 0 ? `faltam ${formatarDuracao(hoje.restante)}` : 'meta concluída'
          }`}
          icone={<Clock3 size={16} />}
          tom={hoje.progresso >= 1 ? 'ok' : 'marca'}
          barra={{
            valor: hoje.minutos,
            max: hoje.meta,
            cor: hoje.progresso >= 1 ? 'bg-emerald-500' : 'bg-brand-600',
          }}
        />
        <CartaoMetrica
          rotulo="Erros na semana"
          valor={String(errosSemana)}
          unidade="no caderno"
          legenda={`${estado.erros.length} acumulados · ${estado.materias.length} matérias monitoradas`}
          icone={<NotebookPen size={16} />}
          tom={errosSemana > 6 ? 'alerta' : 'neutro'}
          onClick={() => (window.location.href = '/caderno')}
        />
        <CartaoMetrica
          rotulo="Revisões pendentes"
          valor={String(vencidas.length)}
          unidade={vencidas.length === 1 ? 'vencida' : 'vencidas'}
          legenda={
            vencidas.length
              ? `atraso máximo: ${diasDeAtraso(vencidas[vencidas.length - 1]!)}d · ${proximas.length} agendada(s)`
              : 'nada vencendo hoje — próximo bloco segue o ciclo'
          }
          icone={<RefreshCcw size={16} />}
          tom={vencidas.length ? 'alerta' : 'ok'}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <BlocoAtual />

          <SectionCard
            titulo="Fila de revisão espaçada"
            descricao="24h · 7 dias · 30 dias após cada erro"
            icone={<Target size={16} />}
            acao={<Badge cor={vencidas.length ? 'erro' : 'ok'}>{vencidas.length} vencida(s)</Badge>}
          >
            {vencidas.length === 0 ? (
              <Vazio
                icone={<CheckCircle2 size={20} className="text-emerald-500" />}
                titulo="Nenhuma revisão vencida"
                descricao={
                  proximas.length
                    ? `A próxima chega ${paraQuando(proximas[0]!.due_em)} (${
                        materiaPorId.get(proximas[0]!.materia_id)?.nome ?? ''
                      } — ${proximas[0]!.topico}).`
                    : 'Registre um erro para o app montar a fila automaticamente.'
                }
              />
            ) : (
              <ul className="space-y-2">
                {vencidas.slice(0, 5).map((r) => {
                  const m = materiaPorId.get(r.materia_id);
                  const atraso = diasDeAtraso(r);
                  return (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-center gap-2.5 rounded-xl border border-surface-line bg-surface-raised/60 px-3 py-2.5"
                    >
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m?.cor ?? '#888' }} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">
                          {m?.nome ?? 'Matéria'} · <span className="text-ink-soft">{r.topico}</span>
                        </p>
                        <p className="text-[11.5px] text-ink-faint">
                          intervalo {r.intervalo} · vencida {desdeQuando(r.due_em)}
                        </p>
                      </div>
                      {atraso >= 3 && (
                        <Badge cor="erro">
                          <TriangleAlert size={10} />
                          {atraso}d
                        </Badge>
                      )}
                      <div className="flex gap-1.5">
                        <Button variante="soft" tamanho="sm" onClick={() => concluirRevisao(r.id)}>
                          <CheckCircle2 size={13} />
                          Feita
                        </Button>
                        <Button variante="ghost" tamanho="sm" onClick={() => adiarRevisao(r.id, 24)}>
                          +24h
                        </Button>
                      </div>
                    </li>
                  );
                })}
                {vencidas.length > 5 && (
                  <li className="pt-1 text-center text-[12px] text-ink-faint">
                    +{vencidas.length - 5} outras na fila —{' '}
                    <Link href="/caderno" className="font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-300">
                      revisar no caderno
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </SectionCard>
        </div>

        <div className="space-y-4">
          <ProximoDaFila />

          <Card className="p-4">
            <p className="label mb-2.5 flex items-center gap-1.5">
              <CalendarClock size={12} />
              Alertas por matéria
            </p>
            <ul className="space-y-2">
              {[...estado.materias]
                .sort((a, b) => b.nivel_alerta - a.nivel_alerta)
                .slice(0, 4)
                .map((m) => (
                  <li key={m.id} className="flex items-center gap-2.5">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.cor }} />
                    <span className="min-w-0 flex-1 truncate text-[13px]">{m.nome}</span>
                    <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-raised">
                      <span
                        className={cn(
                          'block h-full rounded-full transition-[width] duration-500',
                          m.nivel_alerta > 6 ? 'bg-rose-500' : m.nivel_alerta > 3 ? 'bg-amber-500' : 'bg-emerald-500',
                        )}
                        style={{ width: `${(m.nivel_alerta / estado.config.alerta_max) * 100}%` }}
                      />
                    </span>
                    <span className="w-5 text-right text-[12px] font-semibold tabular-nums">{m.nivel_alerta}</span>
                  </li>
                ))}
            </ul>
          </Card>

          <Card className="border-brand-500/25 bg-brand-500/[0.05] p-4">
            <p className="label mb-1.5 flex items-center gap-1.5 text-brand-700 dark:text-brand-300">
              <ArrowUpRight size={12} />
              como os módulos se conectam
            </p>
            <p className="text-[12.5px] leading-relaxed text-ink-soft">
              {materiaBloco
                ? `Este bloco de ${materiaBloco.nome} existe porque o nível de alerta dele é ${materiaBloco.nivel_alerta}/10. Cada erro novo soma +2 e cria três revisões; cada revisão cumprida devolve −1.`
                : 'Cada erro registrado no caderno sobe o alerta da matéria em +2 e reordena os blocos desta tela na hora.'}
            </p>
            <Link
              href="/desempenho"
              className="mt-2.5 inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300"
            >
              ver termômetro completo
              <ArrowUpRight size={13} />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
