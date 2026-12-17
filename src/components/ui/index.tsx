'use client';

import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes, InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

/* ── Botão ─────────────────────────────────────────────────────────────── */

type Variante = 'primary' | 'ghost' | 'outline' | 'danger' | 'soft';
type Tamanho = 'sm' | 'md' | 'lg';

const VARIANTES: Record<Variante, string> = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 shadow-sm disabled:bg-brand-600/50',
  soft: 'bg-brand-500/10 text-brand-700 hover:bg-brand-500/20 dark:text-brand-200',
  ghost: 'text-ink-soft hover:bg-surface-raised hover:text-ink',
  outline: 'border border-surface-line bg-surface text-ink hover:bg-surface-raised',
  danger: 'bg-rose-600/10 text-rose-600 hover:bg-rose-600/20 dark:text-rose-300',
};

const TAMANHOS: Record<Tamanho, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[15px] gap-2 rounded-xl',
};

export function Button({
  variante = 'primary',
  tamanho = 'md',
  className,
  asLink,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; tamanho?: Tamanho; asLink?: string }) {
  const cls = cn(
    'inline-flex items-center justify-center font-medium transition-all focus-ring select-none disabled:opacity-55 disabled:pointer-events-none active:scale-[0.985]',
    VARIANTES[variante],
    TAMANHOS[tamanho],
    className,
  );
  if (asLink) {
    return (
      <Link href={asLink} className={cls}>
        {children}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} {...props}>
      {children}
    </button>
  );
}

/* ── Superfícies ───────────────────────────────────────────────────────── */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('card', className)}>{children}</div>;
}

export function SectionCard({
  titulo,
  descricao,
  acao,
  icone,
  className,
  corpoClassName,
  children,
}: {
  titulo?: string;
  descricao?: string;
  acao?: ReactNode;
  icone?: ReactNode;
  className?: string;
  corpoClassName?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      {(titulo || acao) && (
        <header className="flex items-start gap-3 border-b border-surface-line px-4 py-3 sm:px-5">
          {icone && <span className="mt-0.5 text-brand-500">{icone}</span>}
          <div className="min-w-0 flex-1">
            {titulo && <h2 className="truncate text-[15px] font-semibold tracking-[-0.01em]">{titulo}</h2>}
            {descricao && <p className="mt-0.5 text-xs text-ink-soft">{descricao}</p>}
          </div>
          {acao && <div className="shrink-0">{acao}</div>}
        </header>
      )}
      <div className={cn('p-4 sm:p-5', corpoClassName)}>{children}</div>
    </Card>
  );
}

/* ── Badge / níveis ────────────────────────────────────────────────────── */

export function Badge({
  children,
  cor = 'neutra',
  className,
}: {
  children: ReactNode;
  cor?: 'neutra' | 'marca' | 'ok' | 'aviso' | 'erro' | 'info';
  className?: string;
}) {
  const cores = {
    neutra: 'bg-surface-raised text-ink-soft border-surface-line',
    marca: 'bg-brand-500/10 text-brand-700 border-brand-500/20 dark:text-brand-200',
    ok: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300',
    aviso: 'bg-amber-500/12 text-amber-700 border-amber-500/25 dark:text-amber-300',
    erro: 'bg-rose-500/10 text-rose-700 border-rose-500/25 dark:text-rose-300',
    info: 'bg-sky-500/10 text-sky-700 border-sky-500/25 dark:text-sky-300',
  } as const;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-[2px] text-[11px] font-medium leading-tight',
        cores[cor],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Barra segmentada do nivel_alerta (1-10) — usado em toda a aplicação. */
export function MedidorAlerta({
  nivel,
  max = 10,
  compacto,
  rotulo = 'alerta',
}: {
  nivel: number;
  max?: number;
  compacto?: boolean;
  rotulo?: string;
}) {
  const cor = nivel <= 3 ? 'bg-emerald-500' : nivel <= 6 ? 'bg-amber-500' : nivel <= 8 ? 'bg-rose-400' : 'bg-rose-600';
  return (
    <div className="flex items-center gap-2" title={`${rotulo}: ${nivel}/${max}`}>
      <div className="flex gap-[3px]">
        {Array.from({ length: max }).map((_, i) => (
          <span
            key={i}
            className={cn(
              'rounded-full transition-colors',
              compacto ? 'h-1.5 w-1.5' : 'h-2 w-2',
              i < nivel ? cor : 'bg-surface-line',
            )}
          />
        ))}
      </div>
      <span className={cn('text-[11px] font-semibold tabular-nums', compacto ? 'text-ink-soft' : 'text-ink')}>
        {nivel}/{max}
      </span>
    </div>
  );
}

export function Progresso({ valor, max, cor = 'bg-brand-600' }: { valor: number; max: number; cor?: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((valor / max) * 100)) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-raised">
      <div className={cn('h-full rounded-full transition-[width] duration-500', cor)} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ── Formulário ────────────────────────────────────────────────────────── */

export function Campo({
  rotulo,
  dica,
  obrigatorio,
  children,
  className,
  grupo,
}: {
  rotulo: string;
  dica?: ReactNode;
  obrigatorio?: boolean;
  children: ReactNode;
  className?: string;
  grupo?: boolean;
}) {
  // `grupo` troca o <label> por um fieldset-sem-borda: campos com botões filhos
  // herdariam o texto do rótulo como nome acessível do primeiro botão.
  const Envoltorio = grupo ? 'div' : 'label';
  return (
    <Envoltorio
      className={cn('block', className)}
      {...(grupo ? { role: 'group' as const, 'aria-label': rotulo } : {})}
    >
      <span className="label mb-1.5 block">
        {rotulo}
        {obrigatorio && <span className="ml-1 text-rose-500">*</span>}
      </span>
      {children}
      {dica && <span className="mt-1.5 block text-[11.5px] leading-snug text-ink-faint">{dica}</span>}
    </Envoltorio>
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('campo', className)} {...props} />;
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('campo', className)} {...props} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn('campo appearance-none pr-8 cursor-pointer', className)} {...props}>
      {children}
    </select>
  );
}

