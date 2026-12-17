'use client';

import { useMemo, useState } from 'react';
import {
  BookX,
  ChevronDown,
  Layers,
  Repeat,
  Search,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  ListFilter,
} from 'lucide-react';
import type { RegistroErro } from '@/types';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Card, Input, Prosa, Select, Vazio } from '@/components/ui';
import { Flashcard } from './Flashcard';
import { QuestaoItem } from './QuestaoItem';
import { ROTULO_TIPO_ERRO } from '@/lib/constants';
import { cn, desdeQuando, normalizar } from '@/lib/utils';
import { estaVencida } from '@/services/scheduler';

type Ordenar = 'recentes' | 'antigos' | 'alerta';

export function ListaErros() {
  const { estado, materiaPorId, excluirErro, concluirRevisao, adiarRevisao } = useApp();
  const [busca, setBusca] = useState('');
  const [materia, setMateria] = useState('');
  const [tipo, setTipo] = useState('');
  const [ordenar, setOrdenar] = useState<Ordenar>('recentes');
  const [aberto, setAberto] = useState<string | null>(null);
  const [modo, setModo] = useState<'lista' | 'flashcards'>('lista');
  const [indice, setIndice] = useState(0);

  const filtrados = useMemo(() => {
    const alvo = normalizar(busca);
    let lista = estado.erros.filter((e) => {
      if (materia && e.materia_id !== materia) return false;
      if (tipo && e.analise.tipo_erro !== tipo) return false;
      if (!alvo) return true;
      return (
        normalizar(e.enunciado).includes(alvo) ||
        e.analise.topicos.some((t) => normalizar(t).includes(alvo))
      );
    });
    lista = [...lista].sort((a, b) => {
      if (ordenar === 'alerta') {
        const am = materiaPorId.get(a.materia_id)?.nivel_alerta ?? 0;
        const bm = materiaPorId.get(b.materia_id)?.nivel_alerta ?? 0;
        return bm - am || Date.parse(b.created_at) - Date.parse(a.created_at);
      }
      const d = Date.parse(b.created_at) - Date.parse(a.created_at);
      return ordenar === 'antigos' ? -d : d;
    });
    return lista;
  }, [estado.erros, busca, materia, tipo, ordenar, materiaPorId]);

  const atual = filtrados[Math.min(indice, Math.max(0, filtrados.length - 1))];

  function responderSabia(erro: RegistroErro, sabia: boolean) {
    const pendentes = estado.revisoes
      .filter((r) => r.erro_id === erro.id && !r.concluida_em)
      .sort((a, b) => Date.parse(a.due_em) - Date.parse(b.due_em));
    const vencida = pendentes.find((r) => estaVencida(r));
    // "Sabia" honra o rótulo: se nada está vencido, a revisão mais próxima conta como cumprida.
    const alvo = sabia ? vencida ?? pendentes[0] : vencida;
    if (alvo) {
      if (sabia) concluirRevisao(alvo.id);
      else adiarRevisao(alvo.id, 24);
    }
    setIndice((i) => Math.min(i + 1, filtrados.length));
  }

  return (
    <div className="space-y-4">
      <Card className="p-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por texto do enunciado ou tópico…"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Select value={materia} onChange={(e) => setMateria(e.target.value)} className="w-auto min-w-[130px]">
              <option value="">Todas as matérias</option>
              {estado.materias.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </Select>
            <Select value={tipo} onChange={(e) => setTipo(e.target.value)} className="w-auto min-w-[128px]">
              <option value="">Todo tipo de erro</option>
              {Object.entries(ROTULO_TIPO_ERRO).map(([v, r]) => (
                <option key={v} value={v}>
                  {r}
                </option>
              ))}
            </Select>
            <Select value={ordenar} onChange={(e) => setOrdenar(e.target.value as Ordenar)} className="w-auto min-w-[112px]">
              <option value="recentes">Recentes</option>
              <option value="antigos">Antigos</option>
              <option value="alerta">Por alerta</option>
            </Select>
            <Button
              variante={modo === 'flashcards' ? 'primary' : 'outline'}
              tamanho="md"
              onClick={() => {
                setModo((m) => (m === 'flashcards' ? 'lista' : 'flashcards'));
                setIndice(0);
              }}
            >
              {modo === 'flashcards' ? <ListFilter size={15} /> : <Repeat size={15} />}
              {modo === 'flashcards' ? 'Sair da revisão' : 'Revisão rápida'}
            </Button>
          </div>
        </div>
        <p className="mt-2 px-0.5 text-[11.5px] text-ink-faint">
          {filtrados.length} erro{filtrados.length === 1 ? '' : 's'} · {estado.erros.length} no caderno
        </p>
      </Card>

      {!filtrados.length ? (
        <Vazio
          icone={<BookX size={22} />}
          titulo="Nenhum erro com esses filtros"
          descricao="Ajuste a busca ou registre uma questão errada para o motor analisar."
        />
      ) : modo === 'flashcards' ? (
        <Card className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <Badge cor="marca">
              {Math.min(indice + 1, filtrados.length)} / {filtrados.length}
            </Badge>
            <span className="text-[12px] text-ink-faint">
              {materiaPorId.get(atual?.materia_id ?? '')?.nome ?? ''}
            </span>
          </div>
          {atual && (
            <>
              <Flashcard card={atual.analise.flashcard} cor={materiaPorId.get(atual.materia_id)?.cor} rotulo="revisão" />
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variante="primary" onClick={() => responderSabia(atual, true)}>
                  <ThumbsUp size={15} />
                  Sabia — conclui revisão
                </Button>
                <Button variante="outline" onClick={() => responderSabia(atual, false)}>
                  <ThumbsDown size={15} />
                  Esqueci — volta para 24h
                </Button>
              </div>
              <p className="mt-3 text-[12px] leading-snug text-ink-faint">
                {atual.analise.topicos.join(' · ') || 'sem tópico'} · registrado {desdeQuando(atual.created_at)}
              </p>
            </>
          )}
        </Card>
      ) : (
        <ul className="space-y-2.5">
          {filtrados.map((erro) => {
            const m = materiaPorId.get(erro.materia_id);
            const expandido = aberto === erro.id;
            const vencidas = estado.revisoes.filter((r) => r.erro_id === erro.id && estaVencida(r)).length;
            return (
              <li key={erro.id}>
                <Card className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setAberto(expandido ? null : erro.id)}
                    className="focus-ring w-full px-4 py-3 text-left transition-colors hover:bg-surface-raised/60"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-1 h-8 w-1.5 shrink-0 rounded-full" style={{ background: m?.cor ?? '#888' }} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[13.5px] font-semibold">{m?.nome ?? 'Matéria removida'}</span>
                          {erro.analise.topicos.slice(0, 2).map((t) => (
                            <Badge key={t} cor="neutra">
                              <Layers size={10} />
                              {t}
                            </Badge>
                          ))}
                          <Badge cor={ROTULO_TIPO_ERRO[erro.analise.tipo_erro] ? 'aviso' : 'neutra'}>
                            {ROTULO_TIPO_ERRO[erro.analise.tipo_erro] ?? erro.analise.tipo_erro}
                          </Badge>
                          {erro.status === 'dominado' && <Badge cor="ok">dominado</Badge>}
                          {vencidas > 0 && <Badge cor="erro">{vencidas} revisão(ões) vencida(s)</Badge>}
                        </div>
                        <p className={cn('mt-1.5 text-[13px] leading-snug text-ink-soft', !expandido && 'line-clamp-2')}>
                          {erro.enunciado}
                        </p>
                        <p className="mt-1.5 text-[11.5px] text-ink-faint">
                          marcou <strong className="font-semibold text-rose-500">{erro.resposta_marcada}</strong> ·
                          gabarito <strong className="font-semibold text-emerald-600">{erro.gabarito}</strong> ·{' '}
                          {desdeQuando(erro.created_at)}
                          {erro.banca ? ` · ${erro.banca}` : ''}
                        </p>
                      </div>
                      <ChevronDown
                        size={16}
                        className={cn('mt-1 shrink-0 text-ink-faint transition-transform', expandido && 'rotate-180')}
                      />
                    </div>
                  </button>

                  {expandido && (
                    <div className="animate-fade-up space-y-4 border-t border-surface-line px-4 py-4">
                      <div className="space-y-2.5">
                        {erro.analise.explicacao.map((b, i) => (
                          <Prosa key={i} texto={b} />
                        ))}
                      </div>
                      <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-3 py-2.5">
                        <p className="label mb-1 text-amber-700 dark:text-amber-300">a pegadinha</p>
                        <p className="text-[13px] leading-relaxed">{erro.analise.pegadinha}</p>
                      </div>
                      <Flashcard card={erro.analise.flashcard} cor={m?.cor} />
                      <div className="grid gap-3 lg:grid-cols-2">
                        {erro.analise.questoes.map((q) => (
                          <QuestaoItem key={q.id} erro_id={erro.id} questao={q} />
                        ))}
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <p className="text-[11.5px] text-ink-faint">
                          {erro.analise.questoes.filter((q) => q.acertou).length}/
                          {erro.analise.questoes.length} acertos de fixação · revisões feitas: {erro.revisoes_feitas}
                        </p>
                        <Button
                          variante="danger"
                          tamanho="sm"
                          onClick={() => {
                            if (window.confirm('Excluir este erro do caderno? As revisões ligadas a ele também saem.')) {
                              excluirErro(erro.id);
                              setAberto(null);
                            }
                          }}
                        >
                          <Trash2 size={14} />
                          Excluir
                        </Button>
                      </div>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

