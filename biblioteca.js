// Minha Estante: a coleção, o cadastro, os detalhes do livro e as coleções pessoais.
// As regras sem tela estão em estante.js.
const CHAVE_ESTANTE = 'leituras-estante';
const POR_PAGINA = 40;
const SITUACOES = [['todos', 'Todos'], ['lendo', 'Lendo'], ['quero', 'Quero ler'], ['lido', 'Concluídos'], ['abandonado', 'Abandonados']];
const ORDENS = [['recentes', 'Adicionados recentemente'], ['titulo', 'Título de A a Z'], ['autor', 'Autor de A a Z'], ['leitura', 'Última leitura'], ['progresso', 'Maior progresso'], ['nota', 'Melhor avaliação'], ['conclusao', 'Data de conclusão']];
const VISOES = [['grade', 'Grade', 'squares-four'], ['lista', 'Lista', 'rows'],
  ['cosmica', 'Estante Cósmica', 'planet'],
  ['prateleira', 'Prateleira', 'books'], ['ceu', 'Constelação', 'shooting-star']];
const LUPA = 'magnifying-glass';
const CORES_COLECAO = ['#e9c873', '#7fb2ff', '#b48cff', '#4fd1a5', '#ff94bd', '#cfd8e6'];

const bib = { aba: 'livros', tipo: 'todos', status: 'todos', busca: '', genero: '', autor: '', favoritos: false, nota: 0, colecao: '', limite: POR_PAGINA, rolagem: 0, voltar: false, livro: null, secao: 'geral', estrela: null };
const prefEstante = () => ({ visao: 'grade', ordem: 'recentes', ...lerGuardado(CHAVE_ESTANTE, {}) });
const guardarPref = p => localStorage.setItem(CHAVE_ESTANTE, JSON.stringify({ ...prefEstante(), ...p }));
const colecoes = () => dados.colecoes ||= [];

/* A capa desenhada fica por baixo: aparece quando não há imagem ou ela falha. A imagem nunca é cortada. */
const capaLivro = (l, extra = '') => `<span class="b-capa ${extra}">
  <span class="b-semcapa"><i aria-hidden="true">${Ph('sparkle')}</i><b>${esc(l.titulo)}</b><small>${esc(l.autor || '')}</small></span>
  ${l.capa ? `<img src="${esc(l.capa)}" alt="Capa de ${esc(l.titulo)}" loading="lazy" onerror="this.remove()">` : ''}</span>`;

function situacaoLivro(l) {
  const p = Estante.progresso(l);
  const barra = l.status === 'lendo' && p !== null ? `<span class="b-barra" aria-hidden="true"><i style="width:${p}%"></i></span>` : '';
  const texto = l.status === 'lendo' && Digital.eEpubSo(l) ? esc(Digital.texto(l.digital))
    : l.status === 'lendo' && !l.pagina ? (dados.sessoes.some(s => s.livro === l.id) ? 'Página não informada' : 'Ainda não iniciado')
    : l.status === 'lendo' ? (l.paginas ? `Página ${l.pagina} de ${l.paginas} · ${p}%` : `Página ${l.pagina}`)
    : l.status === 'lido' ? `${Ph('check')} Concluído${l.nota ? ' · ' + l.nota + Ph('star', 'ph-nota') : ''}` : STATUS[l.status];
  return `${barra}<small class="b-status ${l.status}">${texto}</small>`;
}

const seloFormato = l => l.digital ? `<span class="dg-formato">${Digital.FORMATOS[l.digital.formato]}</span>` : '';
const textoProgresso = (l, p) => Digital.eEpubSo(l) ? `${esc(Digital.texto(l.digital))} lido` : l.paginas ? `Página ${l.pagina || 0} de ${l.paginas} · ${p}% concluído` : `Página atual: ${l.pagina || 0}`;
const botaoFavorito = l => `<button class="b-fav" data-b="favorito" data-v="${l.id}" aria-pressed="${!!l.favorito}" aria-label="Favorito: ${esc(l.titulo)}">${Ph('heart')}</button>`;

function cartaoEstante(l, visao) {
  const menu = `<button class="b-mais" data-b="acoes" data-v="${l.id}" aria-label="Ações de ${esc(l.titulo)}">•••</button>`;
  if (visao === 'lista') return `<article class="b-linha"><button data-b="abrir" data-v="${l.id}">${capaLivro(l)}
    <span><b>${esc(l.titulo)}</b><small>${esc(l.autor || 'Autor não informado')}${seloFormato(l)}</small>${situacaoLivro(l)}</span></button>${botaoFavorito(l)}${menu}</article>`;
  const luz = visao === 'cosmica' && l.capa ? '<canvas class="ini-fundo b-luz" width="7" height="9" aria-hidden="true"></canvas>' : '';
  return `<article class="b-item"><div class="b-quadro"><button data-b="abrir" data-v="${l.id}" aria-label="${esc(l.titulo)}">${capaLivro(l)}</button>${luz}${botaoFavorito(l)}</div>
    <div class="b-legenda"><button data-b="abrir" data-v="${l.id}"><b>${esc(l.titulo)}</b><small>${esc(l.autor || 'Autor não informado')}${seloFormato(l)}</small></button>${menu}</div>
    ${situacaoLivro(l)}</article>`;
}

