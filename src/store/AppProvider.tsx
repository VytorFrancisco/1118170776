'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  Analise,
  Alternativa,
  AppState,
  BlocoCiclo,
  CicloDia,
  ConfigApp,
  EstadoEdital,
  Materia,
  NovoErroInput,
  RegistroErro,
  SessaoEstudo,
} from '@/types';
import { storage } from '@/services/storage';
import { criarEstadoInicial } from '@/services/seed';
import { analisarErro, analisarErroHibrido, consultarMotorIA } from '@/services/analyzer';
import type { StatusMotorIA } from '@/services/analyzer';
import type { ResultadoEdital } from '@/services/editalParser';
import { slugTexto } from '@/services/editalParser';
import {
  blocoAtual as pegarBlocoAtual,
  criarRevisoes,
  cicloEstaVigente,
  explicarRecalculo,
  gerarCiclo as montarCiclo,
} from '@/services/scheduler';
import { CONFIG_PADRAO, PALETA } from '@/lib/constants';
import { clamp, uid } from '@/lib/utils';

export type PatchConfig = Partial<Omit<ConfigApp, 'pomodoro'>> & {
  pomodoro?: Partial<ConfigApp['pomodoro']>;
};

interface ValorContexto {
  estado: AppState;
  pronto: boolean;
  materias: Materia[];
  materiaPorId: Map<string, Materia>;
  bloco_atual: BlocoCiclo | null;
  /** true enquanto o motor de análise roda (feedback de "IA pensando") */
  analisando: boolean;
  /** null enquanto a rota /api/analise não respondeu */
  motorIA: StatusMotorIA | null;

  /** `viaIA` pede a análise remota; sem chave configurada o motor local cobre sozinho. */
  registrarErro: (
    input: NovoErroInput,
    opts?: { viaIA?: boolean },
  ) => Promise<{
    erro: RegistroErro;
    /** linhas do recálculo do ciclo ("Português 45 → 60 min") */
    aviso: string[];
    /** qual motor produziu a análise que o aluno vai ver */
    fonte: 'llm' | 'local';
    modelo: string | null;
    /** por que a IA não respondeu (ausente quando fonte === 'llm') */
    nota?: string;
  } | null>;
  responderFixacao: (erro_id: string, questao_id: string, resposta: Alternativa) => void;
  concluirRevisao: (revisao_id: string) => void;
  adiarRevisao: (revisao_id: string, horas: number) => void;
  excluirErro: (erro_id: string) => void;

  adicionarMateria: (dados: Pick<Materia, 'nome' | 'sigla' | 'peso' | 'dificuldade'>) => Materia;
  atualizarMateria: (id: string, patch: Partial<Materia>) => void;
  removerMateria: (id: string) => void;

  recalcularCiclo: () => string[];

  /** Analisador Estratégico de Edital: texto colado, prazo e progresso do checklist */
  edital: EstadoEdital | null;
  salvarAnaliseEdital: (resultado: ResultadoEdital) => void;
  marcarTopicoEstudado: (chave: string, estudado: boolean) => void;
  importarEdital: (resultado: ResultadoEdital) => {
    avisos: string[];
    novas: string[];
    atualizadas: string[];
  };
  concluirBloco: (bloco_id: string, minutosReais?: number) => void;
  registrarSessaoManual: (materia_id: string, minutos: number, tipo?: 'estudo' | 'revisao') => void;

  atualizarConfig: (patch: PatchConfig) => void;
  resetarDemo: () => void;
  exportarBackup: () => Promise<string>;
  importarBackup: (json: string) => Promise<void>;
}

const Ctx = createContext<ValorContexto | null>(null);

