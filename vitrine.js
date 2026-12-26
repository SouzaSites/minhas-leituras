// Tela inicial: banner, mais populares, clássicos, categorias e estante.
const CHAVE_VITRINE = 'leituras-vitrine';
let vitrine = {};
try { vitrine = JSON.parse(localStorage.getItem(CHAVE_VITRINE)) || {}; } catch { /* começa vazia */ }

const CLASSICOS = [
  ['Dom Casmurro', 'Assis'], ['O Pequeno Príncipe', 'Exupéry'], ['Drácula', 'Stoker'],
  ['Orgulho e Preconceito', 'Austen'], ['Alice no País das Maravilhas', 'Carroll'],
  ['Crime e Castigo', 'Dostoi'], ['Frankenstein', 'Shelley'],
];
/* [gênero na Apple, nome, cor do cartão] */
const CATEGORIAS = [
  [9031, 'Ficção e literatura', '#8a3b2a'], [9020, 'Ficção científica e fantasia', '#3b2f8f'], [9003, 'Romance', '#96275a'],
  [9032, 'Mistério e suspense', '#14535c'], [9026, 'Quadrinhos e HQs', '#a62a22'], [9008, 'Biografias e memórias', '#7a5416'],
  [9025, 'Saúde, mente e corpo', '#1f6b45'], [9009, 'Negócios e finanças', '#1c4f8c'], [9015, 'História', '#5e4632'],
  [11165, 'Juvenil', '#6b2a86'], [9019, 'Ciência e natureza', '#0f6470'], [9034, 'Política e atualidades', '#414b63'],
];

/* Três capas do ranking de cada assunto ilustram o cartão. */
const capasDoGenero = async g => (await ranking(g)).slice(0, 3).map(l => ({ capa: l.capa.replace('400x600bb', '200x300bb') }));
function desenharLeque(genero, itens) {
  const el = document.getElementById('g' + genero);
  if (el) el.innerHTML = itens.map(l => `<img src="${esc(l.capa)}" alt="" onerror="this.remove()">`).join('');
}

/* "Mais populares" vem do ranking de e-books da Apple Books Brasil. */
async function ranking(genero) {
  const r = await fetch(`https://itunes.apple.com/br/rss/toppaidebooks/limit=20${genero ? '/genre=' + genero : ''}/json`);
  if (!r.ok) throw new Error(r.status);
  return [].concat((await r.json()).feed.entry || []).map(e => ({
    titulo: e['im:name'].label, autor: e['im:artist']?.label || '', paginas: 0,
    descricao: limpar(e.summary?.label), capa: e['im:image'].at(-1).label.replace(/\/[^/]+$/, '/400x600bb.jpg'),
  }));
}

async function classicos() {
  const achados = await Promise.all(CLASSICOS.map(async ([titulo, autor]) => {
    const r = await fetch(`https://itunes.apple.com/search?media=ebook&country=br&limit=10&term=${encodeURIComponent(titulo + ' ' + autor)}`);
    if (!r.ok) return null;
    const a = (await r.json()).results.find(a => a.trackName.toLowerCase().startsWith(titulo.toLowerCase()) && a.artistName.includes(autor));
    return a && { titulo, autor: a.artistName, paginas: 0, descricao: limpar(a.description), capa: a.artworkUrl100.replace('100x100', '400x600') };
  }));
  return achados.filter(Boolean);
}

/* Guarda por um dia para abrir rápido e não repetir pedidos. */
async function carregarLista(nome, buscarLista, desenharLista) {
  const salvo = vitrine[nome];
  if (salvo?.itens.length) desenharLista(salvo.itens);
  if (salvo?.data === dia(Date.now())) return;
  try {
    const itens = await buscarLista();
    if (!itens.length) throw new Error('vazio');
    vitrine[nome] = { data: dia(Date.now()), itens };
    try { localStorage.setItem(CHAVE_VITRINE, JSON.stringify(vitrine)); } catch { /* sem espaço: só não guarda */ }
    desenharLista(itens);
  } catch {
    const el = document.getElementById(nome);
    if (el && !salvo?.itens.length && !el.classList.contains('leque')) el.innerHTML = '<p class="fraco">Não consegui carregar agora. Confira a internet.</p>';
  }
}

function desenharFila(nome, itens) {
  const el = document.getElementById(nome);
  if (!el) return;
  el.innerHTML = itens.map((l, i) => `<button class="popular" data-acao="ver" data-v="${nome}:${i}">
    ${capa(l, 'cheia')}<em>${i + 1}</em><span>${esc(l.titulo)}</span><small>${esc(l.autor)}</small></button>`).join('');
}

