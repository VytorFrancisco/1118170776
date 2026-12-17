'use client';

import { useEffect, useMemo, useState } from 'react';
import { Loader2, ScanSearch, Sparkles, Wand2 } from 'lucide-react';
import { useApp } from '@/store/AppProvider';
import { Alternador, Badge, Button, Campo, PilhasOpcao, Select, TextArea } from '@/components/ui';
import { previsualizar } from '@/services/analyzer';
import { cn } from '@/lib/utils';
import type { Alternativa, FormatoQuestao, NovoErroInput, RegistroErro } from '@/types';

const LETRAS: Alternativa[] = ['A', 'B', 'C', 'D', 'E'];
const OPCAO_LETRAS = LETRAS.map((l) => ({ valor: l, rotulo: l }));
const OPCAO_CE = [
  { valor: 'CERTO', rotulo: 'Certo' },
  { valor: 'ERRADO', rotulo: 'Errado' },
];

const EXEMPLO =
  '(CESPE) Julgue o item: Considerando a regência verbal, está correta a construção "O novo procedimento implica em sanções", pois o verbo implicar, no sentido de acarretar, exige a preposição em.';

export function NovoErroForm({
  onSalvo,
  compacto,
}: {
  onSalvo: (resultado: { erro: RegistroErro; avisos: string[] }) => void;
  compacto?: boolean;
}) {
  const { materias, registrarErro, analisando, motorIA } = useApp();
  const [enunciado, setEnunciado] = useState('');
  // A IA aparece quando a rota /api/analise tem chave; a escolha do aluno vence
  // o padrão (ligado quando há IA) assim que ele mexe no botão.
  const [ligaIA, setLigaIA] = useState<boolean | null>(null);
  const [notaMotor, setNotaMotor] = useState('');
  const [formato, setFormato] = useState<FormatoQuestao>('certo_errado');
  const [marcada, setMarcada] = useState<Alternativa>('CERTO');
  const [gabarito, setGabarito] = useState<Alternativa>('ERRADO');
  const [materia_id, setMateriaId] = useState<string>('');
  const [banca, setBanca] = useState('');
  const [erro, setErro] = useState<string>('');

  const opcoes = formato === 'multipla' ? OPCAO_LETRAS : OPCAO_CE;

  useEffect(() => {
    if (formato === 'multipla') {
      setMarcada((m) => (LETRAS.includes(m) ? m : 'A'));
      setGabarito((g) => (LETRAS.includes(g) ? g : 'C'));
    } else {
      setMarcada((m) => (m === 'CERTO' || m === 'ERRADO' ? m : 'CERTO'));
      setGabarito((g) => (g === 'CERTO' || g === 'ERRADO' ? g : 'ERRADO'));
    }
  }, [formato]);

  const preview = useMemo(() => previsualizar(enunciado, materias), [enunciado, materias]);
  const mesmoValor = marcada === gabarito;
  const iaPronta = !!motorIA?.ativo;
  const usarIA = ligaIA ?? iaPronta;

  async function salvar() {
    setErro('');
    setNotaMotor('');
    if (enunciado.trim().length < 25) {
      setErro('Cole o enunciado completo — o motor precisa do texto da questão para identificar o tópico.');
      return;
    }
    if (mesmoValor) {
      setErro('A alternativa marcada e o gabarito são iguais. Registre o erro real ou ajuste os campos.');
      return;
    }
    const input: NovoErroInput = {
      enunciado: enunciado.trim(),
      formato,
      resposta_marcada: marcada,
      gabarito,
      materia_id: materia_id || null,
      banca: banca.trim(),
    };
    const res = await registrarErro(input, { viaIA: usarIA });
    if (res) {
      if (usarIA && res.fonte !== 'llm') {
        setNotaMotor(res.nota ?? 'A IA não respondeu; a análise veio do motor heurístico local.');
      }
      setEnunciado('');
      setBanca('');
      setMateriaId('');
      onSalvo({ erro: res.erro, avisos: res.aviso });
    }
  }

  return (
    <div className="space-y-4">
      <Campo
        rotulo="Enunciado da questão"
        obrigatorio
        dica={
          <span className="flex flex-wrap items-center gap-1.5">
            Cole o texto completo — a banca identifica o tópico pelas palavras do enunciado.
            <button
              type="button"
              onClick={() => {
                setEnunciado(EXEMPLO);
                setFormato('certo_errado');
                setMarcada('CERTO');
                setGabarito('ERRADO');
              }}
              className="focus-ring rounded px-1 font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-300"
            >
              usar exemplo
            </button>
          </span>
        }
      >
        <TextArea
          value={enunciado}
          onChange={(e) => setEnunciado(e.target.value)}
          placeholder="Ex.: (CESPE) A respeito dos atos administrativos, assinale a opção correta…"
          spellCheck={false}
        />
      </Campo>

      {/* leitura ao vivo do motor heurístico */}
      <div
        className={cn(
          'rounded-xl border px-3 py-2.5 text-[12px] transition-colors',
          preview.materia || preview.topicos.length
            ? 'border-brand-500/25 bg-brand-500/[0.05]'
            : 'border-dashed border-surface-line bg-surface-raised/60',
        )}
      >
        <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-ink-soft">
          <ScanSearch size={13} className="text-brand-500" />
          Leitura do enunciado
        </p>
        {enunciado.trim().length < 3 ? (
          <p className="text-ink-faint">Comece a colar o texto: matéria e tópicos aparecem aqui em tempo real.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {preview.materia ? (
              <Badge cor="marca">
                <Sparkles size={11} />
                {preview.materia.nome}
              </Badge>
            ) : (
              <Badge cor="aviso">matéria não reconhecida</Badge>
            )}
            {preview.topicos.map((t) => (
              <Badge key={t}>{t}</Badge>
            ))}
            {!preview.topicos.length && <span className="text-ink-faint">nenhum tópico do léxico casou</span>}
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Formato da questão">
          <Select value={formato} onChange={(e) => setFormato(e.target.value as FormatoQuestao)}>
            <option value="certo_errado">Certo / Errado (CESPE)</option>
            <option value="multipla">Múltipla escolha (A-E)</option>
          </Select>
        </Campo>
        <Campo rotulo="Matéria" dica={materia_id ? 'Você fixou a matéria.' : 'Vazio = Detectar automaticamente'}>
          <Select value={materia_id} onChange={(e) => setMateriaId(e.target.value)}>
            <option value="">Detectar automaticamente</option>
            {materias.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nome}
              </option>
            ))}
          </Select>
        </Campo>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo rotulo="Alternativa que você marcou" obrigatorio grupo>
          <PilhasOpcao opcoes={opcoes} valor={marcada} onChange={(v) => setMarcada(v as Alternativa)} />
        </Campo>
        <Campo rotulo="Gabarito correto" obrigatorio grupo>
          <PilhasOpcao opcoes={opcoes} valor={gabarito} onChange={(v) => setGabarito(v as Alternativa)} correta={gabarito} />
        </Campo>
      </div>

      {!compacto && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Banca / ano (opcional)">
            <input
              className="campo"
              value={banca}
              onChange={(e) => setBanca(e.target.value)}
              placeholder="Ex.: CESPE 2025"
            />
          </Campo>
        </div>
      )}

      {erro && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[12.5px] text-rose-600 dark:text-rose-300">
          {erro}
        </p>
      )}

      {notaMotor && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12.5px] leading-snug text-amber-700 dark:text-amber-300">
          {notaMotor}
        </p>
      )}

      {iaPronta && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-surface-line bg-surface-raised/50 px-3 py-2.5">
          <Alternador ligado={usarIA} onChange={setLigaIA} rotulo="Analisar com IA" />
          <div className="min-w-0 flex-1">
            <p className="text-[12.5px] font-medium">
              Analisar com IA
              <span className="ml-1.5 font-normal text-ink-faint">{motorIA?.modelo}</span>
            </p>
            <p className="text-[11.5px] leading-snug text-ink-soft">
              Redação e questões vêm do modelo; se ele falhar, o motor local assume na hora.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button onClick={salvar} disabled={analisando} tamanho="lg" className="w-full sm:w-auto">
          {analisando ? <Loader2 size={17} className="animate-spin" /> : <Wand2 size={17} />}
          {analisando
            ? usarIA
              ? 'A IA está analisando…'
              : 'Analisando o erro…'
            : usarIA
              ? 'Analisar com IA e registrar'
              : 'Analisar e registrar'}
        </Button>
        <p className="text-[11.5px] leading-snug text-ink-faint">
          Ao salvar: alerta da matéria <strong className="font-semibold text-ink-soft">+2</strong> e fila de revisão{' '}
          <strong className="font-semibold text-ink-soft">24h · 7d · 30d</strong> criada.
        </p>
      </div>
    </div>
  );
}