/** Grupo de opções em pílula (usado para alternativa marcada / gabarito). */
export function PilhasOpcao({
  opcoes,
  valor,
  onChange,
  correta,
}: {
  opcoes: { valor: string; rotulo: string }[];
  valor: string;
  onChange: (v: string) => void;
  correta?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {opcoes.map((o) => {
        const ativo = o.valor === valor;
        const revelou = !!correta && (o.valor === correta || ativo);
        return (
          <button
            key={o.valor}
            type="button"
            aria-label={o.rotulo}
            aria-pressed={ativo}
            onClick={() => onChange(o.valor)}
            className={cn(
              'h-9 min-w-9 rounded-lg border px-3 text-[13px] font-medium transition-all focus-ring',
              ativo
                ? revealedIsWrong(ativo, o.valor, correta)
                  ? 'border-rose-500/40 bg-rose-500/12 text-rose-600 dark:text-rose-300'
                  : 'border-brand-500/40 bg-brand-500/12 text-brand-700 dark:text-brand-200'
                : 'border-surface-line bg-surface text-ink-soft hover:bg-surface-raised',
              revelou && !ativo && o.valor === correta && 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
            )}
          >
            {o.rotulo}
          </button>
        );
      })}
    </div>
  );
}

function revealedIsWrong(ativo: boolean, valor: string, correta?: string) {
  return !!correta && correta !== valor && ativo;
}

/* ── Diversos ──────────────────────────────────────────────────────────── */

export function Vazio({ titulo, descricao, acao, icone }: { titulo: string; descricao?: string; acao?: ReactNode; icone?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-surface-line px-6 py-10 text-center">
      {icone && <span className="text-ink-faint">{icone}</span>}
      <p className="text-sm font-medium">{titulo}</p>
      {descricao && <p className="max-w-sm text-[13px] leading-relaxed text-ink-soft">{descricao}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}

export function Esqueleto({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-surface-raised', className)} />;
}

/** Renderiza o texto estruturado do analisador (**negrito** + quebras). */
export function Prosa({ texto, className }: { texto: string; className?: string }) {
  const paragrafos = texto.split(/\n+/).filter(Boolean);
  return (
    <div className={cn('prosa-erro', className)}>
      {paragrafos.map((p, i) => (
        <p key={i}>{renderInline(p)}</p>
      ))}
    </div>
  );
}

function renderInline(texto: string): ReactNode[] {
  const partes = texto.split(/\*\*(.+?)\*\*/g);
  return partes.map((parte, i) =>
    i % 2 === 1 ? <strong key={i}>{parte}</strong> : <span key={i}>{parte}</span>,
  );
}

export function Modal({
  aberto,
  onFechar,
  titulo,
  children,
  largura = 'max-w-lg',
}: {
  aberto: boolean;
  onFechar: () => void;
  titulo: string;
  children: ReactNode;
  largura?: string;
}) {
  if (!aberto) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <button
        type="button"
        aria-label="Fechar"
        onClick={onFechar}
        className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
      />
      <div className={cn('card relative w-full animate-fade-up rounded-b-none p-5 sm:rounded-2xl', largura)}>
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-[15px] font-semibold">{titulo}</h3>
          <button type="button" onClick={onFechar} className="focus-ring rounded-lg p-1.5 text-ink-faint hover:bg-surface-raised hover:text-ink">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Alternador({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      aria-label={rotulo}
      onClick={() => onChange(!ligado)}
      className={cn('focus-ring relative h-6 w-11 shrink-0 rounded-full transition-colors', ligado ? 'bg-brand-600' : 'bg-surface-line')}
    >
      <span
        className={cn(
          'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
          ligado ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}
