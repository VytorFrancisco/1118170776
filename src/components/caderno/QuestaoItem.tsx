'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import type { Alternativa, QuestaoFixacao } from '@/types';
import { useApp } from '@/store/AppProvider';
import { Badge, Prosa } from '@/components/ui';
import { cn } from '@/lib/utils';

const ROTULO: Record<string, string> = { CERTO: 'Certo', ERRADO: 'Errado' };

export function QuestaoItem({ erro_id, questao }: { erro_id: string; questao: QuestaoFixacao }) {
  const { responderFixacao } = useApp();
  const respondida = questao.respondida;

  function escolher(chave: Alternativa) {
    if (respondida) return;
    responderFixacao(erro_id, questao.id, chave);
  }

  return (
    <div className="card-quiet p-3.5">
      <div className="mb-2 flex items-center gap-2">
        <Badge cor="info">
          {questao.template_id.startsWith('gen-') ? 'questão gerada' : 'do banco'} · {questao.formato === 'multipla' ? 'A-E' : 'C/E'}
        </Badge>
        {questao.topicos.length > 0 && <span className="text-[11px] text-ink-faint">{questao.topicos.join(', ')}</span>}
      </div>

      <p className="whitespace-pre-line text-[13.5px] leading-relaxed">{questao.enunciado}</p>

      <ul className="mt-3 space-y-1.5">
        {questao.opcoes.map((op) => {
          const escolhida = questao.resposta === op.chave;
          const correta = op.chave === questao.correta;
          return (
            <li key={op.chave}>
              <button
                type="button"
                disabled={respondida}
                onClick={() => escolher(op.chave)}
                className={cn(
                  'focus-ring flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-[13px] transition-all',
                  !respondida && 'border-surface-line bg-surface hover:border-brand-500/40 hover:bg-brand-500/[0.04]',
                  respondida && correta && 'border-emerald-500/45 bg-emerald-500/10',
                  respondida && escolhida && !correta && 'border-rose-500/45 bg-rose-500/10',
                  respondida && !correta && !escolhida && 'border-surface-line bg-surface opacity-60',
                )}
              >
                <span
                  className={cn(
                    'grid h-5 w-5 shrink-0 place-items-center rounded-md text-[11px] font-bold',
                    respondida && correta
                      ? 'bg-emerald-500 text-white'
                      : respondida && escolhida
                        ? 'bg-rose-500 text-white'
                        : 'bg-surface-raised text-ink-soft',
                  )}
                >
                  {ROTULO[op.chave] ? op.chave === 'CERTO' ? 'C' : 'E' : op.chave}
                </span>
                <span className="min-w-0 flex-1 leading-snug">{op.texto}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {respondida && (
        <div
          className={cn(
            'mt-3 animate-fade-up rounded-xl border px-3 py-2.5',
            questao.acertou ? 'border-emerald-500/30 bg-emerald-500/[0.07]' : 'border-amber-500/30 bg-amber-500/[0.07]',
          )}
        >
          <p
            className={cn(
              'mb-1 flex items-center gap-1.5 text-[12.5px] font-semibold',
              questao.acertou ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300',
            )}
          >
            {questao.acertou ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
            {questao.acertou ? 'Acertou — o tópico está fixando.' : 'Ainda não. Leia a justificativa abaixo.'}
          </p>
          <Prosa texto={questao.explicacao} />
        </div>
      )}

      {!respondida && (
        <p className="mt-2 text-[11.5px] text-ink-faint">
          Responda sem consultar. Errou de novo? O tópico volta para a fila de 24h.
        </p>
      )}
    </div>
  );
}