/* ---------- a tela ---------- */
function telaColecao() {
  if (bib.colecao && !colecoes().some(c => c.id === bib.colecao)) bib.colecao = '';
  const lendo = dados.livros.filter(l => l.status === 'lendo').length;
  const vazia = !dados.livros.length;
  const c = bib.colecao && colecoes().find(x => x.id === bib.colecao);
  const visao = prefEstante().visao, filtros = filtrosDoPainel();
  tela.innerHTML = `<div class="biblioteca">
    <header class="b-topo"><div><h1>Minha Estante</h1>${vazia ? '' : `<p class="b-resumo">${plural(dados.livros.length, 'livro', 'livros')}${lendo ? ` · ${lendo} lendo` : ''}</p>`}</div>
      <button class="b-clubes" data-mg="clubes" aria-label="Clubes de leitura">${Ph('chats-circle')}<span>Clubes</span></button>
      <button class="b-adicionar" data-b="adicionar" aria-haspopup="dialog"><span aria-hidden="true">＋</span> Adicionar</button></header>
    ${vazia ? `<section class="cartao-ceu b-vazio"><span class="b-pilha" aria-hidden="true">${Ph('sparkle')}<i></i><i></i><i></i></span>
        <h2>Sua estante começa aqui.</h2><p>Adicione seu primeiro livro e comece a construir sua biblioteca pessoal.</p>
        <button class="dourado" data-b="adicionar">Adicionar primeiro livro</button><button class="d-exportar" data-acao="manual">Cadastrar manualmente</button></section>`
    : bib.aba === 'colecoes' || bib.aba === 'fila' ? `<button class="l-link" data-b="aba" data-v="livros">${Ph('caret-left')} Todos os livros</button>${bib.aba === 'fila' ? telaFila() : telaColecoes()}` : `
    ${c ? `<section class="b-dentro" style="--cor:${c.cor}"><button class="l-link" data-b="aba" data-v="colecoes">${Ph('caret-left')} Coleções</button><h2>${esc(c.nome)}</h2>${c.descricao ? `<p>${esc(c.descricao)}</p>` : ''}
        <div><button data-b="por-na-colecao" data-v="${c.id}">＋ Adicionar livros</button><button data-b="editar-colecao" data-v="${c.id}">Editar</button><button class="excluir" data-b="apagar-colecao" data-v="${c.id}">Excluir</button></div></section>` : ''}
    ${c ? '' : `<a class="b-universo" href="meu-universo/index.html">${Ph('sparkle')}<span><b>Meu Universo</b>Seus livros em mundos</span>${Ph('caret-right')}</a>`}
    <div class="b-busca">${tracos(LUPA)}<input type="search" id="b-busca" aria-label="Buscar na minha estante" placeholder="Buscar na minha estante" value="${esc(bib.busca)}" enterkeyhint="search" autocomplete="off">
      <button data-b="limpar-busca" aria-label="Limpar busca" ${bib.busca ? '' : 'hidden'}>${Ph('x')}</button></div>
    <div class="b-situacoes" role="group" aria-label="Situação">${SITUACOES.map(([k, t]) => `<button data-b="status" data-v="${k}" aria-pressed="${bib.status === k}">${t}</button>`).join('')}</div>
    <div class="b-barra-topo"><div class="b-visoes" role="group" aria-label="Visualização">${VISOES.slice(0, 3).map(([k, t, d]) => `<button data-b="visao" data-v="${k}" aria-pressed="${visao === k}" aria-label="${t}" title="${t}">${tracos(d)}</button>`).join('')}
        <button class="b-outras" data-b="visoes" aria-haspopup="dialog" aria-pressed="${visao === 'prateleira' || visao === 'ceu'}" aria-label="Mais visualizações" title="Mais visualizações">${tracos('caret-down')}</button></div>
      <button class="cal-filtrar b-organizar" data-b="organizar" aria-haspopup="dialog">${icone('pilha')}Organizar</button>
      <button class="cal-filtrar" data-b="filtros" aria-haspopup="dialog" aria-label="Filtros${filtros.length ? `, ${filtros.length} em uso` : ''}">${desenho('ajustes')}<span>Filtros</span>${filtros.length ? '<i aria-hidden="true"></i>' : ''}</button></div>
    <div id="b-lista">${listaEstante()}</div>`}
  </div>`;
  pintarFundos();
  if (bib.voltar) { bib.voltar = false; const y = bib.rolagem; requestAnimationFrame(() => scrollTo(0, y)); }
}

/* O que foi escolhido no painel (a situação e a busca já aparecem na tela). */
const filtrosDoPainel = () => [bib.tipo !== 'todos' && (bib.tipo === 'digitais' ? 'digitais' : 'físicos'), bib.genero, bib.autor,
  bib.favoritos && 'favoritos', bib.nota && `${bib.nota}★ ou mais`].filter(Boolean);

const temFiltro = () => bib.busca || bib.status !== 'todos' || filtrosDoPainel().length;

function listaEstante() {
  const { visao, ordem } = prefEstante();
  const achados = Estante.ordenar(Estante.filtrar(dados.livros, bib, colecoes()), ordem, ultimaLeitura);
  const ativos = [bib.status !== 'todos' && SITUACOES.find(s => s[0] === bib.status)[1], ...filtrosDoPainel(), bib.busca && `“${bib.busca}”`].filter(Boolean);
  // sem filtro nem coleção o número já está no cabeçalho
  const topo = temFiltro() ? `<p class="d-ativos" role="status">${plural(achados.length, 'livro', 'livros')} · ${esc(ativos.join(' · '))} <button data-b="limpar">Limpar filtros</button></p>`
    : bib.colecao ? `<p class="d-ativos" role="status">${plural(achados.length, 'livro', 'livros')}</p>` : '';
  if (!achados.length) {
    if (bib.busca) return `${topo}<div class="cartao-ceu b-vazio"><p>Nenhum livro encontrado na sua estante.</p><button class="contorno-b" data-b="limpar-busca">Limpar busca</button><button class="d-exportar" data-aba="buscar">Buscar novo livro</button></div>`;
    if (bib.colecao && !temFiltro()) return `<div class="cartao-ceu b-vazio"><p>Esta coleção ainda não tem livros.</p><button class="dourado" data-b="por-na-colecao" data-v="${bib.colecao}">Adicionar livros</button></div>`;
    const frase = bib.favoritos ? 'Toque no coração de um livro para guardá-lo entre os favoritos.'
      : { lendo: 'Nenhum livro em leitura agora.', quero: 'Sua lista de desejos está vazia.', lido: 'Os livros que você terminar aparecem aqui.', abandonado: 'Nenhum livro abandonado.' }[bib.status];
    return `${topo}<div class="cartao-ceu b-vazio"><p>${frase || 'Nenhum livro com esses filtros.'}</p><button class="contorno-b" data-b="limpar">Limpar filtros</button></div>`;
  }
  if (visao === 'ceu') return topo + ceu(achados);
  const parte = achados.slice(0, bib.limite);
  return `${topo}<div class="b-${visao}">${parte.map(l => cartaoEstante(l, visao)).join('')}</div>
    ${achados.length > parte.length ? `<button class="d-exportar" data-b="mais">Mostrar mais (${achados.length - parte.length})</button>` : ''}`;
}
const refazerLista = () => { const el = document.getElementById('b-lista'); if (el) { el.innerHTML = listaEstante(); pintarFundos(); } };

