'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '@/store/AppProvider';
import { Card } from '@/components/ui';
import { serie7Dias } from '@/services/stats';
import { formatarDuracao } from '@/lib/utils';

function TooltipHoras({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  const v = payload[0]?.value ?? 0;
  return (
    <div className="rounded-xl border border-surface-line bg-surface px-3 py-2 shadow-pop">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{label}</p>
      <p className="text-[14px] font-semibold tabular-nums">{formatarDuracao(v)}</p>
    </div>
  );
}

export function GraficoHoras() {
  const { estado } = useApp();
  const meta = estado.config.meta_diaria_min;
  const dados = serie7Dias(estado.sessoes, meta);
  const total = dados.reduce((a, d) => a + d.minutos, 0);
  const media = Math.round(total / 7);

  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-1 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-[15px] font-semibold">Horas líquidas — últimos 7 dias</h3>
          <p className="text-[12px] text-ink-soft">
            {formatarDuracao(total)} no período · média {formatarDuracao(media)}/dia · meta {formatarDuracao(meta)}
          </p>
        </div>
      </div>
      <div className="h-[248px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={dados} margin={{ top: 18, right: 6, left: -18, bottom: 0 }} barCategoryGap="26%">
            <CartesianGrid strokeDasharray="3 6" stroke="rgb(var(--surface-line))" vertical={false} />
            <XAxis
              dataKey="dia"
              tickLine={false}
              axisLine={{ stroke: 'rgb(var(--surface-line))' }}
              tick={{ fontSize: 11, fill: 'rgb(var(--ink-faint))' }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={46}
              tick={{ fontSize: 11, fill: 'rgb(var(--ink-faint))' }}
              tickFormatter={(v: number) => `${Math.round(v / 60)}h`}
            />
            <Tooltip content={<TooltipHoras />} cursor={{ fill: 'rgb(var(--surface-raised))' }} />
            <ReferenceLine
              y={meta}
              stroke="rgb(99 102 241)"
              strokeDasharray="5 5"
              strokeWidth={1.5}
              label={{ value: 'meta', position: 'right', fontSize: 10, fill: 'rgb(99 102 241)' }}
            />
            <Bar dataKey="minutos" radius={[7, 7, 3, 3]} maxBarSize={44}>
              {dados.map((d, i) => (
                <Cell key={i} fill={d.minutos >= meta ? '#4f46e5' : d.minutos > 0 ? '#818cf8' : 'rgb(var(--surface-line))'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
