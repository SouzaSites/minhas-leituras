// Diário Literário (citações, anotações, reflexões) e o cartão "Meu exemplar".
// Os registros ficam em dados.diario; as regras sem tela estão em caderno.js.
const CHAVE_RASCUNHOS = 'leituras-rascunhos', CHAVE_DO_DIA = 'leituras-citacao-dia';
const POR_VEZ = 20;
const di = { tipo: 'tudo', livro: '', tag: '', favoritas: false, busca: '', ordem: 'recentes', limite: POR_VEZ, painel: false };

const tracos = n => Ph(n);
const ASPAS = 'quotes';
const ESTRELA = 'star';
const SUGESTOES_TAGS = ['Reflexão', 'Filosofia', 'Amor', 'Coragem', 'Vida', 'Personagem', 'Inspiração'];
const PERGUNTAS = ['O que mais chamou minha atenção?', 'O que aprendi neste capítulo?', 'Com qual personagem me identifiquei?', 'O que esta leitura me fez pensar?', 'O que achei do final?'];

const registrosTodos = () => Caderno.todos(dados);
const registro = rid => registrosTodos().find(r => r.id === rid);
const diaCurto = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const quando = r => r.criado ? diaCurto(r.criado) : 'Sem data';
const mesDe = r => r.criado ? new Date(r.criado).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase()) : 'Antes do diário';
const lerGuardado = (chave, padrao) => { try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; } };

/* ---------- cartões ---------- */
function origemRegistro(r) {
  const l = r.livro && livro(r.livro);
  const f = !l && Caderno.fonte(r, dados.livros);
  if (f) return `<div class="d-origem"><div><b>${esc(f.titulo)}</b><small>${f.autor ? esc(f.autor) + ' · ' : ''}fora da estante</small></div></div>`;
  if (!l) return '<div class="d-origem"><div><b>Reflexão geral</b></div></div>';
  return `<div class="d-origem">${capa(l)}<div><b>${esc(l.titulo)}</b><small>${esc(l.autor || 'Autor não informado')}</small></div></div>`;
}

function cartaoRegistro(r) {
  const meta = [r.capitulo && `Capítulo ${esc(r.capitulo)}`, r.pagina && `Página ${esc(r.pagina)}`, quando(r)].filter(Boolean).join(' · ');
  return `<article class="nota-d ${r.tipo}${r.favorita ? ' fav' : ''}">
    <button class="d-abrir" data-d="ver" data-v="${r.id}">
      <span class="d-tipo">${Caderno.TIPOS_REGISTRO[r.tipo]}${r.favorita ? ' · ' + Ph('star', 'ph-nota') + ' Favorita' : ''}${r.doAno ? ' · candidata do ano' : ''}</span>
      ${r.titulo ? `<b class="d-titulo">${esc(r.titulo)}</b>` : ''}
      <span class="d-texto">${esc(r.texto)}</span>
    </button>
    ${origemRegistro(r)}
    ${r.tags?.length ? `<p class="d-tags">${r.tags.map(t => `<button data-d="tag" data-v="${esc(t)}">#${esc(t)}</button>`).join('')}</p>` : ''}
    <footer><span>${meta}</span>
      ${r.resenha ? '' : `<button data-d="favorita" data-v="${r.id}" aria-pressed="${!!r.favorita}" aria-label="Favorita">${tracos(ESTRELA)}</button>`}
      ${menuRegistro(r)}</footer>
  </article>`;
}

function menuRegistro(r) {
  return `<details class="d-menu"><summary aria-label="Mais ações">•••</summary><div>
    <button data-d="editar" data-v="${r.id}">Editar</button>
    <button data-d="copiar" data-v="${r.id}">Copiar</button>
    ${r.tipo === 'citacao' ? `<button data-d="card" data-v="${r.id}">Criar card</button>
    <button data-d="doAno" data-v="${r.id}">${r.doAno ? 'Tirar da citação do ano' : 'Candidata a citação do ano'}</button>` : ''}
    ${r.livro ? `<button data-d="exemplar" data-v="${r.livro}">Abrir o livro</button>` : ''}
    ${r.pos ? `<button data-dig="ir" data-v="${r.id}">Voltar ao trecho</button>` : ''}
    ${r.livro && !r.resenha && Clubes.lista().length ? `<button data-mg="do-diario" data-v="${r.id}">Compartilhar com o clube</button>` : ''}
    <button class="excluir" data-d="excluir" data-v="${r.id}">Excluir</button></div></details>`;
}

/* ---------- citação do dia ---------- */
function citacaoDoDia(outra = false) {
  const citacoes = (dados.diario || []).filter(r => r.tipo === 'citacao');
  const escolha = Caderno.doDia(citacoes, lerGuardado(CHAVE_DO_DIA, null), dia(Date.now()), outra);
  if (!escolha) return null;
  localStorage.setItem(CHAVE_DO_DIA, JSON.stringify(escolha));
  return citacoes.find(r => r.id === escolha.id);
}

/* A citação em destaque: uma página iluminada pelas cores da própria capa (a capa desfocada atrás). */
function cartaoDoDia() {
  if (dados.semCitacaoDia) return '';
  const r = citacaoDoDia();
  if (!r) return '';
  const l = r.livro && livro(r.livro);
  const { titulo, autor } = Caderno.fonte(r, dados.livros) || { titulo: 'Reflexão geral' };
  return `<section class="dl-destaque" aria-label="Citação do dia">
    ${l?.capa ? `<img class="dl-ambiente" src="${esc(l.capa)}" alt="" aria-hidden="true" onerror="this.remove()">` : ''}
    <div class="dl-topo">${l ? capaDiario(l) : ''}<div><span>Citação do dia</span><b>${esc(titulo)}</b>${autor ? `<small>${esc(autor)}</small>` : ''}</div></div>
    <button class="dl-frase ${r.texto.length > 180 ? 'longa' : ''}" data-d="ver" data-v="${r.id}" aria-label="Ver citação"><q>${esc(r.texto)}</q></button>
    <footer><button data-d="ver" data-v="${r.id}">Ver citação</button>
      ${dados.diario.filter(x => x.tipo === 'citacao').length > 1 ? '<button class="dl-outra" data-d="outra">Mostrar outra</button>' : ''}</footer></section>`;
}

/* A capa do livro ou, sem imagem, uma lombada com o título. */
const capaDiario = l => `<div class="dl-capa">${l.capa ? `<img src="${esc(l.capa)}" alt="" onerror="this.remove()">` : ''}<i aria-hidden="true"><span>${esc(l.titulo)}</span></i></div>`;

