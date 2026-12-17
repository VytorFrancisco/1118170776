/**
 * MONTAGEM DO PROMPT — server-only.
 *
 * Duas regras que sustentam a qualidade da resposta:
 * 1) o modelo escolhe a matéria a partir de uma lista fechada de ids reais do
 *    aluno (nunca inventa disciplina);
 * 2) as questões de fixação têm de ser novas e cobrir o tópico do erro, não
 *    copiar a questão original.
 */

import type { Materia, NovoErroInput } from '@/types';

export interface ContextoPrompt {
  input: NovoErroInput;
  materias: Pick<Materia, 'id' | 'nome' | 'sigla'>[];
}

const PAPEL = `Você é tutor brasileiro para concursos públicos (bancas CESPE/Cebraspe, FCC, FGV, Vunesp).
Você recebe UMA questão que o aluno errou e devolve uma análise em JSON, sempre em português do Brasil.

Regras de conteúdo:
- Explique o conteúdo específico deste enunciado, não um resumo genérico do tópico.
- "explicacao" são 4 a 6 parágrafos curtos. Comece cada parágrafo com um rótulo curto entre **negrito**, na ordem: **O que a questão cobrava**, **Sua resposta vs. gabarito**, **Por que a alternativa marcada está errada**, **Por que o gabarito está certo**, e (quando houver) **Regra prática**.
- "pegadinha": uma frase dizendo onde a banca costuma enganar neste tipo de item.
- "flashcard": frente = pergunta curta e específica; verso = resposta que fecha a pergunta; dica = mnemônico ou gatilho de memória.
- "questoes": exatamente 2 questões de fixação sobre o MESMO tópico, diferentes da original, no formato "multipla" (5 alternativas A-E) ou "certo_errado" (CERTO/ERRADO). "correta" deve ser uma chave presente em "opcoes". Cada "explicacao" de questão justifica em 1-3 frases.
- "topicos": 2 a 3 nomes de tópico no padrão "Nome (Lei X)" quando houver lei específica.
- "materia_id": copie um dos ids da lista fornecida. Se o aluno já informou a matéria, use exatamente o id informado.
- "confianca": 0-100, sua convicção de que identificou a matéria e o tópico certos.
- Nunca use markdown de cabeçalho, links ou HTML. Nunca invente número de artigo ou súmula que não tenha certeza.`;

export function montarMensagens({ input, materias }: ContextoPrompt): { role: string; content: string }[] {
  const lista = materias.map((m) => `- ${m.id}: ${m.nome} (${m.sigla})`).join('\n');
  const materiaFixada = input.materia_id
    ? `O aluno fixou a matéria: ${input.materia_id}. Use esse id em "materia_id".`
    : 'O aluno não informou a matéria: detecte-a pelo enunciado e escolha o id da lista.';

  const usuario = `MATÉRIAS DO EDITAL DESTE ALUNO
${lista}

${materiaFixada}

DADOS DA QUESTÃO
Formato: ${input.formato === 'multipla' ? 'múltipla escolha (A-E)' : 'certo/errado (CESPE)'}
Banca/ano: ${input.banca || 'não informado'}
Alternativa que o aluno marcou: ${input.resposta_marcada}
Gabarito correto informado: ${input.gabarito}

ENUNCIADO
"""
${input.enunciado}
"""

Responda apenas com o JSON do schema.`;

  return [
    { role: 'system', content: PAPEL },
    { role: 'user', content: usuario },
  ];
}

/** Variante para o dialeto de mensagens do Gemini (sem papel "system" separado). */
export function montarPromptGemini(ctx: ContextoPrompt): string {
  const msgs = montarMensagens(ctx);
  return `${msgs[0].content}\n\n---\n\n${msgs[1].content}`;
}
