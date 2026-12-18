'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Gauge,
  Import,
  ListChecks,
  Loader2,
  ScrollText,
  Sparkles,
  Timer,
} from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Campo, Card, Input, Progresso, SectionCard, TextArea } from '@/components/ui';
import { analisarEdital, chaveProgresso, EDITAL_EXEMPLO, slugTexto } from '@/services/editalParser';
import type { MateriaExtraida, ResultadoEdital } from '@/services/editalParser';
import { COR_ESTRATEGIA, DESCRICAO_ESTRATEGIA, ROTULO_ESTRATEGIA } from '@/lib/constants';
import { analisarEditalComIA } from '@/services/iaGemini';
import { recomendarCursinhos } from '@/services/cursinhosRecommender';
import type { RecomendacaoCursinho, PerfilEdital } from '@/services/cursinhosRecommender';

export default function EditalPage() {
  const { estado, pronto, salvarAnaliseEdital, marcarTopicoEstudado, importarEdital } = useApp();
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [semanas, setSemanas] = useState(8);
  const [local, setLocal] = useState<ResultadoEdital | null>(null);
  const [aviso, setAviso] = useState('');
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const [analisandoIA, setAnalisandoIA] = useState(false);
  const [usarIA, setUsarIA] = useState(true);
  const [perfilEdital, setPerfilEdital] = useState<PerfilEdital | null>(null);
  const [recomendacoes, setRecomendacoes] = useState<RecomendacaoCursinho[]>([]);

  // ao voltar para a tela, o edital já salvo reaparece sem colar nada de novo
  useEffect(() => {
    if (!pronto || !estado.edital) return;
    setTexto((t) => (t.trim() ? t : estado.edital!.texto));
    setSemanas((s) => (local ? s : estado.edital!.semanas));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pronto, estado.edital?.texto]);

  const resultado = useMemo(
    () => local ?? (estado.edital ? analisarEdital(estado.edital.texto, estado.edital.semanas) : null),
    [local, estado.edital?.texto, estado.edital?.semanas],
  );

  const progresso = estado.edital?.progresso ?? {};

  async function analisar() {
    if (texto.trim().length < 60) {
      setAviso('Cole o conteúdo programático completo — o parser precisa de pelo menos 60 caracteres.');
      return;
    }

    if (usarIA) {
      setAnalisandoIA(true);
      setAviso('');
      try {
        const { dados } = await analisarEditalComIA(texto.trim(), semanas);

        // Converter resposta da IA para o formato local
        const resultado: ResultadoEdital = {
          semanas,
          texto: texto.trim(),
          analisado_em: new Date().toISOString(),
          total_materias: dados.materias.length,
          total_topicos: dados.materias.reduce((acc, m) => acc + m.topicos.length, 0),
          topicos_por_semana: Math.ceil(dados.materias.reduce((acc, m) => acc + m.topicos.length, 0) / semanas),
          materias: dados.materias.map((m) => ({
            nome: m.nome,
            sigla: m.nome.split(' ').map((p) => p[0]).join('').toUpperCase().slice(0, 4),
            topicos: m.topicos.map((t) => ({ texto: t, chave: slugTexto(t) })),
            relevancia: m.peso_sugerido * 20,
            estrategia: m.estrategia === 'Prioridade Alta' ? 'prioridade_alta' : m.estrategia === 'Tiro Curto' ? 'tiro_curto' : 'base',
            peso: m.peso_sugerido,
            dificuldade: 3,
            dica: m.dica_estudo,
          })),
        };

        setLocal(resultado);
        salvarAnaliseEdital(resultado);

        // Salvar perfil do edital e gerar recomendações de cursinhos
        const perfil: PerfilEdital = {
          nome_concurso: dados.nome_concurso,
          area_concurso: dados.area_concurso,
          banca: dados.banca,
        };
        setPerfilEdital(perfil);
        setRecomendacoes(recomendarCursinhos(perfil));
      } catch (erro: any) {
        setAviso(erro.message || 'Erro ao analisar edital com IA.');
      } finally {
        setAnalisandoIA(false);
      }
      return;
    }

    // Fallback: parser local
    const r = analisarEdital(texto.trim(), semanas);
    if (!r.total_materias) {
      setAviso('Nenhuma matéria reconhecida. Títulos em MAIÚSCULAS ou antes de dois-pontos abrem cada bloco.');
      return;
    }
    setAviso('');
    setLocal(r);
    salvarAnaliseEdital(r);
  }

  function importar() {
    if (!resultado) return;
    const r = importarEdital(resultado);
    // o diff do recálculo aparece no Gerador de Ciclo assim que a página abrir
    window.sessionStorage.setItem(
      'focoedital:import-avisos',
      JSON.stringify({
        resumo: `${r.novas.length} matéria(s) nova(s) e ${r.atualizadas.length} atualizada(s) a partir do edital.`,
        linhas: r.avisos,
      }),
    );
    router.push('/ciclo');
  }

  const importado = !!estado.edital?.importado_em;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-[22px] font-semibold tracking-[-0.03em]">
            <ScrollText size={20} className="text-brand-500" />
            Analisador Estratégico de Edital
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-soft">
            Cole o conteúdo programático do seu concurso. O parser separa matérias e tópicos, mede a relevância
            estratégica de cada bloco e monta o Plano de Guerra até a prova — tudo no navegador.
          </p>
        </div>
        {importado && (
          <Badge cor="ok">
            <CheckCircle2 size={11} />
            edital importado no cronograma
          </Badge>
        )}
      </header>

      <SectionCard
        titulo="Conteúdo programático"
        descricao="Texto bruto do edital: títulos em maiúsculas ou antes de dois-pontos abrem cada matéria"
      >
        <div className="space-y-4">
          <Campo rotulo="Cole o conteúdo programático" obrigatorio>
            <TextArea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={10}
              spellCheck={false}
              placeholder="Ex.:&#10;LÍNGUA PORTUGUESA: crase; concordância verbal…&#10;NOÇÕES DE DIREITO ADMINISTRATIVO: atos administrativos; licitações…"
            />
          </Campo>
          <div className="grid gap-4 sm:grid-cols-[220px_1fr] sm:items-end">
            <Campo rotulo="Semanas até a prova" dica="Base do ritmo necessário.">
              <Input
                type="number"
                min={1}
                max={104}
                value={semanas}
                onChange={(e) => setSemanas(Number(e.target.value) || 1)}
                className="text-center"
              />
            </Campo>
            <div className="flex flex-wrap gap-2.5">
              <Button variante="outline" onClick={() => setTexto(EDITAL_EXEMPLO)}>
                <Sparkles size={16} />
                Carregar edital de exemplo
              </Button>
              <Button onClick={analisar} disabled={analisandoIA} tamanho="lg" className="flex-1 sm:flex-none">
                {analisandoIA ? <Loader2 size={17} className="animate-spin" /> : <Gauge size={17} />}
                {analisandoIA ? 'A IA está mapeando tópicos do edital…' : usarIA ? 'Analisar com IA' : 'Analisar localmente'}
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="usar-ia"
              checked={usarIA}
              onChange={(e) => setUsarIA(e.target.checked)}
              className="h-4 w-4 rounded border-surface-line text-brand-500 focus:ring-brand-500"
            />
            <label htmlFor="usar-ia" className="text-[12.5px] text-ink-soft">
              Usar IA do Gemini (requer chave no .env.local)
            </label>
          </div>
          {aviso && (
            <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12.5px] text-rose-600 dark:text-rose-300">
              {aviso}
            </p>
          )}
        </div>
      </SectionCard>

      {!resultado ? (
        analisandoIA ? (
          <Card className="p-8 text-center">
            <Loader2 size={32} className="mx-auto mb-3 animate-spin text-brand-500" />
            <p className="text-[13px] text-ink-soft">A IA está dissecando o conteúdo programático…</p>
            <p className="mt-1 text-[12px] text-ink-faint">Identificando matérias, extraindo tópicos e calculando estratégias</p>
          </Card>
        ) : (
          <Card className="p-5 text-[13px] leading-relaxed text-ink-soft">
            O plano aparece aqui depois da análise: resumo com o ritmo necessário, um card por matéria com a tag de
            estratégia e o checklist de tópicos para marcar o que já caiu na sua cabeça.
          </Card>
        )
      ) : (
        <>
          <PlanoDeGuerra
            resultado={resultado}
            progresso={progresso}
            abertos={abertos}
            alternar={(chave) => setAbertos((a) => ({ ...a, [chave]: !a[chave] }))}
            marcar={marcarTopicoEstudado}
            importar={importar}
            importado={importado}
          />

          {perfilEdital && recomendacoes.length > 0 && (
            <SectionCard
              titulo="Melhores Cursinhos para este Edital"
              descricao="Recomendações personalizadas baseadas no perfil do concurso"
            >
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <Badge cor="marca">
                  <Sparkles size={11} />
                  Área: {perfilEdital.area_concurso}
                </Badge>
                <Badge cor={perfilEdital.banca !== 'Não informada' ? 'ok' : 'neutra'}>
                  Banca: {perfilEdital.banca}
                </Badge>
                {perfilEdital.nome_concurso && (
                  <Badge cor="neutra">
                    <ScrollText size={11} />
                    {perfilEdital.nome_concurso}
                  </Badge>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {recomendacoes.map((rec, i) => (
                  <Card key={i} className="flex flex-col p-4">
                    <div className="mb-2">
                      <p className="text-[14px] font-semibold text-ink">{rec.nome}</p>
                      <Badge cor="marca" className="mt-1.5">
                        {rec.tag_destaque}
                      </Badge>
                    </div>
                    <p className="mb-3 flex-1 text-[12.5px] leading-relaxed text-ink-soft">{rec.motivo_ia}</p>
                    <a
                      href={rec.url_busca}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-brand-600 hover:text-brand-700 dark:text-brand-400 dark:hover:text-brand-300"
                    >
                      Acessar Material
                      <ChevronRight size={14} />
                    </a>
                  </Card>
                ))}
              </div>

              <p className="mt-4 text-[11.5px] leading-snug text-ink-faint">
                Recomendações baseadas no perfil da banca e área do edital. Links de busca genéricos — podem ser substituídos por links de afiliados.
              </p>
            </SectionCard>
          )}
        </>
      )}
    </div>
  );
}

