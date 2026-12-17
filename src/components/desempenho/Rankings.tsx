'use client';

import { AlertTriangle, Gauge, Layers } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Card, MedidorAlerta } from '@/components/ui';
import { CORES_FAIXA, estatisticasPorMateria, faixaAlerta } from '@/services/stats';
import { cn, formatarDuracao } from '@/lib/utils';

function Linha({
  cor,
  titulo,
  sub,
  valor,
  barra,
  sufixo,
}: {
  cor: string;
  titulo: string;
  sub?: string;
  valor: string;
  barra: number;
  sufixo?: string;
}) {
  return (
    <li className="flex items-center gap-3">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cor }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium">{titulo}</p>
        {sub && <p className="truncate text-[11px] text-ink-faint">{sub}</p>}
      </div>
      <div className="hidden h-1.5 w-24 shrink-0 overflow-hidden rounded-full bg-surface-raised sm:block">
        <div
          className="block h-full rounded-full transition-[width] duration-500"
          style={{ width: `${Math.min(100, Math.max(3, barra))}%`, background: cor }}
        />
      </div>
      <span className="w-16 shrink-0 text-right text-[13px] font-semibold tabular-nums">
        {valor}
        {sufixo && <span className="ml-0.5 text-[11px] font-normal text-ink-faint">{sufixo}</span>}
      </span>
    </li>
  );
}

export function Rankings() {
  const { estado, materiaPorId } = useApp();
  const stats = estatisticasPorMateria(
    estado.materias,
    estado.erros,
    estado.fixacoes,
    estado.revisoes,
    estado.sessoes,
  ).filter((s) => s.erros > 0 || s.materia.nivel_alerta > 1);

  const porIndice = [...stats].sort((a, b) => b.indice_erro - a.indice_erro || b.erros - a.erros).slice(0, 6);
  const porAlerta = [...stats].sort((a, b) => b.materia.nivel_alerta - a.materia.nivel_alerta).slice(0, 6);

  const topicos = new Map<string, { qtd: number; materia_id: string }>();
  for (const e of estado.erros) {
    for (const t of e.analise.topicos) {
      const atual = topicos.get(t);
      topicos.set(t, { qtd: (atual?.qtd ?? 0) + 1, materia_id: e.materia_id });
    }
  }
  const topTopicos = [...topicos.entries()].sort((a, b) => b[1].qtd - a[1].qtd).slice(0, 6);
  const maxTopico = topTopicos[0]?.[1].qtd ?? 1;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle size={15} className="text-rose-500" />
          <h3 className="text-[15px] font-semibold">Maior índice de erro</h3>
          <Badge cor="neutra" className="ml-auto">
            erros ÷ interações
          </Badge>
        </div>
        {porIndice.length ? (
          <ul className="space-y-2.5">
            {porIndice.map((s) => (
              <Linha
                key={s.materia.id}
                cor={s.materia.cor}
                titulo={s.materia.nome}
                sub={`${s.erros} erro(s) · ${s.acertos}/${s.fixacoes} acertos de fixação · ${formatarDuracao(s.minutos_acumulados)} estudados`}
                valor={`${s.indice_erro}`}
                sufixo="%"
                barra={s.indice_erro}
              />
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-ink-faint">Registre erros para alimentar o ranking.</p>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Gauge size={15} className="text-amber-500" />
          <h3 className="text-[15px] font-semibold">Maior nível de alerta</h3>
          <Badge cor="neutra" className="ml-auto">
            +2 por erro · −1 por revisão
          </Badge>
        </div>
        <ul className="space-y-2.5">
          {porAlerta.map((s) => {
            const faixa = faixaAlerta(s.materia.nivel_alerta);
            return (
              <li key={s.materia.id} className="flex items-center gap-3">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.materia.cor }} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{s.materia.nome}</p>
                  <p className="text-[11px]" style={{ color: CORES_FAIXA[faixa] }}>
                    {faixa === 'critico' ? 'prioridade máxima' : faixa === 'alto' ? 'atenção alta' : faixa === 'medio' ? 'monitorar' : 'sob controle'}
                    {s.vencidas > 0 ? ` · ${s.vencidas} revisão(ões) vencida(s)` : ''}
                  </p>
                </div>
                <MedidorAlerta nivel={s.materia.nivel_alerta} max={estado.config.alerta_max} compacto rotulo={s.materia.nome} />
              </li>
            );
          })}
        </ul>
      </Card>

      {topTopicos.length > 0 && (
        <Card className="p-4 sm:p-5 lg:col-span-2">
          <div className="mb-3 flex items-center gap-2">
            <Layers size={15} className="text-brand-500" />
            <h3 className="text-[15px] font-semibold">Tópicos que mais derrubaram você</h3>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {topTopicos.map(([nome, info]) => {
              const m = materiaPorId.get(info.materia_id);
              return (
                <li
                  key={nome}
                  className={cn(
                    'flex items-center gap-3 rounded-xl border border-surface-line bg-surface-raised/60 px-3 py-2',
                  )}
                >
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: m?.cor ?? '#888' }} />
                  <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{nome}</span>
                  <span className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-line">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${(info.qtd / maxTopico) * 100}%`, background: m?.cor ?? '#6366f1' }}
                    />
                  </span>
                  <span className="text-[12px] font-semibold tabular-nums text-ink-soft">
                    {info.qtd}×
                  </span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
