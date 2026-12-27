// Catálogo da Citação do Dia. Só entra frase conferida no texto da fonte e de obra em domínio público
// (autor morto há mais de 70 anos). A grafia foi atualizada; as palavras são as do original.
// Exceção aceita pelo dono do app em 2026-12-27: trecho curto de obra protegida, com crédito, copiado do exemplar
// (nunca de memória). Marcar 'protegida: true' (sem compartilhar), edição, tradução e página.
// Para acrescentar: conferir na fonte, preencher todos os campos. Imagem própria: "imagem: 'arquivo.jpg', credito: '…'".
const CITACOES = (() => {
  const WS = 'https://pt.wikisource.org/wiki/';
  const PD = 'Domínio público';
  const c = (id, autor, obra, fonte, edicao, categoria, arte, texto, extra = {}) =>
    ({ id, autor, obra, fonte: WS + encodeURI(fonte.replace(/ /g, '_')), edicao, direitos: PD, categoria, idioma: 'pt', arte, texto, ...extra });
  // trechos enviados pelo dono do app; falta anotar tradução e página
  const ness = [
    ['ness-acoes', 'Você não escreve sua vida com palavras. Você escreve com ações.', 'Coragem'],
    ['ness-historias', 'Histórias são importantes. Elas podem ser mais importantes do que qualquer coisa. Se carregarem a verdade.', 'Leitura'],
    ['ness-mentir', 'Às vezes as pessoas precisam mentir para si mesmas acima de tudo.', 'Reflexão'],
    ['ness-meio', 'Nem sempre há um mocinho. Nem sempre há um bandido. A maioria das pessoas fica no meio-termo.', 'Reflexão'],
    ['ness-selvagem', 'Histórias são o que há de mais selvagem. Histórias perseguem, mordem e caçam.', 'Criatividade'],
  ].map(([id, texto, categoria]) => ({ id, texto, categoria, autor: 'Patrick Ness', obra: 'Sete Minutos Depois da Meia-Noite', arte: 'arvore', idioma: 'pt', fonte: '',
    edicao: 'Enviada por quem leu; tradução e página não informadas', direitos: 'Trecho curto com crédito', protegida: true }));
  const herbert = [
    ['herbert-medo', 'Duna', 'Não terei medo. O medo mata a mente. O medo é a pequena morte que leva à aniquilação total.', 'Coragem', 'deserto'],
    ['herbert-misterio', 'Duna', 'O mistério da vida não é um problema a ser resolvido, mas uma realidade a ser vivenciada.', 'Reflexão', 'deserto'],
    ['herbert-sonhos', 'Duna', 'Sonhos rendem boas histórias, mas tudo o que importa acontece quando estamos acordados.', 'Inspiração', 'deserto'],
    ['herbert-destruir', 'Duna', 'O poder de destruir uma coisa é o controle absoluto sobre ela.', 'Reflexão', 'deserto'],
    ['herbert-poder', 'Duna', 'Não é que o poder corrompa; ele é magnético para os corruptíveis.', 'Reflexão', 'deserto'],
    ['herbert-profecia', 'Duna', 'É com essa profecia que eles nos escravizam.', 'Reflexão', 'deserto'],
  ].map(([id, obra, texto, categoria, arte]) => ({ id, obra, texto, categoria, arte, autor: 'Frank Herbert', idioma: 'pt', fonte: '',
    edicao: 'Enviada por quem leu; tradução e página não informadas', direitos: 'Trecho curto com crédito', protegida: true }));
  const chuck = [
    ['king-universo', 'A cada ano da sua vida, esse mundo dentro da sua cabeça vai ficar maior, mais brilhante, mais detalhado e complexo. Vai ser um universo inteiro.', 'Inspiração', 'noite'],
    ['king-sol', 'Você tem um raio de sol brilhante bem à sua frente, e eu sei que você vai entrar direto nele.', 'Esperança', 'entardecer'],
  ].map(([id, texto, categoria, arte]) => ({ id, texto, categoria, arte, autor: 'Stephen King', obra: 'A Vida de Chuck', idioma: 'pt', fonte: '',
    edicao: 'Enviada por quem leu; tradução e página não informadas', direitos: 'Trecho curto com crédito', protegida: true }));
  // a ordem alterna autores e temas
  const lista = [
    c('pessoa-mar', 'Fernando Pessoa', '“Mar Português”, Mensagem', 'Página:Mensagem.djvu/68', 'Mensagem (1934)', 'Coragem', 'mar',
      'Tudo vale a pena\nSe a alma não é pequena.'),
    c('bilac-estrelas', 'Olavo Bilac', 'Via Láctea, XIII', 'Via Láctea', 'Transcrição do Wikisource', 'Romance', 'noite',
      'Amai para entendê-las!\nPois só quem ama pode ter ouvido\nCapaz de ouvir e de entender estrelas.'),
    c('castro-semeia', 'Castro Alves', '“O Livro e a América”, Espumas Flutuantes', 'Página:Espumas fluctuantes (corr. e augm.).djvu/30', 'Espumas Flutuantes', 'Leitura', 'papel',
      'Oh! Bendito o que semeia\nLivros… livros à mão cheia…\nE manda o povo pensar!'),
    c('reis-inteiro', 'Ricardo Reis (Fernando Pessoa)', 'Odes', 'Para ser grande, sê inteiro', 'Transcrição do Wikisource', 'Inspiração', 'lua',
      'Para ser grande, sê inteiro: nada\nTeu exagera ou exclui.\nSê todo em cada coisa. Põe quanto és\nNo mínimo que fazes.'),
    c('machado-livros', 'Machado de Assis', '“Livros e Flores”, Falenas', 'Página:Phalenas.pdf/77', 'Falenas (1870)', 'Romance', 'jardim',
      'Teus olhos são meus livros.\nQue livro há aí melhor,\nEm que melhor se leia\nA página do amor?'),
    c('caeiro-rio', 'Alberto Caeiro (Fernando Pessoa)', 'O Guardador de Rebanhos, XX', 'Página:Athena, 4.pdf/27', 'Revista Athena, nº 4', 'Pequenas coisas', 'rio',
      'O Tejo é mais belo que o rio que corre pela minha aldeia,\nMas o Tejo não é mais belo que o rio que corre pela minha aldeia\nPorque o Tejo não é o rio que corre pela minha aldeia.'),
    c('dias-tamoio', 'Gonçalves Dias', '“Canção do Tamoio”, Últimos Cantos', 'Página:Ultimos cantos- poesias.pdf/55', 'Últimos Cantos', 'Coragem', 'colinas',
      'Não chores, meu filho;\nNão chores, que a vida\nÉ luta renhida:\nViver é lutar.'),
    c('camoes-amor', 'Luís de Camões', 'Sonetos', 'Página:Obras completas de Luis de Camões II (1843).djvu/115', 'Obras completas, 1843, vol. II', 'Romance', 'entardecer',
      'Amor é um fogo que arde sem se ver;\nÉ ferida que dói e não se sente;\nÉ um contentamento descontente;\nÉ dor que desatina sem doer.'),
    c('pessoa-infante', 'Fernando Pessoa', '“O Infante”, Mensagem', 'Página:Mensagem.djvu/55', 'Mensagem (1934)', 'Criatividade', 'mar',
      'Deus quer, o homem sonha, a obra nasce.'),
    c('dias-exilio', 'Gonçalves Dias', '“Canção do Exílio”, Primeiros Cantos', 'Página:Primeiros cantos- poesias.pdf/13', 'Primeiros Cantos', 'Afeto', 'noite',
      'Nosso céu tem mais estrelas,\nNossas várzeas têm mais flores,\nNossos bosques têm mais vida,\nNossa vida mais amores.'),
    c('castro-alma', 'Castro Alves', '“O Livro e a América”, Espumas Flutuantes', 'Página:Espumas fluctuantes (corr. e augm.).djvu/30', 'Espumas Flutuantes', 'Aprendizado', 'papel',
      'O livro caindo n’alma\nÉ germe — que faz a palma,\nÉ chuva — que faz o mar.'),
    c('reis-destino', 'Ricardo Reis (Fernando Pessoa)', '“Segue o teu destino”, Odes', 'Segue o teu destino', 'Transcrição do Wikisource', 'Reflexão', 'jardim',
      'Segue o teu destino,\nRega as tuas plantas,\nAma as tuas rosas.'),
    c('camoes-mudanca', 'Luís de Camões', 'Sonetos', 'Página:Obras completas de Luis de Camões II (1843).djvu/103', 'Obras completas, 1843, vol. II', 'Reflexão', 'colinas',
      'Mudam-se os tempos, mudam-se as vontades,\nMuda-se o ser, muda-se a confiança:\nTodo o mundo é composto de mudança,\nTomando sempre novas qualidades.'),
    // redação enviada pelo dono do app
    { id: 'king-multidoes', autor: 'Stephen King', obra: 'A Vida de Chuck', texto: 'Eu sou maravilhoso, mereço ser maravilhoso e contenho multidões.', arte: 'noite', categoria: 'Inspiração', idioma: 'pt',
      fonte: '', edicao: 'Enviada por quem leu; tradução e página não informadas. A imagem das multidões vem de Walt Whitman', direitos: 'Trecho curto com crédito', protegida: true },
  ];
  ness.forEach((q, i) => lista.splice(2 + i * 4, 0, q)); // espalhadas, para não virem em dias seguidos
  herbert.forEach((q, i) => lista.splice(1 + i * 4, 0, q));
  chuck.forEach((q, i) => lista.splice(7 + i * 11, 0, q));
  return lista;
})();

/* Escolha manual do responsável: data local → id. Ex.: { '2027-01-01': 'pessoa-mar' }. Vale depois de publicar. */
const AGENDA_CITACOES = { '2026-12-28': 'herbert-medo', '2026-12-29': 'king-multidoes',
  '2026-12-30': 'ness-acoes', '2026-12-31': 'ness-historias', '2027-01-01': 'herbert-misterio', '2027-01-02': 'ness-selvagem', '2027-01-03': 'king-sol', '2027-01-04': 'king-universo' };