/* ---------- constelação ---------- */
function desenhoCeu(estrelas, escolhida) {
  return `<div class="b-ceu"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${estrelas.map(p => `${p.x},${p.y}`).join(' ')}"/></svg>
    ${estrelas.map(p => `<button style="left:${p.x}%;top:${p.y}%;--cor:${p.cor}" data-b="estrela" data-v="${p.livro.id}" aria-pressed="${p.livro.id === escolhida}" aria-label="${esc(p.livro.titulo)}${p.livro.genero ? ', ' + esc(p.livro.genero) : ''}">${Ph('sparkle-cheio')}</button>`).join('')}</div>`;
}
function ceu(livros) {
  const e = Estante.estrelas(livros);
  if (!e.length) return '<div class="cartao-ceu b-vazio"><p>Cada livro concluído acende uma estrela. Termine o primeiro e sua constelação começa.</p></div>';
  const l = bib.estrela && livro(bib.estrela);
  const generos = [...new Set(e.map(p => p.livro.genero || 'Outro'))];
  return `${desenhoCeu(e, bib.estrela)}
    <p class="b-chaves">${generos.map(g => `<span><i style="color:${Estante.corGenero(g)}">${Ph('sparkle-cheio')}</i> ${g === 'Outro' ? 'Sem gênero ou outro' : esc(g)}</span>`).join('')}</p>
    ${l ? `<button class="cartao-ceu cal-atalho" data-b="abrir" data-v="${l.id}">${capaLivro(l, 'mini')}<span><b>${esc(l.titulo)}</b><small>${esc(l.autor || '')}</small></span><i aria-hidden="true">${Ph('caret-right')}</i></button>` : '<p class="b-dica">Toque em uma estrela para ver o livro.</p>'}`;
}

/* ---------- próximas leituras ---------- */
function telaFila() {
  const lista = Estante.fila(dados.livros, dados.fila);
  return `<section class="b-fila"><h2>Próximas leituras</h2><p class="fraco">Use as setas para definir a ordem.</p>
    ${lista.map((l, i) => `<article><span>${i + 1}</span><button data-b="abrir" data-v="${l.id}">${capaLivro(l, 'mini')}<b>${esc(l.titulo)}</b></button>
      <button data-b="subir" data-v="${l.id}" aria-label="Subir ${esc(l.titulo)}" ${i ? '' : 'disabled'}>${Ph('arrow-up')}</button>
      <button data-b="descer" data-v="${l.id}" aria-label="Descer ${esc(l.titulo)}" ${i < lista.length - 1 ? '' : 'disabled'}>${Ph('arrow-down')}</button></article>`).join('')
      || '<div class="cartao-ceu b-vazio"><p>Marque livros como “Quero ler” para montar sua fila.</p><button class="contorno-b" data-aba="buscar">Procurar livros</button></div>'}</section>`;
}

/* ---------- coleções ---------- */
function telaColecoes() {
  return `<section><h2 class="b-sub">Coleções</h2><div class="b-colecoes">${colecoes().map(c => {
    const seus = c.livros.map(livro).filter(Boolean);
    return `<button data-b="colecao" data-v="${c.id}" style="--cor:${c.cor}"><span class="b-leque">${seus.length ? seus.slice(0, 4).map(l => capaLivro(l)).join('') : `<i aria-hidden="true">${Ph('sparkle')}</i>`}</span>
      <b>${esc(c.nome)}</b><small>${plural(seus.length, 'livro', 'livros')}${c.descricao ? ' · ' + esc(c.descricao) : ''}</small></button>`;
  }).join('')}<button class="nova" data-b="nova-colecao"><span class="b-leque"><i aria-hidden="true">＋</i></span><b>Criar coleção</b><small>Agrupe livros do seu jeito</small></button></div></section>`;
}

function folhaColecao(cid) {
  const c = colecoes().find(x => x.id === cid);
  abrirFolha(`<form id="colecao-form" class="d-form" data-id="${cid || ''}"><h2>${c ? 'Editar coleção' : 'Nova coleção'}</h2>
    <label>Nome<input name="nome" maxlength="40" required value="${esc(c?.nome)}"></label>
    <label>Descrição (opcional)<input name="descricao" maxlength="100" value="${esc(c?.descricao)}"></label>
    <fieldset class="b-cores"><legend>Cor de destaque</legend>${CORES_COLECAO.map((cor, i) => `<label style="--cor:${cor}"><input type="radio" name="cor" value="${cor}" ${(c ? c.cor === cor : !i) ? 'checked' : ''}><span aria-hidden="true"></span><em class="so-leitor">Cor ${i + 1}</em></label>`).join('')}</fieldset>
    <div class="d-salvar"><button class="dourado">Salvar coleção</button><button type="button" class="cancelar" data-acao="fechar">Cancelar</button></div></form>`);
}

const marcar = (nome, valor, texto, ligado) => `<label class="d-opcao"><input type="checkbox" name="${nome}" value="${valor}" ${ligado ? 'checked' : ''}> ${esc(texto)}</label>`;