/* Escolhas pessoais: cartões largos, com a cor do gênero e um trecho da sinopse. */
function desenharEscolhas(itens) {
  const el = document.getElementById('escolhas');
  if (!el) return;
  el.innerHTML = itens.map((l, i) => {
    const [, nome, cor] = CATEGORIAS.find(c => c[0] === l.genero) || [0, 'Para você', '#1c4f8c'];
    return `<button class="escolha" style="--cor:${cor}" data-acao="ver" data-v="escolhas:${i}">
      ${capa(l, 'cheia')}<div><em>${nome}</em><b>${esc(l.titulo)}</b><small>${esc(l.autor)}</small>
      <p>${esc(l.descricao)}</p><span>Ver livro →</span></div></button>`;
  }).join('');
}

/* Carrossel circular: sempre dois livros de cada lado do destaque. */
let centro = 0;
function desenharClassicos(itens) {
  const el = document.getElementById('classicos');
  if (!el) return;
  el.innerHTML = `<div class="palco">${itens.map((l, i) => `<button data-i="${i}" aria-label="${esc(l.titulo)}">${capa(l, 'cheia')}</button>`).join('')}</div><div class="legenda"></div>`;
  const palco = el.querySelector('.palco');
  let x = null, arrastou = false;
  palco.onpointerdown = e => { x = e.clientX; arrastou = false; };
  palco.onpointerup = e => {
    const d = x === null ? 0 : e.clientX - x;
    x = null;
    if (Math.abs(d) > 40) { arrastou = true; girar(d < 0 ? 1 : -1); }
  };
  palco.onclick = e => {
    const b = e.target.closest('[data-i]');
    if (!b || arrastou) return;
    const i = +b.dataset.i;
    if (i === centro) return verResultado(itens[i]);
    centro = i; posicionar();
  };
  posicionar();
}

function posicionar() {
  const itens = vitrine.classicos.itens, n = itens.length;
  centro = (centro % n + n) % n;
  document.querySelectorAll('.palco button').forEach((b, i) => {
    let p = (i - centro + n) % n;
    if (p > n / 2) p -= n;
    b.dataset.p = Math.abs(p) > 2 ? 'fora' : p;
    b.tabIndex = Math.abs(p) > 2 ? -1 : 0;
  });
  document.querySelector('#classicos .legenda').innerHTML = `<b>${esc(itens[centro].titulo)}</b><p>De: ${esc(itens[centro].autor)}</p>`;
}

function girar(passo) {
  if (!document.querySelector('.palco')) return;
  centro += passo;
  posicionar();
}

function rolar(passo, nome) {
  const fila = document.getElementById(nome);
  fila.scrollBy({ left: passo * fila.clientWidth, behavior: 'smooth' });
}

async function abrirCategoria(genero) {
  const nome = CATEGORIAS.find(c => c[0] === genero)[1];
  const meu = ++pedido;
  aba = 'buscar'; termo = ''; resultados = []; aviso = `Carregando ${nome}…`;
  desenhar(); scrollTo(0, 0);
  try {
    const itens = await ranking(genero);
    if (meu !== pedido) return;
    resultados = itens; aviso = `Mais populares em ${nome}`;
  } catch {
    if (meu !== pedido) return;
    aviso = 'Não consegui carregar esta categoria agora.';
  }
  if (aba === 'buscar' && !livroAberto) desenhar();
}

function banners(atual) {
  const ano = new Date().getFullYear();
  const lidos = lidosNoAno(ano).length, meta = dados.metaLivros || 12;
  const lista = [];
  if (atual) lista.push(`<article class="banner vermelho">
      <div><p class="rotulo">${dados.cronometro?.livro === atual.id ? 'Lendo agora' : 'Continue lendo'}</p>
        <h3>${esc(atual.titulo)}</h3><p>${atual.paginas ? `Página ${atual.pagina || 0} de ${atual.paginas} · ${pct(atual)}%` : esc(atual.autor)}</p>
        <button class="pilula" data-acao="${dados.cronometro ? 'cronometro' : 'comecar'}" data-v="${atual.id}">▶ ${dados.cronometro ? 'Voltar à leitura' : 'Cronometrar'}</button></div>
      <button data-acao="abrir" data-v="${atual.id}">${capa(atual, 'media')}</button></article>`);
  else lista.push(`<article class="banner vermelho"><div><p class="rotulo">Comece hoje</p><h3>Qual vai ser a primeira leitura?</h3>
      <p>Escolha um livro e ligue o cronômetro.</p><button class="pilula" data-aba="buscar">Procurar livro</button></div><i>📖</i></article>`);
  lista.push(`<article class="banner amarelo"><div><p class="rotulo">Meta de ${ano}</p><h3>${lidos} de ${meta} livros</h3>
      <p>${lidos >= meta ? 'Meta batida!' : `Faltam ${meta - lidos} para chegar lá.`}</p><button class="pilula" data-aba="ajustes">Ajustar meta</button></div><i>🎯</i></article>`);
  lista.push(`<article class="banner roxo"><div><p class="rotulo">Retrospectiva ${ano}</p><h3>Seu ano em livros</h3>
      <p>${retroAberta(ano) ? 'Sua retrospectiva está pronta.' : 'Ela abre em dezembro. Continue lendo.'}</p><button class="pilula" data-aba="retro">${retroAberta(ano) ? 'Ver retrospectiva' : 'Ver conquistas'}</button></div><i>🏆</i></article>`);
  return `<div class="banners">${lista.join('')}</div><div class="pontos">${lista.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>`;
}

