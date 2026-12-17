'use client';

import { useState } from 'react';
import { BookPlus, Plus, Trash2 } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Badge, Button, Campo, Input, MedidorAlerta, Select, Vazio } from '@/components/ui';
import { clamp } from '@/lib/utils';

export function PainelMaterias() {
  const { estado, adicionarMateria, atualizarMateria, removerMateria, recalcularCiclo } = useApp();
  const [nome, setNome] = useState('');
  const [sigla, setSigla] = useState('');
  const [peso, setPeso] = useState('4');
  const [dificuldade, setDificuldade] = useState('3');
  const [aviso, setAviso] = useState('');

  function criar() {
    if (nome.trim().length < 2) {
      setAviso('Informe o nome da matéria.');
      return;
    }
    if (estado.materias.some((m) => m.nome.toLowerCase() === nome.trim().toLowerCase())) {
      setAviso('Essa matéria já está cadastrada.');
      return;
    }
    adicionarMateria({ nome, sigla, peso: Number(peso), dificuldade: Number(dificuldade) });
    setNome('');
    setSigla('');
    setAviso('');
    recalcularCiclo();
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        {estado.materias.length === 0 && (
          <Vazio icone={<BookPlus size={20} />} titulo="Nenhuma matéria cadastrada" descricao="Adicione as disciplinas do seu edital para montar o ciclo." />
        )}
        {estado.materias.map((m) => (
          <div key={m.id} className="card-quiet flex flex-wrap items-center gap-3 px-3.5 py-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[11px] font-bold text-white" style={{ background: m.cor }}>
              {m.sigla}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-medium">{m.nome}</p>
              <div className="mt-1">
                <MedidorAlerta nivel={m.nivel_alerta} max={estado.config.alerta_max} compacto rotulo={m.nome} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-center">
                <span className="label block">peso</span>
                <Select
                  value={String(m.peso)}
                  onChange={(e) => {
                    atualizarMateria(m.id, { peso: clamp(Number(e.target.value), 1, 5) });
                    recalcularCiclo();
                  }}
                  className="h-8 w-[62px] px-2 py-1 text-[12px]"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="text-center">
                <span className="label block">dific.</span>
                <Select
                  value={String(m.dificuldade)}
                  onChange={(e) => {
                    atualizarMateria(m.id, { dificuldade: clamp(Number(e.target.value), 1, 5) });
                    recalcularCiclo();
                  }}
                  className="h-8 w-[62px] px-2 py-1 text-[12px]"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </label>
              <button
                type="button"
                aria-label={`Remover ${m.nome}`}
                onClick={() => {
                  if (window.confirm(`Remover ${m.nome}? Os erros e revisões ligados a ela também saem.`)) removerMateria(m.id);
                }}
                className="focus-ring mt-4 grid h-8 w-8 place-items-center rounded-lg text-ink-faint transition-colors hover:bg-rose-500/10 hover:text-rose-500"
              >
                <Trash2 size={15} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-dashed border-surface-line p-3.5">
        <p className="label mb-2.5">Nova matéria</p>
        <div className="grid gap-2.5 sm:grid-cols-[1.6fr_0.6fr_0.7fr_0.7fr_auto] sm:items-end">
          <Campo rotulo="Nome">
            <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Direito Penal" />
          </Campo>
          <Campo rotulo="Sigla">
            <Input value={sigla} onChange={(e) => setSigla(e.target.value)} placeholder="DP" maxLength={4} />
          </Campo>
          <Campo rotulo="Peso">
            <Select value={peso} onChange={(e) => setPeso(e.target.value)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo rotulo="Dificuldade">
            <Select value={dificuldade} onChange={(e) => setDificuldade(e.target.value)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </Campo>
          <Button onClick={criar} className="h-10">
            <Plus size={16} />
            Adicionar
          </Button>
        </div>
        {aviso && <p className="mt-2 text-[12px] text-rose-500">{aviso}</p>}
        <p className="mt-2 text-[11.5px] text-ink-faint">
          Matéria nova entra com alerta 2 e já é considerada no próximo recálculo.{' '}
          <Badge cor="neutra">1-5 peso</Badge> <Badge cor="neutra">1-5 dificuldade</Badge>
        </p>
      </div>
    </div>
  );
}