const ESTADO_VAZIO: AppState = {
  materias: [],
  erros: [],
  revisoes: [],
  sessoes: [],
  fixacoes: [],
  ciclo: null,
  edital: null,
  config: CONFIG_PADRAO,
  meta: { versao: 1, seeded_em: '', atualizado_em: '' },
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<AppState>(ESTADO_VAZIO);
  const [pronto, setPronto] = useState(false);
  const [analisando, setAnalisando] = useState(false);
  const [motorIA, setMotorIA] = useState<StatusMotorIA | null>(null);

  // Descoberta do motor remoto: falhar aqui é normal (app sem chave) e apenas
  // mantém a UI no caminho heurístico.
  useEffect(() => {
    let vivo = true;
    consultarMotorIA().then((s) => {
      if (vivo) setMotorIA(s);
    });
    return () => {
      vivo = false;
    };
  }, []);
  const gravador = useRef<number | null>(null);
  const hidratado = useRef(false);
  const estadoRef = useRef(estado);
  useEffect(() => {
    estadoRef.current = estado;
  }, [estado]);

  // ── hidratação ────────────────────────────────────────────────────────
  useEffect(() => {
    let vivo = true;
    (async () => {
      let base = await storage.carregar();
      if (!base) {
        base = criarEstadoInicial();
        await storage.persistir(base);
      }
      // Ciclo do dia inexistente → monta automaticamente antes do primeiro render útil.
      if (!cicloEstaVigente(base.ciclo)) {
        base = {
          ...base,
          ciclo: montarCiclo({
            materias: base.materias,
            erros: base.erros,
            revisoes: base.revisoes,
            config: base.config,
          }),
        };
        await storage.persistirColecao('ciclo', base.ciclo);
      }
      if (!vivo) return;
      setEstado(base);
      setPronto(true);
      hidratado.current = true;
    })();
    return () => {
      vivo = false;
    };
  }, []);

  // ── persistência com debounce ─────────────────────────────────────────
  useEffect(() => {
    if (!hidratado.current) return;
    if (gravador.current) window.clearTimeout(gravador.current);
    gravador.current = window.setTimeout(() => {
      void storage.persistir(estado);
    }, 220);
    return () => {
      if (gravador.current) window.clearTimeout(gravador.current);
    };
  }, [estado]);

  const ajustarAlerta = (materias: Materia[], id: string, delta: number, max: number): Materia[] =>
    materias.map((m) => (m.id === id ? { ...m, nivel_alerta: clamp(m.nivel_alerta + delta, 1, max) } : m));

  /** Preserva o que já foi concluído quando o ciclo é recalculado no meio do dia. */
  const recalcularMantendoProgresso = (base: AppState): AppState => {
    const antigo = base.ciclo;
    const novo = montarCiclo({
      materias: base.materias,
      erros: base.erros,
      revisoes: base.revisoes,
      config: base.config,
    });
    if (!antigo) return { ...base, ciclo: novo };
    const feitos = antigo.blocos.filter((b) => b.concluido);
    const blocos = novo.blocos.map((b) => {
      const espelho = feitos.find(
        (f) => f.materia_id === b.materia_id && f.tipo === b.tipo && !b.concluido,
      );
      if (!espelho) return b;
      const indice = feitos.indexOf(espelho);
      if (indice > b.ordem - 1) return b;
      feitos.splice(indice, 1);
      return { ...b, concluido: true, concluido_em: espelho.concluido_em };
    });
    const cursor = Math.max(0, blocos.findIndex((b) => !b.concluido));
    return {
      ...base,
      ciclo: {
        ...novo,
        blocos: blocos.map((b, i) => ({ ...b, ordem: i + 1 })),
        cursor: cursor === -1 ? blocos.length : cursor,
      },
    };
  };

  // ── regra de ouro: registrar erro ─────────────────────────────────────
  const registrarErro = useCallback(
    async (
      input: NovoErroInput,
      opts?: { viaIA?: boolean },
    ): Promise<{
      erro: RegistroErro;
      aviso: string[];
      fonte: 'llm' | 'local';
      modelo: string | null;
      nota?: string;
    }> => {
      setAnalisando(true);

      const snapshot = estadoRef.current;
      let analise: Analise;
      let fonte: 'llm' | 'local' = 'local';
      let modelo: string | null = null;
      let notaIA: string | undefined;

      if (opts?.viaIA) {
        // IA configurada → análise remota, com fallback local embutido na chamada.
        const hibrido = await analisarErroHibrido(input, snapshot.materias);
        analise = hibrido.analise;
        fonte = hibrido.fonte;
        modelo = hibrido.modelo ?? null;
        notaIA = hibrido.aviso;
      } else {
        // pequena espera para o usuário perceber o processamento do motor
        await new Promise((r) => setTimeout(r, 480));
        analise = analisarErro(input, snapshot.materias).analise;
      }
      // Tópico escolhido no Caderno (vindo do edital importado) vai primeiro:
      // é o assunto que o aluno quer na fila de revisão.
      const topicoEscolhido = input.topico_edital?.trim();
      if (topicoEscolhido && !analise.topicos.includes(topicoEscolhido)) {
        analise = { ...analise, topicos: [topicoEscolhido, ...analise.topicos] };
      }
      const agora = new Date();
      const erro: RegistroErro = {
        id: uid('erro'),
        created_at: agora.toISOString(),
        materia_id: analise.materia_id,
        materia_informada_id: input.materia_id,
        formato: input.formato,
        enunciado: input.enunciado,
        resposta_marcada: input.resposta_marcada,
        gabarito: input.gabarito,
        banca: input.banca ?? '',
        analise,
        status: 'novo',
        revisoes_feitas: 0,
      };
      const novasRevisoes = criarRevisoes(
        erro.id,
        erro.materia_id,
        analise.topicos[0] ?? 'Tópico geral',
        agora,
      );

      // Snapshot fresco: a rede pode ter levado segundos e o Pomodoro segue
      // rodando nesse intervalo; gravar sobre o estado antigo perderia blocos.
      const base = estadoRef.current;
      let aviso: string[] = [];
      // O recálculo é calculado sobre o snapshot (não dentro do updater): o return
      // precisa entregar as linhas de mudança na mesma chamada, antes do re-render.
      let proximo: AppState = {
        ...base,
        erros: [erro, ...base.erros],
        revisoes: [...base.revisoes, ...novasRevisoes],
        materias: ajustarAlerta(
          base.materias,
          erro.materia_id,
          base.config.incremento_alerta,
          base.config.alerta_max,
        ),
      };
      const antes = proximo.ciclo;
      proximo = recalcularMantendoProgresso(proximo);
      aviso = explicarRecalculo(antes, proximo.ciclo as CicloDia, proximo.materias);
      estadoRef.current = proximo;
      setEstado(proximo);

      setAnalisando(false);
      // `nota` só existe quando houve fallback: a tela explica por que a IA não respondeu.
      return { erro, aviso, fonte, modelo, ...(notaIA ? { nota: notaIA } : {}) };
    },
    [],
  );

  const responderFixacao = useCallback((erro_id: string, questao_id: string, resposta: Alternativa) => {
    setEstado((base) => {
      const erro = base.erros.find((e) => e.id === erro_id);
      const questao = erro?.analise.questoes.find((q) => q.id === questao_id);
      if (!erro || !questao || questao.respondida) return base;

      const acertou = resposta === questao.correta;
      const erros = base.erros.map((e) =>
        e.id !== erro_id
          ? e
          : {
              ...e,
              analise: {
                ...e.analise,
                questoes: e.analise.questoes.map((q) =>
                  q.id === questao_id ? { ...q, respondida: true, resposta, acertou } : q,
                ),
              },
            },
      );

      const atualizado = erros.find((e) => e.id === erro_id)!;
      const todas = atualizado.analise.questoes;
      const dominado = todas.length > 0 && todas.every((q) => q.acertou);

      let materias = base.materias;
      if (dominado) materias = ajustarAlerta(materias, atualizado.materia_id, -1, base.config.alerta_max);

      return {
        ...base,
        erros: erros.map((e) => (e.id === erro_id && dominado ? { ...e, status: 'dominado' } : e)),
        materias,
        fixacoes: [
          ...base.fixacoes,
          {
            id: uid('fix'),
            erro_id,
            materia_id: erro.materia_id,
            questao_id,
            acertou,
            respondida_em: new Date().toISOString(),
          },
        ],
      };
    });
  }, []);

  const concluirRevisao = useCallback((revisao_id: string) => {
    setEstado((base) => {
      const rev = base.revisoes.find((r) => r.id === revisao_id);
      if (!rev || rev.concluida_em) return base;
      const materias = ajustarAlerta(base.materias, rev.materia_id, -1, base.config.alerta_max);
      return {
        ...base,
        revisoes: base.revisoes.map((r) =>
          r.id === revisao_id ? { ...r, concluida_em: new Date().toISOString() } : r,
        ),
        materias,
        erros: base.erros.map((e) =>
          e.id === rev.erro_id ? { ...e, status: 'revisando', revisoes_feitas: e.revisoes_feitas + 1 } : e,
        ),
      };
    });
  }, []);

  const adiarRevisao = useCallback((revisao_id: string, horas: number) => {
    setEstado((base) => ({
      ...base,
      revisoes: base.revisoes.map((r) =>
        r.id === revisao_id
          ? { ...r, due_em: new Date(Date.parse(r.due_em) + horas * 3600000).toISOString() }
          : r,
      ),
    }));
  }, []);

  const excluirErro = useCallback((erro_id: string) => {
    setEstado((base) => ({
      ...base,
      erros: base.erros.filter((e) => e.id !== erro_id),
      revisoes: base.revisoes.filter((r) => r.erro_id !== erro_id),
    }));
  }, []);

  // ── matérias ──────────────────────────────────────────────────────────
  const adicionarMateria = useCallback((dados: Pick<Materia, 'nome' | 'sigla' | 'peso' | 'dificuldade'>) => {
    const nome = dados.nome.trim();
    const hash = [...nome.toLowerCase()].reduce((a, c) => a + c.charCodeAt(0), 0);
    const nova: Materia = {
      id: uid('mat'),
      nome,
      sigla: ((dados.sigla ?? nome.slice(0, 2)).trim().toUpperCase() || 'NOVA').slice(0, 4),
      cor: PALETA[hash % PALETA.length] as string,
      peso: clamp(dados.peso, 1, 5),
      dificuldade: clamp(dados.dificuldade, 1, 5),
      nivel_alerta: 2,
      created_at: new Date().toISOString(),
    };
    setEstado((base) =>
      base.materias.some((m) => m.id === nova.id)
        ? base
        : { ...base, materias: [...base.materias, nova] },
    );
    return nova;
  }, []);

  const atualizarMateria = useCallback((id: string, patch: Partial<Materia>) => {
    setEstado((base) => ({
      ...base,
      materias: base.materias.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  }, []);

  const removerMateria = useCallback((id: string) => {
    setEstado((base) => ({
      ...base,
      materias: base.materias.filter((m) => m.id !== id),
      erros: base.erros.filter((e) => e.materia_id !== id),
      revisoes: base.revisoes.filter((r) => r.materia_id !== id),
      ciclo: base.ciclo
        ? { ...base.ciclo, blocos: base.ciclo.blocos.filter((b) => b.materia_id !== id) }
        : null,
    }));
  }, []);

  const recalcularCiclo = useCallback((): string[] => {
    const base = estadoRef.current;
    const antes = base.ciclo;
    // Recalcular reordena e redimensiona, mas não apaga o que o dia já registrou.
    const proximo = recalcularMantendoProgresso(base);
    const linhas = explicarRecalculo(antes, proximo.ciclo as CicloDia, proximo.materias);
    estadoRef.current = proximo;
    setEstado(proximo);
    return linhas;
  }, []);

  // ── Analisador Estratégico de Edital ───────────────────────────────────
  const salvarAnaliseEdital = useCallback((resultado: ResultadoEdital) => {
    setEstado((base) => ({
      ...base,
      edital: {
        semanas: resultado.semanas,
        texto: resultado.texto,
        analisado_em: resultado.analisado_em,
        importado_em: base.edital?.importado_em ?? null,
        progresso: base.edital?.progresso ?? {},
      },
    }));
  }, []);

  const marcarTopicoEstudado = useCallback((chave: string, estudado: boolean) => {
    setEstado((base) => {
      if (!base.edital) return base;
      const progresso = { ...base.edital.progresso };
      if (estudado) progresso[chave] = true;
      else delete progresso[chave];
      return { ...base, edital: { ...base.edital, progresso } };
    });
  }, []);

  /** Matérias do edital viram `Materia` do cronograma: peso e dificuldade novos,
   *  histórico de erros preservado quando o nome já existia. */
  const importarEdital = useCallback((resultado: ResultadoEdital) => {
    const base = estadoRef.current;
    const agora = new Date().toISOString();
    const novas: string[] = [];
    const atualizadas: string[] = [];
    const materias = [...base.materias];

    for (const m of resultado.materias) {
      const chave = slugTexto(m.nome);
      const indice = materias.findIndex((x) => slugTexto(x.nome) === chave);
      const topicos = m.topicos.map((t) => t.texto);
      if (indice >= 0) {
        const alvo = materias[indice]!;
        materias[indice] = { ...alvo, peso: m.peso, dificuldade: m.dificuldade, topicos_edital: topicos };
        atualizadas.push(alvo.nome);
      } else {
        const hash = [...m.nome.toLowerCase()].reduce((a, c) => a + c.charCodeAt(0), 0);
        const nova: Materia = {
          id: uid('mat'),
          nome: m.nome,
          sigla: m.sigla,
          cor: PALETA[hash % PALETA.length] as string,
          peso: m.peso,
          dificuldade: m.dificuldade,
          nivel_alerta: 2,
          topicos_edital: topicos,
          created_at: agora,
        };
        materias.push(nova);
        novas.push(nova.nome);
      }
    }

    let proximo: AppState = {
      ...base,
      materias,
      edital: {
        semanas: resultado.semanas,
        texto: resultado.texto,
        analisado_em: resultado.analisado_em,
        importado_em: agora,
        progresso: base.edital?.progresso ?? {},
      },
    };
    const antes = proximo.ciclo;
    proximo = recalcularMantendoProgresso(proximo);
    const avisos = explicarRecalculo(antes, proximo.ciclo as CicloDia, proximo.materias);
    estadoRef.current = proximo;
    setEstado(proximo);
    return { avisos, novas, atualizadas };
  }, []);

  const concluirBloco = useCallback((bloco_id: string, minutosReais?: number) => {
    setEstado((base) => {
      const bloco = base.ciclo?.blocos.find((b) => b.id === bloco_id);
      if (!bloco || bloco.concluido) return base;
      const agora = new Date();
      const minutos = Math.max(1, Math.round(minutosReais ?? bloco.minutos));

      const sessao: SessaoEstudo = {
        id: uid('ses'),
        materia_id: bloco.materia_id,
        tipo: bloco.tipo,
        minutos,
        iniciada_em: new Date(agora.getTime() - minutos * 60000).toISOString(),
        finalizada_em: agora.toISOString(),
        origem: 'pomodoro',
      };

      let revisoes = base.revisoes;
      let materias = base.materias;
      if (bloco.tipo === 'revisao' && bloco.revisao_id) {
        const rev = base.revisoes.find((r) => r.id === bloco.revisao_id);
        if (rev && !rev.concluida_em) {
          revisoes = base.revisoes.map((r) => (r.id === rev.id ? { ...r, concluida_em: agora.toISOString() } : r));
          materias = ajustarAlerta(materias, rev.materia_id, -1, base.config.alerta_max);
        }
      }

      const blocos =
        base.ciclo?.blocos.map((b) =>
          b.id === bloco_id ? { ...b, concluido: true, concluido_em: agora.toISOString() } : b,
        ) ?? [];
      const cursorBase = blocos.findIndex((b) => !b.concluido);

      return {
        ...base,
        sessoes: [...base.sessoes, sessao],
        revisoes,
        materias,
        ciclo: base.ciclo
          ? { ...base.ciclo, blocos, cursor: cursorBase === -1 ? blocos.length : cursorBase }
          : null,
      };
    });
  }, []);

  const registrarSessaoManual = useCallback(
    (materia_id: string, minutos: number, tipo: 'estudo' | 'revisao' = 'estudo') => {
      if (!materia_id || minutos <= 0) return;
      setEstado((base) => {
        const agora = new Date();
        return {
          ...base,
          sessoes: [
            ...base.sessoes,
            {
              id: uid('ses'),
              materia_id,
              tipo,
              minutos: Math.round(minutos),
              iniciada_em: new Date(agora.getTime() - minutos * 60000).toISOString(),
              finalizada_em: agora.toISOString(),
              origem: 'manual',
            },
          ],
        };
      });
    },
    [],
  );

  const atualizarConfig = useCallback((patch: PatchConfig) => {
    setEstado((base) => {
      const config = { ...base.config, ...patch, pomodoro: { ...base.config.pomodoro, ...(patch.pomodoro ?? {}) } };
      return { ...base, config };
    });
  }, []);

  const resetarDemo = useCallback(() => {
    const novo = criarEstadoInicial();
    novo.ciclo = montarCiclo({
      materias: novo.materias,
      erros: novo.erros,
      revisoes: novo.revisoes,
      config: novo.config,
    });
    setEstado(novo);
  }, []);

  const exportarBackup = useCallback(() => storage.exportar(), []);

  const importarBackup = useCallback(async (json: string) => {
    const state = await storage.importar(json);
    setEstado(state);
  }, []);

  const materiaPorId = useMemo(
    () => new Map(estado.materias.map((m) => [m.id, m] as const)),
    [estado.materias],
  );

  const valor: ValorContexto = {
    estado,
    pronto,
    materias: estado.materias,
    materiaPorId,
    bloco_atual: pegarBlocoAtual(estado.ciclo),
    analisando,
    motorIA,
    registrarErro,
    responderFixacao,
    concluirRevisao,
    adiarRevisao,
    excluirErro,
    adicionarMateria,
    atualizarMateria,
    removerMateria,
    recalcularCiclo,
    edital: estado.edital,
    salvarAnaliseEdital,
    marcarTopicoEstudado,
    importarEdital,
    concluirBloco,
    registrarSessaoManual,
    atualizarConfig,
    resetarDemo,
    exportarBackup,
    importarBackup,
  };

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useApp(): ValorContexto {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp deve ser usado dentro de <AppProvider>');
  return ctx;
}
