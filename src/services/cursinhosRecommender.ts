/**
 * Motor de recomendação de cursinhos preparatórios.
 *
 * Recebe o perfil do edital (nome do concurso, área e banca) e retorna
 * um ranking de 3 recomendações personalizadas baseadas em curadoria.
 */

export interface RecomendacaoCursinho {
  nome: string;
  tag_destaque: string;
  motivo_ia: string;
  url_busca: string;
}

export interface PerfilEdital {
  nome_concurso: string;
  area_concurso: 'Policial' | 'Tribunais' | 'Fiscal e Controle' | 'Administrativa' | 'Bancária' | 'Saúde' | 'Geral';
  banca: string;
}

/**
 * Gera uma URL de busca limpa no Google combinando cursinho + nome do concurso.
 * Preparada para ser substituída por links de afiliado no futuro.
 */
function gerarUrlBusca(cursinho: string, nomeConcurso: string): string {
  const query = encodeURIComponent(`${cursinho} ${nomeConcurso} curso preparatório`);
  return `https://www.google.com/search?q=${query}`;
}

/**
 * Gera o motivo dinâmico explicando por que o cursinho encaixa com o perfil.
 */
function gerarMotivo(cursinho: string, perfil: PerfilEdital): string {
  const { area_concurso, banca, nome_concurso } = perfil;
  
  const motivos: Record<string, Record<string, string>> = {
    'Direção Concursos': {
      'Fiscal e Controle': `Especializado em carreiras fiscais e de controle, com foco em Auditoria Fiscal, Controladoria e Receitas Estaduais. Perfeito para ${nome_concurso}.`,
      default: `Plataforma completa com material atualizado para ${nome_concurso}.`,
    },
    'Estratégia Concursos': {
      default: `Material em PDF aprofundado e atualizado pós-edital. Ideal para quem busca comprehensividade em ${area_concurso}.`,
      'Policial': `Excelente para carreiras policiais com foco em lei seca e legislação especial. ${nome_concurso} cobrado com profundidade.`,
      'Fiscal e Controle': `PDFs completos e atualizados para areas fiscais e de controle. Material denso e aprofundado para ${nome_concurso}.`,
    },
    'Tec Concursos': {
      'Fiscal e Controle': `Banco de questões avançado específico para carreiras fiscais. Milhares de questões comentadas de ${nome_concurso}.`,
      default: `Plataforma de questões com filtros avançados. Essencial para treino massivo em ${area_concurso}.`,
    },
    'Gran Cursos Online': {
      default: `Videoaulas com didática diferenciada e perfil dos professores. Excelente para quem aprende melhor assistindo.`,
      'Policial': `Videoaulas focadas em legislações especiais policiais. Didática acessível para ${nome_concurso}.`,
      'Tribunais': `Material completo pós-edital com videoaulas atualizadas. Forte em Direito Processual para ${nome_concurso}.`,
      'Bancária': `Especialização em concursos bancários com foco em conhecimento bancário e vendas. Ideal para ${nome_concurso}.`,
    },
    'Qconcursos': {
      default: `Maior plataforma de questões do Brasil. Treino massivo e estatísticas de desempenho para ${area_concurso}.`,
      'Policial': `Questões de concursos policiais anteriores com gabaritos comentados. Essencial para ${nome_concurso}.`,
      'Tribunais': `Acervo extenso de questões de tribunais com filtros por banca e tópico. Perfeito para ${nome_concurso}.`,
    },
  };

  const motivoEspecifico = motivos[cursinho]?.[area_concurso] ?? motivos[cursinho]?.default ?? `Plataforma recomendada para ${area_concurso}.`;
  
  // Adiciona menção à banca se informada
  if (banca && banca !== 'Não informada') {
    return `${motivoEspecifico} Plataforma com questões no estilo da ${banca}.`;
  }
  
  return motivoEspecifico;
}

/**
 * Retorna o ranking de 3 recomendações personalizadas baseadas no perfil do edital.
 */
export function recomendarCursinhos(perfil: PerfilEdital): RecomendacaoCursinho[] {
  const { area_concurso, nome_concurso, banca } = perfil;
  
  let recomendacoes: Array<{ nome: string; tag_destaque: string }> = [];

  // Regras de curadoria por área
  switch (area_concurso) {
    case 'Fiscal e Controle':
      recomendacoes = [
        { nome: 'Direção Concursos', tag_destaque: 'Especialista em Carreiras Fiscais' },
        { nome: 'Estratégia Concursos', tag_destaque: 'Melhor Material em PDF' },
        { nome: 'Tec Concursos', tag_destaque: 'Essencial para Questões Avançadas' },
      ];
      break;

    case 'Policial':
      recomendacoes = [
        { nome: 'Estratégia Concursos', tag_destaque: 'Foco em Lei Seca e Legislação Especial' },
        { nome: 'Gran Cursos Online', tag_destaque: 'Videoaulas com Didática Policial' },
        { nome: 'Qconcursos', tag_destaque: 'Treino Massivo de Questões Policiais' },
      ];
      break;

    case 'Tribunais':
    case 'Administrativa':
    case 'Bancária':
      recomendacoes = [
        { nome: 'Gran Cursos Online', tag_destaque: 'Melhor Didática e Videoaulas' },
        { nome: 'Estratégia Concursos', tag_destaque: 'Material Completo Pós-Edital' },
        { nome: 'Qconcursos', tag_destaque: 'Maior Banco de Questões do Brasil' },
      ];
      break;

    case 'Saúde':
    case 'Geral':
    default:
      recomendacoes = [
        { nome: 'Gran Cursos Online', tag_destaque: 'Videoaulas Acessíveis e Didáticas' },
        { nome: 'Estratégia Concursos', tag_destaque: 'PDFs Atualizados e Completos' },
        { nome: 'Qconcursos', tag_destaque: 'Questões Ilimitadas e Estatísticas' },
      ];
      break;
  }

  // Gera as recomendações completas com motivo e URL
  return recomendacoes.map((rec) => ({
    nome: rec.nome,
    tag_destaque: rec.tag_destaque,
    motivo_ia: gerarMotivo(rec.nome, perfil),
    url_busca: gerarUrlBusca(rec.nome, nome_concurso),
  }));
}