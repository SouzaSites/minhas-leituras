// As telas do vocabulário: a janela de consulta, a seção e os cartões de revisão. As regras estão em vocab.js.
const vc = { busca: '', livro: '', status: '', ordem: 'recentes' };
let form = null;       // o que está aberto na janela de consulta
let revisao = null;    // { fila, i, virado, sabia, rever }

const ondeDe = (l, pos) => l?.digital?.formato === 'epub' && pos ? [pos.capitulo, `${Math.round((pos.pct || 0) * 100)}% do livro`].filter(Boolean).join(' · ') : '';
const ocorrenciaTexto = o => {
  const l = livro(o.livro);
  return [l?.titulo || (o.livro ? 'Livro removido' : ''), o.pagina ? `Página ${o.pagina}` : o.onde].filter(Boolean).join(' · ');
};

/* Onde a leitura está agora, para preencher sozinho. No EPUB vale a posição do leitor: não se inventa página. */
function lugarAtual(livroId) {
  const l = livro(livroId), leitor = Leitor.contexto?.();
  if (!l) return { pagina: '', pos: null };
  const pos = leitor?.id === l.id ? leitor.pos : l.digital?.pos;
  const ler = dados.cronometro?.livro === l.id ? dados.cronometro : null;
  if (l.digital?.formato === 'epub' && (leitor?.id === l.id || ler?.digital)) return { pagina: '', pos: pos ? { cfi: pos.cfi, pct: pos.pct, capitulo: pos.capitulo } : null };
  if (l.digital?.formato === 'pdf' && (leitor?.id === l.id || ler?.digital) && pos?.pagina) return { pagina: String(pos.pagina), pos: { pagina: pos.pagina, pct: pos.pct } };
  const p = l.pagina || ler?.paginaInicial;
  return { pagina: p ? String(p) : '', pos: null };
}

