// As peças da tela inicial: abertura com a saudação, leitura atual, meta, atalhos e diário.
// A composição segue a imagem de REFERENCIA-INICIO.md: não mudar sem o dono do app pedir.
// As esferas do fundo são de universo.js; aqui só se abre espaço para elas aparecerem.
const saudacao = (hora = new Date().getHours()) => hora >= 5 && hora < 12 ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite';
const inicio = { livro: '' }; // qual cartão do carrossel está à vista

const traco24 = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const capaInicio = l => `<div class="ini-capa">${l.capa
  ? `<img src="${esc(l.capa)}" alt="" onerror="this.parentNode.classList.add('vazia');this.remove()">` : ''}<span aria-hidden="true">${esc(l.titulo)}</span></div>`;

/* Quem acabou de chegar: sem livros e sem leituras, nada de metas, sequências e números zerados. */
const contaNova = () => !dados.livros.length && !dados.sessoes.length && !dados.cronometro;

function topoInicio() {
  const o = Jornada.ofensiva(dados.sessoes, dados.protecoes, Date.now());
  const nome = (dados.perfil.nome || '').trim();
  return `<header class="ini-topo">
    <button class="mini" data-pf="eu" aria-label="Abrir meu perfil">${avatar()}</button>
    <div class="ini-ola"><h1>${saudacao()}${nome ? `, <span>${esc(nome)}</span>` : ''}</h1>
      <p>${contaNova() ? 'Seu espaço de leitura.' : 'Seu universo de leitura'}</p>
      ${contaNova() ? '' : `<button class="ini-fogo" data-aba="retro" aria-label="${o.atual ? `Ofensiva de ${o.atual} dias. Abrir conquistas` : 'Começar uma sequência. Abrir conquistas'}">
        ${o.atual ? `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 1-2-1-5 1-9z"/></svg> <b>${o.atual}</b> ${o.atual === 1 ? 'dia' : 'dias'}` : '✦ Começar sequência'}</button>`}</div>
  </header>`;
}

/* ---------- o cartão principal ---------- */
/* A atmosfera vem da própria capa: reduzida a poucos pontos e esticada, vira só manchas de cor,
   mais fortes perto dela. Usa a imagem que já está na tela e guarda o resultado por capa. */
/* O cenário: a própria capa, ampliada e enquadrada na ilustração (abaixo do título), um véu que a
   leva até o azul do app e um fio de cor na borda direita. */
