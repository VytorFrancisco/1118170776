/**
 * Base lexical do motor de análise local.
 *
 * É aqui que mora o "conhecimento" do app: cada tópico tem palavras-chave que o
 * identificam no enunciado + afirmações verdadeiras/falsas usadas para gerar
 * questões de fixação dinamicamente. Ampliar o léxico melhora a detecção sem
 * tocar em nenhuma linha de UI.
 */

export interface TopicoDef {
  id: string;
  nome: string;
  materia: string;
  keywords: string[];
  /** explicação curta, usada no flashcard e na explicação estruturada */
  resumo: string;
  /** a armadilha típica de prova nesse tópico */
  pegadinha: string;
  /** regra de memorização ("grude mental") */
  mnemonico: string;
  /** statement verdadeiro — vira alternativa correta nas questões geradas */
  afirmacao_correta: string;
  /** statement falso e plausível — vira distrator / item errado de "julgue" */
  afirmacao_incorreta: string;
}

export interface MateriaLexica {
  slug: string;
  nome: string;
  aliases: string[];
}

export const MATERIAS_LEXICAS: MateriaLexica[] = [
  {
    slug: 'portugues',
    nome: 'Português',
    aliases: ['portugues', 'lingua portuguesa', 'interpretacao de texto', 'redacao oficial'],
  },
  {
    slug: 'raciocinio-logico',
    nome: 'Raciocínio Lógico',
    aliases: ['raciocinio logico', 'logica', 'rlm', 'matematica', 'raciocinio quantitativo'],
  },
  {
    slug: 'direito-constitucional',
    nome: 'Direito Constitucional',
    aliases: ['direito constitucional', 'constitucional', 'constituicao', 'cf-88', 'art. 5'],
  },
  {
    slug: 'direito-administrativo',
    nome: 'Direito Administrativo',
    aliases: ['direito administrativo', 'administrativo', 'licitacao', 'lei 14.133'],
  },
];

