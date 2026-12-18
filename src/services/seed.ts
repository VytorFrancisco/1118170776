import type { AppState, Materia, RegistroErro, RegistroFixacao, RevisaoAgendada, SessaoEstudo } from '@/types';
import { CONFIG_PADRAO, PALETA } from '@/lib/constants';
import { uid } from '@/lib/utils';
import { analisarErro } from './analyzer';
import { criarRevisoes } from './scheduler';

/**
 * Seed da primeira abertura: o app já nasce com conteúdo analisado e histórico,
 * para que Dashboard, Ciclo e Termômetro abram "vivos".
 */

const MATERIAS: Omit<Materia, 'created_at'>[] = [
  { id: 'mat-portugues', nome: 'Português', sigla: 'LP', cor: PALETA[0] as string, peso: 5, dificuldade: 3, nivel_alerta: 6 },
  { id: 'mat-raciocinio-logico', nome: 'Raciocínio Lógico', sigla: 'RL', cor: PALETA[1] as string, peso: 4, dificuldade: 4, nivel_alerta: 4 },
  { id: 'mat-direito-constitucional', nome: 'Direito Constitucional', sigla: 'DC', cor: PALETA[2] as string, peso: 5, dificuldade: 4, nivel_alerta: 8 },
  { id: 'mat-direito-administrativo', nome: 'Direito Administrativo', sigla: 'DA', cor: PALETA[3] as string, peso: 4, dificuldade: 5, nivel_alerta: 5 },
];

const ERRO_1 = {
  enunciado:
    '(CESPE / Analista Administrativo) Julgue o item: Considerando a regência nominal e verbal, está correta a construção "O novo procedimento implica em sanções administrativas", uma vez que o verbo implicar, no sentido de acarretar, exige a preposição em.',
  resposta_marcada: 'CERTO' as const,
  gabarito: 'ERRADO' as const,
  formato: 'certo_errado' as const,
  materia_id: 'mat-portugues',
  banca: 'CESPE',
};

const ERRO_2 = {
  enunciado:
    '(CESPE) A respeito do controle de constitucionalidade e dos legitimados da ação direta, assinale a opção correta: a Mesa de Câmara Municipal possui legitimidade para propor ADI, tendo em vista que o rol do art. 103 da Constituição é amplo. Já a intervenção do partido político dispensa representação no Congresso Nacional.',
  resposta_marcada: 'D' as const,
  gabarito: 'C' as const,
  formato: 'multipla' as const,
  materia_id: 'mat-direito-constitucional',
  banca: 'CESPE',
};

const HISTORICO = [
  { dias: 4, minutos: 150, materia: 'mat-direito-constitucional' },
  { dias: 4, minutos: 30, materia: 'mat-portugues' },
  { dias: 3, minutos: 95, materia: 'mat-direito-administrativo' },
  { dias: 2, minutos: 180, materia: 'mat-raciocinio-logico' },
  { dias: 2, minutos: 45, materia: 'mat-portugues' },
  { dias: 1, minutos: 120, materia: 'mat-direito-constitucional' },
  { dias: 0, minutos: 55, materia: 'mat-portugues' },
];

export function criarEstadoInicial(agora = new Date()): AppState {
  const materias: Materia[] = MATERIAS.map((m) => ({ ...m, created_at: agora.toISOString() }));

  const erros: RegistroErro[] = [];
  const revisoes: RevisaoAgendada[] = [];

  const semearErro = (input: typeof ERRO_1 | typeof ERRO_2, criadoHaHoras: number) => {
    const criada = new Date(agora.getTime() - criadoHaHoras * 3600 * 1000);
    // matéria deixada como null para exercitar a detecção automática do motor
    const { analise } = analisarErro({ ...input, materia_id: null }, materias);
    const erro: RegistroErro = {
      id: uid('erro'),
      created_at: criada.toISOString(),
      materia_id: analise.materia_id || input.materia_id,
      materia_informada_id: null,
      formato: input.formato,
      enunciado: input.enunciado,
      resposta_marcada: input.resposta_marcada,
      gabarito: input.gabarito,
      banca: input.banca,
      analise,
      status: criadoHaHoras > 24 ? 'revisando' : 'novo',
      revisoes_feitas: criadoHaHoras > 24 ? 1 : 0,
    };
    erros.push(erro);
    for (const r of criarRevisoes(erro.id, erro.materia_id, analise.topicos[0] ?? 'Tópico geral', criada)) {
      revisoes.push(r);
    }
    return erro;
  };

  const e1 = semearErro(ERRO_1, 52);
  const e2 = semearErro(ERRO_2, 5);

  // Primeira revisão do erro antigo já foi cumprida → demonstra o decaimento do alerta
  const cumprida = revisoes.find((r) => r.erro_id === e1.id && r.intervalo === '24h');
  if (cumprida) {
    cumprida.concluida_em = new Date(agora.getTime() - 20 * 3600 * 1000).toISOString();
  }

  const sessoes: SessaoEstudo[] = HISTORICO.map((h) => {
    const inicio = new Date(agora.getTime() - h.dias * 86400000 - h.minutos * 60000);
    return {
      id: uid('ses'),
      materia_id: h.materia,
      tipo: h.dias === 0 ? 'revisao' : 'estudo',
      minutos: h.minutos,
      iniciada_em: inicio.toISOString(),
      finalizada_em: new Date(inicio.getTime() + h.minutos * 60000).toISOString(),
      origem: 'pomodoro',
    };
  });

  const fixacoes: RegistroFixacao[] = [
    { erro_id: e1.id, materia_id: e1.materia_id, acertou: true },
    { erro_id: e1.id, materia_id: e1.materia_id, acertou: true },
    { erro_id: e2.id, materia_id: e2.materia_id, acertou: false },
    { erro_id: e2.id, materia_id: e2.materia_id, acertou: true },
    { erro_id: e2.id, materia_id: 'mat-direito-administrativo', acertou: false },
  ].map((f) => ({
    id: uid('fix'),
    questao_id: uid('q'),
    respondida_em: new Date(agora.getTime() - Math.random() * 4 * 86400000).toISOString(),
    ...f,
  }));

  return {
    materias,
    erros: erros.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    revisoes,
    sessoes,
    fixacoes,
    ciclo: null,
    edital: null,
    config: { ...CONFIG_PADRAO },
    meta: { versao: 1, seeded_em: agora.toISOString(), atualizado_em: agora.toISOString() },
  };
}
