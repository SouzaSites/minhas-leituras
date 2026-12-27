// Ofensiva, níveis, metas e conquistas: todas as regras num lugar só, sem tela.
const Jornada = (() => {
  const T = typeof Tempo !== 'undefined' ? Tempo : require('./tempo.js');
  const A = typeof Atividade !== 'undefined' ? Atividade : require('./atividade.js');
  const E = typeof Estante !== 'undefined' ? Estante : require('./estante.js');
  const M = typeof Metricas !== 'undefined' ? Metricas : require('./metricas.js');

  /* Os níveis de sempre, por minutos lidos: ninguém perde o que já conquistou. */
  const NIVEIS = [[0, 'Iniciante'], [60, 'Curioso'], [300, 'Leitor'], [1000, 'Devorador de livros'], [3000, 'Mestre'], [6000, 'Lenda']];
  const PROTECOES_POR_MES = 2;

  /* [id, nome, descrição, critério, categoria, medalha, símbolo, medida, alvo, secreta]
     Os ids antigos foram mantidos: o critério é o mesmo, só o nome foi afinado. */
  const LINHAS = [
    ['primeira', 'Primeira Estrela', 'Toda galáxia começa num ponto.', 'Registre a primeira sessão de leitura', 'passos', 'bronze', 'estrelaLivro', 'sessoes', 1],
    ['capitulo', 'Primeiro Capítulo', 'As primeiras páginas ficaram para trás.', 'Registre páginas lidas', 'passos', 'bronze', 'pagina', 'paginas', 1],
    ['livro1', 'Livro Concluído', 'O primeiro mundo explorado.', 'Termine um livro', 'passos', 'bronze', 'livro', 'livros', 1],

    ['s3', 'Primeiro Impulso', 'O hábito começou a acender.', 'Leia 3 dias seguidos', 'consistencia', 'bronze', 'chama', 'recorde', 3],
    ['s7', 'Órbita Inicial', 'Uma semana inteira em movimento.', 'Leia 7 dias seguidos', 'consistencia', 'prata', 'orbita', 'recorde', 7],
    ['s15', 'Sequência Crescente', 'A luz está ganhando força.', 'Leia 15 dias seguidos', 'consistencia', 'prata', 'cometa', 'recorde', 15],
    ['s30', 'Órbita Constante', 'Um mês inteiro em órbita.', 'Leia 30 dias seguidos', 'consistencia', 'ouro', 'planeta', 'recorde', 30],
    ['s60', 'Guia das Estrelas', 'Seu caminho já orienta o céu.', 'Leia 60 dias seguidos', 'consistencia', 'ouro', 'bussola', 'recorde', 60],
    ['s100', 'Guardião da Constelação', 'Cem noites acesas.', 'Leia 100 dias seguidos', 'consistencia', 'cosmica', 'constelacao', 'recorde', 100],
    ['s180', 'Horizonte Literário', 'Meio ano de histórias.', 'Leia 180 dias seguidos', 'consistencia', 'cosmica', 'horizonte', 'recorde', 180],
    ['s365', 'Ano de Constelação', 'Uma volta completa ao redor do sol.', 'Leia 365 dias seguidos', 'consistencia', 'cosmica', 'coroa', 'recorde', 365],

    ['h1', 'Luz Inicial', 'A primeira hora bem guardada.', 'Some 1 hora de leitura', 'tempo', 'bronze', 'lampejo', 'horas', 1],
    ['maratona', 'Maratona', 'Fôlego de viajante.', 'Faça uma sessão de 60 minutos', 'tempo', 'bronze', 'ampulheta', 'maiorSessao', 60],
    ['h10', 'Nebulosa Literária', 'Dez horas entre histórias.', 'Some 10 horas de leitura', 'tempo', 'prata', 'nebulosa', 'horas', 10],
    ['h50', 'Órbita de Leitura', 'Cinquenta horas bem vividas.', 'Some 50 horas de leitura', 'tempo', 'ouro', 'orbita', 'horas', 50],
    ['h100', 'Ano-Luz', 'A sua luz já viajou longe.', 'Some 100 horas de leitura', 'tempo', 'ouro', 'radiante', 'horas', 100],
    ['h500', 'Horizonte Estelar', 'Quinhentas horas de universo.', 'Some 500 horas de leitura', 'tempo', 'cosmica', 'horizonte', 'horas', 500],

    ['p100', 'Explorador de Páginas', 'A travessia começou.', 'Registre 100 páginas', 'paginas', 'bronze', 'pagina', 'paginas', 100],
    ['p1000', 'Caminho Literário', 'Mil páginas de estrada.', 'Registre 1.000 páginas', 'paginas', 'prata', 'caminho', 'paginas', 1000],
    ['p5000', 'Grande Travessia', 'Poucos chegam tão longe.', 'Registre 5.000 páginas', 'paginas', 'ouro', 'monte', 'paginas', 5000],

    ['l5', 'Primeira Constelação', 'Cinco estrelas já se ligam.', 'Termine 5 livros', 'livros', 'prata', 'constelacao', 'livros', 5],
    ['l10', 'Biblioteca em Expansão', 'Sua estante está crescendo.', 'Termine 10 livros', 'livros', 'ouro', 'pilha', 'livros', 10],
    ['l25', 'Colecionador de Histórias', 'Vinte e cinco mundos visitados.', 'Termine 25 livros', 'livros', 'ouro', 'coroa', 'livros', 25],
    ['l50', 'Universo Literário', 'Você tem um céu inteiro.', 'Termine 50 livros', 'livros', 'cosmica', 'universo', 'livros', 50],

    ['c1', 'Primeira Memória', 'Uma frase guardada para depois.', 'Salve a primeira citação', 'diario', 'bronze', 'aspas', 'citacoes', 1],
    ['a1', 'Margens Literárias', 'Seus pensamentos ao lado do texto.', 'Salve a primeira anotação', 'diario', 'bronze', 'pena', 'anotacoes', 1],
    ['c10', 'Coleção de Frases', 'Um caderno que já diz muito sobre você.', 'Salve 10 citações', 'diario', 'prata', 'aspas', 'citacoes', 10],
    ['r5', 'Pensamento Literário', 'Ler também é pensar sobre o que se leu.', 'Escreva 5 reflexões', 'diario', 'prata', 'pensamento', 'reflexoes', 5],

    ['coruja', 'Coruja', 'A noite é sua.', 'Leia 5 vezes depois das 22h', 'exploracao', 'bronze', 'lua', 'noite', 5],
    ['aurora', 'Aurora', 'O dia começa com uma página.', 'Leia 5 vezes antes das 8h', 'exploracao', 'bronze', 'sol', 'manha', 5],

    ['periodos', 'Todas as Horas', 'Manhã, tarde e noite: qualquer hora é hora.', 'Leia em três períodos diferentes do dia', 'secretas', 'prata', 'relogio', 'periodos', 3, true],
    ['generos', 'Mapa de Mundos', 'Cada gênero, um céu diferente.', 'Termine livros de 3 gêneros diferentes', 'secretas', 'ouro', 'mapa', 'generos', 3, true],
    ['releitura', 'De Volta ao Começo', 'Algumas histórias pedem outra visita.', 'Conclua uma releitura', 'secretas', 'prata', 'ciclo', 'releituras', 1, true],
    ['meses', 'Volta ao Sol', 'Nenhum mês ficou em silêncio.', 'Registre leituras nos 12 meses de um ano', 'secretas', 'cosmica', 'sol', 'meses', 12, true],
  ];
  const CONQUISTAS = LINHAS.map(([id, nome, descricao, criterio, categoria, medalha, simbolo, medida, alvo, secreta = false]) =>
    ({ id, nome, descricao, criterio, categoria, medalha, simbolo, medida, alvo, secreta }));
  const CATEGORIAS_MEDALHA = { passos: 'Primeiros passos', consistencia: 'Consistência', tempo: 'Tempo de leitura', paginas: 'Páginas', livros: 'Livros concluídos', diario: 'Diário literário', exploracao: 'Exploração', secretas: 'Secretas' };
  const NOMES_MEDALHA = { bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro', cosmica: 'Cósmica' };
  const PESO = { bronze: 1, prata: 2, ouro: 3, cosmica: 4 };
  const MARCOS = CONQUISTAS.filter(c => c.medida === 'recorde').map(c => c.alvo);

  const ontemDe = d => A.somarDia(d, -1);

  /* Ofensiva: só dias lidos contam. Um dia protegido mantém a ligação, sem somar. */
  function ofensiva(sessoes, protecoes, agora) {
    const lidos = T.dias(sessoes), guardados = new Set(protecoes || []);
    const hoje = T.dia(agora), liga = d => lidos.has(d) || guardados.has(d);
    let d = liga(hoje) ? hoje : ontemDe(hoje), atual = 0; // hoje ainda não acabou
    while (liga(d)) { if (lidos.has(d)) atual++; d = ontemDe(d); }

    let n = 0, inicio = '', fim = '', anterior = '', melhor = { dias: 0, de: null, ate: null };
    const anos = {}, porAno = {}; // a sequência inteira vale para o ano em que chegou àquele tamanho
    for (const x of [...new Set([...lidos, ...guardados])].sort()) {
      if (ontemDe(x) !== anterior) { n = 0; inicio = ''; }
      anterior = x;
      if (!lidos.has(x)) continue;
      n++; inicio ||= x; fim = x;
      if (n > melhor.dias) melhor = { dias: n, de: inicio, ate: fim };
      anos[x.slice(0, 4)] = Math.max(anos[x.slice(0, 4)] || 0, n);
      if (n > (porAno[x.slice(0, 4)]?.dias || 0)) porAno[x.slice(0, 4)] = { dias: n, de: inicio, ate: fim };
    }
    const estado = lidos.has(hoje) ? 'feito' : atual ? 'aberta' : lidos.size ? 'recomeco' : 'nova';
    return { atual, recorde: melhor, anos, porAno, estado, proximo: MARCOS.find(m => m > atual) || null };
  }

  /* Só o dia de ontem pode ser protegido, se havia uma sequência até anteontem. */
  function podeProteger(sessoes, protecoes, agora) {
    const lidos = T.dias(sessoes), ontem = ontemDe(T.dia(agora)), antes = ontemDe(ontem);
    const usadas = (protecoes || []).filter(d => d.startsWith(T.dia(agora).slice(0, 7))).length;
    const podia = !lidos.has(ontem) && !(protecoes || []).includes(ontem) && (lidos.has(antes) || (protecoes || []).includes(antes));
    return { dia: ontem, restam: Math.max(0, PROTECOES_POR_MES - usadas), pode: podia && usadas < PROTECOES_POR_MES };
  }

  function nivel(minutos) {
    const i = NIVEIS.findLastIndex(([m]) => minutos >= m), prox = NIVEIS[i + 1];
    return { i, numero: i + 1, nome: NIVEIS[i][1], minutos, prox: prox ? { minutos: prox[0], nome: prox[1] } : null,
      parte: prox ? (minutos - NIVEIS[i][0]) / (prox[0] - NIVEIS[i][0]) * 100 : 100 };
  }

  /* Os números de onde saem todas as medalhas. */
  function medidas(dados, agora) {
    const sessoes = dados.sessoes || [], livros = dados.livros || [], diario = dados.diario || [];
    const comHora = sessoes.filter(s => !s.semHora).map(s => new Date(s.inicio).getHours());
    const meses = new Map();
    for (const d of T.dias(sessoes)) (meses.get(d.slice(0, 4)) || meses.set(d.slice(0, 4), new Set()).get(d.slice(0, 4))).add(d.slice(5, 7));
    const lidos = livros.filter(E.jaLido);
    const valido = t => diario.filter(r => r.tipo === t && (r.texto || '').trim().length >= (t === 'citacao' ? 1 : 10)).length;
    const segundos = sessoes.reduce((a, s) => a + s.segundos, 0);
    return {
      sessoes: sessoes.length,
      segundos,
      paginas: sessoes.reduce((a, s) => a + Math.max(0, s.paginas || 0), 0),
      livros: lidos.length,
      recorde: ofensiva(sessoes, dados.protecoes, agora).recorde.dias,
      horas: segundos / 3600,
      maiorSessao: Math.floor(Math.max(0, ...sessoes.map(s => s.segundos)) / 60),
      citacoes: valido('citacao') + livros.reduce((a, l) => a + (l.frases?.length || 0), 0),
      anotacoes: valido('anotacao'),
      reflexoes: valido('reflexao') + livros.filter(l => (l.anotacoes || '').trim().length >= 10).length,
      noite: comHora.filter(h => h >= 22 || h < 5).length,
      manha: comHora.filter(h => h >= 5 && h < 8).length,
      periodos: new Set(comHora.map(h => h >= 5 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite')).size,
      generos: new Set(lidos.map(l => l.genero).filter(g => g && g !== 'Outro')).size,
      releituras: livros.filter(l => E.conclusoes(l).length >= 2).length,
      meses: Math.max(0, ...[...meses.values()].map(m => m.size)),
    };
  }

  /* Uma medalha obtida fica: é um marco do caminho, mesmo que o histórico mude depois.
     Na primeira vez, o que já estava no histórico entra sem data, porque não sabemos quando foi. */
  function avaliar(dados, agora) {
    const recuperando = !dados.conquistas;
    dados.conquistas ||= {};
    const m = medidas(dados, agora), novas = [];
    for (const c of CONQUISTAS) {
      if (dados.conquistas[c.id] || m[c.medida] < c.alvo) continue;
      dados.conquistas[c.id] = recuperando ? { em: null, recuperada: true } : { em: agora };
      novas.push(c.id);
    }
    const n = nivel(Math.floor(m.segundos / 60)).i;
    const subiu = !recuperando && n > (dados.nivelVisto ?? 0) ? n : null;
    dados.nivelVisto = Math.max(n, dados.nivelVisto ?? 0);
    // recorde novo: a sequência de agora passou a melhor anterior (celebra uma vez por sequência)
    const o = ofensiva(dados.sessoes || [], dados.protecoes, agora);
    let recorde = null;
    if (o.atual && o.atual === o.recorde.dias && o.recorde.de !== dados.recordeFestejado) {
      const antes = ofensiva((dados.sessoes || []).filter(x => T.dia(x.inicio) < o.recorde.de), dados.protecoes, agora).recorde.dias;
      if (antes >= 3 && o.atual > antes) { if (!recuperando) recorde = o.atual; dados.recordeFestejado = o.recorde.de; }
    }
    return { novas, recuperando, nivel: subiu, recorde };
  }

  function metas(dados, agora) {
    const hoje = T.dia(agora), mapa = A.indice(dados.sessoes || []);
    const soma = (de, ate) => M.totais(mapa, de, ate);
    const semana = M.intervalo('semana', hoje), mes = M.intervalo('mes', hoje), ano = hoje.slice(0, 4);
    const d = mapa.get(hoje);
    return [
      { id: 'meta', nome: 'Hoje', atual: Math.floor((d?.segundos || 0) / 60), alvo: dados.meta || 20, unidade: 'min' },
      { id: 'metaLivros', nome: `Livros em ${ano}`, atual: M.concluidos(dados.livros || [], `${ano}-01-01`, `${ano}-12-31`).length, alvo: dados.metaLivros || 12, unidade: 'livros' },
      dados.metaPaginas && { id: 'metaPaginas', nome: 'Páginas hoje', atual: d?.paginas || 0, alvo: dados.metaPaginas, unidade: 'páginas' },
      dados.metaSemana && { id: 'metaSemana', nome: 'Nesta semana', atual: Math.floor(soma(semana.de, semana.ate).segundos / 60), alvo: dados.metaSemana, unidade: 'min' },
      dados.metaPaginasMes && { id: 'metaPaginasMes', nome: 'Páginas no mês', atual: soma(mes.de, mes.ate).paginas, alvo: dados.metaPaginasMes, unidade: 'páginas' },
    ].filter(Boolean);
  }

  return { NIVEIS, CONQUISTAS, CATEGORIAS_MEDALHA, NOMES_MEDALHA, PESO, MARCOS, PROTECOES_POR_MES, ofensiva, podeProteger, nivel, medidas, avaliar, metas };
})();

if (typeof module !== 'undefined') module.exports = Jornada;