export const TOPICOS: TopicoDef[] = [
  // ---------------- Português ----------------
  {
    id: 'crase',
    nome: 'Crase',
    materia: 'portugues',
    keywords: ['crase', 'a aquele', 'a aquela', 'a a', 'preposicao', 'feminina'],
    resumo:
      'Crase é a fusão da preposição "a" com o artigo feminino "a" (ou pronomes demonstrativos). Só ocorre diante de palavra feminina que aceita artigo e quando o termo anterior exige preposição.',
    pegadinha:
      'Antes de palavra masculina ("a pé", "de a"), de verbo, de pronome que não admite artigo e de plural em que o "a" fica no singular ("a várias épocas") não há crase.',
    mnemonico: 'Troque por "ao + masculino": se aceitar "aos", a crase existe.',
    afirmacao_correta:
      'Há crase em "Refiro-me à proposta apresentada ontem", porque "referir-se" exige preposição a e "proposta" admite artigo a.',
    afirmacao_incorreta:
      'A crase é obrigatória em "Começou a chover" e "Refiro-me a ela".',
  },
  {
    id: 'concordancia-verbal',
    nome: 'Concordância verbal',
    materia: 'portugues',
    keywords: ['concordancia', 'verbo', 'verbal', 'sujeito', 'haver', 'fazer', 'existem'],
    resumo:
      'O verbo concorda com o núcleo do sujeito. Em "haver" sentido de existir e em "fazer" indicando tempo, o verbo é impessoal e fica na 3ª pessoa do singular.',
    pegadinha:
      '"Haviam muitos candidatos" está errado: no sentido de existir, "haver" não vai para o plural. O certo é "Havia muitos candidatos".',
    mnemonico: 'Haver = existir → sempre singular. Fazer = tempo → sempre singular.',
    afirmacao_correta:
      'Em "Havia muitos candidatos na fila", o verbo haver permanece no singular por indicar existência.',
    afirmacao_incorreta:
      'Em "Fazem dez anos que ingreso no órgão", o verbo fazer deve ir ao plural por concordar com "dez anos".',
  },
  {
    id: 'regencia',
    nome: 'Regência nominal e verbal',
    materia: 'portugues',
    keywords: ['regencia', 'preposicao exigida', 'assistir', 'visar', 'preferir', 'obedecer', 'implicar'],
    resumo:
      'Regência estuda a preposição exigida pelo verbo ou pelo nome. "Assistir" no sentido de ver pede "a"; no de ajudar é transitivo direto. "Obedecer" pede "a".',
    pegadinha:
      '"Assisti o filme" está errado; o certo é "Assisti ao filme". "Implicar" no sentido de consequence não aceita "em": implica mudança, não implica em mudança.',
    mnemonico: 'Ver = assistir A. Dar assistência = assistir O.',
    afirmacao_correta: 'O verbo "obedecer" é transitivo indireto e exige a preposição a: "obedecer às normas".',
    afirmacao_incorreta: 'O verbo "implicar", no sentido de acarretar, exige a preposição em: "implica em sanções".',
  },
  {
    id: 'pontuacao',
    nome: 'Pontuação e vírgula',
    materia: 'portugues',
    keywords: ['virgula', 'pontuacao', 'aposto', 'vocativo', 'adjunto', 'separado'],
    resumo:
      'Não se separa sujeito de verbo com vírgula. A vírgula isola vocativo, aposto e adjunto adverbial deslocado.',
    pegadinha:
      'A banca coloca vírgula entre sujeito e predicado ("Os servidores, que faltaram, serão punidos" é aceitável, mas "O diretor, assinou o ato" é erro).',
    mnemonico: 'Sujeito + verbo = sem vírgula no meio.',
    afirmacao_correta:
      'Em "Servidores, contribuam com a campanha", as vírgulas isolam o vocativo, que deve sempre ser separado por pontuação.',
    afirmacao_incorreta: 'É correta a pontuação em "O relatório foi apresentado, ao diretor na segunda-feira".',
  },
  {
    id: 'interpretacao-texto',
    nome: 'Interpretação e tipologia textual',
    materia: 'portugues',
    keywords: ['texto', 'segmento', 'inferencia', 'sentido', 'autor', 'ideia', 'redacao', 'discurso'],
    resumo:
      'Itens de interpretação pedem o que está explícito ou inferível. Distinção-chave: pressuposto (vem na estrutura) x subentendido (vem no contexto).',
    pegadinha:
      'Alternativas com "sempre", "nunca", "todos" ou "única" costumam extrapolar o texto — o banca troca "pode" por "deve".',
    mnemonico: 'Se o texto não sustenta, não é inferência: é extrapolação.',
    afirmacao_correta:
      'Em interpretação, só se considera correta a inferência sustentada por marcas textuais explícitas, evitando extrapolações.',
    afirmacao_incorreta:
      'Um argumento é válido quando conclui ideia mais forte que a apresentada no texto, ampliando o posicionamento do autor.',
  },
  {
    id: 'colocacao-pronominal',
    nome: 'Colocação pronominal',
    materia: 'portugues',
    keywords: ['colocacao', 'pronominal', 'proclise', 'enclise', 'mesoclise', 'apocopada', 'atrativa'],
    resumo:
      'Palavras atrativas (advérbio, negação, pronome relativo, conjunção) puxam o pronome para antes do verbo: próclise. Iniciar período com pronome oblíquo átono é vedado.',
    pegadinha: '"Me disseram que..." no início da frase é inadequado na norma padrão: "Disseram-me que...".',
    mnemonico: 'Palavra atrativa = próclise. Começo de frase = nunca pronome átono solto.',
    afirmacao_correta: 'Em "Não se realizaram os atos", a negação atrai o pronome para antes do verbo (próclise).',
    afirmacao_incorreta: 'Em "Convidaram-no para a cerimônia", a colocação está errada, pois o correto é "No convidaram".',
  },
  {
    id: 'acentuacao',
    nome: 'Acentuação gráfica',
    materia: 'portugues',
    keywords: ['acentuacao', 'acento', 'oxitona', 'proparoxitona', 'hiato', 'ditongo', 'monosslabo'],
    resumo:
      'Proparoxítonas são todas acentuadas. Oxítonas terminadas em a/e/o/em/en levam acento. O Acordo Ortográfico eliminou o acento de ditongos abertos "ei" e "oi" em paroxítonas.',
    pegadinha: '"Ideia", "jantei" e "heroico" perderam o acento; "voo", "enjoo" e "creem" também.',
    mnemonico: 'Paroxítona com "ei"/"oi" → sem acento desde 2009.',
    afirmacao_correta: 'Todas as palavras proparoxítonas são acentuadas graficamente, sem exceção.',
    afirmacao_incorreta: 'As palavras "ideia" e "jantei" mantêm acento agudo por serem proparoxítonas aparentes.',
  },
  {
    id: 'classes-gramaticas',
    nome: 'Classes de palavras',
    materia: 'portugues',
    keywords: ['classes', 'morfologia', 'adjetivo', 'advérbio', 'conjuncao', 'pronome', 'substantivo'],
    resumo:
      'Advérbio é invariável e modifica verbo, adjetivo ou outro advérbio. Conjunção coordenativa adversativa (mas, porém) opõe ideias.',
    pegadinha: 'A banca chama de adjetivo o que é advérbio invariável: "elas falaram alto" — "alto" não varia.',
    mnemonico: 'Advérbio não flexiona. Se flexionou, era adjetivo.',
    afirmacao_correta: 'O advérbio é classe invariável: em "os documentos chegaram cedo", "cedo" não se flexiona.',
    afirmacao_incorreta: 'Em "elas ficaram meio cansadas", "meio" é adjetivo e deve concordar no feminino plural.',
  },

  // ---------------- Raciocínio Lógico ----------------
  {
    id: 'logica-proposicional',
    nome: 'Lógica proposicional e conectivos',
    materia: 'raciocinio-logico',
    keywords: ['proposicao', 'se entao', 'conectivo', 'implica', 'conjuncao', 'disjuncao', 'bicondicional', 'negacao'],
    resumo:
      'Conjunção (E) é verdadeira só com ambas verdadeiras. Disjunção (OU) é falsa só com ambas falsas. Condicional (SE...ENTÃO) só é falsa com V→F.',
    pegadinha:
      '"Se P então Q" ser falsa exige exatamente P verdadeiro e Q falso. A maioria marca qualquer combinação.',
    mnemonico: 'Condicional mente uma vez só: verdadeiro virando falso.',
    afirmacao_correta: 'A condicional "se P então Q" é falsa apenas quando P é verdadeiro e Q é falso.',
    afirmacao_incorreta: 'A conjunção "P e Q" é verdadeira basta que uma das duas proposições seja verdadeira.',
  },
  {
    id: 'equivalencias',
    nome: 'Equivalências e negações',
    materia: 'raciocinio-logico',
    keywords: ['equivalencia', 'negacao', 'contrapositiva', 'de morgan', 'ou...ou', 'se entao'],
    resumo:
      '"Se P então Q" equivale a "se não Q então não P" e a "não P ou Q". Negação da condicional: "P e não Q". De Morgan: negar "E" gera "OU" invertido.',
    pegadinha:
      'Pedem a negação de "Se estudo, passo" e a resposta "Se não estudo, não passo" — isso é contrapositiva negada, não é negação. Negação é "Estudo e não passo".',
    mnemonico: 'Nega de SE → mantem o antecedente e corta o "então": "P e não Q".',
    afirmacao_correta: 'A negação de "Se estudo, então sou aprovado" é "Estudo e não sou aprovado".',
    afirmacao_incorreta: 'A equivalência de "Se P então Q" é "Se não P então não Q".',
  },
  {
    id: 'quantificadores',
    nome: 'Quantificadores e negação de todo/algum',
    materia: 'raciocinio-logico',
    keywords: ['todo', 'algum', 'existe', 'nenhum', 'quantificador', 'alguns', 'proposicao quantificada'],
    resumo:
      'Negar "todo A é B" dá "existe A que não é B" (ou "algum A não é B"). Negar "algum A é B" dá "nenhum A é B".',
    pegadinha: 'A banca oferece "nenhum A é B" como negação de "todo A é B" — errado, basta um contraexemplo.',
    mnemonico: 'Todo vira "um que não"; Algum vira "nenhum".',
    afirmacao_correta: 'A negação de "Todos os servidores são pontuais" é "Pelo menos um servidor não é pontual".',
    afirmacao_incorreta: 'A negação de "Alguns candidatos faltaram" é "Alguns candidatos não faltaram".',
  },
  {
    id: 'probabilidade',
    nome: 'Probabilidade',
    materia: 'raciocinio-logico',
    keywords: ['probabilidade', 'chance', 'dado', 'urna', 'cartas', 'moco', 'eventos', 'independentes'],
    resumo:
      'P(A) = casos favoráveis / casos possíveis. Eventos independentes: P(A e B) = P(A)×P(B). "Pelo menos um" resolve mais rápido pelo complemento: 1 − P(nenhum).',
    pegadinha: 'Confundir "ou" com soma simples: é preciso descontar a interseção em eventos não exclusivos.',
    mnemonico: '"Pelo menos um" → pensa no inimigo e faz 1 − x.',
    afirmacao_correta:
      'Em eventos independentes, a probabilidade de ambos ocorrerem é o produto das probabilidades individuais.',
    afirmacao_incorreta:
      'A probabilidade de A ou B é sempre a soma de P(A) com P(B), ainda que os eventos tenham interseção.',
  },
  {
    id: 'combinatoria',
    nome: 'Análise combinatória',
    materia: 'raciocinio-logico',
    keywords: ['permutacao', 'arranjo', 'combinacao', 'analise combinataria', 'fatorial', 'grupos', 'duplas'],
    resumo:
      'Permutação ordena todos os elementos (n!). Arranjo ordena parte (n!/(n−p)!). Combinação ignora ordem (n!/(p!(n−p)!)).',
    pegadinha: 'Se trocar a ordem não muda o resultado, é combinação — e o valor é menor que o arranjo.',
    mnemonico: 'Ordem importa → A. Ordem não importa → C.',
    afirmacao_correta: 'Comissões formadas sem importar a ordem dos nomes são contadas por combinação, valor menor que o arranjo.',
    afirmacao_incorreta: 'O número de duplas possíveis com 8 pessoas é igual a 8 × 7 = 56.',
  },
  {
    id: 'sequencias',
    nome: 'Sequências e padrões',
    materia: 'raciocinio-logico',
    keywords: ['sequencia', 'padrao', 'proximotermo', ' fibonacci', 'progressao', 'termo', 'logica de posicao'],
    resumo:
      'Identifique se a lei de formação é aditiva (PA), multiplicativa (PG) ou posicional. Em sequências lógicas, teste duas hipóteses antes de responder.',
    pegadinha: 'A banca coloca um termo que segue uma regra falsa e plausível no meio da sequência.',
    mnemonico: 'Teste PA e PG primeiro; só depois regra mista.',
    afirmacao_correta: 'Em uma progressão aritmética, cada termo é obtido somando-se a mesma constante ao termo anterior.',
    afirmacao_incorreta: 'Na sequência 2, 4, 8, 16, o próximo termo é 20 porque a regra é aditiva.',
  },
  {
    id: 'silogismos',
    nome: 'Silogismos e diagramas lógicos',
    materia: 'raciocinio-logico',
    keywords: ['silogismo', 'todos os', 'alguns', 'nenhum', 'valido', 'conclusao', 'premissa'],
    resumo:
      'Argumento válido é aquele em que premissas verdadeiras garantem conclusão verdadeira. "Todo A é B" desenha A dentro de B.',
    pegadinha: 'Conclusões com "algum" são válidas em silogismos com "todo"+"algum"; conclusões com "todo" quase nunca são.',
    mnemonico: 'Desenhe os círculos antes de responder.',
    afirmacao_correta: 'De "Todo servidor é concursado" e "Alguns servidores são gestores" conclui-se validamente que alguns gestores são concursados.',
    afirmacao_incorreta: 'De "Todo A é B" e "Alguns B são C" conclui-se que todo A é C.',
  },

  // ---------------- Direito Constitucional ----------------
  {
    id: 'direitos-fundamentais',
    nome: 'Direitos e garantias fundamentais (art. 5º)',
    materia: 'direito-constitucional',
    keywords: ['art. 5', 'artigo 5', 'direitos fundamentais', 'garantias', 'remedio constitucional', 'habeas', 'inalienavel', 'irrenunciavel'],
    resumo:
      'Direitos fundamentais são históricos, absolutos apenas relativo na colisão, inalienáveis e irrenunciáveis. Remédios: HC (liberdade de locomoção), HD (informação), HMS (direção de culto e locomoção de entidade), MS (direito líquido e certo).',
    pegadinha:
      'A banca troca o remédio cabível: habeas data não serve para qualquer dado, só informação de caráter pessoal constante de banco de dados público.',
    mnemonico: 'HC = ir e vir. HD = saber meus dados. MS = direito líquido e certo.',
    afirmacao_correta:
      'O habeas corpus é cabível sempre que alguém sofrer ou se achar ameaçado de violência ou coação em sua liberdade de locomoção.',
    afirmacao_incorreta:
      'Os direitos fundamentais são absolutos, não admitindo restrição nem mesmo em estado de defesa ou sítio.',
  },
  {
    id: 'direitos-sociais',
    nome: 'Direitos sociais',
    materia: 'direito-constitucional',
    keywords: ['direitos sociais', 'art. 6', 'saude', 'educacao', 'moradia', 'trabalho', 'previdencia', 'programa minimo'],
    resumo:
      'Art. 6º lista direitos sociais: educação, saúde, alimentação, trabalho, moradia, transporte, lazer, segurança, previdência social, proteção à maternidade e à infância. É rol taxativo-ish (12 itens, emenda acrescentou alimentação e transporte).',
    pegadinha: '"Energia elétrica", "saneamento" e "cultura" NÃO estão no art. 6º — caem muito em prova.',
    mnemonico: 'Art. 6º não fala de água, luz nem internet.',
    afirmacao_correta:
      'O rol do art. 6º da Constituição inclui moradia e transporte, expressamente acrescentados por emendas constitucionais.',
    afirmacao_incorreta:
      'O art. 6º da CF/88 relaciona, entre os direitos sociais, o saneamento básico e a energia elétrica.',
  },
  {
    id: 'nacionalidade',
    nome: 'Nacionalidade',
    materia: 'direito-constitucional',
    keywords: ['nacionalidade', 'nato', 'naturalizado', 'perder', 'portugueses', 'privilegio', 'cargo privativo'],
    resumo:
      'Natos: nascidos no Brasil (salvo filho de estrangeiro a serviço do seu país), filhos de brasileiro nato no exterior, etc. Cargos privativos de nato são os 4 do art. 12, §3º: Presidente e vice, Presidente da Câmara, Presidente do STF, carreira diplomática, oficial das Forças Armadas, ministro do STJ.',
    pegadinha:
      'Português com residência no Brasil tem direitos de brasileiro naturalizado, mas nunca cargo privativo de nato; a lista de cargos é cobrada com "espetadinha".',
    mnemonico: 'Top 4 nato: PR, Câmara, STF, Itamaraty (+ FFAA e STJ).',
    afirmacao_correta: 'O cargo de Ministro do STF é privativo de brasileiro nato.',
    afirmacao_incorreta: 'Portugueses com residência no Brasil podem ser nomeados Ministro de Estado das Relações Exteriores.',
  },
  {
    id: 'competencias',
    nome: 'Organização do Estado e competências',
    materia: 'direito-constitucional',
    keywords: ['competencia', 'competencias', 'uniao', 'estado', 'municipio', 'concurrence', 'legislacao concorrente', 'municipal'],
    resumo:
      'Competência privativa da União pode ser delegada por lei complementar. Concorrente: União edita normas gerais, Estados suplementam. Município tem interesse local e suplementa a legislação federal/estadual.',
    pegadinha: 'Dizer que município pode legislar sobre direito do trabalho — não pode; é concorrente União/Estados/DF.',
    mnemonico: 'Privativa = delegável só por lei complementar. Exclusiva = indelegável.',
    afirmacao_correta:
      'Na legislação concorrente, à União cabe normar regras gerais e aos Estados cabe a competência suplementar.',
    afirmacao_incorreta:
      'Compete privativamente aos municípios legislar sobre direito penal e processual penal.',
  },
  {
    id: 'controle-constitucionalidade',
    nome: 'Controle de constitucionalidade',
    materia: 'direito-constitucional',
    keywords: ['controle de constitucionalidade', 'adio de inconstitucionalidade', 'aiao', 'arguição', 'repercussao geral', 'concentrado', 'difuso'],
    resumo:
      'Difuso: qualquer juiz, caso concreto, inter partes. Concentrado: só STF (ADI, ADC, ADPF, ADO), efeitos erga omnes e vinculantes. Legitimados do art. 103 têm rol amplo, e o Governador só questiona norma com interesse específico.',
    pegadinha:
      'Misturar legitimados: Mesa da Câmara Municipal NÃO pode propor ADI; partido político precisa de representação no Congresso.',
    mnemonico: 'Municipal fora do art. 103. Partido precisa de bancada.',
    afirmacao_correta:
      'No controle difuso, qualquer juiz ou tribunal pode declarar inconstitucionalidade no caso concreto, com efeitos entre as partes.',
    afirmacao_incorreta:
      'A Mesa de Câmara Municipal está entre os legitimados para propor ação direta de inconstitucionalidade.',
  },
  {
    id: 'processo-legislativo',
    nome: 'Processo legislativo',
    materia: 'direito-constitucional',
    keywords: ['processo legislativo', 'emenda', 'medida provisoria', 'decreto legislativo', 'quorum', 'veto', 'promulgacao', 'iniciativa'],
    resumo:
      'Emenda à Constituição: 3/5 em dois turnos nas duas Casas, iniciativa de 1/3 Câmara ou Senado, Presidente da República ou mais da metade das Assembleias. MPs entram em vigor imediatamente, com prazo de 60 dias (renovável uma vez).',
    pegadinha:
      'Trocar quórum de emenda (3/5) com o de lei ordinária (maioria simples) é a pegadinha mais comum do tema.',
    mnemonico: 'Emenda = 3/5 x 2 turnos x 2 casas.',
    afirmacao_correta:
      'Proposta de emenda à Constituição deve ser aprovada em dois turnos por três quintos dos respectivos membros da Câmara e do Senado.',
    afirmacao_incorreta:
      'Medida provisória depende de deliberação prévia do Congresso Nacional para entrar em vigor.',
  },

  // ---------------- Direito Administrativo ----------------
  {
    id: 'atos-administrativos',
    nome: 'Atos administrativos',
    materia: 'direito-administrativo',
    keywords: ['ato administrativo', 'atributos', 'requisitos', 'vinculado', 'discricionario', 'anulacao', 'revogacao', 'convalidacao'],
    resumo:
      'Requisitos (COMFI): competência, finalidade, forma, motivo, objeto. Atributos: presunção de legitimidade, imperatividade, autoexecutoriedade, tipicidade. Anulidade por ilegalidade (efeitos retroativos); revogação por conveniência (efeitos prospectivos).',
    pegadinha:
      'Súmula 473: a administração pode revogar o ato legal e inoportuno, mas só anula o ilegal — e revogação não gera direito adquirido a regimes de vantagem quando há lei nova.',
    mnemonico: 'Legal mas ruim = revoga. Ilegal = anula.',
    afirmacao_correta:
      'A anulação do ato administrativo por ilegalidade produz efeitos retroativos, ressalvados direitos de terceiros de boa-fé.',
    afirmacao_incorreta:
      'A revogação do ato administrativo atinge a legalidade e produz efeitos ex tunc obrigatórios.',
  },
  {
    id: 'poderes-administrativos',
    nome: 'Poderes administrativos',
    materia: 'direito-administrativo',
    keywords: ['poder de policia', 'poder discricionario', 'poder hierarquico', 'poder regulamentar', 'poder disciplinar', 'abuso', 'excesso'],
    resumo:
      'Poder de polícia: limita direitos individuais em favor do coletivo — atributos de discricionariedade, autoexecutoriedade e coercibilidade. Poder disciplinar apura infrações de agentes; poder hierárquico organiza a administração, sem criar competência nova.',
    pegadinha:
      'Excesso de poder = vicio de competência. Desvio de finalidade = vício de finalidade (ambos integram o mérito do abuso de poder, mas são diferentes).',
    mnemonico: 'Excesso = poder que não tinha. Desvio = poder que tinha, mas uso errado.',
    afirmacao_correta: 'O excesso de poder configura vício de competência, distinto do desvio de finalidade, que contamina a finalidade do ato.',
    afirmacao_incorreta: 'O poder hierárquico cria competências novas e permite delegação a quem não integra a estrutura do órgão.',
  },
  {
    id: 'licitacao',
    nome: 'Licitação (Lei 14.133/2021)',
    materia: 'direito-administrativo',
    keywords: ['licitacao', '14.133', 'concorrencia', 'pregao', 'dispensa', 'inexigibilidade', 'fase', 'edital', 'critério de julgamento'],
    resumo:
      'Modalidades da 14.133: pregão, concorrência, concurso, leilão e diálogo competitivo. Dispensa é hipótese legal (rol do art. 75); inexigibilidade é inviabilidade de competição (art. 74). Pregão obriga a inversão de fases: julgamento antes de habilitação.',
    pegadinha:
      'A banca diz que "tomada de preços" e "convite" continuam no rol da 14.133 — elas foram extintas.',
    mnemonico: 'Dispensa = poderia competir, a lei autoriza não licitar. Inexigível = não há como competir.',
    afirmacao_correta:
      'A inexigibilidade de licitação pressupõe inviabilidade de competição, como na contratação de fornecedor exclusivo.',
    afirmacao_incorreta:
      'A Lei 14.133/2021 mantém a tomada de preços e o convite entre as modalidades de licitação.',
  },
  {
    id: 'improbidade',
    nome: 'Improbidade administrativa',
    materia: 'direito-administrativo',
    keywords: ['improbidade', '8.429', 'dolo', 'enriquecimento', 'prejuizo ao erario', 'principios', 'sancao', 'lesao'],
    resumo:
      'Após a Lei 14.230/2021, exige-se DOLO específico de lesar o erário ou atentar contra princípios; a modalidade culposa do art. 10 foi extinta. Não há mais "improbidade por violação a princípio sem dolo".',
    pegadinha:
      'Questões antigas falam em "negligência" como fonte de improbidade — hoje não existe mais conduta culposa.',
    mnemonico: 'Improbidade hoje = só dolo.',
    afirmacao_correta:
      'A Lei 14.230/2021 exige dolo de lesar o erário para caracterizar improbidade, afastando a modalidade culposa.',
    afirmacao_incorreta:
      'Configura improbidade a conduta culposa que gere mera irregularidade formal sem intenção de lesar os cofres públicos.',
  },
  {
    id: 'servidores-publicos',
    nome: 'Agentes públicos e regime jurídico',
    materia: 'direito-administrativo',
    keywords: ['servidor publico', 'regime juridico', 'estabilidade', 'concurso', 'cessao', 'acumulacao', 'sindicancia', 'processo administrativo disciplinar', 'adpf 475'],
    resumo:
      'Estabilidade após 3 anos de efetivo exercício (art. 41). Acumulação remunerada só para dois cargos de professor, um de professor com técnico/científico e dois de profissionais de saúde. Perda do cargo de estável exige sentença judicial transitada ou PAD/Processo de avaliação com ampla defesa (ADPF 510 e ADI 5.576 alteraram o rito).',
    pegadinha:
      'Confundem o estágio probatório (3 anos, avaliação de desempenho) com a estabilidade, e o prazo decadencial do PAD.',
    mnemonico: '3 anos = estabilidade. Cargo técnico + professor = pode acumular.',
    afirmacao_correta: 'O servidor nomeado para cargo de provimento efetivo adquire estabilidade após três anos de efetivo exercício.',
    afirmacao_incorreta: 'A perda do cargo do servidor estável pode ser determinada por mera portaria da autoridade máxima, sem contraditório.',
  },
  {
    id: 'organizacao-administrativa',
    nome: 'Organização administrativa',
    materia: 'direito-administrativo',
    keywords: ['administracao direta', 'autarquia', 'fundacao', 'empresa publica', 'sociedade de economia mista', 'descentralizacao', 'hierarquia'],
    resumo:
      'Administração direta = União, estados, DF e municípios (sem personalidade própria). Autarquias: personalidade jurídica de direito público. EPE e SEM: personalidade de direito privado, SEM tem ações em bolsa e kontrolador estadual/municipal, EPE pode ser da União ou entes.',
    pegadinha:
      'SEM é constituída sob forma de sociedade anônima e depende de autorização por lei para ser criada; autarquia depende de lei específica para existir.',
    mnemonico: 'Autarquia = lei cria. Empresa pública = capital 100% público, forma EPP/S.A., autorizadas por lei.',
    afirmacao_correta:
      'A sociedade de economia mista depende de autorização por lei específica para ser constituída e adota forma de sociedade anônima.',
    afirmacao_incorreta:
      'Os ministérios integram a administração indireta por possuírem personalidade jurídica própria e autonomia financeira.',
  },
  {
    id: 'responsabilidade-civil',
    nome: 'Responsabilidade civil do Estado',
    materia: 'direito-administrativo',
    keywords: ['responsabilidade civil', 'objetiva', 'dano', 'nexo causal', 'omissao', 'conduta comissiva', 'regressiva'],
    resumo:
      'Regra: responsabilidade objetiva do Estado (teoria do risco administrativo) — basta conduta, dano e nexo. Omissão e casos de dano por_third: em regra subjetiva (dolo/culpa do agente), com responsabilidade solidária em condutas comissivas.',
    pegadinha:
      'A banca apresenta omissão como sempre gerando responsabilidade objetiva — não gera; exige-se dolo ou culpa, salvo dever específico de vigilância.',
    mnemonico: 'Agir = objetiva. Deixar de agir = subjetiva.',
    afirmacao_correta:
      'Na responsabilidade extracontratual por conduta comissiva, basta demonstrar conduta, dano e nexo causal, sem prova de culpa.',
    afirmacao_incorreta:
      'A responsabilidade do Estado por omissão é sempre objetiva, independentemente de dolo ou culpa do agente.',
  },
  {
    id: 'processo-administrativo',
    nome: 'Processo administrativo (Lei 9.784)',
    materia: 'direito-administrativo',
    keywords: ['processo administrativo', '9.784', 'recursos', 'prazo', 'arquivamento', 'anulacao', 'convalidacao', 'motivacao'],
    resumo:
      'Regra: prazo de 10 dias quando a lei não fixar. Recurso administrativo admite juízo de retratação (art. 56, §1º). Não se admite recurso contra ato administrativo de mero expediente. Direito de petição não exige advogado.',
    pegadinha: 'Confundir o prazo geral de 10 dias com 5 ou 15 — é cobrança de memória pura.',
    mnemonico: 'Lei 9.784 sem prazo = 10 dias.',
    afirmacao_correta:
      'Na Lei 9.784/1999, salvo disposição legal específica, o prazo para prática de ato no processo administrativo é de 10 dias.',
    afirmacao_incorreta:
      'O recurso administrativo no âmbito da Lei 9.784/1999 não admite juízo de retratação pela autoridade que proferiu a decisão.',
  },
];