const endereco = u => esc(String(u).replace(/["'\\\s()]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')));
const cenaCapa = l => l.capa ? `<span class="ini-cena" aria-hidden="true"><img class="ini-arte" src="${esc(l.capa)}" alt="" onerror="this.closest('.ini-cartao').classList.remove('comcapa')"></span>
  <span class="ini-veu" aria-hidden="true"></span><span class="ini-borda" aria-hidden="true"><span class="ini-aro" style="background-image:url('${endereco(l.capa)}')"></span></span>` : '<span class="ini-veu" aria-hidden="true"></span>';
/* A luz atrás da capa usa as cores dela. */
const fundoCapa = l => l.capa ? '<canvas class="ini-fundo" width="7" height="9" aria-hidden="true"></canvas>' : '';
const atmosferas = new Map(), larguras = new Map();

function pintarFundos() {
  tela.querySelectorAll('.ini-fundo').forEach(fundo => {
    const img = fundo.parentNode.querySelector('.ini-capa img, .b-capa img'), tinta = fundo.getContext('2d');
    if (!img || !tinta) return; // sem isso, fica o fundo de sempre
    const chave = img.getAttribute('src');
    const pintar = () => {
      let cores = atmosferas.get(chave);
      if (!cores) {
        const meio = document.createElement('canvas');
        meio.width = 28; meio.height = 36;
        meio.getContext('2d').drawImage(img, 0, 0, 28, 36);
        cores = document.createElement('canvas');
        cores.width = 7; cores.height = 9;
        cores.getContext('2d').drawImage(meio, 0, 0, 7, 9);
        atmosferas.set(chave, cores);
      }
      tinta.drawImage(cores, 0, 0);
      fundo.classList.add('pronto');
    };
    atmosferas.has(chave) || (img.complete && img.naturalWidth) ? pintar() : img.addEventListener('load', pintar, { once: true });
  });
}

/* Quando o progresso de um livro muda, a barra parte de onde estava. */
function andarBarras() {
  tela.querySelectorAll('.ini-cartao[data-livro] .barra i').forEach(i => {
    const id = i.closest('[data-livro]').dataset.livro, agora = i.style.width, antes = larguras.get(id);
    larguras.set(id, agora);
    if (!antes || antes === agora) return;
    i.style.width = antes;
    i.offsetWidth; // fixa o ponto de partida antes de mudar
    i.style.width = agora;
  });
}

function cartaoAtivo(c, l) {
  const ativa = Tempo.rodando(c);
  return `<article class="ini-cartao livro ativo ${ativa ? '' : 'pausado'} ${l.capa ? 'comcapa' : ''}">${cenaCapa(l)}
    <div class="ini-texto"><p class="ini-rotulo"><i aria-hidden="true"></i>${ativa ? 'Leitura em andamento' : 'Leitura pausada'}</p>
      <h2>${esc(l.titulo)}</h2><p class="ini-autor">${esc(l.autor || '')}</p>
      <time class="ini-tempo" data-tempo-inicio>${relogio(Tempo.segundos(c, Date.now()))}</time></div>
    <div class="ini-palco">${fundoCapa(l)}${capaInicio(l)}</div>
    <button class="ini-play" data-acao="cronometro" data-v="${l.id}">${traco24('M8 5v14l11-7z')}${ativa ? 'Voltar ao cronômetro' : 'Retomar leitura'}</button>
  </article>`;
}

/* Já começou? Vale página marcada, posição no arquivo ou alguma sessão registrada. */
const jaComecou = l => l.pagina > 0 || l.digital?.pos?.pct > 0 || dados.sessoes.some(s => s.livro === l.id);

function cartaoLendo(l) {
  const p = pct(l), comecou = jaComecou(l);
  // só o que foi registrado de verdade
  const onde = !comecou ? 'Ainda não iniciado' : Digital.eEpubSo(l) ? `${Digital.porcento(l)}% concluído`
    : l.pagina > 0 ? `Página ${l.pagina}${l.paginas ? ` de ${l.paginas}` : ''}` : 'Página ainda não informada';
  const barra = comecou && p > 0;
  return `<article class="ini-cartao livro ${l.capa ? 'comcapa' : ''}" data-livro="${l.id}">${cenaCapa(l)}
    <div class="ini-texto"><p class="ini-rotulo">Continue lendo</p>
      <h2>${esc(l.titulo)}</h2><p class="ini-autor">${esc(l.autor || 'Autor não informado')}</p>
      <p class="ini-pag ${comecou ? '' : 'novo'}">${onde}</p>
      ${barra ? `<div class="barra" role="progressbar" aria-label="Progresso de ${esc(l.titulo)}" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>` : ''}</div>
    <button class="ini-abrir" data-acao="abrir" data-v="${l.id}" aria-label="Ver detalhes de ${esc(l.titulo)}">${fundoCapa(l)}${capaInicio(l)}</button>
    <button class="ini-play" ${l.digital?.so ? 'data-dig="ler"' : 'data-acao="comecar"'} data-v="${l.id}">${traco24('M8 5v14l11-7z')}${comecou ? 'Continuar leitura' : 'Iniciar leitura'}</button>
  </article>`;
}

const vazioInicio = (rotulo, titulo, texto, botoes) => `<article class="ini-cartao aviso">
  <p class="ini-rotulo">${rotulo}</p><h2>${titulo}</h2><p class="ini-autor">${texto}</p><div class="ini-botoes">${botoes}</div></article>`;

function leituraInicio() {
  const c = dados.cronometro && cron(), ativo = c && livro(c.livro); // converte o formato antigo
  if (ativo) return cartaoAtivo(c, ativo);
  const ultima = id => Math.max(0, ...dados.sessoes.filter(s => s.livro === id).map(s => s.inicio));
  const lendo = dados.livros.filter(l => l.status === 'lendo').sort((a, b) => ultima(b.id) - ultima(a.id));
  if (lendo.length === 1) return cartaoLendo(lendo[0]);
  if (lendo.length) return `<section class="ini-carrossel" aria-label="Livros em leitura">
    <div class="ini-trilho">${lendo.map(cartaoLendo).join('')}</div>
    <div class="ini-passos"><button data-ini="passo" data-v="-1" aria-label="Livro anterior">‹</button>
      <span class="ini-pontos" aria-hidden="true">${lendo.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</span>
      <button data-ini="passo" data-v="1" aria-label="Próximo livro">›</button></div></section>`;

  /* Estante vazia: só o cabeçalho de seção, sem cartão de boas-vindas. */
  if (!dados.livros.length) return secao('Minha estante', 'Nenhum livro adicionado', '',
    '<div class="setas"><button data-b="adicionar" aria-haspopup="dialog" aria-label="Adicionar livro">＋</button></div>')
    .replace('class="secao"', 'class="secao ini-vazia"');
  const naFila = dados.livros.some(l => l.status === 'quero');
  const botao = naFila ? '<button class="ini-play" data-ini="fila">Escolher próxima leitura</button>'
    : '<button class="ini-play" data-aba="buscar">Escolher próxima leitura</button>';
  const feito = dados.livros.filter(Estante.jaLido).sort((a, b) => (b.terminado || 0) - (a.terminado || 0))[0];
  if (feito) return vazioInicio('Última leitura concluída', esc(feito.titulo), esc(feito.autor || ''),
    `${botao}<button class="ini-sec" data-acao="abrir" data-v="${feito.id}">Ver o livro</button>`);
  return vazioInicio('Sua estante espera', 'Qual vai ser a próxima leitura?', 'Escolha um dos livros que você já guardou.',
    '<button class="ini-play" data-ini="estante">Escolher um livro</button>');
}

/* ---------- meta, atalhos e diário ---------- */
const RELOGIO = 'M12 7v5l3 2M12 3a9 9 0 1 0 .01 0z';
function metaInicio() {
  const min = Math.floor(segundosDoDia(Date.now()) / 60), p = Math.min(100, Math.floor(min / dados.meta * 100));
  const feita = min >= dados.meta;
  return `<section class="ini-meta hoje-faixa ${feita ? 'feita' : ''}">
    <div class="ini-anel" role="progressbar" aria-label="Meta de hoje" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100">
      <svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="ini-ouro" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe7a3"/><stop offset=".55" stop-color="#f5c044"/><stop offset="1" stop-color="#c8862a"/></linearGradient></defs>
        <circle cx="32" cy="32" r="28"/><circle class="cheio" cx="32" cy="32" r="28" pathLength="100" style="stroke-dashoffset:${100 - p}"${p ? '' : ' visibility="hidden"'}/>${feita ? '<circle class="volta" cx="32" cy="32" r="28" pathLength="100"/>' : ''}</svg>
      <u class="ini-ponta" aria-hidden="true" style="transform:rotate(${p * 3.6}deg)"${p && !feita ? '' : ' hidden'}></u>
      ${feita ? `<em aria-hidden="true">✓</em>` : p ? `<em aria-hidden="true">${p}<small>%</small></em>` : traco24(RELOGIO)}</div>
    <div class="ini-meta-texto"><span>Meta de hoje</span><b><strong>${min}</strong> de ${dados.meta} min</b>
      <small>${feita ? 'Meta de hoje concluída' : min ? `Faltam ${dados.meta - min} min` : 'Nada lido ainda hoje'}</small></div></section>`;
}

/* O anel parte de onde estava quando o progresso muda. */
let anelAntes = null, festejado = '';
function andarAnel() {
  const c = tela.querySelector('.ini-anel .cheio');
  if (!c) return;
  const volta = tela.querySelector('.ini-anel .volta'), hoje = dia(Date.now());
  if (volta && festejado !== hoje) { festejado = hoje; volta.closest('.ini-meta').classList.add('festejar'); }
  const agora = c.style.strokeDashoffset, antes = anelAntes;
  anelAntes = agora;
  if (antes === null || antes === agora) return;
  const ponta = tela.querySelector('.ini-ponta'), giro = ponta.style.transform;
  c.style.strokeDashoffset = antes;
  ponta.style.transform = `rotate(${(100 - antes) * 3.6}deg)`;
  c.getBoundingClientRect(); // fixa o ponto de partida antes de mudar
  c.style.strokeDashoffset = agora;
  ponta.style.transform = giro;
}

function atalhosInicio() {
  const quero = dados.livros.filter(l => l.status === 'quero').length;
  return `<nav class="ini-atalhos" aria-label="Atalhos">
    <button data-cal>${traco24('M5 5h14v15H5zM5 10h14M9 3v4M15 3v4')}<span>Calendário</span></button>
    <button data-est>${traco24('M5 20V11M12 20V4M19 20v-6')}<span>Estatísticas</span></button>
    <button data-l="registrar">${traco24('M12 5v14M5 12h14')}<span>Registrar</span></button>
    <button data-acao="desejos">${traco24('M6 3h12v18l-6-4-6 4z')}<span>Quero ler${quero ? ` · ${quero}` : ''}</span></button></nav>`;
}

const PENA = 'M20 4c-8 0-13 5-14 12l-2 4 4-2c7-1 12-6 12-14zM6 18l8-8';
function diarioInicio() {
  const n = registrosTodos().length;
  return `<section class="ini-diario">
    <button class="ini-diario-topo" data-d="abrir">${traco24(PENA)}<span><b>Meu diário</b><small>${n ? plural(n, 'registro guardado', 'registros guardados') : 'Guarde uma frase marcante da sua leitura.'}</small></span><i aria-hidden="true">Abrir ›</i></button>
    ${n ? previaDiario() : `<div class="ini-pagina vazia"><p>A primeira página está esperando a frase que fizer você parar.</p><button data-d="novo" data-v="citacao">Guardar uma frase</button></div>`}</section>`;
}

/* A prévia é uma página com a citação do dia, e respeita quem a desligou. Só aparece na conta de quem escreveu. */
const OUTRA_FRASE = 'M4 9a8 8 0 0 1 14-3l2 2M20 4v4h-4M20 15a8 8 0 0 1-14 3l-2-2M4 20v-4h4';
function previaDiario() {
  const r = !dados.semCitacaoDia && citacaoDoDia();
  if (!r) return '';
  const l = r.livro && livro(r.livro);
  const titulo = l ? l.titulo : r.catalogo ? r.obra || r.autor : 'Reflexão geral';
  const autor = l ? l.autor : r.catalogo && r.obra ? r.autor : '';
  return `<div class="d-dia ini-pagina" aria-label="Citação do dia">
    <button class="ini-frase" data-d="ver" data-v="${r.id}" aria-label="Ver citação"><q>${esc(r.texto)}</q></button>
    <div><cite><b>${esc(titulo)}</b>${autor ? `<span>${esc(autor)}</span>` : ''}</cite>
    ${dados.diario.filter(x => x.tipo === 'citacao').length > 1 ? `<button class="ini-outra" data-d="outra" >${traco24(OUTRA_FRASE)}<span>Outra frase</span></button>` : ''}</div></div>`;
}

/* ---------- comportamento ---------- */
const passoDe = t => t.children.length > 1 ? t.children[1].offsetLeft - t.children[0].offsetLeft : t.clientWidth;

function ligarCarrossel() {
  pintarFundos();
  andarBarras();
  andarAnel();
  const trilho = tela.querySelector('.ini-trilho');
  if (!trilho) return;
  const pontos = () => {
    const i = Math.round(trilho.scrollLeft / passoDe(trilho));
    inicio.livro = trilho.children[i]?.dataset.livro || '';
    tela.querySelectorAll('.ini-pontos i').forEach((p, j) => p.classList.toggle('on', i === j));
    [...trilho.children].forEach((c, j) => c.classList.toggle('fora', i !== j));
  };
  // ao voltar para a tela, o carrossel fica no livro que estava
  const i = [...trilho.children].findIndex(c => c.dataset.livro === inicio.livro);
  if (i > 0) { trilho.scrollLeft = i * passoDe(trilho); pontos(); }
  trilho.addEventListener('scroll', pontos, { passive: true });
  pontos();
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-ini]');
  if (!b) return;
  if (b.dataset.ini === 'passo') {
    const t = tela.querySelector('.ini-trilho');
    return t.scrollBy({ left: +b.dataset.v * passoDe(t), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  aba = 'minha'; vista = null; livroAberto = null;
  Object.assign(bib, b.dataset.ini === 'fila' ? { aba: 'fila' } : { aba: 'livros', status: 'todos', colecao: '' });
  desenhar(); scrollTo(0, 0);
});