function PlanoDeGuerra({
  resultado,
  progresso,
  abertos,
  alternar,
  marcar,
  importar,
  importado,
}: {
  resultado: ResultadoEdital;
  progresso: Record<string, boolean>;
  abertos: Record<string, boolean>;
  alternar: (chave: string) => void;
  marcar: (chave: string, estudado: boolean) => void;
  importar: () => void;
  importado: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Resumo
          icone={<ScrollText size={15} />}
          rotulo="matérias detectadas"
          valor={String(resultado.total_materias)}
        />
        <Resumo icone={<ListChecks size={15} />} rotulo="tópicos extraídos" valor={String(resultado.total_topicos)} />
        <Resumo
          icone={<CalendarDays size={15} />}
          rotulo={`ritmo em ${resultado.semanas} semana${resultado.semanas === 1 ? '' : 's'}`}
          valor={`${resultado.topicos_por_semana}/semana`}
        />
      </div>

      <div className="space-y-3">
        {resultado.materias.map((m) => (
          <CartaoMateria
            key={m.nome}
            materia={m}
            progresso={progresso}
            aberto={!!abertos[slugTexto(m.nome)]}
            alternar={() => alternar(slugTexto(m.nome))}
            marcar={marcar}
          />
        ))}
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="max-w-xl text-[12.5px] leading-relaxed text-ink-soft">
          {importado
            ? 'As matérias deste edital já estão no cronograma. Importar de novo só recalcula pesos e tópicos.'
            : 'Importar grava matérias, pesos e tópicos no seu cronograma e recalcula o ciclo do dia.'}
        </p>
        <Button tamanho="lg" onClick={importar}>
          <Import size={17} />
          Importar Matérias para o Meu Cronograma Dinâmico
        </Button>
      </Card>
    </div>
  );
}

