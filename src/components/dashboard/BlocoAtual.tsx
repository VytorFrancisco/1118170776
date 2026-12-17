'use client';

import { ArrowRight, BookOpen, RefreshCcw, Target, TriangleAlert } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Card, MedidorAlerta, Vazio } from '@/components/ui';
import { PomodoroTimer } from './PomodoroTimer';
import { formatarDuracao } from '@/lib/utils';
import { progressoCiclo } from '@/services/scheduler';

export function BlocoAtual() {
  const { estado, bloco_atual, materiaPorId, recalcularCiclo } = useApp();
  const materia = bloco_atual ? materiaPorId.get(bloco_atual.materia_id) : undefined;
  const prog = progressoCiclo(estado.ciclo);

  if (!bloco_atual || !materia) {
    return (
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <Target size={16} className="text-brand-500" />
          <h2 className="text-[15px] font-semibold">Bloco atual do ciclo</h2>
        </div>
        <Vazio
          titulo="Ciclo do dia concluído"
          descricao={
            prog.total > 0
              ? `Você fechou ${prog.feitos} de ${prog.total} blocos (${formatarDuracao(prog.minutosFeitos)} líquidos). Recalcule para ganhar um ciclo novo com os erros de hoje.`
              : 'Cadastre matérias e gere o ciclo para começar a estudar.'
          }
          acao={
            <Button onClick={recalcularCiclo} variante="soft">
              <RefreshCcw size={15} />
              Recalcular ciclo
            </Button>
          }
        />
      </Card>
    );
  }

  const revisao = bloco_atual.tipo === 'revisao';

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-surface-line px-4 py-2.5 sm:px-5">
        <Target size={15} className="text-brand-500" />
        <h2 className="text-[13px] font-semibold text-ink-soft">Bloco atual do ciclo</h2>
        <span className="ml-auto text-[11.5px] text-ink-faint">
          bloco {bloco_atual.ordem} de {prog.total} · {formatarDuracao(prog.minutosFeitos)} de{' '}
          {formatarDuracao(prog.minutos)}
        </span>
      </div>

      <div className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-start gap-3">
          <span
            className="mt-1 h-10 w-1.5 shrink-0 rounded-full"
            style={{ background: materia.cor }}
            aria-hidden
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[19px] font-semibold leading-tight tracking-[-0.02em]">{materia.nome}</h3>
              <Badge cor={revisao ? 'info' : 'marca'}>
                {revisao ? <RefreshCcw size={11} /> : <BookOpen size={11} />}
                {revisao ? 'revisão espaçada' : 'estudo'} · {formatarDuracao(bloco_atual.minutos)}
              </Badge>
            </div>
            {bloco_atual.topico && (
              <p className="mt-1 text-[13px] text-ink">
                Foco do bloco: <span className="font-medium">{bloco_atual.topico}</span>
              </p>
            )}
            <p className="mt-1.5 flex items-start gap-1.5 text-[12px] leading-snug text-ink-soft">
              <TriangleAlert size={13} className="mt-px shrink-0 text-amber-500" />
              {bloco_atual.motivo}
            </p>
            <div className="mt-3">
              <MedidorAlerta nivel={materia.nivel_alerta} max={estado.config.alerta_max} />
            </div>
          </div>
        </div>

        <div className="my-4 h-px bg-surface-line" />

        <PomodoroTimer />
      </div>
    </Card>
  );
}

export function ProximoDaFila() {
  const { estado, materiaPorId } = useApp();
  const restantes = (estado.ciclo?.blocos ?? []).filter((b) => !b.concluido).slice(1, 4);
  if (!restantes.length) return null;
  return (
    <Card className="p-4">
      <p className="label mb-2">Na sequência</p>
      <ol className="space-y-2">
        {restantes.map((b, i) => {
          const m = materiaPorId.get(b.materia_id);
          return (
            <li key={b.id} className="flex items-center gap-2.5 text-[13px]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-surface-raised text-[11px] font-semibold text-ink-faint">
                {i + 2}
              </span>
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m?.cor ?? '#888' }} />
              <span className="min-w-0 flex-1 truncate">{m?.nome ?? 'Matéria'}</span>
              {b.tipo === 'revisao' && <Badge cor="info">rev.</Badge>}
              <span className="shrink-0 text-[12px] tabular-nums text-ink-faint">{b.minutos}min</span>
              {i === 0 && <ArrowRight size={13} className="shrink-0 text-ink-faint" />}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
