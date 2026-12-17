'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { cn, clamp, formatarRelogio } from '@/lib/utils';
import { Button } from '@/components/ui';

const CHAVE = 'focoedital:pomodoro:v1';

interface Snapshot {
  fase: 'foco' | 'pausa';
  restante: number;
  rodando: boolean;
  fim: number | null;
  foco_acumulado_seg: number;
  ciclos: number;
  bloco_id: string | null;
}

function beep(agudo: boolean) {
  try {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = agudo ? 880 : 520;
    ganho.gain.setValueAtTime(0.0001, ctx.currentTime);
    ganho.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
    ganho.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
    osc.connect(ganho).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.52);
    osc.onended = () => void ctx.close();
  } catch {
    /* silêncio é aceitável */
  }
  if (navigator.vibrate) navigator.vibrate(agudo ? [90, 60, 90] : 120);
}

export function PomodoroTimer() {
  const { estado, bloco_atual, concluirBloco } = useApp();
  const pom = estado.config.pomodoro;
  const totalFoco = pom.foco_min * 60;
  const totalPausa = pom.pausa_min * 60;

  const [snap, setSnap] = useState<Snapshot | null>(null);
  const ref = useRef<Snapshot | null>(null);
  ref.current = snap;

  // restaura o estado para que o timer sobreviva à navegação entre abas do app
  useEffect(() => {
    let salvo: Snapshot | null = null;
    try {
      const raw = localStorage.getItem(CHAVE);
      if (raw) salvo = JSON.parse(raw) as Snapshot;
    } catch {
      salvo = null;
    }
    const alvo = bloco_atual?.id ?? null;
    if (!salvo || salvo.bloco_id !== alvo) {
      setSnap({
        fase: 'foco',
        restante: totalFoco,
        rodando: false,
        fim: null,
        foco_acumulado_seg: 0,
        ciclos: 0,
        bloco_id: alvo,
      });
    } else {
      setSnap(salvo);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloco_atual?.id]);

  useEffect(() => {
    if (snap) localStorage.setItem(CHAVE, JSON.stringify(snap));
  }, [snap]);

  const avancarFase = useCallback(() => {
    const atual = ref.current;
    if (!atual) return;
    if (atual.fase === 'foco') {
      // foco terminado: soma o tempo real ao histórico e avança para a próxima matéria
      const minutos = Math.max(1, Math.round(atual.foco_acumulado_seg / 60));
      if (atual.bloco_id) concluirBloco(atual.bloco_id, minutos);
      const ciclos = atual.ciclos + 1;
      const longa = ciclos % (pom.a_cada || 4) === 0;
      const pausa = (longa ? pom.pausa_longa_min : pom.pausa_min) * 60;
      setSnap({ ...atual, fase: 'pausa', restante: pausa, rodando: false, fim: null, ciclos, foco_acumulado_seg: 0 });
      beep(true);
    } else {
      setSnap({ ...atual, fase: 'foco', restante: totalFoco, rodando: false, fim: null, foco_acumulado_seg: 0 });
      beep(false);
    }
  }, [concluirBloco, pom, totalFoco]);

  // relógio
  useEffect(() => {
    if (!snap?.rodando) return;
    const t = window.setInterval(() => {
      const atual = ref.current;
      if (!atual || !atual.rodando || !atual.fim) return;
      const restante = Math.max(0, Math.ceil((atual.fim - Date.now()) / 1000));
      const ganho = restante < atual.restante ? atual.restante - restante : 0;
      const acumulado = atual.fase === 'foco' ? atual.foco_acumulado_seg + ganho : atual.foco_acumulado_seg;
      if (restante <= 0) {
        avancarFase();
        return;
      }
      setSnap({ ...atual, restante, foco_acumulado_seg: acumulado });
    }, 500);
    return () => window.clearInterval(t);
  }, [snap?.rodando, snap?.fase, avancarFase]);

  if (!snap) return null;

  const total = snap.fase === 'foco' ? totalFoco : totalPausa;
  const progresso = clamp(1 - snap.restante / total, 0, 1);
  const Raio = 52;
  const circ = 2 * Math.PI * Raio;

  const iniciar = () =>
    setSnap((s) => (s ? { ...s, rodando: true, fim: Date.now() + s.restante * 1000 } : s));
  const pausar = () => setSnap((s) => (s ? { ...s, rodando: false, fim: null } : s));
  const reiniciar = () =>
    setSnap((s) =>
      s
        ? {
            ...s,
            restante: s.fase === 'foco' ? totalFoco : totalPausa,
            rodando: false,
            fim: null,
            foco_acumulado_seg: s.fase === 'foco' ? 0 : s.foco_acumulado_seg,
          }
        : s,
    );

  const encerrarAgora = () => {
    const minutos = snap.fase === 'foco' ? Math.max(1, Math.round(snap.foco_acumulado_seg / 60)) : 0;
    if (snap.bloco_id) concluirBloco(snap.bloco_id, minutos || Math.round(totalFoco / 60));
    setSnap({
      fase: 'foco',
      restante: totalFoco,
      rodando: false,
      fim: null,
      foco_acumulado_seg: 0,
      ciclos: snap.ciclos,
      bloco_id: null,
    });
  };

  const cor = snap.fase === 'foco' ? 'stroke-brand-500' : 'stroke-emerald-500';

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="relative grid h-[132px] w-[132px] shrink-0 place-items-center">
        {snap.rodando && (
          <span className="absolute inset-1 animate-pulse-ring rounded-full bg-brand-500/15" aria-hidden />
        )}
        <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx="60" cy="60" r={Raio} className="stroke-surface-line" strokeWidth="9" fill="none" />
          <circle
            cx="60"
            cy="60"
            r={Raio}
            className={cn('transition-[stroke-dashoffset] duration-500', cor)}
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - progresso)}
          />
        </svg>
        <div className="relative text-center">
          <div className="font-mono text-[27px] font-semibold leading-none tracking-tight tabular-nums">
            {formatarRelogio(snap.restante)}
          </div>
          <div
            className={cn(
              'mt-1 text-[11px] font-semibold uppercase tracking-[0.08em]',
              snap.fase === 'foco' ? 'text-brand-600 dark:text-brand-300' : 'text-emerald-600 dark:text-emerald-400',
            )}
          >
            {snap.fase === 'foco' ? 'foco' : 'pausa'}
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col gap-3 sm:w-auto">
        <div className="flex items-center gap-2">
          <Button onClick={snap.rodando ? pausar : iniciar} className="min-w-[128px]" tamanho="md">
            {snap.rodando ? <Pause size={16} /> : <Play size={16} />}
            {snap.rodando ? 'Pausar' : 'Iniciar'}
          </Button>
          <Button variante="outline" tamanho="md" onClick={reiniciar} aria-label="Reiniciar fase">
            <RotateCcw size={16} />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <Button variante="soft" tamanho="sm" onClick={encerrarAgora}>
            <Check size={15} strokeWidth={2.6} />
            Concluir bloco
          </Button>
          <Button variante="ghost" tamanho="sm" onClick={avancarFase}>
            <SkipForward size={15} />
            {snap.fase === 'foco' ? 'Só pausa' : 'Pular pausa'}
          </Button>
        </div>
        <p className="text-[11.5px] leading-snug text-ink-faint">
          {snap.fase === 'foco'
            ? `${Math.round(snap.foco_acumulado_seg / 60)}min contados neste bloco · ${snap.ciclos} ciclo${snap.ciclos === 1 ? '' : 's'} hoje`
            : 'Respire. A próxima matéria do ciclo já está selecionada.'}
        </p>
      </div>
    </div>
  );
}