export const TOPICOS_POR_MATERIA = MATERIAS_LEXICAS.reduce<Record<string, TopicoDef[]>>(
  (acc, m) => {
    acc[m.slug] = TOPICOS.filter((t) => t.materia === m.slug);
    return acc;
  },
  {},
);

/** Palavras que, no enunciado, sinalizam pegadinha de generalização. */
export const RESTRITIVAS = [
  'sempre',
  'nunca',
  'jamais',
  'somente',
  'apenas',
  'exclusivamente',
  'unicamente',
  'prescinde',
  'independe',
  'obrigatoriamente',
  'em hipotese alguma',
  'vedada em qualquer',
  'todo',
  'qualquer',
  'qualquer que',
  'nao ha excecao',
  'independentemente de',
];

/** Sinalizam que a questão pede a alternativa que NÃO se encaixa. */
export const EXCLUDENTES = [
  'exceto',
  'excepto',
  'incorreta',
  'incorretos',
  'errada',
  'erronea',
  'nao constitui',
  'nao e',
  'falsa',
  'falso',
  'menos',
  'a unica alternativa',
];

export const SINALIZADORES_MEMORIA = [
  'prazo',
  'dias',
  'anos',
  'meses',
  'artigo',
  'art',
  'lei',
  'percentual',
  'por cento',
  'quorum',
  'competencia privativa',
  'sumula',
];

export const STOPWORDS = new Set([
  'a',
  'o',
  'as',
  'os',
  'um',
  'uma',
  'de',
  'da',
  'do',
  'das',
  'dos',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'para',
  'por',
  'com',
  'sem',
  'que',
  'se',
  'ao',
  'aos',
  'aas',
  'ou',
  'e',
  'sao',
  'ser',
  'esta',
  'este',
  'isso',
  'sobre',
  'entre',
  'conforme',
  'julgue',
  'assinale',
  'alternativa',
  'correta',
  'item',
  'certo',
  'errado',
  'qual',
  'quais',
  'como',
  'quando',
  'tambem',
  'ainda',
  'mais',
  'menos',
  'cada',
  'seu',
  'sua',
  'seus',
  'suas',
]);