function Resumo({ icone, rotulo, valor }: { icone: ReactNode; rotulo: string; valor: string }) {
  return (
    <Card className="px-4 py-3">
      <p className="label flex items-center gap-1.5">
        <span className="text-brand-500">{icone}</span>
        {rotulo}
      </p>
      <p className="mt-1 text-[20px] font-semibold tabular-nums tracking-[-0.02em]">{valor}</p>
    </Card>
  );
}

function CartaoMateria({
  materia,
  progresso,
  aberto,
  alternar,
  marcar,
}: {
  materia: MateriaExtraida;
  progresso: Record<string, boolean>;
  aberto: boolean;
  alternar: () => void;
  marcar: (chave: string, estudado: boolean) => void;
}) {
  const chaveBase = slugTexto(materia.nome);
  const estudados = materia.topicos.filter((t) => progresso[`${chaveBase}::${t.chave}`]).length;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start gap-3 px-4 py-3.5 sm:px-5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-raised text-[12px] font-bold">
          {materia.sigla}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[14.5px] font-semibold">
            {materia.nome}
            <Badge cor={COR_ESTRATEGIA[materia.estrategia]}>{ROTULO_ESTRATEGIA[materia.estrategia]}</Badge>
            <Badge cor="neutra">
              <Timer size={11} />
              peso {materia.peso}/5
            </Badge>
          </p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{materia.dica}</p>
          <p className="mt-1 text-[11.5px] text-ink-faint">{DESCRICAO_ESTRATEGIA[materia.estrategia]}</p>
        </div>
        <div className="w-full sm:w-40">
          <p className="label mb-1 flex items-center justify-between">
            <span>
              {estudados}/{materia.topicos.length} tópicos
            </span>
            <span className="tabular-nums">relev. {materia.relevancia}</span>
          </p>
          <Progresso valor={estudados} max={materia.topicos.length} />
        </div>
      </div>

      <button
        type="button"
        onClick={alternar}
        aria-expanded={aberto}
        className="focus-ring flex w-full items-center gap-1.5 border-t border-surface-line px-4 py-2.5 text-left text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-surface-raised hover:text-ink sm:px-5"
      >
        {aberto ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        Checklist de tópicos ({materia.topicos.length})
      </button>

      {aberto && (
        <ul className="grid gap-1 border-t border-surface-line px-4 py-3 sm:grid-cols-2 sm:px-5">
          {materia.topicos.map((t) => {
            const chave = `${chaveBase}::${t.chave}`;
            const feito = !!progresso[chave];
            return (
              <li key={t.chave}>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-[12.5px] leading-snug transition-colors hover:bg-surface-raised">
                  <input
                    type="checkbox"
                    checked={feito}
                    onChange={(e) => marcar(chave, e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-surface-line accent-brand-600"
                  />
                  <span className={feito ? 'text-ink-faint line-through' : 'text-ink-soft'}>{t.texto}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
