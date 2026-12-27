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
    if (el && !salvo?.itens.length && !el.classList.contains('leque')) el.innerHTML = '<p class="fraco">Não consegui carregar agora. Confira a internet.</p><button class="limpar" data-acao="recarregar">Tentar de novo</button>';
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
  // estante vazia: só as capas, para a sugestão aparecer mais cedo
  if (!dados.livros.length) return void (el.innerHTML = itens.map((l, i) => `<button class="popular" data-acao="ver" data-v="escolhas:${i}">
    ${capa(l, 'cheia')}<span>${esc(l.titulo)}</span><small>${esc(l.autor)}</small></button>`).join(''));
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

/* Mesmo cabeçalho em todas as seções: título à esquerda, controles à direita. */
const secao = (titulo, sub, corpo, extra = '') => `<section class="secao">
  <div class="cabecalho"><div><h2>${titulo}</h2>${sub ? `<p class="fraco">${sub}</p>` : ''}</div>${extra}</div>${corpo}</section>`;
const setas = (acao, alvo = '') => `<div class="setas"><button data-acao="${acao}" data-v="-1" data-alvo="${alvo}" aria-label="Anterior">‹</button><button data-acao="${acao}" data-v="1" data-alvo="${alvo}" aria-label="Próximo">›</button></div>`;

/* Na tela inicial as categorias começam em quatro; a escolha vale enquanto o app estiver aberto. */
let todasCategorias = false;
const rotuloCategorias = () => todasCategorias ? 'Mostrar menos' : 'Ver todas as categorias';
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ini-cat]');
  if (!b) return;
  todasCategorias = !todasCategorias;
  document.getElementById('mundos').classList.toggle('curtas', !todasCategorias);
  b.textContent = rotuloCategorias();
  b.setAttribute('aria-expanded', todasCategorias);
  if (!todasCategorias) b.closest('.secao').scrollIntoView({ block: 'start' });
});

function telaEstante() {
  const lista = dados.livros.filter(l => l.status === filtro);
  const generos = dados.perfil.generos?.length;

  const chegando = !tela.querySelector('.ini');
  tela.innerHTML = `<div class="ini ${chegando ? 'chegando' : ''}">
    ${topoInicio()}
    ${leituraInicio()}
    ${contaNova() ? '' : metaInicio() + atalhosInicio() + diarioInicio()}

    ${secao('Escolhas para você', generos ? 'Com base nos seus gêneros favoritos' : 'Explore livros', `<div class="fila ${dados.livros.length ? 'destaques' : ''}" id="escolhas"><div class="esqueleto" role="status" aria-label="Carregando"><i></i><i></i><i></i></div></div>`, setas('rolar', 'escolhas'))}
    ${!dados.livros.length ? '' : secao('Minha estante', '', `<div class="chips">${Object.entries(STATUS).map(([k, v]) => `<button class="${k === filtro ? 'ativo' : ''}" data-acao="filtro" data-v="${k}">${v} ${dados.livros.filter(l => l.status === k).length}</button>`).join('')}</div>
      <div class="capas previa">${lista.map(l => `<button data-acao="abrir" data-v="${l.id}">
          ${l.capa ? capa(l, 'cheia') : `<div class="capa cheia semfoto">${esc(l.titulo)}</div>`}<span>${esc(l.titulo)}</span></button>`).join('')}
        <button data-aba="buscar"><div class="capa cheia nova">＋</div><span>Adicionar</span></button></div>`, '<button class="limpar" data-aba="minha">Ver tudo ›</button>')}
    <div class="ini-baixo">
    ${secao('Livros em alta', 'Os e-books mais vendidos na Apple Books Brasil', '<div class="fila" id="populares"><div class="esqueleto" role="status" aria-label="Carregando"><i></i><i></i><i></i></div></div>', setas('rolar', 'populares'))}
    ${secao('Clássicos para ler', 'Histórias que atravessam o tempo', '<div class="carrossel" id="classicos"><div class="esqueleto" role="status" aria-label="Carregando"><i></i><i></i><i></i></div></div>', setas('girar'))}
    ${secao('Explore novos mundos', 'Escolha um assunto', `<div class="categorias ${todasCategorias ? '' : 'curtas'}" id="mundos">${CATEGORIAS.map(([g, n, cor]) => `<button data-acao="genero" data-v="${g}" style="--cor:${cor}"><span>${n}</span><div class="leque" id="g${g}"></div></button>`).join('')}</div>
      <button class="ini-mais" data-ini-cat aria-controls="mundos" aria-expanded="${todasCategorias}">${rotuloCategorias()}</button>`)}
    </div></div>`;

  ligarCarrossel();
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
      <button class="surpresa" data-acao="surpresa">✦ Me surpreenda: o eclipse escolhe um livro</button>
    </section>

    <div id="lista">${procurando ? listaResultados() : ''}</div>

    <div id="descobrir">
      ${secao('Livros em alta', 'Tem o livro? Adicione e cronometre a leitura', '<div class="fila" id="populares"><div class="esqueleto" role="status" aria-label="Carregando"><i></i><i></i><i></i></div></div>', setas('rolar', 'populares'))}
      ${recentes.length ? secao('Buscas recentes', '', atalhos(recentes), '<button class="limpar" data-acao="esquecer">Apagar</button>') : ''}
      ${secao('Procure por assunto', 'Toque para ver os destaques', `<div class="categorias">${CATEGORIAS.map(([g, n, cor]) => `<button data-acao="genero" data-v="${g}" style="--cor:${cor}"><span>${n}</span><div class="leque" id="g${g}"></div></button>`).join('')}</div>`)}
    </div>

    <section class="manual">
      <i><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4"/></svg></i>
      <div><h3>Não encontrou o seu livro?</h3><p>Cadastre você mesmo, com a foto da capa do seu exemplar.</p></div>
      <button data-acao="manual">Cadastrar livro</button>
    </section>
  </div>`;
  carregarLista('populares', () => ranking(), itens => desenharFila('populares', itens));
  CATEGORIAS.forEach(([g]) => carregarLista('g' + g, () => capasDoGenero(g), itens => desenharLeque(g, itens)));
}
