/**
 * ROTA /api/analise — ponte entre o app e a IA.
 *
 * A chave fica no servidor (`.env.local`); o navegador nunca a vê. O corpo da
 * resposta já sai validado por `services/ia/normalizar.ts`, então o cliente
 * recebe um `Analise` do domínio, nunca JSON cru do modelo.
 *
 * Se não houver chave, devolvemos 503 e o app usa o motor heurístico local.
 *
 * ⚠️ Ao publicar este endpoint publicamente, mantenha o limite de requisições
 * abaixo (por instância) e considere exigir autenticação do aluno: a rota gasta
 * cota da sua conta em cada chamada.
 */

import { NextResponse } from 'next/server';
import type { Alternativa, FormatoQuestao, Materia, NovoErroInput } from '@/types';
import { analisarErro } from '@/services/analyzer';
import { CHAVES_ALTERNATIVA, FORMATOS, type RespostaRota } from '@/services/ia/schema';
import { ErroIA, chamarProvedor, lerConfigIA } from '@/services/ia/provedores';
import { normalizarResposta } from '@/services/ia/normalizar';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_ENUNCIADO = 6000;
const MAX_MATERIAS = 40;

/** 15 análises por minuto por origem. Simples e proposital: a chave é paga. */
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

export async function GET(req: Request) {
  const cfg = lerConfigIA();
  return NextResponse.json({
    ativo: !!cfg,
    provedor: cfg?.provedor ?? null,
    modelo: cfg?.modelo ?? null,
  });
}

function falha(codigo: string, status: number, mensagem: string) {
  return NextResponse.json({ erro: { codigo, mensagem } }, { status });
}

interface CorpoRecebido {
  enunciado?: unknown;
  formato?: unknown;
  resposta_marcada?: unknown;
  gabarito?: unknown;
  materia_id?: unknown;
  banca?: unknown;
  materias?: unknown;
}

function validarCorpo(corpo: CorpoRecebido): { input: NovoErroInput; materias: Materia[] } | string {
  const enunciado = typeof corpo.enunciado === 'string' ? corpo.enunciado.trim() : '';
  if (enunciado.length < 20) return 'Cole o enunciado completo (mínimo de 20 caracteres).';
  if (enunciado.length > MAX_ENUNCIADO) return `Enunciado muito longo (máximo de ${MAX_ENUNCIADO} caracteres).`;

  const formato = String(corpo.formato);
  if (!(FORMATOS as string[]).includes(formato)) return 'Formato de questão inválido.';

  const marcada = String(corpo.resposta_marcada).toUpperCase();
  const gabarito = String(corpo.gabarito).toUpperCase();
  if (!(CHAVES_ALTERNATIVA as string[]).includes(marcada) || !(CHAVES_ALTERNATIVA as string[]).includes(gabarito)) {
    return 'Alternativa marcada ou gabarito inválidos.';
  }
  if (marcada === gabarito) return 'A alternativa marcada e o gabarito não podem ser iguais.';

  if (!Array.isArray(corpo.materias) || corpo.materias.length === 0 || corpo.materias.length > MAX_MATERIAS) {
    return 'Envie a lista de matérias do edital.';
  }

  const materias: Materia[] = [];
  for (const m of corpo.materias) {
    if (!m || typeof m !== 'object') continue;
    const id = typeof (m as Materia).id === 'string' ? (m as Materia).id.slice(0, 64) : '';
    const nome = typeof (m as Materia).nome === 'string' ? (m as Materia).nome.slice(0, 80) : '';
    if (!id || !nome) continue;
    materias.push({
      id,
      nome,
      sigla: String((m as Materia).sigla ?? nome.slice(0, 2)).slice(0, 6),
      cor: '#6366f1',
      peso: 3,
      dificuldade: 3,
      nivel_alerta: 5,
      created_at: '',
    });
  }
  if (!materias.length) return 'Nenhuma matéria válida na lista.';

  const informada = typeof corpo.materia_id === 'string' && corpo.materia_id ? corpo.materia_id : null;
  const materia_id = informada && materias.some((m) => m.id === informada) ? informada : null;

  return {
    input: {
      enunciado,
      formato: formato as FormatoQuestao,
      resposta_marcada: marcada as Alternativa,
      gabarito: gabarito as Alternativa,
      materia_id,
      banca: typeof corpo.banca === 'string' ? corpo.banca.slice(0, 60) : '',
    },
    materias,
  };
}

export async function POST(req: Request) {
  const cfg = lerConfigIA();
  if (!cfg) {
    return falha('ia_indisponivel', 503, 'Nenhuma chave de IA configurada no servidor (.env.local).');
  }

  const agora = Date.now();
  lotearJanelas(agora);
  const origem = (req.headers.get('x-forwarded-for') ?? 'local').split(',')[0]!.trim() || 'local';
  if (!permitido(`${cfg.provedor}:${origem}`, agora)) {
    return falha('limite_local', 429, `Muitas análises em sequência. Aguarde um minuto (${LIMITE_POR_MINUTO}/min).`);
  }

  let corpo: CorpoRecebido;
  try {
    const texto = await req.text();
    if (texto.length > 32_000) return falha('payload_invalido', 413, 'Payload muito grande.');
    corpo = JSON.parse(texto) as CorpoRecebido;
  } catch {
    return falha('payload_invalido', 400, 'Corpo da requisição não é JSON válido.');
  }

  const validado = validarCorpo(corpo);
  if (typeof validado === 'string') return falha('payload_invalido', 400, validado);
  const { input, materias } = validado;

  // O motor local roda sempre: serve de base para qualquer campo que a IA errar.
  const local = analisarErro(input, materias).analise;

  try {
    const { bruto } = await chamarProvedor(input, materias, cfg);
    const { analise, ajustes } = normalizarResposta(bruto, { input, materias, local, modelo: cfg.modelo });
    const corpoResposta: RespostaRota = { analise, modelo: cfg.modelo, provedor: cfg.provedor };
    if (ajustes.length) {
      return NextResponse.json({ ...corpoResposta, ajustes });
    }
    return NextResponse.json(corpoResposta);
  } catch (erro) {
    if (erro instanceof ErroIA) return falha(erro.codigo, erro.status, erro.message);
    console.error('[api/analise] falha inesperada', erro);
    return falha('falha_provedor', 502, 'A análise por IA falhou.');
  }
}