/* ---------- a janela de consulta ---------- */
function folhaPalavra({ palavra = '', livroId, pagina, pos, frase = '', rid, editar = false } = {}) {
  const p = rid ? Vocab.lista(dados).find(x => x.id === rid) : Vocab.achar(dados, palavra);
  const atual = livroId || Leitor.contexto?.()?.id || (vista === 'leitura' && dados.cronometro?.livro) || (vista === 'vocabulario' ? vc.livro : '') || livroAberto || dados.cronometro?.livro || porPrioridade()[0]?.id || '';
  const aqui = lugarAtual(atual);
  form = { rid: p?.id || null, editar, pos: pos || aqui.pos, frase, livro: editar ? '' : atual, resultado: null, pedido: 0, base: '' };
  const v = p ? { definicao: p.definicao, classe: p.classe, sinonimos: p.sinonimos, exemplo: p.exemplo, fonte: p.fonte } : {};
  form.escolhido = v;
  abrirFolha(`<form id="voc-form" class="d-form cad voc-form" novalidate>
    <header class="cad-topo"><button type="button" class="cad-x" data-acao="fechar" aria-label="Fechar">${Ph('x')}</button>
      <h2>${editar ? 'Editar palavra' : 'Palavra nova'}</h2><span></span></header>
    <div class="cad-rolagem">
    <div class="voc-linha"><label>Palavra<input id="voc-palavra" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" value="${esc(p?.palavra || Vocab.limpar(palavra))}" ${editar ? 'readonly' : ''}></label>
      ${editar ? '' : '<button type="button" class="contorno" data-voc="consultar">Consultar</button>'}</div>
    <div id="voc-resultado" aria-live="polite"></div>
    <details id="voc-meu" ${editar || p?.definicao || !palavra ? 'open' : ''}><summary>${editar ? 'Significado' : 'Escrever o significado com minhas palavras'}</summary>
      <textarea id="voc-definicao" rows="3" maxlength="800" aria-label="Significado" placeholder="Consulte, ou escreva aqui">${esc(v.definicao)}</textarea></details>
    ${editar ? `<label>Classe gramatical<input id="voc-classe" maxlength="40" value="${esc(v.classe)}"></label>
      <label>Sinônimos<input id="voc-sinonimos" maxlength="200" value="${esc((v.sinonimos || []).join(', '))}"></label>
      <label>Exemplo<textarea id="voc-exemplo" rows="2" maxlength="300">${esc(v.exemplo)}</textarea></label>
      ${p.ocorrencias.map((o, i) => `<fieldset class="voc-oc"><legend>${esc(livro(o.livro)?.titulo || 'Sem livro')}</legend>
        ${o.onde ? `<p class="fraco">${esc(o.onde)}</p>` : `<label>Página<input data-oc="${i}" data-campo="pagina" inputmode="numeric" maxlength="5" value="${esc(o.pagina)}"></label>`}
        <label>Frase em que encontrei<textarea data-oc="${i}" data-campo="contexto" rows="2" maxlength="400">${esc(o.contexto)}</textarea></label></fieldset>`).join('')}`
      : `<div class="voc-onde"><label>Livro<select id="voc-livro"><option value="">Sem livro</option>${dados.livros.map(l => `<option value="${l.id}" ${l.id === atual ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}</select></label>
      <div id="voc-lugar">${campoDoLugar(atual, pagina ?? aqui.pagina)}</div></div>
      <details class="voc-contexto"><summary>Frase em que encontrei (opcional)</summary>
        <textarea id="voc-contexto" rows="2" maxlength="400" aria-label="Frase em que encontrei"></textarea>
        ${frase ? `<button type="button" class="voc-ligacao" data-voc="usar-frase">Usar a frase do livro</button>` : ''}</details>`}
    <p class="voc-privado">Só a palavra é enviada ao dicionário. A frase e o livro ficam com você.</p>
    </div>
    <div class="d-salvar voc-rodape"><p class="erro" id="voc-erro" role="alert" hidden></p>
      <button class="dourado">${editar ? 'Salvar alterações' : 'Salvar no vocabulário'}</button></div>
  </form>`);
  abrirCaderno();
  if (editar) return;
  if (p) mostrarResultado(`<p class="voc-aviso">Você já salvou “${esc(p.palavra)}”${p.ocorrencias[0] ? ` (${esc(ocorrenciaTexto(p.ocorrencias[0]))})` : ''}. Salvar de novo registra mais uma ocorrência, sem duplicar.</p>${p.definicao ? cartaoDoSentido(p) : ''}`);
  if (palavra && (!p || Vocab.pendente(p))) consultarPalavra();
}

function campoDoLugar(livroId, pagina) {
  const l = livro(livroId), onde = form && livroId === form.livro ? ondeDe(l, form.pos) : ondeDe(l, l?.digital?.pos);
  if (onde) return `<p class="voc-lugar"><small>Posição no livro</small>${esc(onde)}</p>`;
  return `<label>Página (opcional)<input id="voc-pagina" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(pagina)}"></label>`;
}

const mostrarResultado = html => { const el = document.getElementById('voc-resultado'); if (el) el.innerHTML = html; };

function cartaoDoSentido(s) {
  return `<article class="voc-sentido">${s.classe ? `<small class="voc-classe">${esc(s.classe)}</small>` : ''}
    <p class="voc-def">${esc(s.definicao)}</p>
    ${s.sinonimos?.length ? `<p class="voc-extra"><b>Sinônimos</b>${esc(s.sinonimos.join(', '))}</p>` : ''}
    ${s.exemplo ? `<p class="voc-extra"><b>Exemplo</b><i>${esc(s.exemplo)}</i></p>` : ''}
    ${fonteHtml(s.fonte)}</article>`;
}
const fonteHtml = f => !f?.url ? '' : `<p class="voc-fonte">Fonte: <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nome)}</a> · ${esc(f.licenca)}</p>`;
const compararHtml = palavra => `<p class="voc-comparar">Ver também em ${Vocab.comparar(palavra).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${n}</a>`).join(' · ')}</p>`;
const entenderHtml = termos => termos?.length ? `<div class="voc-entender"><span>Entender:</span>${termos.map(t => `<button type="button" data-voc="termo" data-v="${esc(t)}">${esc(t)}</button>`).join('')}<p id="voc-termo" aria-live="polite"></p></div>` : '';

/* Escolher um sentido preenche os campos; o que a fonte não tem fica de fora. */
function escolherSentido(i) {
  const r = form.resultado, s = form.lista[i];
  const sinonimos = s.sinonimos || r.sinonimos;
  form.atual = i;
  form.escolhido = { definicao: s.definicao, classe: s.classe, sinonimos, exemplo: s.exemplo, fonte: r.fonte };
  document.getElementById('voc-definicao').value = s.definicao;
  const el = document.getElementById('voc-escolhido');
  if (!el) return;
  const nota = i === 0 && form.combina && form.lista.length > 1 ? 'Parece ser o sentido da sua frase. Confira.'
    : form.lista.length > 1 && i === 0 ? 'Primeiro sentido do dicionário. Pode não ser o do seu trecho.' : '';
  el.innerHTML = `${s.classe ? `<small class="voc-classe">${esc(s.classe)}</small>` : ''}<p class="voc-def">${esc(s.definicao)}</p>
    ${nota ? `<p class="voc-nota">${nota}</p>` : ''}
    ${sinonimos.length ? `<p class="voc-extra"><b>Sinônimos</b>${esc(sinonimos.join(', '))}</p>` : ''}
    ${s.exemplo ? `<p class="voc-extra"><b>Exemplo</b><i>${esc(s.exemplo)}</i></p>` : ''}
    ${entenderHtml(s.termos)}`;
  document.querySelectorAll('#voc-resultado [data-voc=sentido]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === i));
}

/* Os outros sentidos, recolhidos, com a classe escrita uma vez por grupo. */
function outrosSentidos() {
  const lista = form.lista;
  if (lista.length < 2) return '';
  const classes = [...new Set(lista.map(s => s.classe))];
  return `<details class="voc-outros"><summary>Ver outros sentidos (${lista.length - 1})</summary><div class="voc-sentidos">
    ${classes.map(c => `${c && classes.length > 1 ? `<small class="voc-classe">${esc(c)}</small>` : ''}${lista.map((s, i) => s.classe !== c ? ''
      : `<button type="button" data-voc="sentido" data-v="${i}" aria-pressed="false"><span>${esc(s.definicao)}</span></button>`).join('')}`).join('')}
  </div></details>`;
}

/* Reordena pelo contexto e redesenha a lista; o que a pessoa já escolheu continua escolhido. */
function mostrarSentidos(manter) {
  const r = form.resultado, frase = document.getElementById('voc-contexto')?.value.trim() || form.frase;
  const escolhida = manter && form.escolheu ? form.lista[form.atual]?.definicao : '';
  Object.assign(form, Vocab.organizar(r.sentidos, frase, r.palavra));
  const caixa = document.getElementById('voc-caixa');
  if (!caixa) return;
  caixa.innerHTML = `<div id="voc-escolhido"></div>${outrosSentidos()}`;
  escolherSentido(Math.max(0, form.lista.findIndex(s => s.definicao === escolhida)));
}

/* O significado de uma palavra que apareceu dentro da definição, sem sair da janela. */
async function entenderTermo(termo) {
  const el = document.getElementById('voc-termo');
  if (!el) return;
  el.textContent = 'Consultando…';
  const r = await Vocab.consultar(termo);
  if (el.isConnected) el.innerHTML = r.estado === 'ok' ? `<b>${esc(r.palavra)}:</b> ${esc(r.sentidos[0].definicao)}` : 'Não consegui consultar essa palavra agora.';
}

async function consultarPalavra() {
  const campo = document.getElementById('voc-palavra'), palavra = Vocab.limpar(campo?.value), meu = ++form.pedido, este = form;
  if (!palavra) return mostrarErro('voc-erro', 'Escreva a palavra.');
  document.getElementById('voc-erro').hidden = true;
  if (!navigator.onLine && !Vocab.doApp(palavra)) return mostrarResultado('<p class="voc-aviso">Você está sem internet, e a consulta precisa de conexão. Salve a palavra como pendente e pesquise depois.</p>');
  mostrarResultado(`<p class="voc-carregando" role="status">Consultando “${esc(palavra)}”…</p>`);
  const r = await Vocab.consultar(palavra);
  if (form !== este || meu !== form.pedido || !document.getElementById('voc-form')) return;
  form.resultado = r;
  if (r.estado === 'erro') return mostrarResultado(`<p class="voc-aviso">${r.ocupado ? 'O dicionário recebeu pedidos demais. Espere um instante.' : 'A consulta falhou.'} O que você digitou continua aqui. <button type="button" class="voc-ligacao" data-voc="consultar">Tentar de novo</button></p>${compararHtml(palavra)}`);
  if (r.estado === 'nao') return mostrarResultado(`<p class="voc-aviso">Não encontrei “${esc(palavra)}” nos dicionários consultados. Confira a grafia, ou salve como pendente e escreva o significado depois.</p>${compararHtml(palavra)}`);
  // flexão: mostra o verbete da palavra de origem, avisando, e deixa voltar ao que se digitou
  if (r.de) campo.value = r.palavra;
  form.escolheu = false;
  mostrarResultado(`<div class="voc-achado">
    ${r.de ? `<p class="voc-aviso">“${esc(palavra)}” ${r.forma ? `é ${esc(r.forma)}` : 'não tem verbete próprio'}. Mostrando “${esc(r.palavra)}”. <button type="button" class="voc-ligacao" data-voc="manter" data-v="${esc(palavra)}">Guardar como “${esc(palavra)}”</button></p>` : ''}
    <h3>${esc(r.palavra)}</h3>
    <div id="voc-caixa"></div>
    ${r.base && !r.de && Vocab.chave(r.base) !== Vocab.chave(r.palavra) ? `<button type="button" class="voc-ligacao" data-voc="base" data-v="${esc(r.base)}">Consultar “${esc(r.base)}”</button>` : ''}
    ${fonteHtml(r.fonte)}${compararHtml(r.palavra)}</div>`);
  mostrarSentidos();
  document.getElementById('voc-meu').open = false;
}

function salvarPalavra() {
  const val = i => document.getElementById(i)?.value.trim() || '';
  const palavra = Vocab.limpar(val('voc-palavra'));
  if (!palavra) return mostrarErro('voc-erro', 'Escreva a palavra.');
  const definicao = val('voc-definicao'), e = form.escolhido || {};
  // se o texto foi reescrito, não se atribui ao dicionário
  const daFonte = definicao && definicao === (e.definicao || '').trim();
  const campos = definicao ? { definicao, classe: e.classe || '', sinonimos: e.sinonimos || [], exemplo: e.exemplo || '',
    fonte: daFonte ? e.fonte || { nome: 'Escrito por você' } : { nome: 'Escrito por você' } } : {};
  if (form.editar) {
    const p = Vocab.lista(dados).find(x => x.id === form.rid);
    Object.assign(p, { definicao, classe: val('voc-classe'), exemplo: val('voc-exemplo'),
      sinonimos: val('voc-sinonimos').split(',').map(s => s.trim()).filter(Boolean),
      fonte: daFonte ? p.fonte : definicao ? { nome: 'Escrito por você' } : undefined, modificado: Date.now() });
    document.querySelectorAll('#voc-form [data-oc]').forEach(c => { p.ocorrencias[+c.dataset.oc][c.dataset.campo] = c.value.trim(); });
  } else {
    const livroId = val('voc-livro'), pagina = val('voc-pagina'), onde = document.querySelector('#voc-lugar .voc-lugar') ? ondeDe(livro(livroId), livroId === form.livro ? form.pos : livro(livroId)?.digital?.pos) : '';
    const pos = livroId === form.livro && form.pos && (!pagina || String(form.pos.pagina) === pagina) ? form.pos : null;
    const g = Vocab.guardar(dados, { palavra, ...campos, ocorrencia: { livro: livroId, pagina, onde, pos, contexto: val('voc-contexto') } });
    form.rid = g.registro.id;
  }
  const semDefinicao = !definicao;
  salvar();
  folha.close();
  if (!Leitor.aberto()) desenhar();
  avisarSalvo(semDefinicao ? '✓ Salva como pendente de consulta' : '✓ Palavra no vocabulário');
}

/* "Guardar palavra" no leitor: salva na hora, sem janela. Com um só sentido, a definição chega em seguida. */
async function guardarDoLeitor(sel, contexto) {
  const palavra = Vocab.limpar(sel.texto);
  if (!palavra) return;
  const l = livro(contexto.id), epub = contexto.formato === 'epub';
  const pos = epub ? { cfi: sel.cfi, pct: sel.pct, capitulo: sel.capitulo } : { pagina: sel.pagina, pct: sel.pct };
  const g = Vocab.guardar(dados, { palavra, ocorrencia: { livro: l.id, pagina: epub ? '' : String(sel.pagina), onde: epub ? ondeDe(l, pos) : '', pos, contexto: '' } });
  salvar();
  avisarSalvo(g.repetida ? 'Essa palavra já estava guardada aqui' : '✓ Palavra guardada');
  if (!Vocab.pendente(g.registro) || !navigator.onLine) return;
  const r = await Vocab.consultar(palavra);
  const p = Vocab.achar(dados, palavra);
  if (r.estado !== 'ok' || r.sentidos.length !== 1 || !p || !Vocab.pendente(p)) return;
  Vocab.guardar(dados, { palavra, definicao: (r.de ? `De “${r.palavra}”: ` : '') + r.sentidos[0].definicao, classe: r.sentidos[0].classe, sinonimos: r.sinonimos, exemplo: r.sentidos[0].exemplo, fonte: r.fonte });
  salvar();
}

/* ---------- a seção ---------- */
function abrirVocabulario(livroId = '') {
  Object.assign(vc, { busca: '', livro: livroId, status: '', ordem: 'recentes' });
  vista = 'vocabulario'; livroAberto = null;
  desenhar(); scrollTo(0, 0);
}

function filtradas() {
  const busca = Vocab.chave(vc.busca).normalize('NFD').replace(/\p{M}/gu, '');
  return Vocab.lista(dados).filter(p => (!busca || p.id.slice(2).normalize('NFD').replace(/\p{M}/gu, '').includes(busca))
    && (!vc.livro || p.ocorrencias.some(o => o.livro === vc.livro))
    && (!vc.status || (vc.status === 'pendente' ? Vocab.pendente(p) : p.status === vc.status)))
    .sort(vc.ordem === 'az' ? (a, b) => a.palavra.localeCompare(b.palavra, 'pt-BR') : (a, b) => b.criado - a.criado);
}

function listaPalavras() {
  const achadas = filtradas();
  if (!achadas.length) return '<p class="voc-vazio">Nenhuma palavra com esses filtros.</p>';
  return achadas.map(p => {
    const l = livro(p.ocorrencias[0]?.livro);
    return `<button class="voc-item" data-voc="ver" data-v="${p.id}"><b>${esc(p.palavra)}</b>
      <span class="${Vocab.pendente(p) ? 'voc-pendente' : ''}">${Vocab.pendente(p) ? 'Pendente de consulta' : esc(p.definicao)}</span>
      <small>${[l && esc(l.titulo), !Vocab.pendente(p) && p.status !== 'nova' && Vocab.STATUS_VOCAB[p.status]].filter(Boolean).join(' · ')}</small></button>`;
  }).join('');
}

function telaVocabulario() {
  const todas = Vocab.lista(dados);
  const comPalavra = dados.livros.filter(l => todas.some(p => p.ocorrencias.some(o => o.livro === l.id)));
  if (vc.livro && !comPalavra.some(l => l.id === vc.livro)) vc.livro = '';
  const opcoes = (atual, lista) => lista.map(([v, n]) => `<option value="${v}" ${v === atual ? 'selected' : ''}>${esc(n)}</option>`).join('');
  const revisaveis = Vocab.fila(todas).length, ano = Vocab.doAno(dados, new Date().getFullYear());
  tela.innerHTML = `<div class="leitura calendario vocabulario">
    <button class="voltar" data-voc="voltar">${traco('voltar')}Voltar</button>
    <header><h1>Vocabulário</h1><p class="fraco">${todas.length ? `${plural(todas.length, 'palavra guardada', 'palavras guardadas')}${ano.aprendidas.length ? ` · ${plural(ano.aprendidas.length, 'aprendida', 'aprendidas')} este ano` : ''}` : 'As palavras que você descobre lendo.'}</p></header>
    ${todas.length ? `<div class="voc-acoes"><button class="dourado" data-voc="revisar" ${revisaveis ? '' : 'disabled'}>Revisar palavras</button><button class="contorno" data-voc="nova">+ Palavra</button></div>
      ${revisaveis ? '' : '<p class="fraco">A revisão começa quando uma palavra tiver significado.</p>'}
      <input id="voc-busca" type="search" placeholder="Buscar palavra" aria-label="Buscar palavra" value="${esc(vc.busca)}">
      <div class="voc-filtros">
        <select data-voc-filtro="livro" aria-label="Livro">${opcoes(vc.livro, [['', 'Todos os livros'], ...comPalavra.map(l => [l.id, l.titulo])])}</select>
        <select data-voc-filtro="status" aria-label="Situação">${opcoes(vc.status, [['', 'Todas'], ['nova', 'Novas'], ['revisar', 'Quero revisar'], ['sei', 'Já sei'], ['pendente', 'Pendentes']])}</select>
        <select data-voc-filtro="ordem" aria-label="Ordem">${opcoes(vc.ordem, [['recentes', 'Recentes'], ['az', 'A–Z']])}</select></div>
      <div id="voc-lista">${listaPalavras()}</div>`
    : `<section class="voc-inicio"><p>Encontrou uma palavra que não conhece? Guarde aqui com o significado.</p><button class="dourado" data-voc="nova">Adicionar a primeira palavra</button></section>`}
  </div>`;
}

function folhaVer(rid) {
  const p = Vocab.lista(dados).find(x => x.id === rid);
  if (!p) return;
  abrirFolha(`<article class="d-form voc-detalhe">
    <h2>${esc(p.palavra)}</h2>
    ${Vocab.pendente(p) ? '<p class="voc-aviso">Pendente de consulta: ainda sem significado.</p>' : cartaoDoSentido(p)}
    ${!Vocab.pendente(p) && p.fonte?.nome === 'Escrito por você' ? '<p class="voc-fonte">Significado escrito por você.</p>' : ''}
    ${Vocab.pendente(p) ? '' : compararHtml(p.palavra)}
    ${p.ocorrencias.length ? `<h3>Onde apareceu</h3><ul>${p.ocorrencias.map(o => `<li>${esc(ocorrenciaTexto(o)) || 'Sem livro'}${o.contexto ? `<q>${esc(o.contexto)}</q>` : ''}</li>`).join('')}</ul>` : ''}
    <p class="fraco">${Vocab.STATUS_VOCAB[p.status]}${p.revisadaEm ? ` · revisada em ${new Date(p.revisadaEm).toLocaleDateString('pt-BR')}` : ''} · guardada em ${new Date(p.criado).toLocaleDateString('pt-BR')}</p>
    <button class="dourado" data-voc="${Vocab.pendente(p) ? 'pesquisar' : 'outra'}" data-v="${p.id}">${Vocab.pendente(p) ? 'Consultar agora' : 'Encontrei em outro lugar'}</button>
    <div class="voc-botoes"><button class="contorno" data-voc="editar" data-v="${p.id}">Editar</button><button class="contorno perigo" data-voc="excluir" data-v="${p.id}">Excluir</button></div>
    <button class="botao sec" data-acao="fechar">Fechar</button></article>`);
}

/* ---------- revisão em cartões ---------- */
function comecarRevisao() {
  const fila = Vocab.fila(Vocab.lista(dados).filter(p => !vc.livro || p.ocorrencias.some(o => o.livro === vc.livro))).slice(0, 20);
  if (!fila.length) return;
  revisao = { fila: fila.map(p => p.id), i: 0, virado: false, sabia: 0, rever: 0 };
  mostrarCartao();
}

function mostrarCartao() {
  const r = revisao;
  while (r.i < r.fila.length && !Vocab.lista(dados).some(x => x.id === r.fila[r.i])) r.i++;
  if (r.i >= r.fila.length) return abrirFolha(`<div class="d-form voc-revisao"><h2>Revisão concluída</h2>
    <p class="voc-placar"><span><b>${r.sabia}</b>já sei</span><span><b>${r.rever}</b>quero revisar</span></p>
    <button class="dourado" data-voc="revisar">Revisar de novo</button><button class="botao sec" data-acao="fechar">Voltar ao vocabulário</button></div>`);
  const p = Vocab.lista(dados).find(x => x.id === r.fila[r.i]), contexto = p.ocorrencias.find(o => o.contexto)?.contexto;
  abrirFolha(`<div class="d-form voc-revisao">
    <p class="fraco">${r.i + 1} de ${r.fila.length}</p>
    <div class="voc-cartao">
      <button class="voc-face voc-frente" data-voc="virar" aria-label="${esc(p.palavra)}. Tocar para ver o significado"><strong>${esc(p.palavra)}</strong><small>Toque para ver o significado</small></button>
      <div class="voc-face voc-verso" inert><strong>${esc(p.palavra)}</strong>
        ${p.classe ? `<small class="voc-classe">${esc(p.classe)}</small>` : ''}<p class="voc-def">${esc(p.definicao)}</p>
        ${p.exemplo ? `<p class="voc-extra"><b>Exemplo</b><i>${esc(p.exemplo)}</i></p>` : ''}
        ${contexto ? `<p class="voc-extra"><b>Onde você encontrou</b><i>${esc(contexto)}</i></p>` : ''}</div>
    </div>
    <div class="voc-botoes" id="voc-resposta" hidden><button class="contorno" data-voc="resposta" data-v="0">Quero revisar</button><button class="dourado" data-voc="resposta" data-v="1">Já sei</button></div>
    <button class="botao sec" data-acao="fechar">Sair da revisão</button></div>`);
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-voc]');
  if (!b) return;
  const { voc: a, v } = b.dataset;
  if (a === 'abrir') { if (folha.open) folha.close(); return abrirVocabulario(v || ''); }
  if (a === 'voltar') { vista = 'diario'; desenhar(); return scrollTo(0, 0); }
  if (a === 'nova') return folhaPalavra();
  if (a === 'consultar') return consultarPalavra();
  if (a === 'termo') return entenderTermo(v);
  if (a === 'manter') { document.getElementById('voc-palavra').value = v; b.closest('.voc-aviso').remove(); return document.querySelector('.voc-achado h3')?.replaceChildren(v); }
  if (a === 'base') { document.getElementById('voc-palavra').value = v; document.getElementById('voc-definicao').value = ''; return consultarPalavra(); }
  if (a === 'sentido') { form.escolheu = true; escolherSentido(+v); b.closest('details').open = false; return document.getElementById('voc-escolhido').scrollIntoView({ block: 'nearest' }); }
  if (a === 'usar-frase') { document.getElementById('voc-contexto').value = form.frase; b.remove(); if (form.resultado?.estado === 'ok') mostrarSentidos(true); return; }
  if (a === 'ver') return folhaVer(v);
  if (a === 'editar') return folhaPalavra({ rid: v, editar: true });
  if (a === 'outra') return folhaPalavra({ rid: v });
  if (a === 'pesquisar') { const p = Vocab.lista(dados).find(x => x.id === v); folhaPalavra({ rid: v, livroId: p.ocorrencias[0]?.livro, pagina: p.ocorrencias[0]?.pagina || '' }); return consultarPalavra(); }
  if (a === 'excluir') {
    const p = Vocab.lista(dados).find(x => x.id === v);
    if (!p || !confirm(`Excluir “${p.palavra}” do vocabulário?`)) return;
    Vocab.excluir(dados, v); salvar(); folha.close(); desenhar();
    return avisarSalvo('Palavra excluída');
  }
  if (a === 'revisar') return comecarRevisao();
  if (a === 'virar') {
    const c = b.closest('.voc-cartao');
    c.classList.add('virado');
    b.inert = true; c.querySelector('.voc-verso').inert = false;
    document.getElementById('voc-resposta').hidden = false;
    return;
  }
  if (a === 'resposta') {
    const p = Vocab.lista(dados).find(x => x.id === revisao.fila[revisao.i]);
    if (p) { Vocab.revisar(p, v === '1'); salvar(); v === '1' ? revisao.sabia++ : revisao.rever++; }
    revisao.i++;
    desenhar();
    return mostrarCartao();
  }
});
document.addEventListener('submit', e => { if (e.target.id === 'voc-form') { e.preventDefault(); salvarPalavra(); } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'voc-palavra') { e.preventDefault(); consultarPalavra(); } });
document.addEventListener('input', e => {
  if (e.target.id === 'voc-busca') { vc.busca = e.target.value; document.getElementById('voc-lista').innerHTML = listaPalavras(); }
  // outra palavra: a consulta anterior não vale mais para ela
  if (e.target.id === 'voc-palavra' && form && !form.editar && form.resultado) { form.resultado = null; form.escolhido = {}; form.pedido++; mostrarResultado(''); document.getElementById('voc-definicao').value = ''; }
});
document.addEventListener('change', e => {
  const f = e.target.dataset?.vocFiltro;
  if (f) { vc[f] = e.target.value; document.getElementById('voc-lista').innerHTML = listaPalavras(); }
  if (e.target.id === 'voc-contexto' && form?.resultado?.estado === 'ok') mostrarSentidos(true);
  if (e.target.id === 'voc-livro') { const aqui = lugarAtual(e.target.value); document.getElementById('voc-lugar').innerHTML = campoDoLugar(e.target.value, aqui.pagina); }
});
