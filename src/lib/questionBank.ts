import type { Alternativa, FormatoQuestao } from '@/types';

/**
 * Banco curado de questões de fixação. O analisador primeiro tenta casar itens
 * deste banco com os tópicos detectados; quando não há itens suficientes, gera
 * questões novas a partir das afirmações do tópico (ver analyzer.gerarQuestoes).
 *
 * Para aumentar a cobertura basta acrescentar entradas aqui — nada muda na UI.
 */
export interface QuestaoBase {
  id: string;
  topicos: string[];
  materia: string;
  formato: FormatoQuestao;
  enunciado: string;
  /** para certo_errado use CERTO/ERRADO como chaves */
  opcoes: { chave: Alternativa; texto: string }[];
  correta: Alternativa;
  explicacao: string;
}

const CE = (correta: 'CERTO' | 'ERRADO'): { chave: Alternativa; texto: string }[] => [
  { chave: 'CERTO', texto: 'Certo' },
  { chave: 'ERRADO', texto: 'Errado' },
];

function MC(opcoes: string[], corretaIdx: number): {
  opcoes: { chave: Alternativa; texto: string }[];
  correta: Alternativa;
} {
  const chaves: Alternativa[] = ['A', 'B', 'C', 'D', 'E'];
  return {
    opcoes: opcoes.map((texto, i) => ({ chave: chaves[i] as Alternativa, texto })),
    correta: chaves[corretaIdx] as Alternativa,
  };
}

function multipla(id: string, topicos: string[], materia: string, enunciado: string, opcoes: string[], corretaIdx: number, explicacao: string): QuestaoBase {
  const m = MC(opcoes, corretaIdx);
  return { id, topicos, materia, formato: 'multipla', enunciado, opcoes: m.opcoes, correta: m.correta, explicacao };
}

function julgue(id: string, topicos: string[], materia: string, enunciado: string, correta: 'CERTO' | 'ERRADO', explicacao: string): QuestaoBase {
  return { id, topicos, materia, formato: 'certo_errado', enunciado, opcoes: CE(correta), correta, explicacao };
}