function folhaLivrosDaColecao(cid) {
  const c = colecoes().find(x => x.id === cid);
  if (!dados.livros.length) return alert('Adicione um livro primeiro.');
  abrirFolha(`<form id="membros-form" class="d-form" data-id="${cid}"><h2>Livros em ${esc(c.nome)}</h2>
    ${dados.livros.map(l => marcar('livro', l.id, l.titulo, c.livros.includes(l.id))).join('')}
    <div class="d-salvar"><button class="dourado">Salvar</button><button type="button" class="cancelar" data-acao="fechar">Cancelar</button></div></form>`);
}

function folhaColecoesDoLivro(livroId) {
  const l = livro(livroId);
  abrirFolha(`<form id="onde-form" class="d-form" data-id="${livroId}"><h2>Coleções de ${esc(l.titulo)}</h2>
    ${colecoes().map(c => marcar('colecao', c.id, c.nome, c.livros.includes(livroId))).join('') || '<p class="fraco">Você ainda não criou coleções.</p>'}
    <label>Nova coleção (opcional)<input name="nova" maxlength="40" placeholder="Ex.: Clássicos brasileiros"></label>
    <div class="d-salvar"><button class="dourado">Salvar</button><button type="button" class="cancelar" data-acao="fechar">Cancelar</button></div></form>`);
}

/* ---------- menus e filtros ---------- */
const itemMenu = (atributos, desenhoSvg, titulo, texto, ligado) => `<button class="b-menu" ${atributos}${ligado === undefined ? '' : ` aria-pressed="${ligado}"`}>${desenhoSvg}<span><b>${titulo}</b><small>${texto}</small></span></button>`;
const folhaMenu = (titulo, itens) => abrirFolha(`<div class="d-form"><h2>${titulo}</h2>${itens}<button class="botao sec" data-acao="fechar">Fechar</button></div>`);

const folhaAdicionar = () => folhaMenu('Adicionar',
  itemMenu('data-b="buscar-livro"', tracos(LUPA), 'Buscar livro físico', 'Por título, autor ou ISBN')
  + itemMenu('data-acao="manual"', icone('livro'), 'Cadastrar manualmente', 'Com a foto da capa do seu exemplar')
  + itemMenu('data-dig="importar"', icone('pagina'), 'Importar PDF ou EPUB', 'O arquivo fica só neste aparelho'));

const folhaOrganizar = () => folhaMenu('Organizar',
  itemMenu('data-d="abrir" data-v=""', tracos(ASPAS), 'Meu diário', 'Citações, notas e reflexões')
  + itemMenu('data-b="aba" data-v="colecoes"', icone('pilha'), 'Coleções', 'Seus livros em grupos')
  + itemMenu('data-b="aba" data-v="fila"', icone('ampulheta'), 'Próximas leituras', 'A ordem do que vem depois'));

const SOBRE_VISOES = { grade: 'Capas em destaque', lista: 'Um livro por linha', cosmica: 'Prateleiras com a luz de cada capa', prateleira: 'Só as capas, como numa estante', ceu: 'Os concluídos viram estrelas' };
const folhaVisoes = () => folhaMenu('Visualização',
  VISOES.map(([k, t, d]) => itemMenu(`data-b="visao" data-v="${k}"`, tracos(d), t, SOBRE_VISOES[k], prefEstante().visao === k)).join(''));

