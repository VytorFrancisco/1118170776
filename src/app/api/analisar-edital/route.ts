/**
 * POST /api/analisar-edital — análise estratégica do edital com Gemini.
 *
 * Recebe texto bruto do conteúdo programático e semanas até a prova.
 * Retorna JSON tipado com matérias extraídas, pesos, estratégias e plano geral.
 */

import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_TEXTO = 20000;
const LIMITE_POR_MINUTO = 10;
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

interface MateriaExtraida {
  nome: string;
  peso_sugerido: number;
  estrategia: 'Prioridade Alta' | 'Tiro Curto' | 'Base';
  dica_estudo: string;
  topicos: string[];
}

interface RespostaAnalisarEdital {
  nome_concurso: string;
  area_concurso: 'Policial' | 'Tribunais' | 'Fiscal e Controle' | 'Administrativa' | 'Bancária' | 'Saúde' | 'Geral';
  banca: string;
  materias: MateriaExtraida[];
  plano_geral: string;
}

const RESPONSE_SCHEMA = {
  type: 'object' as const,
  properties: {
    nome_concurso: { type: 'string', description: 'Nome do órgão ou concurso identificado no texto (ex: Polícia Civil, INSS, Tribunal de Justiça)' },
    area_concurso: { 
      type: 'string', 
      enum: ['Policial', 'Tribunais', 'Fiscal e Controle', 'Administrativa', 'Bancária', 'Saúde', 'Geral'],
      description: 'Categoria do concurso identificada estritamente' 
    },
    banca: { type: 'string', description: 'Nome da banca examinadora se constar no texto (ex: Cebraspe, FGV, FCC, Vunesp) ou "Não informada"' },
    materias: {
      type: 'array',
      description: 'Lista de matérias extraídas do edital',
      items: {
        type: 'object',
        properties: {
          nome: { type: 'string', description: 'Nome da matéria (ex: Direito Constitucional)' },
          peso_sugerido: { type: 'number', description: 'Peso de 1 a 5 indicando relevância no edital' },
          estrategia: { type: 'string', enum: ['Prioridade Alta', 'Tiro Curto', 'Base'], description: 'Estratégia de estudo' },
          dica_estudo: { type: 'string', description: 'Melhor jeito de estudar esta matéria específica' },
          topicos: { type: 'array', items: { type: 'string' }, description: 'Tópicos limpos e organizados extraídos do edital' },
        },
        required: ['nome', 'peso_sugerido', 'estrategia', 'dica_estudo', 'topicos'],
      },
    },
    plano_geral: { type: 'string', description: 'Resumo estratégico de como dividir o tempo até a prova' },
  },
  required: ['nome_concurso', 'area_concurso', 'banca', 'materias', 'plano_geral'],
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

  const editalTexto = typeof corpo.texto === 'string' ? corpo.texto.trim() : '';
  if (editalTexto.length < 50 || editalTexto.length > MAX_TEXTO) {
    return NextResponse.json(
      { erro: { codigo: 'payload_invalido', mensagem: 'Texto do edital deve ter entre 50 e 20000 caracteres.' } },
      { status: 400 },
    );
  }

  const semanas = Number(corpo.semanas) || 12;
  if (semanas < 1 || semanas > 52) {
    return NextResponse.json({ erro: { codigo: 'payload_invalido', mensagem: 'Semanas deve estar entre 1 e 52.' } }, { status: 400 });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Você é um estrategista de estudos para concursos públicos brasileiros.

EDITAL (CONTEÚDO PROGRAMÁTICO):
${editalTexto}

SEMANAS ATÉ A PROVA: ${semanas}

Analise este edital e retorne um JSON com:
1. nome_concurso: o nome do órgão ou concurso identificado no texto (ex: "Polícia Federal", "INSS", "Tribunal de Justiça de SP", "Banco do Brasil")
2. area_concurso: classifique estritamente em UMA destas categorias:
   - "Policial" (carreiras policiais: federal, federal, civil, militar, penitenciário, ABIN)
   - "Tribunais" (TRTs, TSTs, TSEs, TRFs, CNJ, etc.)
   - "Fiscal e Controle" (Receita Federal, CGU, TCU, SEFAZ, kontroladoria, auditoria fiscal)
   - "Administrativa" (área administrativa em geral, agentes administrativos, técnicos, analistas de órgãos públicos)
   - "Bancária" (Banco do Brasil, Caixa Econômica, Banrisul, etc.)
   - "Saúde" (Áreas da saúde: hospitais, SUS, agentes de saúde, etc.)
   - "Geral" (quando não se encaixa nas categorias acima)
3. banca: nome da banca examinadora se mencionada no texto (ex: "Cebraspe", "FGV", "FCC", "Vunesp", "IADES") ou "Não informada" se não constar
4. materias: array de TODAS as matérias extraídas do conteúdo programático. Cada matéria deve ter:
   - nome: nome completo da matéria (ex: "Direito Constitucional", "Língua Portuguesa")
   - peso_sugerido: número de 1 a 5 indicando relevância no edital (5 = muito cobrada, 1 = pouco cobrada)
   - estrategia: uma das opções "Prioridade Alta", "Tiro Curto" ou "Base"
     * "Prioridade Alta": matéria extensa e muito cobrada, exige estudo contínuo
     * "Tiro Curto": matéria curta de alto retorno, fechar teoria rápido e focar em exercícios
     * "Base": matéria de fundação, ritmo constante
   - dica_estudo: a melhor estratégia específica para estudar ESTA matéria (ex: "Comece pela lei seca", "Faça 10 questões por tópico", "Alterne teoria e exercícios")
   - topicos: array com os tópicos limpos e organizados extraídos do edital (remova numeração e marcadores)

5. plano_geral: um resumo estratégico de 3-4 frases explicando como o aluno deve dividir o tempo até a prova com base nas matérias identificadas (ex: "Dedique 60% do tempo para Direito Constitucional e Administrativo, 25% para Português e Raciocínio Lógico...")

IMPORTANTE: 
- Extraia TODAS as matérias do edital, não apenas as principais
- Seja específico nas dicas de estudo
- Identifique corretamente a área do concurso e a banca se mencionadas`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.4,
      },
    });

    const resposta = response.text;
    if (!resposta) {
      return NextResponse.json({ erro: { codigo: 'falha_ia', mensagem: 'A IA não retornou resposta.' } }, { status: 502 });
    }

    const dados = JSON.parse(resposta) as RespostaAnalisarEdital;
    return NextResponse.json({ dados, modelo: 'gemini-3.5-flash-lite', semanas });
  } catch (erro: any) {
    console.error('[api/analisar-edital] falha', erro);
    if (erro?.status === 429) {
      return NextResponse.json(
        { erro: { codigo: 'rate_limit', mensagem: 'Limite de requisições do Gemini atingido. Aguarde alguns segundos.' } },
        { status: 429 },
      );
    }
    return NextResponse.json({ erro: { codigo: 'falha_ia', mensagem: 'Erro ao chamar a IA.' } }, { status: 502 });
  }
}