export const BANCO_QUESTOES: QuestaoBase[] = [
  // ---------- Português ----------
  multipla(
    'pt-crase-1',
    ['crase'],
    'portugues',
    'Assinale a alternativa em que o sinal indicativo de crase foi empregado corretamente.',
    [
      'Refiro-me a proposta que foi aprovada ontem.',
      'O relatório foi entregue à partir das dez horas.',
      'Estamos sujeitos à avaliação de desempenho.',
      'Voltamos a pé para o escritório.',
      'As medidas beneficiaram a todos os servidores.',
    ],
    2,
    '"Sujeitar" exige preposição a e "avaliação" é feminina aceita artigo: fusão legítima. Não há crase antes de verbo, de palavra masculina nem antes de pronome que não admite artigo.',
  ),
  multipla(
    'pt-concord-1',
    ['concordancia-verbal'],
    'portugues',
    'Quanto à concordância verbal, está integralmente correta a frase:',
    [
      'Haviam muitas irregularidades no relatório.',
      'Fazem cinco anos que tramita o processo.',
      'Existe, no documento, dois anexos técnicos.',
      'Constatou-se a existência de duas infrações.',
      'Seguem anexas a memória de cálculo.',
    ],
    3,
    'Em 1 e 2, "haver" (existir) e "fazer" (tempo) são impessoais e ficam no singular. Em 3 o verbo deveria ir ao plural. Em 5, "anexo" concorda com "memória" (anexa) e o verbo com "memória" (segue).',
  ),
  julgue(
    'pt-regencia-1',
    ['regencia'],
    'portugues',
    'A expressão "assistir ao filme" e a construção "implica em sanções" estão ambas corretas quanto à regência na norma padrão.',
    'ERRADO',
    '"Assistir" no sentido de ver é transitivo indireto (assistir a) — correta. Já "implicar", no sentido de acarretar, é transitivo direto na norma culta: implica sanções, sem a preposição em.',
  ),
  julgue(
    'pt-pontuacao-1',
    ['pontuacao'],
    'portugues',
    'O uso da vírgula em "O diretor, assinou a portaria na segunda-feira" está correto, pois separa o sujeito do predicado.',
    'ERRADO',
    'Não se separa sujeito de verbo com vírgula. A frase correta é "O diretor assinou a portaria na segunda-feira".',
  ),
  multipla(
    'pt-colocacao-1',
    ['colocacao-pronominal', 'interpretacao-texto'],
    'portugues',
    'Há inadequação à norma padrão quanto à colocação pronominal em:',
    [
      'Não se realizaram os atos impugnados.',
      'Disseram-me que o resultado sairia hoje.',
      'Me entregaram o processo sem a manifestação.',
      'Que te trouxe a esta repartição?',
      'Entregar-lhe-emos o documento amanhã.',
    ],
    2,
    'Iniciar período com pronome átono é vedado na norma padrão; o correto seria "Entregaram-me". A mesóclise (opção E) é admitida quando não há palavra atrativa.',
  ),
  // ---------- Raciocínio Lógico ----------
  multipla(
    'rl-equivalencia-1',
    ['equivalencias', 'logica-proposicional'],
    'raciocinio-logico',
    'A negação da proposição "Se o servidor estuda, então ele é aprovado" é corretamente expressa por:',
    [
      'Se o servidor não estuda, então ele não é aprovado.',
      'O servidor estuda e não é aprovado.',
      'O servidor não estuda ou não é aprovado.',
      'Se o servidor é aprovado, então ele estuda.',
      'Nenhum servidor que estuda é aprovado.',
    ],
    1,
    'A negação de "P → Q" é "P e não Q", mantendo o antecedente e negando o consequente. As demais alternativas são, respectivamente, inversa, equivalente (não P ou Q), recíproca e uma generalização.',
  ),
  julgue(
    'rl-quantificadores-1',
    ['quantificadores', 'silogismos'],
    'raciocinio-logico',
    'A negação da proposição "Todos os candidatos foram aprovados" é "Nenhum candidato foi aprovado".',
    'ERRADO',
    'Negar um universal afirmativo gera um particular negativo: "Pelo menos um candidato não foi aprovado". Basta um contraexemplo.',
  ),
  multipla(
    'rl-probabilidade-1',
    ['probabilidade'],
    'raciocinio-logico',
    'Em uma urna há 4 bolas azuis e 6 vermelhas. Retirando-se duas bolas sucessivamente e sem reposição, a probabilidade de ambas serem azuis é:',
    ['2/15', '4/25', '2/5', '8/25', '1/6'],
    0,
    '(4/10) × (3/9) = 12/90 = 2/15. Como não há reposição, o espaço amostral muda na segunda retirada.',
  ),
  multipla(
    'rl-combinatoria-1',
    ['combinatoria'],
    'raciocinio-logico',
    'O número de comissões de 2 membros que podem ser formadas a partir de 8 servidores é:',
    ['56', '28', '64', '14', '112'],
    1,
    'Comissão não ordena nomes, logo é combinação: C(8,2) = 8×7/2 = 28. O valor 56 corresponde ao arranjo, que distingue a ordem.',
  ),
  julgue(
    'rl-sequencia-1',
    ['sequencias'],
    'raciocinio-logico',
    'Na sequência numérica 2, 4, 8, 16, ..., o termo seguinte é 20, pois a lei de formação é aditiva.',
    'ERRADO',
    'A regra é multiplicativa (razão 2), caracterizando progressão geométrica: o próximo termo é 32.',
  ),
  // ---------- Direito Constitucional ----------
  multipla(
    'dc-fundamentais-1',
    ['direitos-fundamentais'],
    'direito-constitucional',
    'Sobre os remédios constitucionais, é correto afirmar que:',
    [
      'o habeas data é cabível para acesso a qualquer informação de interesse do impetrante.',
      'o habeas corpus é gratuito, mas exige capacidade postulatória de advogado.',
      'o mandado de segurança protege direito líquido e certo não amparado por habeas corpus ou habeas data.',
      'o mandado de injunção tem por objeto a proteção da liberdade de locomoção.',
      'o habeas corpus somente é admitido após efetiva prisão.',
    ],
    2,
    'Definição literal do art. 5º, LXIX. HD restringe-se a informação de caráter pessoal em registro de entidade governamental; HC não exige advogado e é cabível desde que haja ameaça à locomoção.',
  ),
  julgue(
    'dc-sociais-1',
    ['direitos-sociais'],
    'direito-constitucional',
    'O art. 6º da CF/88 inclui, entre os direitos sociais, o saneamento básico e a energia elétrica.',
    'ERRADO',
    'O rol do art. 6º é: educação, saúde, alimentação, trabalho, moradia, transporte, lazer, segurança, previdência social, proteção à maternidade e à infância. Saneamento e energia não estão nele.',
  ),
  multipla(
    'dc-competencias-1',
    ['competencias'],
    'direito-constitucional',
    'No sistema de repartição de competências da CF/88:',
    [
      'a competência exclusiva da União pode ser delegada por lei ordinária.',
      'na legislação concorrente, a União edita normas gerais e os Estados suplementam.',
      'o município é incompetente para legislar sobre assunto de interesse local.',
      'competência privativa é indelegável em qualquer hipótese.',
      'o Distrito Federal possui apenas competências municipais.',
    ],
    1,
    'Art. 24: União norma geral, Estados/DF suplementam. Delegação de competência privativa exige lei complementar (art. 22, parágrafo único); o DF acumula competências estadual e municipal.',
  ),
  julgue(
    'dc-nacionalidade-1',
    ['nacionalidade'],
    'direito-constitucional',
    'Português com residência habitual no Brasil pode ser nomeado Ministro do STF, desde que renuncie à nacionalidade portuguesa.',
    'ERRADO',
    'O cargo de Ministro do STF é privativo de brasileiro nato (art. 12, §3º). Portugueses equiparados têm os direitos de naturalizados, nunca os exclusivos de nato.',
  ),
  // ---------- Direito Administrativo ----------
  multipla(
    'da-atos-1',
    ['atos-administrativos'],
    'direito-administrativo',
    'A respeito dos atributos e da desconstituição dos atos administrativos, assinale a correta:',
    [
      'a revogação funda-se em ilegalidade e produz efeitos ex tunc.',
      'a anulação funda-se em conveniência e oportunidade, com efeitos ex nunc.',
      'a presunção de legitimidade é absoluta, não admitindo prova em contrário.',
      'a administração pode revogar ato legal e oportuno, mas deve anular ato ilegal.',
      'a convalidação aplica-se a vícios de competência e de finalidade.',
    ],
    3,
    'Súmula 473/STF: revogação é mérito (ex nunc), anulação é legalidade (ex tunc). A presunção de legitimidade é relativa (juris tantum) e vício de competência vinculada ou de finalidade não se convalida.',
  ),
  multipla(
    'da-licitacao-1',
    ['licitacao'],
    'direito-administrativo',
    'À luz da Lei 14.133/2021, constitui hipótese de inexigibilidade de licitação:',
    [
      'a contratação de obra emergencial após desastre natural.',
      'a aquisição de produto exclusivo, sem competição possível.',
      'a contratação com valor abaixo do limite de dispensa.',
      'a licitação declarada deserta em certame anterior.',
      'a contratação de instituição para ensino de servidores.',
    ],
    1,
    'Inexigibilidade pressupõe inviabilidade de competição (art. 74). As demais hipóteses são de dispensa, rol do art. 75 — a banca troca as duas com frequência.',
  ),
  julgue(
    'da-improbidade-1',
    ['improbidade'],
    'direito-administrativo',
    'Após a Lei 14.230/2021, a conduta culposa que gere prejuízo ao erário ainda caracteriza ato de improbidade administrativa.',
    'ERRADO',
    'A reforma extinguiu a modalidade culposa do art. 10: hoje só há improbidade com dolo específico de lesar o erário ou de violar princípios.',
  ),
  multipla(
    'da-poderes-1',
    ['poderes-administrativos'],
    'direito-administrativo',
    'O abuso de poder, no Direito Administrativo brasileiro:',
    [
      'confunde-se com o desvio de finalidade, pois ambos viciam a finalidade do ato.',
      'abrange o excesso de poder, vício de competência, e o desvio de finalidade, vício da finalidade.',
      'é sempre sanável por meio de convalidação.',
      'só se configura mediante prova de enriquecimento ilícito do agente.',
      'pressupõe inexistência de poder legal, o que descaracteriza o ato.',
    ],
    1,
    'Clássica distinção: excesso de poder é vício de competência; desvio de finalidade (ou de poder) é vício da finalidade pública. Nenhum deles é convalidável.',
  ),
  julgue(
    'da-responsabilidade-1',
    ['responsabilidade-civil'],
    'direito-administrativo',
    'A responsabilidade civil do Estado por conduta omissiva é objetiva, bastando a demonstração do dano e do nexo causal.',
    'ERRADO',
    'Na omissão, em regra a responsabilidade é subjetiva: exige-se dolo ou culpa do agente (dever legal de agir), salvo teor de garantia específica.',
  ),
  multipla(
    'da-processo-1',
    ['processo-administrativo'],
    'direito-administrativo',
    'Na Lei 9.784/1999, não havendo disposição específica, o prazo para o interessado praticar ato no processo administrativo é de:',
    ['5 dias', '10 dias', '15 dias', '20 dias', '30 dias'],
    1,
    'Art. 23: dez dias é o prazo geral quando a lei não fixar outro. O recurso administrativo também é interposto em 10 dias (art. 59) e admite retratação (art. 56, §1º).',
  ),
];

export const QUESTOES_POR_TOPICO = BANCO_QUESTOES.reduce<Record<string, QuestaoBase[]>>(
  (acc, q) => {
    for (const t of q.topicos) {
      acc[t] = acc[t] ?? [];
      acc[t].push(q);
    }
    return acc;
  },
  {},
);