function folhaFiltrosEstante() {
  const opcoes = (nome, rotulo, lista, atual, vazio) => lista.length ? `<label>${rotulo}<select data-b-filtro="${nome}">${vazio ? `<option value="">${vazio}</option>` : ''}${lista.map(([v, t]) => `<option value="${esc(v)}" ${String(atual) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : '';
  const unicos = campo => [...new Set(dados.livros.map(l => l[campo]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map(x => [x, x]);
  abrirFolha(`<div class="d-form"><h2>Filtros</h2>
    ${dados.livros.some(l => l.digital) ? opcoes('tipo', 'Formato', [['todos', 'Todos os formatos'], ['fisicos', 'Físicos'], ['digitais', 'Digitais']], bib.tipo) : ''}
    ${opcoes('genero', 'Gênero', unicos('genero'), bib.genero, 'Todos')}
    ${opcoes('autor', 'Autor', unicos('autor'), bib.autor, 'Todos')}
    ${opcoes('colecao', 'Coleção', colecoes().map(c => [c.id, c.nome]), bib.colecao, 'Todas')}
    ${dados.livros.some(l => l.nota) ? opcoes('nota', 'Sua avaliação', [[1, '1★ ou mais'], [3, '3★ ou mais'], [4, '4★ ou mais'], [5, 'Só 5★']], bib.nota, 'Qualquer') : ''}
    <label class="d-opcao"><input type="checkbox" data-b-filtro="favoritos" ${bib.favoritos ? 'checked' : ''}> Só favoritos</label>
    ${opcoes('ordem', 'Ordenar por', ORDENS, prefEstante().ordem)}
    <button class="dourado" data-acao="fechar">Ver livros</button>
    <button class="d-exportar" data-b="limpar">Limpar filtros</button></div>`);
}

/* ---------- cadastrar e editar ---------- */
let formulario = null; // { id, base }
const dataDeHoje = () => dia(Date.now());

function folhaLivro(base = {}, livroId = '') {
  const l = livroId ? livro(livroId) : base;
  formulario = { id: livroId, base };
  const campo = (nome, rotulo, extra = '') => `<label>${rotulo}<input name="${nome}" value="${esc(l[nome] || '')}" ${extra}></label>`;
  const numero = 'inputmode="numeric" pattern="[0-9]*" maxlength="5"';
  const status = l.status || 'lendo';
  abrirFolha(`<form id="livro-form" class="d-form" novalidate>
    <h2>${livroId ? 'Editar informações' : base.titulo ? 'Adicionar à estante' : 'Cadastrar manualmente'}</h2>
    ${l.capa ? capaLivro(l, 'media') : ''}
    ${campo('titulo', 'Título')}${campo('autor', 'Autor')}
    <label>Situação<select name="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === status ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <div class="l-dupla">${campo('paginas', 'Total de páginas', numero)}${campo('pagina', 'Página atual', numero)}</div>
    <label>Data de conclusão (se concluído)<input type="date" name="terminado" max="${dataDeHoje()}" value="${l.terminado ? dia(l.terminado) : ''}"></label>
    <label>Gênero<select name="genero"><option value="">Não informado</option>${Object.keys(Estante.GENEROS).map(g => `<option ${l.genero === g ? 'selected' : ''}>${g}</option>`).join('')}</select></label>
    ${campo('editora', 'Editora (opcional)')}
    <div class="l-dupla">${campo('serie', 'Série (opcional)', 'maxlength="80"')}${campo('volume', 'Volume', numero)}</div>
    <div class="l-dupla">${campo('ano', 'Ano (opcional)', numero)}${campo('isbn', 'ISBN (opcional)', 'inputmode="numeric" maxlength="20"')}</div>
    <label>${l.capa ? 'Trocar a capa' : 'Capa (opcional)'}<input type="file" name="foto" accept="image/*"></label>
    ${livroId ? '' : `${colecoes().length ? `<label>Coleção<select name="colecao"><option value="">Nenhuma</option>${colecoes().map(c => `<option value="${c.id}" ${bib.colecao === c.id ? 'selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>` : ''}
      <label class="d-opcao"><input type="checkbox" name="favorito"> Favorito</label>`}
    <p class="erro" id="lf-erro" role="alert" hidden></p>
    <div class="d-salvar"><button class="dourado">${livroId ? 'Salvar mudanças' : 'Adicionar à estante'}</button><button type="button" class="cancelar" data-acao="fechar">Cancelar</button></div>
  </form>`);
}

let salvandoLivro = false;
/* Dois toques seguidos (a foto demora a ser lida) não criam dois livros. */
async function salvarLivro(form, mesmoRepetido = false) {
  if (salvandoLivro) return;
  salvandoLivro = true;
  try { await gravarLivro(form, mesmoRepetido); } finally { salvandoLivro = false; }
}

async function gravarLivro(form, mesmoRepetido) {
  const d = new FormData(form), t = k => String(d.get(k) || '').trim();
  const titulo = t('titulo'), paginas = +t('paginas').replace(/\D/g, ''), pagina = +t('pagina').replace(/\D/g, '');
  const erro = !titulo ? 'Escreva o título do livro.' : paginas && pagina > paginas ? `A página atual (${pagina}) passa do total (${paginas}). Confira os dois.` : '';
  if (erro) return mostrarErro('lf-erro', erro);
  const { id: livroId, base } = formulario;
  const antigo = livroId && livro(livroId);
  const campos = { titulo, autor: t('autor'), paginas, genero: t('genero'), editora: t('editora'), ano: t('ano'), isbn: t('isbn'), serie: t('serie'), volume: +t('volume').replace(/\D/g, '') || 0 };
  const foto = d.get('foto');
  if (foto?.size) try { campos.capa = await reduzirFoto(foto); } catch { alert('Não consegui ler a foto; a capa não foi trocada.'); }

  if (!antigo && !mesmoRepetido) {
    const repetido = Estante.duplicata(dados.livros, campos);
    if (repetido) return folhaRepetido(repetido, form);
  }
  const { obra, ...resto } = base;
  const l = antigo || { ...resto, id: id(), pagina: 0, nota: 0, anotacoes: '', adicionado: Date.now() };
  const eraLido = l.status === 'lido';
  Object.assign(l, campos, { pagina });
  mudarStatus(l, t('status'));
  if (l.status === 'lido' && t('terminado')) l.terminado = new Date(t('terminado') + 'T12:00').getTime();
  if (!antigo) {
    if (d.get('favorito')) l.favorito = true;
    dados.livros.unshift(l);
    colecoes().find(c => c.id === t('colecao'))?.livros.push(l.id);
  }
  salvar(); folha.close();
  vista = null; livroAberto = l.id; desenhar(); scrollTo(0, 0);
  avisarSalvo(antigo ? '✓ Livro atualizado' : '✓ Na sua estante');
  if (l.status === 'lido' && !eraLido) return folhaAvaliar(l.id, true);
  if (antigo && l.paginas && l.pagina >= l.paginas && l.status === 'lendo' && confirm('Você chegou à última página. Marcar como concluído hoje?')) {
    mudarStatus(l, 'lido'); salvar(); desenhar(); folhaAvaliar(l.id, true);
  }
}

let formRepetido = null;
function folhaRepetido(existente, form) {
  formRepetido = form;
  abrirFolha(`<div class="d-form"><h2>Este livro parece já estar na sua estante.</h2><p class="fraco">${esc(existente.titulo)}${existente.autor ? ' · ' + esc(existente.autor) : ''}</p>
    <button class="dourado" data-b="abrir" data-v="${existente.id}">Abrir o livro existente</button>
    <button class="botao sec" data-b="outra-edicao">Adicionar outra edição ou exemplar</button>
    <button class="botao sec" data-acao="fechar">Cancelar</button></div>`);
}

/* ---------- ações do livro ---------- */
const botaoAcao = (acao, v, texto, extra = '') => `<button class="b-acao ${extra}" ${acao} data-v="${v}">${texto}</button>`;
function folhaAcoes(livroId) {
  const l = livro(livroId);
  abrirFolha(`<div class="d-form"><h2>${esc(l.titulo)}</h2>
    ${botaoAcao('data-b="abrir"', l.id, 'Abrir livro')}
    ${l.digital ? botaoAcao('data-dig="ler"', l.id, Arquivos.tem(l.id) ? 'Ler no aplicativo' : 'Adicionar arquivo neste aparelho') + botaoAcao('data-dig="gerenciar"', l.id, 'Gerenciar arquivo') : botaoAcao('data-dig="associar"', l.id, 'Adicionar PDF ou EPUB')}
    ${l.status === 'lido' ? botaoAcao('data-b="reler"', l.id, 'Reler livro') : l.digital?.so ? '' : botaoAcao('data-l="preparar"', l.id, l.status === 'lendo' ? 'Continuar leitura' : 'Iniciar leitura')}
    ${botaoAcao('data-b="editar"', l.id, 'Editar informações')}
    ${botaoAcao('data-b="onde"', l.id, 'Adicionar à coleção')}
    ${botaoAcao('data-b="favorito"', l.id, l.favorito ? 'Tirar dos favoritos' : 'Favoritar')}
    ${botaoAcao('data-b="situacao"', l.id, 'Alterar situação')}
    ${botaoAcao('data-d="abrir"', l.id, 'Abrir diário')}
    ${botaoAcao('data-b="remover"', l.id, 'Excluir da estante', 'excluir')}
    <button class="botao sec" data-acao="fechar">Fechar</button></div>`);
}

function folhaSituacao(livroId) {
  const l = livro(livroId);
  abrirFolha(`<div class="d-form"><h2>Situação de ${esc(l.titulo)}</h2>
    ${Object.entries(STATUS).map(([k, v]) => `<button class="b-acao" data-b="mudar" data-v="${k}" data-livro="${l.id}" aria-pressed="${l.status === k}">${l.status === k ? Ph('check') + ' ' : ''}${v}</button>`).join('')}
    <button class="botao sec" data-acao="fechar">Cancelar</button></div>`);
}

function folhaRemover(livroId) {
  const l = livro(livroId);
  const sessoes = dados.sessoes.filter(s => s.livro === livroId).length;
  const notas = (dados.diario || []).filter(r => r.livro === livroId);
  const citacoes = notas.filter(r => r.tipo === 'citacao').length;
  const tem = [sessoes && plural(sessoes, 'sessão de leitura', 'sessões de leitura'), citacoes && plural(citacoes, 'citação', 'citações'),
    notas.length - citacoes && plural(notas.length - citacoes, 'anotação ou reflexão', 'anotações e reflexões'), (l.nota || l.anotacoes) && 'sua avaliação',
    dados.cronometro?.livro === livroId && 'a leitura que está no cronômetro'].filter(Boolean);
  abrirFolha(`<div class="d-form"><h2>Remover este livro da estante?</h2><p><b>${esc(l.titulo)}</b></p>
    <p class="fraco">${tem.length ? `Também serão apagados: ${tem.join(', ')}. Isso muda suas estatísticas e não pode ser desfeito.` : 'Não há registros ligados a ele.'}</p>
    ${tem.length && l.status !== 'abandonado' ? '<p class="fraco">Para guardar o histórico, você pode marcar como abandonado em vez de excluir.</p><button class="botao sec" data-b="mudar" data-v="abandonado" data-livro="' + l.id + '">Marcar como abandonado</button>' : ''}
    <button class="botao perigo" data-b="apagar" data-v="${l.id}">Excluir</button>
    <button class="botao sec" data-acao="fechar">Cancelar</button></div>`);
}

function apagarLivro(livroId) {
  dados.livros = dados.livros.filter(l => l.id !== livroId);
  dados.marcas = (dados.marcas || []).filter(m => m.livro !== livroId);
  Arquivos.esquecer(livroId);
  dados.sessoes = dados.sessoes.filter(s => s.livro !== livroId);
  dados.diario = (dados.diario || []).filter(r => r.livro !== livroId);
  colecoes().forEach(c => { c.livros = c.livros.filter(x => x !== livroId); });
  dados.fila = (dados.fila || []).filter(x => x !== livroId);
  if (dados.cronometro?.livro === livroId) dados.cronometro = null;
  livroAberto = null;
}

/* ---------- detalhes do livro ---------- */
function telaLivro(l) {
  if (bib.livro !== l.id) Object.assign(bib, { livro: l.id, secao: 'geral' });
  const c = dados.cronometro;
  const sessoes = doLivro(l).sort((a, b) => b.inicio - a.inicio);
  const total = somaSeg(sessoes);
  const registradas = sessoes.reduce((a, s) => a + s.paginas, 0);
  const ritmo = total > 60 && registradas > 0 ? registradas / (total / 3600) : 0;
  const falta = ritmo && l.status === 'lendo' && l.paginas > (l.pagina || 0) ? (l.paginas - (l.pagina || 0)) / ritmo * 3600 : 0;
  const p = Estante.progresso(l), vezes = Estante.conclusoes(l);
  const lerDigital = l.digital ? `<button class="${l.digital.so ? 'dourado' : 'botao sec'}" data-dig="ler" data-v="${l.id}">${!Arquivos.tem(l.id) ? 'Adicionar arquivo neste aparelho' : l.digital.pos ? 'Continuar no leitor' : 'Abrir livro'}</button>` : '';
  const acao = c?.livro === l.id ? `<button class="dourado" data-l="preparar" data-v="${l.id}">${Ph('play-cheio')} Voltar ao cronômetro</button>`
    : l.status === 'lido' ? `<button class="dourado" data-b="secao" data-v="historico">Ver histórico</button><button class="d-exportar" data-b="reler" data-v="${l.id}">Reler livro</button>`
    : l.digital?.so ? ''
    : `<button class="dourado" data-l="preparar" data-v="${l.id}">${Ph('play-cheio')} ${l.status === 'lendo' ? 'Continuar leitura' : 'Iniciar leitura'}</button>`;
  const vistas = Metricas.naJanela(sessoes, dia(Date.now()));
  const secao = (k, corpo) => `<div id="s-${k}" role="tabpanel" ${bib.secao === k ? '' : 'hidden'}>${corpo}</div>`;
  const info = [['Autor', l.autor], ['Editora', l.editora], ['Ano', l.ano], ['ISBN', l.isbn], ['Gênero', l.genero], ['Série', l.serie && `${l.serie}${l.volume ? ` · livro ${l.volume}` : ''}`], ['Total de páginas', l.paginas],
    ['Na estante desde', l.adicionado && dataLonga(dia(l.adicionado))], ['Coleções', Estante.colecoesDe(colecoes(), l.id).map(x => x.nome).join(', ')]].filter(x => x[1]);

  tela.innerHTML = `<div class="b-detalhe" style="--cor:${Estante.corGenero(l.genero)}">
    <div class="b-nav"><button class="voltar" data-acao="voltar">${Ph('caret-left')} Voltar</button><button class="b-mais" data-b="acoes" data-v="${l.id}" aria-label="Mais ações">•••</button></div>
    <header class="b-ficha">${capaLivro(l, 'grande')}
      <h2>${esc(l.titulo)}</h2><p>${esc(l.autor || 'Autor não informado')}</p>
      <p class="b-selos">${l.genero ? `<span class="genero">${Ph('sparkle')} ${esc(l.genero)}</span>` : ''}<span>${l.status === 'lido' ? Ph('check') + ' ' : ''}${STATUS[l.status]}</span>${seloFormato(l)}
        <button data-b="favorito" data-v="${l.id}" aria-pressed="${!!l.favorito}">${Ph('heart')} ${l.favorito ? 'Favorito' : 'Favoritar'}</button></p>
      <p class="b-progresso">${textoProgresso(l, p)}</p>
      ${l.paginas || Digital.eEpubSo(l) ? `<div class="barra" role="progressbar" aria-label="Progresso" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>` : ''}
      ${lerDigital}
      ${acao}
      ${sessoes.length || l.status === 'lendo' || dados.diario?.some(r => r.livro === l.id) ? atalhosDoCompanheiro(l) : ''}
      ${Comunidade.atalho(l)}
      ${c && c.livro !== l.id ? '<p class="fraco">Há uma leitura em andamento em outro livro. Encerre-a para começar esta.</p>' : ''}
    </header>
    <div class="cal-abas b-abas" role="tablist">${[['geral', 'Visão geral'], ['historico', 'Histórico'], ['diario', 'Diário'], ['info', 'Informações']]
      .map(([k, t]) => `<button role="tab" data-b="secao" data-v="${k}" aria-selected="${bib.secao === k}" aria-pressed="${bib.secao === k}" aria-controls="s-${k}">${t}</button>`).join('')}</div>
    ${secao('geral', `<div class="trio">
        <div><b>${duracao(total)}</b>de leitura</div><div><b>${registradas}</b>págs. registradas</div><div><b>${ritmo ? Math.round(ritmo) : '—'}</b>pág. por hora</div></div>
      <p class="centro fraco">${sessoes.length ? `Última sessão em ${dataLonga(dia(sessoes[0].inicio))}` : 'Nenhuma sessão registrada ainda.'}${falta ? ` · faltam cerca de ${duracao(falta)}` : ''}</p>
      ${vezes.length ? `<p class="centro fraco">${vezes.length === 1 ? 'Concluído em' : `Concluído ${vezes.length} vezes:`} ${vezes.map(t => dataLonga(dia(t))).join(', ')}</p>` : ''}
      ${exemplar(l)}
      ${Conversas.clubesDoLivro(l).map(k => `<button class="botao sec" data-mg="clube" data-v="${k.id}">Clube: ${esc(k.nome)}</button>`).join('') || '<button class="botao sec" data-mg="clubes">Ler com amigos em um clube</button>'}`)}
    ${secao('historico', `<button class="botao sec" data-l="registrar" data-v="${l.id}">+ Registrar leitura manualmente</button>
      <div class="historico">${listaPorData(vistas.slice(0, 5), false) || `<p class="fraco centro">${sessoes.length ? 'Nenhuma leitura nos últimos 3 meses.' : 'Nenhuma leitura registrada ainda.'}</p>`}</div>
      ${vistas.length > 5 ? `<button class="botao sec" data-l="historico" data-v="${l.id}">Ver as ${vistas.length} sessões</button>` : ''}`)}
    ${secao('diario', diario(l))}
    ${secao('info', `<section class="caderno"><dl class="b-info">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <button class="botao sec" data-b="editar" data-v="${l.id}">Editar informações</button>
      <button class="botao sec" data-dig="${l.digital ? 'gerenciar' : 'associar'}" data-v="${l.id}">${l.digital ? 'Gerenciar arquivo' : 'Adicionar PDF ou EPUB'}</button></section>
      ${l.descricao ? `<h2>Sinopse</h2><p class="sinopse">${esc(limpar(l.descricao))}</p>` : ''}
      <button class="botao perigo" data-b="remover" data-v="${l.id}">Excluir da estante</button>`)}
  </div>`;
}

/* ---------- eventos ---------- */
const limparFiltrosEstante = () => Object.assign(bib, { tipo: 'todos', status: 'todos', busca: '', genero: '', autor: '', favoritos: false, nota: 0, limite: POR_PAGINA });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-b]');
  if (!b) return;
  const { b: acao, v } = b.dataset;
  const fechar = () => { if (folha.open) folha.close(); };
  if (acao === 'abrir') {
    fechar();
    if (!livroAberto && aba === 'minha') Object.assign(bib, { rolagem: scrollY, voltar: true });
    vista = null; livroAberto = v; desenhar(); return scrollTo(0, 0);
  }
  if (acao === 'acoes') return folhaAcoes(v);
  if (acao === 'editar') return folhaLivro({}, v);
  if (acao === 'confirmar') return folhaLivro(folha.resultado);
  if (acao === 'outra-edicao') return salvarLivro(formRepetido, true);
  if (acao === 'onde') return folhaColecoesDoLivro(v);
  if (acao === 'situacao') return folhaSituacao(v);
  if (acao === 'remover') return folhaRemover(v);
  if (acao === 'filtros') return folhaFiltrosEstante();
  if (acao === 'adicionar') return folhaAdicionar();
  if (acao === 'organizar') return folhaOrganizar();
  if (acao === 'visoes') return folhaVisoes();
  if (acao === 'buscar-livro') { fechar(); aba = 'buscar'; vista = null; livroAberto = null; desenhar(); scrollTo(0, 0); return tela.querySelector('#busca input')?.focus(); }
  if (acao === 'nova-colecao') return folhaColecao();
  if (acao === 'editar-colecao') return folhaColecao(v);
  if (acao === 'por-na-colecao') return folhaLivrosDaColecao(v);
  if (acao === 'fila') { fechar(); bib.aba = 'fila'; aba = 'minha'; vista = null; livroAberto = null; desenhar(); return scrollTo(0, 0); }
  if (acao === 'mudar') {
    const l = livro(b.dataset.livro), antes = l.status;
    fechar(); mudarStatus(l, v); salvar(); desenhar(); avisarSalvo();
    if (v === 'lido' && antes !== 'lido') folhaAvaliar(l.id, true);
    return;
  }
  if (acao === 'apagar') { fechar(); apagarLivro(v); salvar(); desenhar(); return avisarSalvo('Livro removido'); }
  if (acao === 'reler') {
    if (!confirm('Começar uma nova leitura deste livro? O histórico, as citações e a conclusão anterior continuam guardados.')) return;
    fechar(); Estante.reler(livro(v), Date.now()); salvar(); desenhar(); return avisarSalvo('✓ Nova leitura começada');
  }
  if (acao === 'favorito') {
    const l = livro(v), y = scrollY;
    l.favorito = !l.favorito; fechar(); salvar(); desenhar(); scrollTo(0, y);
    tela.querySelector(`[data-b="favorito"][data-v="${v}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (acao === 'apagar-colecao') {
    if (!confirm('Excluir esta coleção? Os livros continuam na estante.')) return;
    dados.colecoes = colecoes().filter(c => c.id !== v); bib.colecao = ''; bib.aba = 'colecoes'; salvar(); return desenhar();
  }
  if (acao === 'subir' || acao === 'descer') {
    dados.fila = Estante.mover(Estante.fila(dados.livros, dados.fila).map(l => l.id), v, acao === 'subir' ? -1 : 1);
    salvar(); desenhar();
    return tela.querySelector(`[data-b="${acao}"][data-v="${v}"]`)?.focus({ preventScroll: true });
  }
  if (acao === 'secao') {
    bib.secao = v;
    tela.querySelectorAll('[role=tabpanel]').forEach(x => { x.hidden = x.id !== 's-' + v; });
    tela.querySelectorAll('.b-abas button').forEach(x => { x.setAttribute('aria-selected', x.dataset.v === v); x.setAttribute('aria-pressed', x.dataset.v === v); });
    return;
  }
  if (acao === 'mais') { bib.limite += POR_PAGINA; return refazerLista(); }
  if (acao === 'estrela') { bib.estrela = v; return refazerLista(); }
  if (acao === 'limpar') { limparFiltrosEstante(); bib.colecao = ''; fechar(); }
  else if (acao === 'limpar-busca') bib.busca = '';
  else if (acao === 'status') Object.assign(bib, { aba: 'livros', status: v, limite: POR_PAGINA });
  else if (acao === 'visao') { fechar(); guardarPref({ visao: v }); }
  else if (acao === 'aba') { fechar(); bib.aba = v; bib.colecao = ''; aba = 'minha'; vista = null; livroAberto = null; }
  else if (acao === 'colecao') { limparFiltrosEstante(); Object.assign(bib, { aba: 'livros', colecao: v }); }
  else return;
  desenhar();
  tela.querySelector(`[data-b="${acao}"]${v ? `[data-v="${v}"]` : ''}`)?.focus({ preventScroll: true });
});

document.addEventListener('input', e => {
  if (e.target.id !== 'b-busca') return;
  Object.assign(bib, { busca: e.target.value, limite: POR_PAGINA });
  e.target.parentElement.querySelector('[data-b=limpar-busca]').hidden = !bib.busca;
  refazerLista();
});

document.addEventListener('change', e => {
  const nome = e.target.dataset?.bFiltro;
  if (!nome) return;
  const valor = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (nome === 'ordem') guardarPref({ ordem: valor });
  else bib[nome] = valor;
  bib.aba = 'livros'; bib.limite = POR_PAGINA;
  desenhar();
});

document.addEventListener('submit', e => {
  const f = e.target;
  if (!['livro-form', 'colecao-form', 'membros-form', 'onde-form'].includes(f.id)) return;
  e.preventDefault();
  if (f.id === 'livro-form') return salvarLivro(f);
  const d = new FormData(f);
  if (f.id === 'colecao-form') {
    const nome = d.get('nome').trim();
    if (!nome) return;
    const c = colecoes().find(x => x.id === f.dataset.id), campos = { nome, descricao: d.get('descricao').trim(), cor: d.get('cor') };
    if (c) Object.assign(c, campos);
    else { const nova = { id: id(), ...campos, livros: [] }; colecoes().push(nova); Object.assign(bib, { aba: 'livros', colecao: nova.id }); limparFiltrosEstante(); }
  } else if (f.id === 'membros-form') {
    colecoes().find(c => c.id === f.dataset.id).livros = d.getAll('livro');
  } else {
    const marcadas = d.getAll('colecao'), lid = f.dataset.id, nome = d.get('nova').trim();
    colecoes().forEach(c => { c.livros = c.livros.filter(x => x !== lid); if (marcadas.includes(c.id)) c.livros.push(lid); });
    if (nome) colecoes().push({ id: id(), nome, descricao: '', cor: CORES_COLECAO[0], livros: [lid] });
  }
  salvar(); folha.close(); desenhar(); avisarSalvo();
});
