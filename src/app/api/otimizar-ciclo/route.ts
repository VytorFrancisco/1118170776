/**
 * POST /api/otimizar-ciclo — otimização do ciclo de estudo com Gemini.
 *
 * Recebe matérias, histórico de horas estudadas e erros recentes.
 * Retorna JSON tipado com blocos reordenados e justificativas.
 */

import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import type { Materia, RegistroErro, SessaoEstudo } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const LIMITE_POR_MINUTO = 8;
const janelas = new Map<string, { inicio: number; total: number }>();

function permitido(chave: string, agora: number): boolean {
  const janela = janelas.get(chave);
  if (!janela || agora - janela.inicio > 60_000) {
    janelas.set(chave, { inicio: agora, total: 1 });
    return true;
  }
  janela.total += 1;
  return janela.total <= LIMITE_POR_MINUTO;
}

function lotearJanelas(agora: number) {
  for (const [chave, valor] of janelas) {
    if (agora - valor.inicio > 120_000) janelas.delete(chave);
  }
}

interface BlocoOtimizado {
  materia_id: string;
  materia_nome: string;
  tipo: 'estudo' | 'revisao';
  minutos: number;
  motivo: string;
  topico: string | null;
}

interface RespostaOtimizarCiclo {
  blocos: BlocoOtimizado[];
  resumo: string;
}

const RESPONSE_SCHEMA = {
  type: 'object' as const,
  properties: {
    blocos: {
      type: 'array',
      description: 'Blocos de estudo otimizados para o dia',
      items: {
        type: 'object',
        properties: {
          materia_id: { type: 'string', description: 'ID da matéria' },
          materia_nome: { type: 'string', description: 'Nome da matéria' },
          tipo: { type: 'string', enum: ['estudo', 'revisao'], description: 'Tipo do bloco' },
          minutos: { type: 'number', description: 'Duração do bloco em minutos (25-90)' },
          motivo: { type: 'string', description: 'Justificativa clara do porquê deste bloco (ex: "Aumentamos o tempo de Dir. Administrativo porque você errou 3 questões de Atos ontem")' },
          topico: { type: 'string', description: 'Tópico específico a estudar (opcional, null se geral)' },
        },
        required: ['materia_id', 'materia_nome', 'tipo', 'minutos', 'motivo'],
      },
    },
    resumo: { type: 'string', description: 'Resumo geral da otimização (2-3 frases)' },
  },
  required: ['blocos', 'resumo'],
};

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { erro: { codigo: 'ia_indisponivel', mensagem: 'Chave GEMINI_API_KEY não configurada no .env.local.' } },
      { status: 503 },
    );
  }

  const agora = Date.now();
  lotearJanelas(agora);
  const origem = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0]!.trim() || 'local';
  if (!permitido(`gemini:${origem}`, agora)) {
    return NextResponse.json(
      { erro: { codigo: 'limite_local', mensagem: 'Muitas análises em sequência. Aguarde um minuto.' } },
      { status: 429 },
    );
  }

  let corpo: any;
  try {
    const texto = await req.text();
    if (texto.length > 64_000) {
      return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Payload muito grande.' } }, { status: 413 });
    }
    corpo = JSON.parse(texto);
  } catch {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'JSON inválido.' } }, { status: 400 });
  }

  const materias: Materia[] = Array.isArray(corpo.materias) ? corpo.materias : [];
  if (!materias.length || materias.length > 50) {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Lista de matérias inválida.' } }, { status: 400 });
  }

  const erros: RegistroErro[] = Array.isArray(corpo.erros) ? corpo.erros.slice(0, 100) : [];
  const sessoes: SessaoEstudo[] = Array.isArray(corpo.sessoes) ? corpo.sessoes.slice(0, 200) : [];
  const horasDisponiveis = Number(corpo.horas_por_dia) || 4;
  const metaDiariaMin = Number(corpo.meta_diaria_min) || 180;

  if (horasDisponiveis < 1 || horasDisponiveis > 12) {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Horas por dia deve estar entre 1 e 12.' } }, { status: 400 });
  }

  const resumoErros = erros
    .slice(0, 20)
    .map((e) => {
      const materia = materias.find((m) => m.id === e.materia_id);
      return `${materia?.nome ?? 'Matéria'}: ${e.analise?.topicos?.[0] ?? 'tópico'} (${e.created_at})`;
    })
    .join('\n');

  const resumoSessoes = sessoes
    .slice(-30)
    .map((s) => {
      const materia = materias.find((m) => m.id === s.materia_id);
      return `${materia?.nome ?? 'Matéria'}: ${s.minutos}min em ${s.iniciada_em.split('T')[0]}`;
    })
    .join('\n');

  const resumoMaterias = materias
    .map((m) => `${m.nome} (peso: ${m.peso}, dificuldade: ${m.dificuldade}, alerta: ${m.nivel_alerta}/10)`)
    .join('\n');

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Você é um otimizador de cronogramas de estudo para concursos públicos.

MATÉRIAS CADASTRADAS:
${resumoMaterias}

ERROS RECENTES (últimos 20):
${resumoErros || 'Nenhum erro registrado'}

HISTÓRICO DE ESTUDO (últimas sessões):
${resumoSessoes || 'Nenhuma sessão registrada'}

LIMITES:
- Horas disponíveis por dia: ${horasDisponiveis}h
- Meta diária de horas líquidas: ${metaDiariaMin}min (${Math.floor(metaDiariaMin / 60)}h${metaDiariaMin % 60}min)

Otimize o ciclo de estudo de hoje e retorne um JSON com:
1. blocos: array de blocos de estudo/revisão ordenados por prioridade. Cada bloco deve ter:
   - materia_id: ID da matéria
   - materia_nome: nome da matéria
   - tipo: "estudo" ou "revisao"
   - minutos: duração em minutos (entre 25 e 90)
   - motivo: JUSTIFICATIVA ESPECÍFICA do porquê deste bloco (ex: "Aumentamos o tempo de Direito Administrativo porque você errou 3 questões de Atos administrativos ontem", "Revisão de Probabilidade pois a revisão de 7d vence hoje")
   - topico: tópico específico a estudar (ou null se for geral)

2. resumo: 2-3 frases explicando a estratégia geral da otimização

IMPORTANTE:
- Ordene os blocos por prioridade (matérias com alerta alto e erros recentes primeiro)
- Inclua blocos de revisão quando houver revisões vencidas (baseado nos erros recentes)
- Justifique cada bloco de forma clara e específica
- O total de minutos dos blocos deve ser próximo da meta diária (${metaDiariaMin}min)`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.3,
      },
    });

    const resposta = response.text;
    if (!resposta) {
      return NextResponse.json({ erro: { codigo: 'falha_ia', mensagem: 'A IA não retornou resposta.' } }, { status: 502 });
    }

    const dados = JSON.parse(resposta) as RespostaOtimizarCiclo;
    return NextResponse.json({ dados, modelo: 'gemini-3.5-flash-lite' });
  } catch (erro: any) {
    console.error('[api/otimizar-ciclo] falha', erro);
    if (erro?.status === 429) {
      return NextResponse.json(
        { erro: { codigo: 'rate_limit', mensagem: 'Limite de requisições do Gemini atingido. Aguarde alguns segundos.' } },
        { status: 429 },
      );
    }
    return NextResponse.json({ erro: { codigo: 'falha_ia', mensagem: 'Erro ao chamar a IA.' } }, { status: 502 });
  }
}