/* Mesmo cabeçalho em todas as seções: título à esquerda, controles à direita. */
const secao = (titulo, sub, corpo, extra = '') => `<section class="secao">
  <div class="cabecalho"><div><h2>${titulo}</h2>${sub ? `<p class="fraco">${sub}</p>` : ''}</div>${extra}</div>${corpo}</section>`;
const setas = (acao, alvo = '') => `<div class="setas"><button data-acao="${acao}" data-v="-1" data-alvo="${alvo}" aria-label="Anterior">‹</button><button data-acao="${acao}" data-v="1" data-alvo="${alvo}" aria-label="Próximo">›</button></div>`;

function marcoNoInicio() {
  const o = Jornada.ofensiva(dados.sessoes, dados.protecoes, Date.now());
  if (!o.atual) return '';
  return `<button class="j-inicio" data-aba="retro">🔥 <b>${o.atual} ${o.atual === 1 ? 'dia' : 'dias'}</b><span>${o.proximo ? `Próximo marco: ${o.proximo} dias` : 'Todos os marcos completos'}</span><i aria-hidden="true">›</i></button>`;
}

function telaEstante() {
  const hoje = segundosDoDia(Date.now()) / 60;
  const sem = semana();
  const lista = dados.livros.filter(l => l.status === filtro);

  tela.innerHTML = `
    <header><div class="perfil-topo"><button class="mini" data-aba="ajustes" aria-label="Seu perfil">${avatar()}</button><div><p class="fraco">Minhas Leituras</p><h1>Olá, ${esc(dados.perfil.nome)}</h1></div></div>
      <div class="linha"><span class="fogo" title="Dias seguidos">🔥 <b>${sequencia()}</b></span>
      <button class="atalho-desejos" data-acao="desejos" aria-label="Lista de desejos"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg><span>Quero ler</span><b>${dados.livros.filter(l => l.status === 'quero').length}</b></button>
      <button class="lupa" data-aba="buscar" aria-label="Buscar"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></button></div></header>
    ${banners(destaque())}

    <div class="hoje-faixa"><span>Hoje: <b>${Math.floor(hoje)} de ${dados.meta} min</b><span class="atalhos"><button data-est>Estatísticas</button><button data-cal>Calendário ›</button></span></span>
      <div class="barra"><i style="width:${Math.min(100, hoje / dados.meta * 100)}%"></i></div></div>
    ${marcoNoInicio()}
    ${diarioNoInicio()}

    ${secao('Principais escolhas para você', 'Pelos gêneros que você gosta', '<div class="fila destaques" id="escolhas"><p class="fraco">Carregando…</p></div>', setas('rolar', 'escolhas'))}
    ${secao('Livros em alta', 'Ideias para a sua lista de leitura', '<div class="fila" id="populares"><p class="fraco">Carregando…</p></div>', setas('rolar', 'populares'))}
    ${secao('Clássicos para ler', 'Histórias que atravessam o tempo', '<div class="carrossel" id="classicos"><p class="fraco">Carregando…</p></div>', setas('girar'))}
    ${secao('Explore novos mundos', 'Escolha um assunto', `<div class="categorias">${CATEGORIAS.map(([g, n, cor]) => `<button data-acao="genero" data-v="${g}" style="--cor:${cor}"><span>${n}</span><div class="leque" id="g${g}"></div></button>`).join('')}</div>`)}
    ${secao('Minha estante', '', `<div class="chips">${Object.entries(STATUS).map(([k, v]) => `<button class="${k === filtro ? 'ativo' : ''}" data-acao="filtro" data-v="${k}">${v} ${dados.livros.filter(l => l.status === k).length}</button>`).join('')}</div>
      <div class="capas">${lista.map(l => `<button data-acao="abrir" data-v="${l.id}">
          ${l.capa ? capa(l, 'cheia') : `<div class="capa cheia semfoto">${esc(l.titulo)}</div>`}<span>${esc(l.titulo)}</span></button>`).join('')}
        <button data-aba="buscar"><div class="capa cheia nova">＋</div><span>Adicionar</span></button></div>`, '<button class="limpar" data-aba="minha">Ver tudo ›</button>')}
    ${secao('Últimos 7 dias', duracao(sem.total * 60) + ' de leitura', `<div class="painel">${graficoBarras(sem.min, sem.rotulos, 6)}</div>`)}`;

  const faixa = tela.querySelector('.banners');
  faixa.addEventListener('scroll', () => {
    const i = Math.round(faixa.scrollLeft / faixa.clientWidth);
    tela.querySelectorAll('.pontos i').forEach((p, j) => p.classList.toggle('on', i === j));
  }, { passive: true });
  carregarLista('populares', () => ranking(), itens => desenharFila('populares', itens));
  if (vitrine.escolhas?.itens.some(l => !l.genero)) delete vitrine.escolhas; // formato antigo
  carregarLista('escolhas', escolhas, desenharEscolhas);
  carregarLista('classicos', classicos, desenharClassicos);
  CATEGORIAS.forEach(([g]) => carregarLista('g' + g, () => capasDoGenero(g), itens => desenharLeque(g, itens)));
}

