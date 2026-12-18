/**
 * POST /api/analisar-erro — análise de questão errada com Gemini.
 *
 * Recebe enunciado, alternativa marcada, gabarito e matéria opcional.
 * Retorna JSON tipado com explicação da pegadinha, flashcard e 2 questões inéditas.
 */

import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import type { FormatoQuestao, Alternativa } from '@/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_ENUNCIADO = 6000;
const LIMITE_POR_MINUTO = 15;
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

interface QuestaoTreino {
  enunciado: string;
  alternativas: Alternativa[];
  correta: Alternativa;
  comentario: string;
}

interface RespostaAnalisarErro {
  materia: string;
  subtopico: string;
  explicacao: string;
  pegadinha: string;
  flashcard: { frente: string; verso: string };
  questoes_treino: QuestaoTreino[];
}

const RESPONSE_SCHEMA = {
  type: 'object' as const,
  properties: {
    materia: { type: 'string', description: 'Matéria identificada (ex: Direito Constitucional, Português, Raciocínio Lógico)' },
    subtopico: { type: 'string', description: 'Subtópico específico (ex: Atos administrativos, Crase, Probabilidade)' },
    explicacao: { type: 'string', description: 'Por que a alternativa marcada está errada e qual o conceito correto' },
    pegadinha: { type: 'string', description: 'A pegadinha da banca nesta questão' },
    flashcard: {
      type: 'object',
      properties: {
        frente: { type: 'string', description: 'Pergunta curta ou artigo de lei' },
        verso: { type: 'string', description: 'Resposta direta para memorização' },
      },
      required: ['frente', 'verso'],
    },
    questoes_treino: {
      type: 'array',
      description: '2 questões inéditas no mesmo estilo da banca',
      items: {
        type: 'object',
        properties: {
          enunciado: { type: 'string' },
          alternativas: { type: 'array', items: { type: 'string' }, description: '5 alternativas A-E' },
          correta: { type: 'string', description: 'Letra da alternativa correta (A, B, C, D ou E)' },
          comentario: { type: 'string', description: 'Explicação breve da resposta' },
        },
        required: ['enunciado', 'alternativas', 'correta', 'comentario'],
      },
    },
  },
  required: ['materia', 'subtopico', 'explicacao', 'pegadinha', 'flashcard', 'questoes_treino'],
};

function validarAlternativa(v: string): Alternativa | null {
  const upper = v.toUpperCase();
  if (['A', 'B', 'C', 'D', 'E', 'CERTO', 'ERRADO'].includes(upper)) {
    return upper as Alternativa;
  }
  return null;
}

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
    if (texto.length > 32_000) {
      return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Payload muito grande.' } }, { status: 413 });
    }
    corpo = JSON.parse(texto);
  } catch {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'JSON inválido.' } }, { status: 400 });
  }

  const enunciado = typeof corpo.enunciado === 'string' ? corpo.enunciado.trim() : '';
  if (enunciado.length < 20 || enunciado.length > MAX_ENUNCIADO) {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Enunciado deve ter entre 20 e 6000 caracteres.' } }, { status: 400 });
  }

  const formato = String(corpo.formato);
  if (!['certo_errado', 'multipla'].includes(formato)) {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Formato inválido.' } }, { status: 400 });
  }

  const marcada = validarAlternativa(String(corpo.resposta_marcada ?? ''));
  const gabarito = validarAlternativa(String(corpo.gabarito ?? ''));
  if (!marcada || !gabarito) {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Alternativas inválidas.' } }, { status: 400 });
  }
  if (marcada === gabarito) {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Alternativa marcada e gabarito não podem ser iguais.' } }, { status: 400 });
  }

  const materia = typeof corpo.materia === 'string' ? corpo.materia.slice(0, 80) : '';
  const banca = typeof corpo.banca === 'string' ? corpo.banca.slice(0, 60) : '';

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Você é um especialista em análise de questões de concursos públicos brasileiros.

QUESTÃO:
${enunciado}

FORMATO: ${formato === 'certo_errado' ? 'Certo/Errado (CESPE)' : 'Múltipla escolha (A-E)'}
ALTERNATIVA MARCADA PELO ALUNO: ${marcada}
GABARITO CORRETO: ${gabarito}
${materia ? `MATÉRIA: ${materia}` : ''}
${banca ? `BANCA: ${banca}` : ''}

Analise esta questão e retorne um JSON com:
1. materia: a matéria identificada
2. subtopico: o subtópico específico
3. explicacao: por que a alternativa marcada está errada e qual o conceito correto
4. pegadinha: a pegadinha da banca nesta questão
5. flashcard: frente/verso para memorização rápida (artigo de lei ou regra curta)
6. questoes_treino: array com EXATAMENTE 2 questões inéditas no mesmo estilo da banca, cada uma com:
   - enunciado (texto completo da questão)
   - alternativas (array com 5 strings: "A) ...", "B) ...", "C) ...", "D) ...", "E) ...")
   - correta (letra da alternativa correta: A, B, C, D ou E)
   - comentario (explicação breve da resposta correta)

IMPORTANTE: as questões de treino devem ser INEDITAS (não copie a questão original), mas no mesmo estilo e nível de dificuldade da banca informada.`;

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

    const dados = JSON.parse(resposta) as RespostaAnalisarErro;
    return NextResponse.json({ dados, modelo: 'gemini-3.5-flash-lite' });
  } catch (erro: any) {
    console.error('[api/analisar-erro] falha', erro);
    if (erro?.status === 429) {
      return NextResponse.json(
        { erro: { codigo: 'rate_limit', mensagem: 'Limite de requisições do Gemini atingido. Aguarde alguns segundos.' } },
        { status: 429 },
      );
    }
    return NextResponse.json({ erro: { codigo: 'falha_ia', mensagem: 'Erro ao chamar a IA.' } }, { status: 502 });
  }
}