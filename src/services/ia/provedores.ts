/**
 * CHAMADA AOS PROVEDORES — server-only. A chave nunca sai do servidor.
 *
 * Provedores suportados (mesma interface, mesmo schema de saída):
 *   OpenAI-compatible → POST {base}/chat/completions com response_format json_schema
 *   Gemini            → POST {base}/models/{modelo}:generateContent com responseSchema
 *
 * `FOCOEDITAL_IA_BASE_URL` permite apontar para qualquer endpoint compatível com
 * o contrato da OpenAI (Azure, OpenRouter, Ollama, LM Studio em rede local).
 */

import type { Materia, NovoErroInput } from '@/types';
import { montarMensagens, montarPromptGemini, type ContextoPrompt } from './prompt';
import { RESPOSTA_SCHEMA, type RespostaBruta } from './schema';

export type CodigoErroIA =
  | 'ia_indisponivel'
  | 'payload_invalido'
  | 'tempo_esgotado'
  | 'limite_provedor'
  | 'resposta_invalida'
  | 'falha_provedor';

export class ErroIA extends Error {
  constructor(
    readonly codigo: CodigoErroIA,
    readonly status: number,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ErroIA';
  }
}

export interface ConfigIA {
  provedor: 'openai' | 'gemini';
  modelo: string;
  chave: string;
  baseURL: string;
  timeoutMs: number;
}

/** `null` quando nenhuma chave está configurada — o app segue com o motor local. */
export function lerConfigIA(env = process.env): ConfigIA | null {
  const escolha = (env.FOCOEDITAL_IA_PROVEDOR ?? '').trim().toLowerCase();
  const timeoutMs = Math.min(120000, Math.max(3000, Number(env.FOCOEDITAL_IA_TIMEOUT_MS) || 25000));

  const openai = env.OPENAI_API_KEY?.trim();
  const gemini = env.GEMINI_API_KEY?.trim();

  if (escolha === 'gemini' && gemini) {
    return {
      provedor: 'gemini',
      modelo: (env.GEMINI_MODELO ?? 'gemini-2.5-flash').trim(),
      chave: gemini,
      baseURL: (env.FOCOEDITAL_IA_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, ''),
      timeoutMs,
    };
  }
  if (openai) {
    return {
      provedor: 'openai',
      modelo: (env.OPENAI_MODELO ?? 'gpt-4o-mini').trim(),
      chave: openai,
      baseURL: (env.FOCOEDITAL_IA_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/$/, ''),
      timeoutMs,
    };
  }
  if (gemini) {
    return {
      provedor: 'gemini',
      modelo: (env.GEMINI_MODELO ?? 'gemini-2.5-flash').trim(),
      chave: gemini,
      baseURL: (env.FOCOEDITAL_IA_BASE_URL ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, ''),
      timeoutMs,
    };
  }
  return null;
}

async function pedir(url: string, init: RequestInit, timeoutMs: number, config: string): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
  } catch (erro) {
    const nome = (erro as Error | null)?.name ?? '';
    if (nome === 'TimeoutError' || nome === 'AbortError') {
      throw new ErroIA('tempo_esgotado', 504, `A IA não respondeu em ${Math.round(timeoutMs / 1000)}s (${config}).`);
    }
    throw new ErroIA('falha_provedor', 502, `Não foi possível alcançar o provedor (${config}).`);
  }
}

function mapearStatus(res: Response, config: string): ErroIA {
  if (res.status === 429) return new ErroIA('limite_provedor', 429, `Cota/limite do provedor atingida (${config}).`);
  if (res.status === 401 || res.status === 403) {
    return new ErroIA('resposta_invalida', 502, `Chave de API recusada pelo provedor (${config}).`);
  }
  return new ErroIA('falha_provedor', 502, `O provedor respondeu ${res.status} (${config}).`);
}

/** Extrai o JSON mesmo que o modelo tenha envolvido em ```json ... ```. */
function extrairJSON(texto: string): RespostaBruta {
  const limpo = texto.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(limpo) as RespostaBruta;
  } catch {
    const inicio = limpo.indexOf('{');
    const fim = limpo.lastIndexOf('}');
    if (inicio >= 0 && fim > inicio) {
      try {
        return JSON.parse(limpo.slice(inicio, fim + 1)) as RespostaBruta;
      } catch {
        /* cai no erro abaixo */
      }
    }
    throw new ErroIA('resposta_invalida', 502, 'A IA devolveu um JSON que não pôde ser lido.');
  }
}

async function chamarOpenAI(ctx: ContextoPrompt, cfg: ConfigIA): Promise<RespostaBruta> {
  const res = await pedir(
    `${cfg.baseURL}/chat/completions`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.chave}` },
      body: JSON.stringify({
        model: cfg.modelo,
        temperature: 0.3,
        max_tokens: 1800,
        messages: montarMensagens(ctx),
        response_format: {
          type: 'json_schema',
          json_schema: { name: 'analise_erro', strict: true, schema: RESPOSTA_SCHEMA },
        },
      }),
    },
    cfg.timeoutMs,
    `openai:${cfg.modelo}`,
  );
  if (!res.ok) throw mapearStatus(res, `openai:${cfg.modelo}`);

  const dados = (await res.json()) as {
    choices?: { message?: { content?: string; refusal?: string | null } }[];
  };
  const escolha = dados.choices?.[0];
  if (escolha?.message?.refusal) {
    throw new ErroIA('resposta_invalida', 502, 'O modelo recusou analisar esta questão.');
  }
  const conteudo = escolha?.message?.content;
  if (!conteudo) throw new ErroIA('resposta_invalida', 502, 'A resposta da IA veio vazia.');
  return extrairJSON(conteudo);
}

async function chamarGemini(ctx: ContextoPrompt, cfg: ConfigIA): Promise<RespostaBruta> {
  const res = await pedir(
    `${cfg.baseURL}/models/${encodeURIComponent(cfg.modelo)}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.chave },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: montarPromptGemini(ctx) }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1800,
          responseMimeType: 'application/json',
          responseSchema: RESPOSTA_SCHEMA,
        },
      }),
    },
    cfg.timeoutMs,
    `gemini:${cfg.modelo}`,
  );
  if (!res.ok) throw mapearStatus(res, `gemini:${cfg.modelo}`);

  const dados = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    promptFeedback?: { blockReason?: string };
  };
  if (dados.promptFeedback?.blockReason) {
    throw new ErroIA('resposta_invalida', 502, `O Gemini bloqueou o enunciado (${dados.promptFeedback.blockReason}).`);
  }
  const texto = dados.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('');
  if (!texto) throw new ErroIA('resposta_invalida', 502, 'A resposta da IA veio vazia.');
  return extrairJSON(texto);
}

export async function chamarProvedor(
  input: NovoErroInput,
  materias: Materia[],
  cfg: ConfigIA,
): Promise<{ bruto: RespostaBruta; contexto: ContextoPrompt }> {
  const contexto: ContextoPrompt = {
    input,
    materias: materias.map((m) => ({ id: m.id, nome: m.nome, sigla: m.sigla })),
  };
  const bruto = cfg.provedor === 'gemini' ? await chamarGemini(contexto, cfg) : await chamarOpenAI(contexto, cfg);
  return { bruto, contexto };
}
