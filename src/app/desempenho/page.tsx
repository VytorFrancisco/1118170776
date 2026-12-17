'use client';

import { useState } from 'react';
import { BarChart3, Database, Download, RotateCcw, Upload } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Card, SectionCard } from '@/components/ui';
import { GraficoHoras } from '@/components/desempenho/GraficoHoras';
import { Rankings } from '@/components/desempenho/Rankings';
import { errosNaSemana, resumoHoje, serie7Dias } from '@/services/stats';
import { formatarDuracao } from '@/lib/utils';

export default function DesempenhoPage() {
  const { estado, resetarDemo, exportarBackup, importarBackup } = useApp();
  const [msg, setMsg] = useState('');
  const hoje = resumoHoje(estado.sessoes, estado.config.meta_diaria_min);
  const serie = serie7Dias(estado.sessoes, estado.config.meta_diaria_min);
  const diasComEstudo = serie.filter((d) => d.minutos > 0).length;
  const melhor = serie.reduce((a, d) => (d.minutos > a.minutos ? d : a), serie[0]!);

  async function baixar() {
    const json = await exportarBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focoedital-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg('Backup exportado. Esse mesmo formato serve para importar no Supabase depois.');
  }

  async function ler(arquivo: File | undefined) {
    if (!arquivo) return;
    try {
      await importarBackup(await arquivo.text());
      setMsg('Backup restaurado.');
    } catch (e) {
      setMsg(`Falha ao importar: ${(e as Error).message}`);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-[-0.03em]">
          <BarChart3 size={20} className="text-brand-500" />
          Termômetro de Desempenho
        </h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
          Onde o tempo está sendo investido e quais matérias estão pedindo socorro.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <p className="label">Constância</p>
          <p className="mt-2 text-[24px] font-semibold leading-none tabular-nums">
            {diasComEstudo}
            <span className="text-[13px] font-medium text-ink-faint">/7 dias</span>
          </p>
          <p className="mt-1.5 text-[12px] text-ink-soft">
            melhor dia: {formatarDuracao(melhor?.minutos ?? 0)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="label">Hoje</p>
          <p className="mt-2 text-[24px] font-semibold leading-none tabular-nums">{formatarDuracao(hoje.minutos)}</p>
          <p className="mt-1.5 text-[12px] text-ink-soft">
            {hoje.restante > 0 ? `faltam ${formatarDuracao(hoje.restante)} para a meta` : 'meta batida hoje'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="label">Erros na semana</p>
          <p className="mt-2 text-[24px] font-semibold leading-none tabular-nums">{errosNaSemana(estado.erros)}</p>
          <p className="mt-1.5 text-[12px] text-ink-soft">{estado.erros.length} no caderno inteiro</p>
        </Card>
      </div>

      <GraficoHoras />
      <Rankings />

      <SectionCard
        titulo="Dados locais"
        descricao="Tudo está no seu navegador. Exporte antes de limpar o histórico."
        icone={<Database size={16} />}
        acao={<Badge cor="neutra">LocalStorage</Badge>}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Button variante="outline" tamanho="sm" onClick={baixar}>
            <Download size={14} />
            Exportar backup
          </Button>
          <label className="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-surface-line bg-surface px-3 text-[13px] font-medium transition-colors hover:bg-surface-raised focus-within:ring-2 focus-within:ring-brand-400/70">
            <Upload size={14} />
            Importar
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(e) => void ler(e.target.files?.[0])}
            />
          </label>
          <Button
            variante="danger"
            tamanho="sm"
            onClick={() => {
              if (window.confirm('Isto apaga seus dados e recria o cenário de demonstração. Continuar?')) {
                resetarDemo();
                setMsg('Dados restaurados para o cenário inicial.');
              }
            }}
          >
            <RotateCcw size={14} />
            Restaurar demo
          </Button>
        </div>
        {msg && <p className="mt-3 text-[12.5px] text-ink-soft">{msg}</p>}
        <p className="mt-3 text-[11.5px] leading-snug text-ink-faint">
          A camada de persistência é um driver único (<code className="rounded bg-surface-raised px-1">services/storage.ts</code>
          ): trocar LocalStorage por Supabase exige implementar <code className="rounded bg-surface-raised px-1">ler/escrever</code>{' '}
          e trocar uma linha — telas e serviços permanecem iguais.
        </p>
      </SectionCard>
    </div>
  );
}
