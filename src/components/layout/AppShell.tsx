'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  CalendarClock,
  Home,
  Moon,
  NotebookPen,
  Plus,
  ScrollText,
  Sparkles,
  Sun,
  Target,
} from 'lucide-react';
import { APP_NOME } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { useApp } from '@/store/AppProvider';
import { useTema } from '@/hooks/useTheme';
import { contarVencidas } from '@/services/stats';

const NAV = [
  { href: '/', rotulo: 'Hoje', icone: Home },
  { href: '/caderno', rotulo: 'Caderno', icone: NotebookPen },
  { href: '/edital', rotulo: 'Edital', icone: ScrollText },
  { href: '/ciclo', rotulo: 'Ciclo', icone: CalendarClock },
  { href: '/desempenho', rotulo: 'Desempenho', icone: BarChart3 },
] as const;

function Marca() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white shadow-sm">
        <Target size={18} strokeWidth={2.4} />
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-[-0.02em]">{APP_NOME}</span>
        <span className="block text-[11px] text-ink-faint">caderno de erros + ciclo</span>
      </span>
    </div>
  );
}

function useAtivo() {
  const pathname = usePathname();
  return (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
}

function Sidebar() {
  const ativo = useAtivo();
  const { estado } = useApp();
  const vencidas = contarVencidas(estado.revisoes);

  return (
    <aside className="hidden w-[248px] shrink-0 flex-col border-r border-surface-line bg-surface/60 px-3 py-4 lg:flex">
      <div className="px-2 pb-4">
        <Marca />
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV.map(({ href, rotulo, icone: Icone }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'focus-ring relative flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors',
              ativo(href) ? 'bg-brand-500/10 text-brand-700 dark:text-brand-200' : 'text-ink-soft hover:bg-surface-raised hover:text-ink',
            )}
          >
            <Icone size={17} strokeWidth={2} />
            {rotulo}
            {href === '/' && vencidas > 0 && (
              <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-rose-500/15 px-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
                {vencidas}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <Link
        href="/caderno?novo=1"
        className="focus-ring mt-4 flex h-10 items-center justify-center gap-2 rounded-xl border border-dashed border-brand-500/40 bg-brand-500/[0.06] text-[13px] font-semibold text-brand-700 transition-colors hover:bg-brand-500/12 dark:text-brand-200"
      >
        <Plus size={16} strokeWidth={2.5} />
        Registrar novo erro
      </Link>

      <div className="mt-auto space-y-2 px-1 pt-6">
        <div className="card-quiet px-3 py-2.5">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-soft">
            <Sparkles size={12} className="text-brand-500" />
            Motor local ativo
          </p>
          <p className="mt-1 text-[11px] leading-snug text-ink-faint">
            Análise e ciclo rodam 100% no navegador, sem chave de API.
          </p>
        </div>
      </div>
    </aside>
  );
}

function BottomNav() {
  const ativo = useAtivo();
  const { estado } = useApp();
  const vencidas = contarVencidas(estado.revisoes);
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-surface-line bg-surface/95 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5">
        {NAV.map(({ href, rotulo, icone: Icone }) => {
          const on = ativo(href);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                'focus-ring relative flex min-w-[64px] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10.5px] font-medium transition-colors',
                on ? 'text-brand-600 dark:text-brand-300' : 'text-ink-faint',
              )}
            >
              <span className="relative">
                <Icone size={19} strokeWidth={on ? 2.4 : 2} />
                {href === '/' && vencidas > 0 && (
                  <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {vencidas}
                  </span>
                )}
              </span>
              {rotulo}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function Topbar() {
  const { tema, alternar, montado } = useTema();
  const { estado } = useApp();
  const [pronto, setPronto] = useState(false);
  useEffect(() => setPronto(true), []);
  const meta = estado.config.meta_diaria_min;
  const hoje = estado.sessoes
    .filter((s) => new Date(s.finalizada_em).toDateString() === new Date().toDateString())
    .reduce((a, s) => a + s.minutos, 0);

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-surface-line bg-canvas/85 px-4 py-3 backdrop-blur-md lg:px-6">
      <div className="lg:hidden">
        <Marca />
      </div>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden items-center gap-2 rounded-full border border-surface-line bg-surface px-3 py-1.5 text-[12px] text-ink-soft sm:inline-flex">
          <span className="font-semibold tabular-nums text-ink">
            {`${String(Math.floor(hoje / 60)).padStart(2, '0')}h${String(hoje % 60).padStart(2, '0')}`}
          </span>
          / {`${String(Math.floor(meta / 60)).padStart(2, '0')}h${String(meta % 60).padStart(2, '0')}`}
        </span>
        <button
          type="button"
          onClick={alternar}
          aria-label="Alternar tema"
          className="focus-ring grid h-9 w-9 place-items-center rounded-xl border border-surface-line bg-surface text-ink-soft transition-colors hover:text-ink"
        >
          {!montado ? null : tema === 'escuro' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { pronto } = useApp();
  return (
    <div className="flex min-h-screen bg-canvas">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className={cn('mx-auto w-full max-w-[1180px] flex-1 px-4 pb-nav pt-4 sm:px-6 sm:pt-6', !pronto && 'opacity-60')}>
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

export { NAV };
