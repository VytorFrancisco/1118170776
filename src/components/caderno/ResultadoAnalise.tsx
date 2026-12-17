'use client';

import {
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  Gauge,
  Layers,
  ListChecks,
  RefreshCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { RegistroErro } from '@/types';
import { useApp } from '@/store/AppProvider';
import { Badge, Card, MedidorAlerta, Prosa, SectionCard } from '@/components/ui';
import { Flashcard } from './Flashcard';
import { QuestaoItem } from './QuestaoItem';
import { ROTULO_TIPO_ERRO } from '@/lib/constants';
import { formatarDuracao } from '@/lib/utils';

const ROTULO_INTERVALO: Record<string, string> = { '24h': 'em 24 horas', '7d': 'em 7 dias', '30d': 'em 30 dias' };

export function ResultadoAnalise({ erro, avisos }: { erro: RegistroErro; avisos: string[] }) {
  const { estado, materiaPorId } = useApp();
  // o card é aberto com o snapshot do registro; as respostas de fixação precisam
  // vir da cópia viva do estado, senão o contador congela em 0/2.
  const aoVivo = estado.erros.find((e) => e.id === erro.id) ?? erro;
  const a = aoVivo.analise;
  const materia = materiaPorId.get(aoVivo.materia_id);
  const revisoes = estado.revisoes.filter((r) => r.erro_id === erro.id);
  const respondidas = a.questoes.filter((q) => q.respondida).length;
  const acertos = a.questoes.filter((q) => q.acertou).length;

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div
          className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5"
          style={{ background: `linear-gradient(90deg, ${materia?.cor ?? '#6366f1'}18, transparent)` }}
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
            <BrainCircuit size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-[15px] font-semibold">
              Erro registrado e analisado
              <Badge cor={a.motor === 'llm-remoto' ? 'marca' : 'ok'}>
                {a.motor === 'llm-remoto' ? <Sparkles size={11} /> : <Zap size={11} />}
                {a.motor === 'llm-remoto' ? `IA · ${a.modelo ?? 'modelo remoto'}` : 'motor local'}
              </Badge>
            </p>
            <p className="mt-0.5 text-[12.5px] text-ink-soft">
              {a.metodo_deteccao === 'heuristica' ? 'Matéria detectada automaticamente: ' : 'Matéria: '}
              <strong className="font-semibold text-ink">{a.materia_nome}</strong>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="label">confiança</p>
              <p className="flex items-center justify-end gap-1 text-[15px] font-semibold tabular-nums">
                <Gauge size={14} className="text-brand-500" />
                {a.confianca}%
              </p>
            </div>
            {materia && <MedidorAlerta nivel={materia.nivel_alerta} max={estado.config.alerta_max} rotulo={a.materia_nome} />}
          </div>
        </div>

        <div className="grid gap-px bg-surface-line sm:grid-cols-3">
          <div className="bg-surface px-4 py-3">
            <p className="label mb-1 flex items-center gap-1.5">
              <Layers size={12} /> tópico identificado
            </p>
            {a.topicos.length ? (
              <p className="text-[13.5px] font-medium leading-snug">{a.topicos.join(' · ')}</p>
            ) : (
              <p className="text-[13px] text-ink-faint">nenhum tópico do léxico casou</p>
            )}
          </div>
          <div className="bg-surface px-4 py-3">
            <p className="label mb-1 flex items-center gap-1.5">
              <CircleAlert size={12} /> natureza do erro
            </p>
            <p className="text-[13.5px] font-medium">{ROTULO_TIPO_ERRO[a.tipo_erro] ?? a.tipo_erro}</p>
          </div>
          <div className="bg-surface px-4 py-3">
            <p className="label mb-1">palavras-chave capturadas</p>
            <p className="text-[12.5px] leading-snug text-ink-soft">
              {a.palavras_chave.length ? a.palavras_chave.join(', ') : '—'}
            </p>
          </div>
        </div>

        <div className="border-t border-surface-line px-4 py-3.5 sm:px-5">
          <p className="text-[13.5px] leading-relaxed text-ink">{a.diagnostico}</p>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard titulo="Explicação estruturada" descricao="O que a questão cobrava e onde a banca te pegou">
          <div className="space-y-3">
            {a.explicacao.map((bloco, i) => (
              <Prosa key={i} texto={bloco} />
            ))}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3 py-2.5">
              <p className="label mb-1 text-amber-700 dark:text-amber-300">a pegadinha</p>
              <p className="text-[13px] leading-relaxed text-amber-900 dark:text-amber-100">{a.pegadinha}</p>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          titulo="Flashcard de memorização"
          descricao="Vire o card, responda em voz alta e repita amanhã"
        >
          <Flashcard card={a.flashcard} cor={materia?.cor} />
          <div className="mt-4">
            <p className="label mb-2 flex items-center gap-1.5">
              <ListChecks size={12} /> próximos passos
            </p>
            <ul className="space-y-1.5">
              {a.proximos_passos.map((p, i) => (
                <li key={i} className="flex items-start gap-2 text-[12.5px] leading-snug text-ink-soft">
                  <CheckCircle2 size={13} className="mt-0.5 shrink-0 text-brand-500" />
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </SectionCard>
      </div>

      <SectionCard
        titulo={`Questões de fixação (${respondidas}/${a.questoes.length} respondidas${
          respondidas ? ` · ${acertos} acerto${acertos === 1 ? '' : 's'}` : ''
        })`}
        descricao="Geradas a partir do tópico detectado — variação dinâmica de enunciado e alternativas"
        acao={
          respondidas === a.questoes.length && acertos === a.questoes.length ? (
            <Badge cor="ok">
              <RefreshCcw size={11} />
              alerta −1 · tópico dominado
            </Badge>
          ) : undefined
        }
      >
        <div className="grid gap-3 lg:grid-cols-2">
          {a.questoes.map((q) => (
            <QuestaoItem key={q.id} erro_id={erro.id} questao={q} />
          ))}
        </div>
      </SectionCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard titulo="Revisão espaçada agendada" icone={<CalendarClock size={16} />}>
          <ul className="space-y-2">
            {revisoes.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-xl bg-surface-raised px-3 py-2">
                <Badge cor={r.intervalo === '24h' ? 'erro' : r.intervalo === '7d' ? 'aviso' : 'neutra'}>
                  {r.intervalo}
                </Badge>
                <span className="flex-1 text-[13px]">{ROTULO_INTERVALO[r.intervalo] ?? r.intervalo}</span>
                <span className="text-[12px] text-ink-faint">
                  {new Date(r.due_em).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          titulo="Ciclo recalculado"
          descricao="Os blocos de hoje foram reordenados com o novo nível de alerta"
          icone={<RefreshCcw size={16} />}
        >
          {avisos.length ? (
            <ul className="space-y-1.5">
              {avisos.map((l, i) => (
                <li key={i} className="text-[12.5px] leading-snug text-ink-soft">
                  • {l}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[13px] text-ink-faint">
              Nenhum ajuste visível: a carga de {formatarDuracao(estado.ciclo?.total_minutos ?? 0)} já priorizava esta
              matéria.
            </p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