/* A abertura mostra até três livros que têm registros, o mais recente na frente. */
function aberturaDiario(todos) {
  const ids = [...new Set(Caderno.ordenar(todos).map(r => r.livro).filter(Boolean))];
  const livros = ids.map(livro).filter(Boolean).sort((a, b) => !!b.capa - !!a.capa).slice(0, 3);
  const lugares = [['meio'], ['meio', 'esq'], ['meio', 'esq', 'dir']][livros.length - 1] || [];
  const palco = livros.length
    ? livros.map((l, i) => `<div class="dl-livro ${lugares[i]}">${capaDiario(l)}</div>`).join('')
    : `<div class="dl-fechado" aria-hidden="true">${ESTRELINHA}</div>`;
  const n = todos.length;
  return `<div class="dl-abertura">
    <div class="dl-palco">${livros[0]?.capa ? `<img class="dl-ambiente" src="${esc(livros[0].capa)}" alt="" aria-hidden="true" onerror="this.remove()">` : ''}${palco}</div>
    <h1>Diário Literário</h1>
    <p>${n ? `${plural(n, 'memória guardada', 'memórias guardadas')}${ids.length ? ` · ${plural(ids.length, 'livro', 'livros')}` : ''}` : 'Suas citações, pensamentos e memórias de leitura.'}</p></div>`;
}

const PENA_DL = 'feather';
const BALAO_DL = 'lightbulb';
function novoDiario() {
  const palavras = Vocab.lista(dados).length;
  return `<section class="dl-novo" aria-label="Novo registro">
    <div class="d-acoes">${[['citacao', ASPAS, 'Citação', 'Salvar citação'], ['anotacao', PENA_DL, 'Anotação', 'Nova anotação'], ['reflexao', BALAO_DL, 'Reflexão', 'Escrever reflexão']]
      .map(([tipo, d, nome, rotulo]) => `<button data-d="novo" data-v="${tipo}" aria-label="${rotulo}">${tracos(d)}<span>${nome}</span></button>`).join('')}</div>
    <button class="d-vocabulario" data-voc="abrir">Vocabulário<small>${palavras ? plural(palavras, 'palavra', 'palavras') : 'guarde palavras novas'} ${Ph('caret-right')}</small></button></section>`;
}

const filtrosLigados = () => [di.livro, di.tag, di.favoritas, di.ordem !== 'recentes'].filter(Boolean).length;
const textoDoBotaoFiltros = () => `Filtros${filtrosLigados() ? ` <b>${filtrosLigados()}</b>` : ''}`;
function trocarLista() {
  const lista = document.getElementById('d-lista');
  lista.innerHTML = listaDiario();
  lista.classList.remove('muda'); void lista.offsetWidth; lista.classList.add('muda');
  const botao = tela.querySelector('[data-d=filtros]');
  if (botao) botao.innerHTML = textoDoBotaoFiltros();
}

/* Na tela inicial: a citação do dia e, havendo registros, o caminho para o diário. */
/* ---------- a tela do diário ---------- */
function abrirDiario(livroId = '') {
  Object.assign(di, { tipo: 'tudo', livro: livroId, tag: '', favoritas: false, busca: '', ordem: 'recentes', limite: POR_VEZ });
  vista = 'diario';
  if (!livroId) livroAberto = null;
  desenhar(); scrollTo(0, 0);
}

