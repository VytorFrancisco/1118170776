'use client';

import { ArrowRight, Check, Circle, RefreshCcw, BookOpen, Flag } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Card, Vazio } from '@/components/ui';
import { cn, formatarDuracao } from '@/lib/utils';
import { progressoCiclo } from '@/services/scheduler';

export function FluxoHorizontal() {
  const { estado, materiaPorId } = useApp();
  const blocos = estado.ciclo?.blocos ?? [];
  if (!blocos.length) return null;
  return (
    <Card className="p-3.5">
      <p className="label mb-2.5">Fila sequencial de hoje</p>
      <div className="-mx-1 flex snap-x gap-1.5 overflow-x-auto px-1 pb-1">
        {blocos.map((b, i) => {
          const m = materiaPorId.get(b.materia_id);
          return (
            <div key={b.id} className="flex shrink-0 snap-start items-center gap-1.5">
              <div
                className={cn(
                  'rounded-xl border px-2.5 py-1.5 text-[12px] leading-tight',
                  b.concluido
                    ? 'border-emerald-500/30 bg-emerald-500/[0.08] text-ink-faint line-through'
                    : i === blocos.findIndex((x) => !x.concluido)
                      ? 'border-brand-500/45 bg-brand-500/10 font-semibold'
                      : 'border-surface-line bg-surface',
                )}
              >
                <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: m?.cor ?? '#888' }} />
                {b.tipo === 'revisao' ? 'Rev. ' : ''}
                {m?.sigla ?? '?'} {formatarDuracao(b.minutos)}
              </div>
              {i < blocos.length - 1 && <ArrowRight size={13} className="shrink-0 text-ink-faint" />}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function FilaBlocos() {
  const { estado, materiaPorId, bloco_atual, concluirBloco, recalcularCiclo } = useApp();
  const ciclo = estado.ciclo;
  const prog = progressoCiclo(ciclo);

  if (!ciclo || !ciclo.blocos.length) {
    return (
      <Vazio
        titulo="Sem ciclo montado"
        descricao="Cadastre matérias e ajuste as horas disponíveis; o gerador monta a fila automaticamente."
        acao={
          <Button onClick={recalcularCiclo}>
            <RefreshCcw size={15} />
            Gerar ciclo
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-2.5">
      {ciclo.blocos.map((b, i) => {
        const m = materiaPorId.get(b.materia_id);
        const atual = bloco_atual?.id === b.id;
        return (
          <div
            key={b.id}
            className={cn(
              'relative flex gap-3 rounded-2xl border bg-surface p-3.5 transition-all',
              atual
                ? 'border-brand-500/45 shadow-pop'
                : b.concluido
                  ? 'border-surface-line opacity-70'
                  : 'border-surface-line',
            )}
          >
            {i < ciclo.blocos.length - 1 && (
              <span className="absolute left-[27px] top-[52px] h-[calc(100%-24px)] w-px bg-surface-line" aria-hidden />
            )}
            <span
              className={cn(
                'relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11.5px] font-bold',
                b.concluido ? 'bg-emerald-500 text-white' : atual ? 'bg-brand-600 text-white' : 'bg-surface-raised text-ink-faint',
              )}
            >
              {b.concluido ? <Check size={14} strokeWidth={3} /> : i + 1}
            </span>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14.5px] font-semibold tracking-[-0.01em]">{m?.nome ?? 'Matéria'}</span>
                <Badge cor={b.tipo === 'revisao' ? 'info' : 'marca'}>
                  {b.tipo === 'revisao' ? <RefreshCcw size={10} /> : <BookOpen size={10} />}
                  {b.tipo === 'revisao' ? 'revisão' : 'estudo'}
                </Badge>
                <span className="text-[13px] font-semibold tabular-nums text-ink-soft">{b.minutos}min</span>
                {atual && (
                  <Badge cor="erro">
                    <Flag size={10} />
                    agora
                  </Badge>
                )}
              </div>
              {b.topico && <p className="mt-1 text-[12.5px] text-ink">Tópico: {b.topico}</p>}
              <p className="mt-1 text-[11.5px] leading-snug text-ink-faint">{b.motivo}</p>
            </div>

            {!b.concluido && (
              <Button variante={atual ? 'primary' : 'ghost'} tamanho="sm" onClick={() => concluirBloco(b.id, b.minutos)}>
                <Check size={14} />
                Concluir
              </Button>
            )}
          </div>
        );
      })}

      <Card className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-[12.5px] text-ink-soft">
        <span className="flex items-center gap-1.5">
          <Circle size={11} className="fill-emerald-500 stroke-none text-emerald-500" />
          {prog.feitos}/{prog.total} blocos concluídos
        </span>
        <span>
          {formatarDuracao(prog.minutosFeitos)} de {formatarDuracao(prog.minutos)}
        </span>
        <span className="ml-auto text-[11.5px] text-ink-faint">
          fila gerada {new Date(ciclo.gerado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ·
          carga {ciclo.horas_disponiveis}h/dia
        </span>
      </Card>
    </div>
  );
}
