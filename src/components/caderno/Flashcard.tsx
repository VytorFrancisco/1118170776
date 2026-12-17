'use client';

import { useState } from 'react';
import { Lightbulb, RotateCcw } from 'lucide-react';
import type { Flashcard as FlashcardTipo } from '@/types';
import { cn } from '@/lib/utils';

export function Flashcard({
  card,
  cor = '#6366f1',
  rotulo,
  alturaMin = 'min-h-[168px]',
}: {
  card: FlashcardTipo;
  cor?: string;
  rotulo?: string;
  alturaMin?: string;
}) {
  const [verso, setVerso] = useState(false);

  return (
    <button
      type="button"
      onClick={() => setVerso((v) => !v)}
      className={cn(
        'focus-ring group relative w-full overflow-hidden rounded-2xl border border-surface-line bg-surface p-4 text-left transition-all hover:shadow-pop',
        alturaMin,
      )}
      style={{ borderTopColor: cor, borderTopWidth: 3 }}
    >
      <span className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-faint">
        {verso ? <RotateCcw size={12} /> : <Lightbulb size={12} />}
        {rotulo ?? (verso ? 'resposta' : 'pergunta')} · toque para virar
      </span>

      {verso ? (
        <span className="block animate-flip-in">
          <span className="block whitespace-pre-line text-[13.5px] leading-relaxed text-ink">{card.verso}</span>
          <span className="mt-2.5 block rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[12px] leading-snug text-amber-800 dark:text-amber-200">
            💡 {card.dica}
          </span>
        </span>
      ) : (
        <span className="block animate-flip-in text-[15px] font-medium leading-snug">{card.frente}</span>
      )}
    </button>
  );
}
