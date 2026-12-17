'use client';

import { useEffect, useRef, useState } from 'react';
import { NotebookPen, Sparkles } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Card, Esqueleto, SectionCard } from '@/components/ui';
import { NovoErroForm } from '@/components/caderno/NovoErroForm';
import { ResultadoAnalise } from '@/components/caderno/ResultadoAnalise';
import { ListaErros } from '@/components/caderno/ListaErros';
import type { RegistroErro } from '@/types';

export default function CadernoPage() {
  const { estado, pronto } = useApp();
  const [resultado, setResultado] = useState<{ erro: RegistroErro; avisos: string[] } | null>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // atalho do menu/manifest: /caderno?novo=1 abre e foca o formulário
  useEffect(() => {
    if (!pronto) return;
    const p = new URLSearchParams(window.location.search);
    if (p.get('novo') === '1') {
      window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
      const url = new URL(window.location.href);
      url.searchParams.delete('novo');
      window.history.replaceState(null, '', `${url.pathname}${url.search}`);
    }
  }, [pronto]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-[-0.03em]">
            <NotebookPen size={20} className="text-brand-500" />
            Caderno de Erros Inteligente
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Cole a questão errada. O motor local identifica a matéria e o tópico, compara sua resposta com o gabarito,
            gera flashcard e duas questões de fixação — e joga o tópico na revisão espaçada.
          </p>
        </div>
        <Badge cor="marca">
          <Sparkles size={11} />
          {estado.erros.length} erros analisados
        </Badge>
      </header>

      <div ref={formRef}>
        <SectionCard
          titulo="Registrar novo erro"
          descricao="Tudo acontece aqui: análise, flashcard, fixação e recálculo do ciclo"
        >
          <NovoErroForm onSalvo={(res) => setResultado(res)} />
        </SectionCard>
      </div>

      {!pronto ? (
        <Card className="p-5">
          <Esqueleto className="h-24" />
        </Card>
      ) : resultado ? (
        <section aria-live="polite">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-[15px] font-semibold">Resultado da análise</h2>
            <button
              type="button"
              onClick={() => setResultado(null)}
              className="focus-ring rounded-lg px-2 py-1 text-[12.5px] text-ink-soft hover:bg-surface-raised"
            >
              fechar
            </button>
          </div>
          <ResultadoAnalise erro={resultado.erro} avisos={resultado.avisos} />
        </section>
      ) : null}

      <section>
        <h2 className="mb-3 text-[15px] font-semibold">Seu caderno</h2>
        <ListaErros />
      </section>
    </div>
  );
}