function telaDiario() {
  const todos = registrosTodos();
  if (di.livro && !livro(di.livro)) di.livro = '';
  const comRegistro = dados.livros.filter(l => todos.some(r => r.livro === l.id) || l.id === di.livro);
  const tags = Caderno.tags(todos);
  tela.innerHTML = `<div class="leitura calendario diario">
    <button class="voltar" data-l="voltar">${traco('voltar')}Voltar</button>
    ${aberturaDiario(todos)}
    ${!todos.length ? `<section class="d-vazio dl-vazio"><h2>Seu diário literário começa aqui.</h2>
        <p>A primeira página espera a frase que fizer você parar.</p><button class="dourado" data-d="novo" data-v="citacao">Salvar primeira citação</button></section>${novoDiario()}`
    : `${cartaoDoDia()}
    ${novoDiario()}
    <div class="dl-busca">
      <input type="search" id="d-busca" aria-label="Buscar no diário" placeholder="Buscar no diário" value="${esc(di.busca)}">
      <button data-d="filtros" aria-expanded="${di.painel}">${textoDoBotaoFiltros()}</button></div>
    <div class="cal-abas d-abas" role="group" aria-label="Tipo de registro">${[['tudo', 'Tudo'], ['citacao', 'Citações'], ['anotacao', 'Anotações'], ['reflexao', 'Reflexões']]
      .map(([k, n]) => `<button data-d="tipo" data-v="${k}" aria-pressed="${di.tipo === k}">${n}</button>`).join('')}</div>
    <div class="d-filtros dl-filtros" ${di.painel ? '' : 'hidden'}>
      <label>Livro<select id="d-livro"><option value="">Todos</option>${comRegistro.map(l => `<option value="${l.id}" ${l.id === di.livro ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}</select></label>
      ${tags.length ? `<label>Tag<select id="d-tag"><option value="">Todas</option>${tags.map(t => `<option ${t === di.tag ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : ''}
      <label>Ordem<select id="d-ordem"><option value="recentes">Recentes</option><option value="antigas" ${di.ordem === 'antigas' ? 'selected' : ''}>Antigas</option></select></label>
      <button class="d-fav" data-d="favoritas" aria-pressed="${di.favoritas}">${Ph('star')} Favoritas</button>
    </div>
    <div id="d-lista">${listaDiario()}</div>
    <button class="d-exportar" data-d="exportar">Exportar o diário</button>`}
  </div>`;
}

function listaDiario() {
  const achados = Caderno.ordenar(Caderno.filtrar(registrosTodos(), dados.livros, di), di.ordem);
  const filtrando = di.tipo !== 'tudo' || di.livro || di.tag || di.favoritas || di.busca;
  const ativos = [di.tipo !== 'tudo' && Caderno.TIPOS_REGISTRO[di.tipo], di.livro && livro(di.livro)?.titulo, di.tag && '#' + di.tag, di.favoritas && 'favoritas', di.busca && `“${di.busca}”`].filter(Boolean);
  const topo = filtrando ? `<p class="d-ativos" role="status">${plural(achados.length, 'registro', 'registros')} · ${esc(ativos.join(' · '))} <button data-d="limpar">Limpar filtros</button></p>` : '';
  if (!achados.length) {
    const soLivro = di.livro && di.tipo === 'anotacao' && !di.tag && !di.favoritas && !di.busca;
    return `${topo}<div class="cartao-ceu d-vazio">${soLivro
      ? `<p>Este livro ainda não tem anotações.</p><button class="dourado" data-d="novo" data-v="anotacao">Adicionar anotação</button>`
      : `<p>Nenhum registro encontrado com esses filtros.</p><button class="contorno" data-d="limpar">Limpar filtros</button>`}</div>`;
  }
  let mes = '';
  const cartoes = achados.slice(0, di.limite).map(r => {
    const m = mesDe(r), titulo = m === mes ? '' : `<h3 class="d-mes">${m}</h3>`;
    mes = m;
    return titulo + cartaoRegistro(r);
  }).join('');
  return `${topo}<div class="d-linha">${cartoes}</div>${achados.length > di.limite ? `<button class="d-exportar" data-d="mais">Mostrar mais (${achados.length - di.limite})</button>` : ''}`;
}

/* ---------- o diário dentro do livro ---------- */
const doLivroAberto = { livro: null, filtro: 'tudo', limite: 10 };
const FILTROS_DO_LIVRO = [['tudo', 'Tudo'], ['anotacao', 'Anotações'], ['citacao', 'Citações'], ['reflexao', 'Reflexões'], ['fav', 'Favoritas']];

/* Tudo o que foi escrito sobre o livro. As notas das sessões aparecem aqui sem cópia: são as mesmas do Histórico. */
function escritosDoLivro(l) {
  const notas = dados.sessoes.filter(s => s.livro === l.id && (s.nota || '').trim()).map(s => (
    { id: 'ses-' + s.id, sessao: s.id, tipo: 'anotacao', livro: l.id, texto: s.nota, criado: s.inicio, favorita: !!s.notaFavorita, s }));
  return Caderno.ordenar([...registrosTodos().filter(r => r.livro === l.id), ...notas]);
}

/* Enfeites de borda: cada página ganha um diferente; a reflexão tem sempre a sua constelação. */
const enfeite = corpo => `<svg class="pg-enfeite" viewBox="0 0 64 36" aria-hidden="true">${corpo}</svg>`;
const ENFEITES = [
  '<circle cx="32" cy="18" r="9" fill="#e9b43c"/><ellipse cx="32" cy="18" rx="21" ry="5" fill="none" stroke="#b9851c" stroke-width="1.6" transform="rotate(-16 32 18)"/><circle cx="56" cy="8" r="1.8" fill="#e9b43c"/>',
  '<g fill="#e9b43c"><path d="M20 4l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/><path d="M44 14l1.8 5.2 5.2 1.8-5.2 1.8L44 28l-1.8-5.2L37 21l5.2-1.8z"/><circle cx="55" cy="9" r="2"/></g>',
  '<g fill="none" stroke="#b9851c" stroke-width="1.3"><ellipse cx="32" cy="18" rx="27" ry="10" transform="rotate(-10 32 18)"/></g><circle cx="32" cy="18" r="4.5" fill="#e9b43c"/><circle cx="57" cy="13" r="3" fill="#5d7fc4"/>',
  '<path d="M34 4a15 15 0 1 0 12 24 12 12 0 1 1-12-24z" fill="#e9b43c"/><g fill="#b9851c"><circle cx="52" cy="10" r="2"/><circle cx="57" cy="22" r="1.4"/><circle cx="11" cy="13" r="1.6"/></g>',
];
const CONSTELACAO_PEQUENA = '<path d="M5 28L18 12l15 9L46 6l13 17" fill="none" stroke="#8e74d6" stroke-width="1.1" stroke-dasharray="2.5 2.5"/><g fill="#7a5fd0"><circle cx="5" cy="28" r="2.4"/><circle cx="18" cy="12" r="3.2"/><circle cx="33" cy="21" r="2"/><circle cx="46" cy="6" r="3.6"/><circle cx="59" cy="23" r="2.4"/></g>';

/* Um registro do livro como página literária: texto em fonte de livro; a letra de mão fica para o caderno aberto. */
function paginaDoLivro(r, i) {
  const s = r.s, data = r.criado ? new Date(r.criado).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) : '';
  const onde = s ? !s.semPaginas && s.paginaFinal != null ? `Sessão · págs. ${s.paginaInicial} a ${s.paginaFinal}` : 'Sessão de leitura'
    : [r.capitulo && 'Capítulo ' + esc(r.capitulo), r.pagina && 'Página ' + esc(r.pagina)].filter(Boolean).join(' · ');
  const nome = s ? 'Anotação da leitura' : Caderno.TIPOS_REGISTRO[r.tipo];
  return `<article class="nota-d pg ${r.tipo}${r.favorita ? ' fav' : ''}">
    ${enfeite(r.tipo === 'reflexao' ? CONSTELACAO_PEQUENA : ENFEITES[i % ENFEITES.length])}
    <button class="d-abrir" ${s ? `data-caderno="${s.id}"` : `data-d="ver" data-v="${r.id}"`}>
      <span class="pg-cima"><span class="d-tipo">${nome}</span>${data ? `<time>${data}</time>` : ''}</span>
      ${r.titulo ? `<b class="d-titulo">${esc(r.titulo)}</b>` : ''}
      <span class="d-texto">${esc(r.texto)}</span>
      <span class="pg-abrir">${r.tipo === 'citacao' ? 'Abrir a citação' : 'Abrir a página'} ${Ph('caret-right')}</span>
    </button>
    ${r.tags?.length ? `<p class="d-tags">${r.tags.map(t => `<button data-d="tag" data-v="${esc(t)}">#${esc(t)}</button>`).join('')}</p>` : ''}
    <footer><span>${onde}</span>
      ${r.resenha ? '' : `<button ${s ? `data-nf="${s.id}"` : `data-d="favorita" data-v="${r.id}"`} aria-pressed="${!!r.favorita}" aria-label="Favorita">${tracos(ESTRELA)}</button>`}
      ${s ? '' : menuRegistro(r)}</footer>
  </article>`;
}

function diario(l) {
  if (doLivroAberto.livro !== l.id) Object.assign(doLivroAberto, { livro: l.id, filtro: 'tudo', limite: 10 });
  const todos = escritosDoLivro(l), { filtro, limite } = doLivroAberto;
  const serve = (r, k) => k === 'tudo' || (k === 'fav' ? !!r.favorita : r.tipo === k);
  const achados = todos.filter(r => serve(r, filtro));
  return `<section class="caderno">
    <h2>${tracos(ASPAS)}Diário deste livro</h2>
    <div class="d-acoes"><button class="dourado" data-d="novo" data-v="anotacao">Nova anotação</button>
      <button class="contorno" data-d="novo" data-v="citacao">Salvar citação</button>
      <button class="contorno" data-d="novo" data-v="reflexao">Escrever reflexão</button></div>
    <div class="d-numeros d-filtros" role="group" aria-label="Filtrar os registros">${FILTROS_DO_LIVRO.map(([k, nome]) =>
      `<button type="button" data-fl="${k}" aria-pressed="${filtro === k}">${k === 'fav' ? Ph('star') : ''}${nome} <b>${todos.filter(r => serve(r, k)).length}</b></button>`).join('')}</div>
    ${achados.slice(0, limite).map(paginaDoLivro).join('')
      || `<p class="convite-diario">${todos.length ? 'Nada neste filtro.' : 'Este livro ainda não tem anotações. Quando uma frase fizer você parar por um instante, guarde-a aqui.'}</p>`}
    ${achados.length > limite ? `<button class="d-exportar" data-fl="mais">Mostrar mais (${achados.length - limite})</button>` : ''}
    ${registrosTodos().some(r => r.livro === l.id) ? `<button class="d-exportar" data-d="abrir" data-v="${l.id}">Buscar e exportar no Diário Literário</button>` : ''}
  </section>`;
}

/* Anotação ou reflexão: abre na própria página do caderno, para ler e mudar. Citação abre para reler. */
function abrirRegistroNoCaderno(rid) {
  const r = (dados.diario || []).find(x => x.id === rid);
  if (!r || r.tipo === 'citacao') return folhaLer(rid);
  let texto = r.texto;
  abrirPaginaDeCaderno({
    rotulo: r.tipo === 'reflexao' ? 'Sua reflexão' : 'Sua anotação', titulo: r.titulo || livro(r.livro)?.titulo, quando: r.criado, texto,
    aoEscrever: valor => { texto = valor; },
    aoGuardar: () => {
      const atual = (dados.diario || []).find(x => x.id === rid);
      if (!atual || texto === atual.texto) return;
      if (!texto.trim()) return avisarSalvo('O texto ficou vazio: mantive o anterior');
      Object.assign(atual, { texto, modificado: Date.now() });
      salvar(); avisarSalvo('✓ Alterações salvas');
      atualizarEscritos();
    },
  });
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-fl], [data-nf], [data-registro]');
  if (!b) return;
  if (b.dataset.registro) return abrirRegistroNoCaderno(b.dataset.registro);
  if (b.dataset.nf) {
    const s = dados.sessoes.find(x => x.id === b.dataset.nf);
    if (!s) return;
    s.notaFavorita = !s.notaFavorita; salvar();
  }
  else if (b.dataset.fl === 'mais') doLivroAberto.limite += 10;
  else Object.assign(doLivroAberto, { filtro: b.dataset.fl, limite: 10 });
  atualizarEscritos();
});

/* ---------- escrever ---------- */
let escrevendo = null; // { id, tipo, chave }
let apagado = null;

function folhaEscrever(tipo, rid, livroId, doLeitor) {
  const r = rid && (dados.diario || []).find(x => x.id === rid);
  if (r) tipo = r.tipo;
  livroId = r ? r.livro : livroId || livroAberto || dados.cronometro?.livro || (vista === 'diario' ? di.livro : '') || '';
  if (!dados.livros.length && tipo !== 'reflexao') return alert('Adicione um livro à estante antes de registrar.');
  // o que veio do leitor tem rascunho próprio, para não misturar com o que estava sendo escrito
  const chave = rid || (doLeitor ? `leitor-${tipo}` : `novo-${tipo}`);
  const rascunho = doLeitor ? null : lerGuardado(CHAVE_RASCUNHOS, {})[chave];
  // um rascunho novo só volta para o mesmo livro em que foi escrito
  const v = rascunho && (rid || !livroId || !rascunho.livro || rascunho.livro === livroId) ? rascunho : r || { livro: livroId, ...doLeitor };
  if (tipo === 'citacao' && !livro(v.livro) && (v.obra || v.autor)) v.livro = 'fora';
  else if (tipo !== 'reflexao' && !livro(v.livro)) v.livro = (porPrioridade()[0] || dados.livros[0]).id;
  escrevendo = { id: rid || null, tipo, chave, pos: doLeitor?.pos, livro: v.livro };
  const campo = (nome, rotulo, extra = '') => `<label>${rotulo}<input id="w-${nome}" name="${nome}" value="${esc(Array.isArray(v[nome]) ? v[nome].join(', ') : v[nome])}" ${extra}></label>`;
  const titulos = { citacao: ['Salvar citação', 'Citação', 'Escreva uma frase que marcou você…', 'Salvar citação'],
    anotacao: ['Nova anotação', 'Sua anotação', 'O que você quer lembrar deste trecho?', 'Salvar anotação'],
    reflexao: ['Nova reflexão', 'Seu pensamento', 'Escreva livremente…', 'Salvar reflexão'] }[tipo];
  const hoje = new Date(r?.criado || Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  // a mesma página de caderno da anotação da leitura; cada tipo com um detalhe seu, sempre fora da área de escrita
  abrirFolha(`<form id="escrita" class="d-form cad ${tipo}" novalidate>
    <header class="cad-topo">
      <button type="button" class="cad-x" data-acao="fechar" aria-label="Fechar (o texto fica guardado)">${Ph('x')}</button>
      <h2>${r ? 'Editar ' + Caderno.TIPOS_REGISTRO[tipo].toLowerCase() : titulos[0]}</h2><span></span>
    </header>
    <div class="cad-rolagem">
      ${tipo === 'reflexao' ? `<div class="d-chips" role="group" aria-label="Sugestões para começar">${PERGUNTAS.map(p => `<button type="button" data-d="pergunta" data-v="${p}">${p}</button>`).join('')}</div>` : ''}
      <div class="cad-folha">
        <div class="cad-cabeca">${desenhoDaPagina('estrelas')}<time>${hoje}</time>${desenhoDaPagina('planeta')}</div>
        ${tipo === 'citacao' ? '<i class="cad-aspas abre" aria-hidden="true">“</i>' : `<input id="w-titulo" name="titulo" class="cad-titulo" maxlength="120" value="${esc(v.titulo)}" placeholder="Título (opcional)" aria-label="Título (opcional)">`}
        <textarea id="w-texto" name="texto" class="cad-texto" rows="6" aria-label="${titulos[1]}" placeholder="${titulos[2]}">${esc(v.texto)}</textarea>
        <div class="cad-pe">${tipo === 'citacao' ? '<i class="cad-aspas fecha" aria-hidden="true">”</i>' : tipo === 'reflexao' ? CONSTELACAO_DO_CADERNO : ORBITA_DO_CADERNO}${desenhoDaPagina('foguete')}</div>
      </div>
      <div class="cad-campos">
        <label>Livro<select name="livro">${tipo === 'reflexao' ? '<option value="">Reflexão geral</option>' : ''}${dados.livros.map(l => `<option value="${l.id}" ${l.id === v.livro ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}${tipo === 'citacao' ? `<option value="fora" ${v.livro === 'fora' ? 'selected' : ''}>Outro livro (fora da estante)</option>` : ''}<option value="+">＋ Adicionar outro livro…</option></select></label>
        ${tipo === 'citacao' ? `<div class="d-fora" ${v.livro === 'fora' ? '' : 'hidden'}>${campo('obra', 'De qual livro é?', 'maxlength="120"')}${campo('autor', 'Autor (opcional)', 'maxlength="80"')}</div>` : ''}
        <div class="l-dupla">${campo('pagina', 'Página (opcional)', 'inputmode="numeric" pattern="[0-9]*" maxlength="5"')}${campo('capitulo', 'Capítulo (opcional)', 'maxlength="40"')}</div>
        ${tipo === 'citacao' ? `<label>Seu comentário (opcional)<textarea name="comentario" rows="2">${esc(v.comentario)}</textarea></label>` : ''}
        ${campo('tags', 'Tags (opcional, separadas por vírgula)')}
        <div class="d-chips">${[...new Set([...Caderno.tags(dados.diario || []), ...SUGESTOES_TAGS])].slice(0, 12).map(t => `<button type="button" data-d="addtag" data-v="${esc(t)}">+ ${esc(t)}</button>`).join('')}</div>
        ${rascunho && v === rascunho ? '<p class="d-aviso">Rascunho recuperado. <button type="button" data-d="descartar">Descartar rascunho</button></p>' : ''}
      </div>
    </div>
    <div class="d-salvar"><p class="erro" id="w-erro" role="alert" hidden></p><button class="dourado">${titulos[3]}</button></div>
  </form>`);
  abrirCaderno();
}

const CONSTELACAO_DO_CADERNO = '<svg class="cad-deco" viewBox="0 0 120 44" aria-hidden="true"><path d="M6 32L28 14L52 24L76 8L96 28L114 18" fill="none" stroke="#7d6bc4" stroke-width="1.2" stroke-dasharray="3 3"/><g fill="#6d57c9"><circle cx="6" cy="32" r="3"/><circle cx="28" cy="14" r="4"/><circle cx="52" cy="24" r="2.5"/><circle cx="76" cy="8" r="4.5"/><circle cx="96" cy="28" r="3"/><circle cx="114" cy="18" r="2.5"/></g></svg>';
const ORBITA_DO_CADERNO = '<svg class="cad-deco" viewBox="0 0 120 44" aria-hidden="true"><g fill="none" stroke="#5d7fc4" stroke-width="1.2"><ellipse cx="60" cy="22" rx="54" ry="14" transform="rotate(-6 60 22)"/><ellipse cx="60" cy="22" rx="30" ry="8" transform="rotate(-6 60 22)"/></g><circle cx="60" cy="22" r="6" fill="#f4a93a"/><circle cx="108" cy="15" r="4" fill="#5d7fc4"/></svg>';

/* A janela do caderno ocupa só o que está visível: com o teclado aberto, o botão de salvar continua à vista. */
function ajustarCaderno() {
  const v = window.visualViewport;
  if (!v || !folha.querySelector('.d-form.cad')) return;
  Object.assign(folha.style, { height: v.height + 'px', top: v.offsetTop + 'px' });
  folha.classList.toggle('teclado', v.height < 600);
}
const esticar = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
function abrirCaderno() {
  const v = window.visualViewport;
  v?.addEventListener('resize', ajustarCaderno);
  v?.addEventListener('scroll', ajustarCaderno);
  ajustarCaderno();
  const texto = document.getElementById('w-texto');
  if (texto) esticar(texto);
  folha.querySelector('.cad-rolagem').scrollTop = 0;
  folha.addEventListener('close', () => {
    v?.removeEventListener('resize', ajustarCaderno);
    v?.removeEventListener('scroll', ajustarCaderno);
    folha.style.height = folha.style.top = '';
    folha.classList.remove('teclado');
  }, { once: true });
}

/* Sai para a busca; o que foi escrito fica de rascunho e volta quando a anotação for reaberta. */
function procurarOutroLivro(lista) {
  // num registro novo o rascunho fica sem livro, para valer no que for adicionado
  lista.value = escrevendo.id ? [...lista.options].find(o => o.defaultSelected)?.value || '' : '';
  guardarRascunho();
  escrevendo = null;
  folha.close();
  vista = null; livroAberto = null; aba = 'buscar';
  desenhar(); scrollTo(0, 0);
  avisarSalvo('Adicione o livro; seu texto ficou guardado');
}

const camposDaEscrita = () => Object.fromEntries(new FormData(document.getElementById('escrita')));
function guardarRascunho() {
  if (!escrevendo) return;
  const todos = lerGuardado(CHAVE_RASCUNHOS, {}), v = camposDaEscrita();
  if (v.texto.trim() || v.titulo?.trim()) todos[escrevendo.chave] = v; else delete todos[escrevendo.chave];
  localStorage.setItem(CHAVE_RASCUNHOS, JSON.stringify(todos));
}
function largarRascunho() {
  const todos = lerGuardado(CHAVE_RASCUNHOS, {});
  delete todos[escrevendo.chave];
  localStorage.setItem(CHAVE_RASCUNHOS, JSON.stringify(todos));
}

function salvarEscrita() {
  const v = camposDaEscrita(), { id: rid, tipo } = escrevendo, l = livro(v.livro);
  const texto = v.texto.trim(), pagina = (v.pagina || '').replace(/\D/g, '');
  const fora = tipo === 'citacao' && v.livro === 'fora', obra = (v.obra || '').trim();
  const erro = !texto ? (tipo === 'citacao' ? 'Escreva a frase antes de salvar.' : 'Escreva algo antes de salvar.')
    : fora && !obra ? 'Escreva o nome do livro.'
    : tipo !== 'reflexao' && !fora && !l ? 'Escolha o livro.'
    : l?.paginas && +pagina > l.paginas ? `O livro tem ${l.paginas} páginas.` : '';
  if (erro) return mostrarErro('w-erro', erro);
  const campos = { livro: l?.id || null, texto, pagina, titulo: (v.titulo || '').trim(), capitulo: v.capitulo.trim(), comentario: (v.comentario || '').trim(), tags: Caderno.lerTags(v.tags) };
  const antigo = rid && dados.diario.find(x => x.id === rid);
  if (fora) Object.assign(campos, { obra, autor: (v.autor || '').trim() });
  // voltou para um livro da estante: a obra de fora não vale mais
  else if (antigo) { delete antigo.obra; delete antigo.autor; delete antigo.catalogo; }
  if (antigo) Object.assign(antigo, campos, { modificado: Date.now() });
  else dados.diario.push({ id: id(), tipo, ...campos, ...(escrevendo.pos && campos.livro === escrevendo.livro ? { pos: escrevendo.pos } : {}), favorita: false, criado: Date.now(), modificado: Date.now() });
  largarRascunho();
  escrevendo = null;
  salvar(); folha.close(); desenhar();
  avisarSalvo(tipo === 'citacao' ? '✓ Citação salva' : tipo === 'anotacao' ? '✓ Anotação salva' : '✓ Reflexão salva');
}

/* ---------- reler ---------- */
function folhaLer(rid) {
  const r = registro(rid);
  if (!r) return folha.close();
  const l = r.livro && livro(r.livro);
  const f = Caderno.fonte(r, dados.livros);
  const irmas = Caderno.ordenar(registrosTodos().filter(x => x.tipo === r.tipo && x.livro === r.livro && (x.obra || '') === (r.obra || '')), 'antigas');
  const i = irmas.findIndex(x => x.id === rid);
  const detalhe = r.tipo === 'citacao' ? '<i class="cad-aspas fecha" aria-hidden="true">”</i>' : r.tipo === 'reflexao' ? CONSTELACAO_DO_CADERNO : ORBITA_DO_CADERNO;
  abrirFolha(`<article class="d-pagina cad ${r.tipo}">
    <div class="cad-folha">
      <div class="cad-cabeca">${desenhoDaPagina('estrelas')}<time>${r.criado ? new Date(r.criado).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</time>${desenhoDaPagina('planeta')}</div>
      <div class="d-papel">
        <p class="d-tipo">${Caderno.TIPOS_REGISTRO[r.tipo]}${r.favorita ? ' · ' + Ph('star', 'ph-nota') + ' Favorita' : ''}</p>
        ${r.titulo ? `<h2>${esc(r.titulo)}</h2>` : ''}
        <p class="d-corpo">${esc(r.texto)}</p>
        <p class="d-fonte">${f ? `<b>${esc(f.titulo)}</b>${f.autor ? '<br>' + esc(f.autor) : ''}` : 'Reflexão geral'}</p>
        <p class="d-meta">${[r.capitulo && 'Capítulo ' + esc(r.capitulo), r.pagina && 'Página ' + esc(r.pagina), r.criado ? 'Salva em ' + dataLonga(dia(r.criado)) : 'Guardada antes do diário',
          r.modificado && r.modificado !== r.criado && 'editada em ' + diaCurto(r.modificado)].filter(Boolean).join(' · ')}</p>
        ${r.comentario ? `<p class="d-comentario"><small>Seu comentário</small>${esc(r.comentario)}</p>` : ''}
      </div>
      <div class="cad-pe">${detalhe}${desenhoDaPagina('foguete')}</div>
    </div>
    ${irmas.length > 1 ? `<div class="d-passar" role="group" aria-label="Outras deste livro"><button data-d="ver" data-v="${irmas[i - 1]?.id || ''}" ${i ? '' : 'disabled'}>${Ph('caret-left')} Anterior</button><span>${i + 1} de ${irmas.length}</span>
      <button data-d="ver" data-v="${irmas[i + 1]?.id || ''}" ${i < irmas.length - 1 ? '' : 'disabled'}>Próxima ${Ph('caret-right')}</button></div>` : ''}
    ${r.pos && l?.digital ? `<button class="botao sec" data-dig="ir" data-v="${r.id}">Voltar a este trecho do livro</button>` : ''}
    <div class="d-botoes">${r.resenha ? '' : `<button data-d="favorita" data-v="${r.id}" aria-pressed="${!!r.favorita}">${Ph('star')} ${r.favorita ? 'Favorita' : 'Favoritar'}</button>`}
      ${r.tipo === 'citacao' ? `<button data-d="card" data-v="${r.id}">Criar card</button>` : ''}
      <button data-d="copiar" data-v="${r.id}">Copiar</button><button data-d="editar" data-v="${r.id}">Editar</button>
      <button class="excluir" data-d="excluir" data-v="${r.id}">Excluir</button></div>
    <button class="botao sec" data-acao="fechar">${vista === 'diario' ? 'Voltar ao diário' : 'Fechar'}</button>
  </article>`);
}

/* ---------- avaliar ---------- */
let notaEscolhida = 0;
function folhaAvaliar(livroId, terminou = false) {
  const l = livro(livroId);
  if (!l) return;
  notaEscolhida = l.nota || 0;
  abrirFolha(`<form id="avaliacao" class="d-form" data-livro="${l.id}">
    <h2 class="centro">${terminou ? 'Você terminou este livro!' : esc(l.titulo)}</h2>
    <p class="centro">Como foi sua leitura?</p>
    <div class="nota-estrelas">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-d="estrela" data-v="${n}" class="${n <= notaEscolhida ? 'on' : ''}" aria-pressed="${n === notaEscolhida}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}">${tracos(ESTRELA)}</button>`).join('')}</div>
    <label>Resenha ou reflexão final (opcional)<textarea id="v-texto" rows="5" placeholder="O que ficou desta leitura?">${esc(l.anotacoes)}</textarea></label>
    <div class="d-salvar"><button class="dourado">Salvar avaliação</button>
      <button type="button" class="cancelar" data-acao="fechar">Agora não</button>
      ${terminou && dados.livros.some(x => x.status === 'quero') ? '<button type="button" class="cancelar" data-b="fila">Ver próximas leituras</button>' : ''}</div>
  </form>`);
}

/* ---------- excluir, com desfazer ---------- */
function excluirRegistro(rid) {
  const r = registro(rid);
  if (!r) return;
  const nome = { citacao: 'esta citação', anotacao: 'esta anotação', reflexao: 'esta reflexão' }[r.tipo];
  if (!confirm(`Excluir ${nome}?\nEla sairá do seu diário.`)) return;
  if (r.resenha) {
    const l = livro(r.livro);
    apagado = { resenha: l.id, texto: l.anotacoes };
    l.anotacoes = '';
  } else {
    const i = dados.diario.findIndex(x => x.id === rid);
    apagado = { i, r: dados.diario.splice(i, 1)[0] };
  }
  salvar();
  if (folha.open) folha.close();
  desenhar();
  mostrarDesfazer();
}

let sumirDesfazer;
function mostrarDesfazer() {
  let el = document.getElementById('desfazer');
  if (!el) {
    el = document.createElement('div');
    el.id = 'desfazer';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.innerHTML = 'Excluído do diário <button data-d="desfazer">Desfazer</button>';
  el.hidden = false;
  clearTimeout(sumirDesfazer);
  sumirDesfazer = setTimeout(() => { el.hidden = true; apagado = null; }, 7000);
}

/* ---------- exportar ---------- */
function folhaExportar() {
  const com = dados.livros.filter(l => registrosTodos().some(r => r.livro === l.id));
  abrirFolha(`<div class="d-form"><h2>Exportar o diário</h2>
    <label>O que exportar<select id="x-quais"><option value="">Todo o diário</option><option value="fav">Só as citações favoritas</option>
      ${com.map(l => `<option value="${l.id}" ${l.id === di.livro ? 'selected' : ''}>Só de ${esc(l.titulo)}</option>`).join('')}</select></label>
    <button class="botao" data-d="arquivo" data-v="txt">Arquivo de texto</button>
    <button class="botao sec" data-d="arquivo" data-v="md">Arquivo Markdown</button>
    <p class="fraco">A cópia completa, para restaurar depois, continua em Ajustes › Exportar dados.</p>
    <button class="botao sec" data-acao="fechar">Fechar</button></div>`);
}

function exportarDiario(formato) {
  const quais = document.getElementById('x-quais').value;
  const lista = Caderno.filtrar(registrosTodos(), dados.livros, quais === 'fav' ? { tipo: 'citacao', favoritas: true } : { livro: quais });
  if (!lista.length) return alert('Não há registros para exportar com essa escolha.');
  enviar(new File([Caderno.exportar(lista, dados.livros, formato)], `diario-${dia(Date.now())}.${formato}`, { type: formato === 'md' ? 'text/markdown' : 'text/plain' }));
}

/* ---------- o exemplar ---------- */
function exemplar(l) {
  return `<section class="caderno">
    <h2>${tracos('book')}Meu exemplar</h2>
    <p class="campo" id="r-situacao">Situação</p>
    <div class="situacoes" role="radiogroup" aria-labelledby="r-situacao">${Object.entries(STATUS).map(([k, v]) => `<button role="radio" aria-checked="${k === l.status}" data-diario="situacao" data-v="${k}">${v}</button>`).join('')}</div>

    <label class="campo" for="e-paginas">Total de páginas</label>
    <input id="e-paginas" inputmode="numeric" pattern="[0-9]*" maxlength="5" placeholder="Ex.: 320" data-muda="paginas" value="${l.paginas || ''}">
    <p class="erro" id="e-erro" role="alert" ${l.paginas && l.pagina > l.paginas ? '' : 'hidden'}>Você já está na página ${l.pagina}. Confira o total.</p>

    <p class="campo">Sua nota</p>
    <div class="nota-estrelas">${[1, 2, 3, 4, 5].map(n => `<button class="${n <= (l.nota || 0) ? 'on' : ''}" data-diario="nota" data-v="${n}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}" aria-pressed="${l.nota === n}">${tracos(ESTRELA)}</button>`).join('')}
      ${l.nota ? '<button class="tirar" data-diario="nota" data-v="0">Tirar nota</button>' : ''}</div>

    <label class="campo" for="e-anotacoes">Resenha pessoal</label>
    <textarea id="e-anotacoes" class="pautado" rows="5" placeholder="O que você achou desta leitura?">${esc(l.anotacoes)}</textarea>
    <p class="estado-salvo" id="e-salvo" role="status">${l.anotacoes ? 'Salvo' : 'Salva sozinho enquanto você escreve'}</p>
  </section>`;
}

let gravacao;
function gravarAnotacoes() {
  const campo = document.getElementById('e-anotacoes'), l = livro(livroAberto);
  clearTimeout(gravacao);
  if (!campo || !l || campo.value === (l.anotacoes || '')) return;
  l.anotacoes = campo.value;
  salvar();
  document.getElementById('e-salvo').innerHTML = `${Ph('check')} Salvo`;
}

/* ---------- eventos ---------- */
document.addEventListener('input', e => {
  const t = e.target;
  if (t.closest?.('#escrita')) {
    if (t.name === 'pagina') t.value = t.value.replace(/\D/g, '');
    if (t.name === 'texto') esticar(t);
    document.getElementById('w-erro').hidden = true;
    guardarRascunho();
  } else if (t.id === 'd-busca') {
    Object.assign(di, { busca: t.value, limite: POR_VEZ });
    document.getElementById('d-lista').innerHTML = listaDiario();
  } else if (t.id === 'e-paginas') t.value = t.value.replace(/\D/g, '');
  else if (t.id === 'e-anotacoes') {
    document.getElementById('e-salvo').textContent = 'Salvando…';
    clearTimeout(gravacao);
    gravacao = setTimeout(gravarAnotacoes, 700);
  }
});

document.addEventListener('change', e => {
  const t = e.target, campo = { 'd-livro': 'livro', 'd-tag': 'tag', 'd-ordem': 'ordem' }[t.id];
  if (t.closest?.('#escrita')) {
    const fora = document.querySelector('#escrita .d-fora');
    if (fora && t.name === 'livro') fora.hidden = t.value !== 'fora';
    return t.name === 'livro' && t.value === '+' ? procurarOutroLivro(t) : guardarRascunho();
  }
  if (t.id === 'd-citacao-dia') { dados.semCitacaoDia = !t.checked; salvar(); return avisarSalvo(); }
  if (!campo) return;
  di[campo] = t.value; di.limite = POR_VEZ;
  trocarLista();
});

document.addEventListener('submit', e => {
  if (e.target.id === 'escrita') { e.preventDefault(); salvarEscrita(); }
  if (e.target.id === 'avaliacao') {
    e.preventDefault();
    const l = livro(e.target.dataset.livro);
    l.nota = notaEscolhida;
    l.avaliadoEm = notaEscolhida ? Date.now() : null;
    l.anotacoes = document.getElementById('v-texto').value.trim();
    salvar(); folha.close(); desenhar(); avisarSalvo('✓ Avaliação salva');
  }
});

document.addEventListener('click', async e => {
  const exemplarBotao = e.target.closest('[data-diario]');
  if (exemplarBotao) {
    const { diario: acao, v } = exemplarBotao.dataset, l = livro(livroAberto), antes = l.status;
    gravarAnotacoes();
    if (acao === 'situacao') mudarStatus(l, v);
    else { l.nota = +v === l.nota ? 0 : +v; l.avaliadoEm = l.nota ? Date.now() : null; } // tocar de novo na mesma estrela tira a nota
    salvar(); desenhar(); avisarSalvo();
    if (acao === 'situacao' && v === 'lido' && antes !== 'lido') folhaAvaliar(l.id, true);
    return;
  }
  const b = e.target.closest('[data-d]');
  if (!b) return;
  const { d: acao, v } = b.dataset;
  if (acao === 'abrir') { if (folha.open) folha.close(); return abrirDiario(v || ''); }
  if (acao === 'novo') return folhaEscrever(v);
  if (acao === 'ver') return v && (b.closest('#s-diario') ? abrirRegistroNoCaderno(v) : folhaLer(v));
  if (acao === 'editar') return v.startsWith('res-') ? folhaAvaliar(v.slice(4)) : folhaEscrever(null, v);
  if (acao === 'excluir') return excluirRegistro(v);
  if (acao === 'card') return folhaCartaoImagem(registro(v));
  if (acao === 'exportar') return folhaExportar();
  if (acao === 'arquivo') return exportarDiario(v);
  if (acao === 'exemplar') { folha.close(); vista = null; livroAberto = v; desenhar(); return scrollTo(0, 0); }
  if (acao === 'desfazer') {
    if (!apagado) return;
    if (apagado.resenha) livro(apagado.resenha).anotacoes = apagado.texto;
    else dados.diario.splice(apagado.i, 0, apagado.r);
    apagado = null;
    document.getElementById('desfazer').hidden = true;
    salvar(); return desenhar();
  }
  if (acao === 'favorita' || acao === 'doAno') {
    const r = dados.diario.find(x => x.id === v), campo = acao === 'doAno' ? 'doAno' : 'favorita';
    r[campo] = !r[campo];
    salvar(); desenhar();
    if (r[campo] && campo === 'favorita') tela.querySelector(`.nota-d [data-d=favorita][data-v="${v}"]`)?.closest('.nota-d').classList.add('brilhou');
    if (folha.open) folhaLer(v);
    return avisarSalvo(r[campo] ? (campo === 'doAno' ? '✓ Guardada para a retrospectiva' : '★ Favorita') : 'Desmarcada');
  }
  if (acao === 'copiar') {
    const r = registro(v);
    const f = Caderno.fonte(r, dados.livros);
    const texto = r.tipo === 'citacao' ? `“${r.texto}”${f ? ' — ' + f.titulo + (f.autor ? ', ' + f.autor : '') : ''}${r.pagina ? ', p. ' + r.pagina : ''}` : [r.titulo, r.texto].filter(Boolean).join('\n\n');
    try { await navigator.clipboard.writeText(texto); avisarSalvo('✓ Copiada'); }
    catch { alert('Não consegui copiar neste aparelho.'); }
    return;
  }
  if (acao === 'outra') {
    const pagina = b.closest('.ini-pagina, .dl-destaque');
    const trocar = () => { citacaoDoDia(true); desenhar(); if (pagina) tela.querySelector('.ini-pagina, .dl-destaque')?.classList.add('chegou'); };
    if (!pagina || matchMedia('(prefers-reduced-motion: reduce)').matches) return trocar();
    if (pagina.classList.contains('virando')) return;
    pagina.classList.add('virando'); // a frase se dissolve, depois a próxima aparece
    return setTimeout(trocar, 230);
  }
  if (acao === 'estrela') {
    notaEscolhida = +v === notaEscolhida ? 0 : +v;
    b.parentElement.querySelectorAll('button').forEach((x, i) => { x.classList.toggle('on', i < notaEscolhida); x.setAttribute('aria-pressed', i + 1 === notaEscolhida); });
    return;
  }
  if (acao === 'pergunta') {
    const titulo = document.getElementById('w-titulo');
    titulo.value = v; guardarRascunho(); return document.getElementById('w-texto').focus();
  }
  if (acao === 'addtag') {
    const campo = document.getElementById('w-tags');
    campo.value = Caderno.lerTags(`${campo.value},${v}`).join(', ');
    return guardarRascunho();
  }
  if (acao === 'descartar') {
    const { id: rid, tipo } = escrevendo;
    largarRascunho();
    return folhaEscrever(tipo, rid);
  }
  if (acao === 'filtros') {
    di.painel = !di.painel;
    b.setAttribute('aria-expanded', di.painel);
    tela.querySelector('.dl-filtros').hidden = !di.painel;
    return;
  }
  if (acao === 'tipo') di.tipo = v;
  else if (acao === 'favoritas') di.favoritas = !di.favoritas;
  else if (acao === 'tag') { if (vista !== 'diario') { abrirDiario(''); } di.tag = v; }
  else if (acao === 'limpar') Object.assign(di, { tipo: 'tudo', livro: '', tag: '', favoritas: false, busca: '' });
  else if (acao === 'mais') { di.limite += POR_VEZ; document.getElementById('d-lista').innerHTML = listaDiario(); return; }
  else return;
  di.limite = POR_VEZ;
  desenhar();
  if (acao === 'tipo' || acao === 'favoritas' || acao === 'limpar') document.getElementById('d-lista')?.classList.add('muda');
  tela.querySelector(`[data-d="${acao}"]${v ? `[data-v="${CSS.escape(v)}"]` : ''}`)?.focus({ preventScroll: true });
});

/* Com o teclado aberto, a barra de baixo sai do caminho. */
document.addEventListener('focusin', e => {
  if (e.target.matches('textarea, input:not([type=checkbox]):not([type=range]):not([type=file])') && matchMedia('(pointer:coarse)').matches)
    document.body.classList.add('digitando');
});
document.addEventListener('focusout', e => {
  if (e.target.id === 'e-anotacoes') gravarAnotacoes();
  setTimeout(() => {
    if (!document.activeElement?.matches('textarea, input')) document.body.classList.remove('digitando');
  }, 100);
});
window.addEventListener('pagehide', gravarAnotacoes);
