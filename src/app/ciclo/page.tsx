'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, Info, RefreshCcw, Timer } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Campo, Card, Input, SectionCard, Select } from '@/components/ui';
import { PainelMaterias } from '@/components/ciclo/PainelMaterias';
import { FilaBlocos, FluxoHorizontal } from '@/components/ciclo/FilaBlocos';
import { formatarMinutos } from '@/lib/utils';
import { calcularScore, revisoesPendentes } from '@/services/scheduler';

export default function CicloPage() {
  const { estado, atualizarConfig, recalcularCiclo } = useApp();
  const cfg = estado.config;
  const [linhas, setLinhas] = useState<string[]>([]);
  const vencidas = revisoesPendentes(estado.revisoes);

  // diff vindo do Analisador de Edital: quem importa é levado para cá já com o resumo
  useEffect(() => {
    const bruto = window.sessionStorage.getItem('focoedital:import-avisos');
    if (!bruto) return;
    window.sessionStorage.removeItem('focoedital:import-avisos');
    try {
      const dado = JSON.parse(bruto) as { resumo: string; linhas: string[] };
      setLinhas([dado.resumo, ...dado.linhas]);
    } catch {
      /* payload corrompido: segue sem o resumo */
    }
  }, []);

  const ranking = [...estado.materias]
    .map((m) => ({ m, ...calcularScore(m, estado.erros, vencidas) }))
    .sort((a, b) => b.score - a.score);

  function recalcular() {
    setLinhas(recalcularCiclo());
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-[-0.03em]">
            <CalendarClock size={20} className="text-brand-500" />
            Gerador de Ciclo Dinâmico
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            O algoritmo lê o nível de alerta de cada matéria, os erros dos últimos 30 dias e as revisões vencidas para
            definir a ordem e a duração dos blocos do dia.
          </p>
        </div>
        <Button onClick={recalcular} tamanho="lg">
          <RefreshCcw size={17} />
          Recalcular ciclo com base nos erros
        </Button>
      </header>

      {linhas.length > 0 && (
        <Card className="animate-fade-up border-brand-500/30 bg-brand-500/[0.05] p-4">
          <p className="label mb-2 flex items-center gap-1.5 text-brand-700 dark:text-brand-300">
            <Info size={12} />
            o que mudou neste recálculo
          </p>
          <ul className="space-y-1">
            {linhas.map((l, i) => (
              <li key={i} className="text-[12.5px] leading-snug text-ink-soft">
                • {l}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <FluxoHorizontal />

      <div className="grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <SectionCard
          titulo="Blocos de estudo de hoje"
          descricao={`${estado.ciclo?.blocos.length ?? 0} blocos · ${formatarMinutos(estado.ciclo?.total_minutos ?? 0)} de carga`}
          acao={<Badge cor="marca">{cfg.horas_por_dia}h/dia</Badge>}
        >
          <FilaBlocos />
        </SectionCard>

        <div className="space-y-5">
          <SectionCard titulo="Horas e formato dos blocos" icone={<Timer size={16} />}>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <Campo rotulo="Horas disponíveis por dia" dica="Base do cálculo da carga total.">
                <Select
                  value={String(cfg.horas_por_dia)}
                  onChange={(e) => {
                    atualizarConfig({ horas_por_dia: Number(e.target.value) });
                    recalcular();
                  }}
                >
                  {[1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8].map((h) => (
                    <option key={h} value={h}>
                      {h.toString().replace('.', ':')}h
                    </option>
                  ))}
                </Select>
              </Campo>
              <Campo rotulo="Meta diária de horas líquidas">
                <Select
                  value={String(cfg.meta_diaria_min)}
                  onChange={(e) => atualizarConfig({ meta_diaria_min: Number(e.target.value) })}
                >
                  {[60, 90, 120, 150, 180, 240, 300].map((m) => (
                    <option key={m} value={m}>
                      {formatarMinutos(m)}
                    </option>
                  ))}
                </Select>
              </Campo>
              <Campo rotulo="Duração base do bloco" dica="Blocos acima de 1,6× isso são divididos em dois.">
                <Select
                  value={String(cfg.bloco_base_min)}
                  onChange={(e) => {
                    atualizarConfig({ bloco_base_min: Number(e.target.value) });
                    recalcular();
                  }}
                >
                  {[25, 30, 40, 50, 60, 80, 90].map((m) => (
                    <option key={m} value={m}>
                      {m} min
                    </option>
                  ))}
                </Select>
              </Campo>
              <Campo rotulo="Pomodoro (foco / pausa)">
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={5}
                    max={90}
                    value={cfg.pomodoro.foco_min}
                    onChange={(e) =>
                      atualizarConfig({ pomodoro: { foco_min: Math.max(1, Number(e.target.value) || 25) } })
                    }
                    className="text-center"
                  />
                  <span className="text-ink-faint">/</span>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={cfg.pomodoro.pausa_min}
                    onChange={(e) =>
                      atualizarConfig({ pomodoro: { pausa_min: Math.max(1, Number(e.target.value) || 5) } })
                    }
                    className="text-center"
                  />
                </div>
              </Campo>
            </div>
            <div className="mt-4">
              <Campo rotulo="Nome do concurso (opcional)">
                <Input value={cfg.nome_concurso} onChange={(e) => atualizarConfig({ nome_concurso: e.target.value })} />
              </Campo>
            </div>
          </SectionCard>

          <SectionCard
            titulo="Índice usado pelo algoritmo"
            descricao="score = peso·2 + dificuldade·1,5 + alerta·3 + erros·0,6 + atraso·0,4"
          >
            <ul className="space-y-2">
              {ranking.map(({ m, score, erros_janela, atraso }) => (
                <li key={m.id} className="flex items-center gap-3">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: m.cor }} />
                  <span className="min-w-0 flex-1 truncate text-[13px]">{m.nome}</span>
                  {atraso > 0 && <Badge cor="erro">{atraso}d de atraso</Badge>}
                  {erros_janela > 0 && <Badge cor="aviso">{erros_janela} erro(s)/30d</Badge>}
                  <span className="w-12 shrink-0 text-right text-[13px] font-semibold tabular-nums">{score.toFixed(1)}</span>
                  <span className="hidden h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-surface-raised sm:block">
                    <span
                      className="block h-full rounded-full"
                      style={{ width: `${Math.min(100, (score / (ranking[0]?.score || 1)) * 100)}%`, background: m.cor }}
                    />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11.5px] leading-snug text-ink-faint">
              {vencidas.length > 0
                ? `${vencidas.length} revisão(ões) vencida(s) viram blocos próprios no topo da fila.`
                : 'Nenhuma revisão vencida: a fila é ordenada só por alerta e peso.'}
            </p>
          </SectionCard>
        </div>
      </div>

      <SectionCard titulo="Matérias do edital" descricao="Peso no edital, dificuldade percebida e nível de alerta atual">
        <PainelMaterias />
      </SectionCard>
    </div>
  );
}
