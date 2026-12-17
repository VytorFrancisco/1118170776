'use client';

import type { ReactNode } from 'react';
import { Card, Progresso } from '@/components/ui';
import { cn } from '@/lib/utils';

export function CartaoMetrica({
  rotulo,
  valor,
  unidade,
  legenda,
  icone,
  tom = 'neutro',
  barra,
  onClick,
}: {
  rotulo: string;
  valor: string;
  unidade?: string;
  legenda?: ReactNode;
  icone: ReactNode;
  tom?: 'neutro' | 'marca' | 'ok' | 'alerta';
  barra?: { valor: number; max: number; cor?: string };
  onClick?: () => void;
}) {
  const tons = {
    neutro: 'text-ink-soft bg-surface-raised',
    marca: 'text-brand-600 bg-brand-500/10 dark:text-brand-300',
    ok: 'text-emerald-600 bg-emerald-500/10 dark:text-emerald-400',
    alerta: 'text-rose-600 bg-rose-500/10 dark:text-rose-400',
  } as const;

  const Conteudo = (
    <Card className={cn('h-full p-4 transition-shadow', onClick && 'hover:shadow-pop cursor-pointer')}>
      <div className="flex items-start justify-between gap-2">
        <span className="label">{rotulo}</span>
        <span className={cn('grid h-8 w-8 place-items-center rounded-lg', tons[tom])}>{icone}</span>
      </div>
      <p className="mt-3 flex items-baseline gap-1">
        <span className="text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{valor}</span>
        {unidade && <span className="text-[13px] font-medium text-ink-faint">{unidade}</span>}
      </p>
      {barra && (
        <div className="mt-3">
          <Progresso valor={barra.valor} max={barra.max} cor={barra.cor} />
        </div>
      )}
      {legenda && <p className="mt-2.5 text-[12px] leading-snug text-ink-soft">{legenda}</p>}
    </Card>
  );

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="focus-ring h-full rounded-2xl text-left">
        {Conteudo}
      </button>
    );
  }
  return Conteudo;
}