/* ---------- aba Buscar ---------- */
let sorteando = false;
function surpresa() {
  if (sorteando || aba !== 'buscar' || livroAberto) return;
  const todos = ['populares', 'escolhas'].flatMap(lista => (vitrine[lista]?.itens || []).map(l => l));
  if (!todos.length) return;
  sorteando = true;
  window.pulsarUniverso?.();
  // um instante para o buraco negro "engolir" antes de devolver o livro
  setTimeout(() => {
    sorteando = false;
    if (aba === 'buscar' && !livroAberto) verResultado(todos[Math.floor(Math.random() * todos.length)]);
  }, 1100);
}
window.aoTocarBuraco = surpresa;
const CHAVE_BUSCAS = 'leituras-buscas';
const SUGESTOES = ['Machado de Assis', 'Harry Potter', 'Clarice Lispector', 'Stephen King', 'Duna', 'Turma da Mônica'];

function buscasRecentes() {
  try { return JSON.parse(localStorage.getItem(CHAVE_BUSCAS)) || []; } catch { return []; }
}
function lembrarBusca(q) {
  const lista = [q, ...buscasRecentes().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
  try { localStorage.setItem(CHAVE_BUSCAS, JSON.stringify(lista)); } catch { /* sem espaço */ }
}
const atalhos = lista => `<div class="atalhos">${lista.map(q => `<button data-acao="sugestao" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>`;

function listaResultados() {
  const titulo = aviso || (resultados.length ? `${resultados.length} resultados para “${esc(termo)}”` : '');
  return `<div class="cabecalho"><p>${titulo}</p><button class="limpar" data-acao="limparBusca">✕ Limpar</button></div>
    <div class="resultados">${resultados.map((r, i) => cartao(r, 'resultado', i)).join('')}</div>`;
}

function telaBuscar() {
  const procurando = !!(termo || aviso || resultados.length);
  const recentes = buscasRecentes();
  tela.innerHTML = `<div class="busca-tela ${procurando ? 'procurando' : ''}">
    <section class="busca-topo">
      <h1>O que você vai ler hoje?</h1>
      <p>Procure por título, autor ou pelo ISBN, o número abaixo do código de barras.</p>
      <form id="busca">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input type="search" name="q" placeholder="Título, autor ou ISBN" value="${esc(termo)}" enterkeyhint="search" autocomplete="off">
        <button>Buscar</button>
      </form>
      ${atalhos(SUGESTOES)}
      <button class="surpresa" data-acao="surpresa">✨ Me surpreenda: o eclipse escolhe um livro</button>
    </section>

    <div id="lista">${procurando ? listaResultados() : ''}</div>

    <div id="descobrir">
      ${secao('Livros em alta', 'Tem o livro? Adicione e cronometre a leitura', '<div class="fila" id="populares"><p class="fraco">Carregando…</p></div>', setas('rolar', 'populares'))}
      ${recentes.length ? secao('Buscas recentes', '', atalhos(recentes), '<button class="limpar" data-acao="esquecer">Apagar</button>') : ''}
      ${secao('Procure por assunto', 'Toque para ver os destaques', `<div class="categorias">${CATEGORIAS.map(([g, n, cor]) => `<button data-acao="genero" data-v="${g}" style="--cor:${cor}"><span>${n}</span><div class="leque" id="g${g}"></div></button>`).join('')}</div>`)}
    </div>

    <section class="manual">
      <i>✍️</i>
      <div><h3>Não encontrou o seu livro?</h3><p>Cadastre você mesmo, com a foto da capa do seu exemplar.</p></div>
      <button data-acao="manual">Cadastrar livro</button>
    </section>
  </div>`;
  carregarLista('populares', () => ranking(), itens => desenharFila('populares', itens));
  CATEGORIAS.forEach(([g]) => carregarLista('g' + g, () => capasDoGenero(g), itens => desenharLeque(g, itens)));
}
