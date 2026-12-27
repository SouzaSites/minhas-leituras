const CHAVE = 'minhas-leituras';
const STATUS = { lendo: 'Lendo', quero: 'Quero ler', lido: 'Lido', abandonado: 'Abandonado' };
/* Se o que está guardado vier estragado, o app abre mesmo assim e o original fica separado. */
function lerDoAparelho() {
  const texto = localStorage.getItem(CHAVE);
  try { return JSON.parse(texto || '{}') || {}; }
  catch {
    try { localStorage.setItem('leituras-ilegivel', texto); } catch { /* sem espaço */ }
    return {};
  }
}
const dados = Object.assign({ livros: [], sessoes: [], cronometro: null, meta: 20 }, lerDoAparelho());
const tela = document.getElementById('tela');
const folha = document.getElementById('folha');
let aba = 'estante', filtro = 'lendo', livroAberto = null, tique = null;
let anoRetro = new Date().getFullYear();
let resultados = [], termo = '', aviso = '', pedido = 0;

function salvar() {
  dados.atualizado = Math.max(Date.now(), (dados.atualizado || 0) + 1); // cada mudança é uma versão nova
  agendarEnvio();
  if (typeof Perfil !== 'undefined') Perfil.agendar();
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); }
  catch { alert('Não foi possível salvar: o armazenamento está cheio.'); }
  if (typeof vigiarJornada === 'function') vigiarJornada();
}
const limpar = h => new DOMParser().parseFromString(String(h || '').replace(/<(br|\/p)[^>]*>/gi, ' '), 'text/html').body.textContent.trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const livro = i => dados.livros.find(l => l.id === i);
const dia = Tempo.dia;
const duracao = s => s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`;
const relogio = s => [s / 3600, s % 3600 / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
const ICONE_LIVRO = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5c3-1.500 6-1 8 1 2-2 5-2.500 8-1v13c-3-1.500-6-1-8 1-2-2-5-2.500-8-1zM12 6v13"/></svg>';
const capa = (l, extra = '') => `<div class="capa ${extra}">${l.capa ? `<img src="${esc(l.capa)}" alt="" onerror="this.outerHTML=ICONE_LIVRO">` : ICONE_LIVRO}</div>`;

const sequencia = () => Jornada.ofensiva(dados.sessoes, dados.protecoes, Date.now()).atual;

async function buscar(q) {
  const meu = ++pedido;
  termo = q; resultados = []; aviso = 'Procurando…';
  const mostrar = () => {
    const el = document.getElementById('lista');
    if (!el) return;
    el.innerHTML = listaResultados();
    el.closest('.busca-tela').classList.add('procurando');
  };
  lembrarBusca(q);
  window.pulsarUniverso?.();
  mostrar();
  const json = url => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const isbn = q.replace(/[-\s]/g, '');
  const ehIsbn = /^(\d{9}[\dXx]|\d{13})$/.test(isbn);

  // Apple Books (loja brasileira): melhor cobertura em português, mas não informa páginas nem busca por ISBN.
  const apple = ehIsbn ? Promise.resolve([]) : json(`https://itunes.apple.com/search?media=ebook&country=br&limit=15&term=${encodeURIComponent(q)}`)
    .then(j => (j.results || []).map(a => ({
      titulo: a.trackName, autor: a.artistName || '', paginas: 0,
      descricao: limpar(a.description), capa: (a.artworkUrl100 || '').replace('100x100', '300x300'),
    })));
  const chave = dados.chaveGoogle ? '&key=' + encodeURIComponent(dados.chaveGoogle) : '';
  const google = json(`https://www.googleapis.com/books/v1/volumes?maxResults=20&printType=books${chave}&q=${encodeURIComponent(ehIsbn ? 'isbn:' + isbn : q)}`)
    .then(j => (j.items || []).map(({ volumeInfo: v }) => ({
      titulo: v.title, autor: (v.authors || []).join(', '), paginas: v.pageCount || 0,
      descricao: v.description || '', ano: (v.publishedDate || '').slice(0, 4), editora: v.publisher || '',
      isbn: (v.industryIdentifiers || []).find(i => i.type === 'ISBN_13')?.identifier || (ehIsbn ? isbn : ''), capa: (v.imageLinks?.thumbnail || '').replace('http:', 'https:'),
    })));
  const aberta = json(`https://openlibrary.org/search.json?limit=20&fields=key,title,author_name,cover_i,number_of_pages_median,first_publish_year&${ehIsbn ? 'isbn=' + isbn : 'q=' + encodeURIComponent(q)}`)
    .then(j => (j.docs || []).map(d => ({
      titulo: d.title, autor: (d.author_name || []).join(', '), paginas: d.number_of_pages_median || 0,
      descricao: '', obra: d.key, ano: d.first_publish_year || '', isbn: ehIsbn ? isbn : '',
      capa: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : '',
    })));

  const respostas = await Promise.allSettled([apple, google, aberta]);
  if (meu !== pedido) return; // chegou uma busca mais nova
  const vistos = new Set();
  resultados = respostas.flatMap(r => r.value || []).filter(r => {
    const k = `${r.titulo}|${r.autor}`.toLowerCase();
    return r.titulo && !vistos.has(k) && vistos.add(k);
  });
  aviso = resultados.length ? ''
    : respostas.slice(ehIsbn ? 1 : 0).every(r => r.status === 'rejected') ? 'Os catálogos não responderam. Confira a internet e tente de novo.'
    : 'Nada encontrado. Tente outro nome ou cadastre manualmente.';
  mostrar();
}

async function verResultado(r) {
  abrirFolha(`${capa(r, 'grande')}<h2 class="centro">${esc(r.titulo)}</h2>
    <p class="centro fraco">${esc(r.autor)}${r.paginas ? ` · ${r.paginas} páginas` : ''}${r.ano ? ` · ${esc(r.ano)}` : ''}${r.editora ? ` · ${esc(r.editora)}` : ''}</p>
    <p id="descricao">${esc(limpar(r.descricao) || (r.obra ? 'Carregando descrição…' : 'Sem descrição no catálogo.'))}</p>
    <button class="botao" data-b="confirmar">Adicionar à estante</button>
    <button class="botao sec" data-acao="fechar">Voltar</button>
    <p class="centro fraco aviso-livro">O app não traz o texto do livro. Leia no seu exemplar, de papel ou digital, e marque o tempo aqui.</p>`);
  folha.resultado = r;
  if (r.obra && !r.descricao) {
    let texto = '';
    try {
      const j = await (await fetch(`https://openlibrary.org${r.obra}.json`)).json();
      texto = j.description?.value || j.description || '';
    } catch { /* sem descrição */ }
    r.descricao = texto;
    const el = document.getElementById('descricao');
    if (el && folha.resultado === r) el.textContent = texto || 'Sem descrição no catálogo.';
  }
}

async function enviar(arquivo) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); } catch { /* cancelado */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo); a.download = arquivo.name; a.click();
}

const METAS_EXTRAS = [['metaPaginas', 'Páginas por dia', 'págs', 20, 5], ['metaSemana', 'Minutos por semana', 'min', 140, 10], ['metaPaginasMes', 'Páginas por mês', 'págs', 300, 25]];

function telaAjustes() {
  const p = dados.perfil;
  const tipo = TIPOS.find(t => t[0] === p.tipo)?.[1] || '';
  const minutos = somaSeg(dados.sessoes) / 60;
  const n = NIVEIS.findLastIndex(([m]) => minutos >= m);
  // a entrada em cascata só acontece ao chegar na aba, não a cada ajuste
  const chegando = !tela.querySelector('.ajustes');
  const icone = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const cartaoAjuste = (titulo, d, corpo) => `<section class="bloco"><h2>${icone(d)}${titulo}</h2>${corpo}</section>`;
  const meta = (campo, nome, unidade, valor, salto) => `<div class="meta-linha">
      <label for="m-${campo}">${nome}</label>
      <div class="contador">
        <button data-passo="${-salto}" data-campo="${campo}" aria-label="Diminuir ${nome.toLowerCase()}">−</button>
        <span><input id="m-${campo}" type="number" inputmode="numeric" min="1" data-muda="${campo}" value="${valor}"><small>${unidade}</small></span>
        <button data-passo="${salto}" data-campo="${campo}" aria-label="Aumentar ${nome.toLowerCase()}">+</button>
      </div></div>`;
  const acao = (nome, texto, d) => `${icone(d)}<span><b>${nome}</b><small>${texto}</small></span><i>›</i>`;

  tela.innerHTML = `<div class="ajustes ${chegando ? 'chegando' : ''}">
    <h1 class="titulo-pagina">Ajustes</h1>

    <section class="bloco perfil-cartao">
      <label class="trocar-foto" aria-label="Trocar foto de perfil">${avatar()}<i>${icone('M4 8h3l2-3h6l2 3h3v11H4zM12 16a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400')}</i>
        <input type="file" id="foto-perfil" accept="image/*" hidden></label>
      <div><h3>${esc(p.nome)}</h3>
        <p class="nivel-selo">Nível ${n + 1} · ${NIVEIS[n][1]}</p>
        <p class="tipo">${esc(tipo)}</p>
        ${p.foto ? '<div class="foto-acoes"><button id="ajustar-foto">Ajustar foto</button><button id="remover-foto">Remover foto</button></div>' : ''}</div>
    </section>

    ${cartaoAjuste('Preferências de leitura', 'M12 20s-8-4.500-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 9c0 6.500-8 11-8 11z', `
      <p class="ajuda">Toque num gênero para escolher ou tirar.</p>
      <div class="gostos">${CATEGORIAS.map(([g, nome, cor]) => `<button style="--cor:${cor}" data-gosto="${g}" aria-pressed="${p.generos.includes(g)}">${esc(nome)}</button>`).join('')}</div>
      <button class="secundario" data-q="refazer">Editar preferências</button>`)}

    ${cartaoAjuste('Metas de leitura', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', `
      ${meta('meta', 'Por dia', 'min', dados.meta, 5)}
      ${meta('metaLivros', 'No ano', 'livros', dados.metaLivros || 12, 1)}
      <p class="ajuda">Metas opcionais</p>
      ${METAS_EXTRAS.map(([campo, nome, unidade, padrao, salto]) => `<label class="d-opcao"><input type="checkbox" data-muda="liga-${campo}" ${dados[campo] ? 'checked' : ''}> ${nome}</label>
        ${dados[campo] ? meta(campo, nome, unidade, dados[campo], salto) : ''}`).join('')}`)}

    ${cartaoAjuste('Ofensiva e celebrações', 'M12 3c1 5 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 1-2-1-5 1-9z', `
      ${[['conquistas', 'Celebrar conquistas'], ['niveis', 'Celebrar novos níveis'], ['metas', 'Avisar quando bater uma meta']].map(([k, nome]) => `<label class="d-opcao"><input type="checkbox" data-muda="celebrar-${k}" ${prefCelebrar(k) ? 'checked' : ''}> ${nome}</label>`).join('')}
      <label class="d-opcao"><input type="checkbox" data-muda="usarProtecao" ${dados.usarProtecao ? 'checked' : ''}> Proteção de ofensiva</label>
      <p class="ajuda">Se ficar um dia sem ler, você pode proteger o dia anterior, até ${Jornada.PROTECOES_POR_MES} vezes por mês. Ele não conta como lido.</p>`)}

    ${cartaoAjuste('Diário Literário', ASPAS, `
      <label class="d-opcao"><input type="checkbox" id="d-citacao-dia" ${dados.semCitacaoDia ? '' : 'checked'}> Mostrar uma frase do meu diário na tela inicial</label>
      <label class="d-opcao"><input type="checkbox" id="d-abertura" ${dados.semAbertura ? '' : 'checked'}> Mostrar citação do dia ao abrir</label>
      <button class="botao sec" data-citacao="ver">Ver citação do dia</button>`)}

    ${cartaoAjuste('Seus dados', 'M5 6c0-4 14-4 14 0s-14 4-14 0v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0', `
      <p class="ajuda">${usuario ? (Sincronia.pendente(dados) ? 'Há mudanças guardadas neste aparelho que ainda vão para a sua conta.' : 'Tudo fica salvo na sua conta. O arquivo é uma garantia a mais.') : 'Por enquanto fica tudo neste aparelho. Vale guardar uma cópia.'}</p>
      <button class="acao" data-acao="exportar">${acao('Exportar dados', 'Salva um arquivo com livros e leituras', 'M12 4v11m-4-4 4 4 4-4M5 20h14')}</button>
      <label class="acao" tabindex="0">${acao('Importar dados', 'Traz de volta um arquivo exportado', 'M12 16V5m-4 4 4-4 4 4M5 20h14')}<input type="file" accept=".json,application/json" data-muda="importar" hidden></label>`)}

    ${usuario ? cartaoAjuste('Conta', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-7 16-7 16 0', `
      <p class="email">${esc(usuario.email)}</p>
      <button class="sair" id="sair">Sair da conta</button>`) : ''}
  </div>`;
}

/* Aviso curtinho de que a mudança foi guardada. */
let avisoSalvo;
function avisarSalvo(texto = '✓ Salvo') {
  let el = document.getElementById('salvo');
  if (!el) {
    el = document.createElement('div');
    el.id = 'salvo';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = texto;
  el.classList.add('on');
  clearTimeout(avisoSalvo);
  avisoSalvo = setTimeout(() => el.classList.remove('on'), 1600);
}

document.addEventListener('click', e => {
  const gosto = e.target.closest('[data-gosto]'), passo = e.target.closest('[data-passo]');
  if (gosto) {
    const g = +gosto.dataset.gosto, atuais = dados.perfil.generos;
    if (atuais.includes(g) && atuais.length === 1) return alert('Deixe pelo menos um gênero escolhido.');
    dados.perfil.generos = atuais.includes(g) ? atuais.filter(x => x !== g) : [...atuais, g];
    delete vitrine.escolhas; // as sugestões dependem dos gêneros
  } else if (passo) {
    const { campo } = passo.dataset;
    dados[campo] = Math.max(1, (dados[campo] || 12) + +passo.dataset.passo);
  } else return;
  salvar(); desenhar(); avisarSalvo();
});

document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('label.acao')) { e.preventDefault(); e.target.click(); }
});

/* ---------- janelas ---------- */
function abrirFolha(html) {
  folha.resultado = null;
  folha.innerHTML = html;
  if (!folha.open) folha.showModal();
  // o navegador foca o primeiro botão e rola até ele: a janela tem que abrir do começo
  folha.tabIndex = -1;
  folha.focus({ preventScroll: true });
  folha.scrollTop = 0;
}

async function reduzirFoto(arquivo) {
  const img = await createImageBitmap(arquivo);
  const cv = document.createElement('canvas');
  cv.width = 240; cv.height = Math.round(img.height * 240 / img.width);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', .75);
}

function mudarStatus(l, status) {
  l.status = status;
  if (status === 'lido') l.terminado ||= Date.now(); else delete l.terminado;
}

const resumoDe = d => `${d.livros.length} livros, ${d.sessoes.length} leituras`;
/* Um arquivo com registro pela metade quebraria as telas: é recusado inteiro. */
const copiaValida = c => Array.isArray(c.livros) && Array.isArray(c.sessoes)
  && c.livros.every(l => l && l.id && typeof l.titulo === 'string')
  && c.sessoes.every(s => s && s.id && Number.isFinite(s.inicio) && s.segundos >= 0)
  && ['diario', 'colecoes', 'fila', 'marcas'].every(k => c[k] === undefined || Array.isArray(c[k]));

/* ---------- eventos ---------- */
const acoes = {
  abrir: v => { livroAberto = v; scrollTo(0, 0); },
  voltar: () => { livroAberto = null; },
  filtro: v => { filtro = v; },
  desejos: () => { aba = 'minha'; Object.assign(bib, { aba: 'livros', status: 'quero', colecao: '' }); scrollTo(0, 0); },
  ano: v => { anoRetro = +v; },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-acao], [data-aba]');
  if (!b) return;
  const { acao, v } = b.dataset;
  if (b.dataset.aba) { aba = b.dataset.aba; livroAberto = null; vista = null; desenhar(); scrollTo(0, 0); return; }
  if (acao === 'comecar' || acao === 'cronometro') return irParaCronometro(v);
  if (acao === 'resultado') return verResultado(resultados[+v]);
  if (acao === 'ver') { const [lista, i] = v.split(':'); return verResultado(vitrine[lista].itens[+i]); }
  if (acao === 'genero') return abrirCategoria(+v);
  if (acao === 'girar') return girar(+v);
  if (acao === 'rolar') return rolar(+v, b.dataset.alvo);
  if (acao === 'manual') return folhaLivro();
  if (acao === 'surpresa') return surpresa();
  if (acao === 'sugestao') { buscar(v); desenhar(); return; }
  if (acao === 'limparBusca') { pedido++; termo = ''; aviso = ''; resultados = []; desenhar(); return; }
  if (acao === 'esquecer') { localStorage.removeItem(CHAVE_BUSCAS); desenhar(); return; }
  if (acao === 'fechar') return folha.close();
  if (acao === 'recarregar') return desenhar();
  if (acao === 'imagem') return gerarImagem();
  if (acao === 'exportar') return enviar(new File([JSON.stringify({ ...dados, chaveGoogle: undefined })], `leituras-${dia(Date.now())}.json`, { type: 'application/json' }));
  acoes[acao](v);
  salvar(); desenhar();
});

document.addEventListener('submit', async e => {
  const f = e.target, d = new FormData(f);
  if (f.id === 'busca') {
    e.preventDefault();
    f.q.blur();
    if (d.get('q').trim()) buscar(d.get('q').trim());
  }
});

document.addEventListener('change', async e => {
  const campo = e.target.dataset.muda;
  if (!campo) return;
  const v = e.target.value, l = livro(livroAberto);
  if (campo === 'importar') {
    try {
      const arquivo = e.target;
      // de quem é a conta e o que já foi enviado são deste aparelho, não do arquivo
      const { dono, enviado, chaveGoogle, ...copia } = JSON.parse(await arquivo.files[0].text());
      if (!copiaValida(copia)) throw new Error();
      if (!confirm(`Substituir seus dados atuais (${resumoDe(dados)}) pelos do arquivo (${resumoDe(copia)})? Isso não pode ser desfeito.`)) { arquivo.value = ''; return; }
      for (const k of ['conquistas', 'protecoes', 'nivelVisto', 'recordeFestejado', 'metasFestejadas', 'aCelebrar']) delete dados[k];
      Object.assign(dados, { diario: [], colecoes: [], fila: [], marcas: [], cronometro: null }, copia);
    } catch { return alert('Este arquivo não é uma cópia válida.'); }
  } else if (campo === 'meta') dados.meta = Math.min(1440, Math.max(1, Math.round(+v) || 20));
  else if (campo === 'metaLivros') dados.metaLivros = Math.max(1, Math.round(+v) || 12);
  else if (campo.startsWith('liga-')) {
    const m = METAS_EXTRAS.find(x => x[0] === campo.slice(5));
    if (e.target.checked) dados[m[0]] = m[3]; else delete dados[m[0]];
  } else if (campo.startsWith('celebrar-')) dados.celebrar = { ...dados.celebrar, [campo.slice(9)]: e.target.checked };
  else if (campo === 'usarProtecao') dados.usarProtecao = e.target.checked;
  else if (METAS_EXTRAS.some(x => x[0] === campo)) dados[campo] = Math.max(1, Math.round(+v) || dados[campo]);
  else if (campo === 'status') mudarStatus(l, v);
  else if (campo === 'anotacoes') l.anotacoes = v;
  else l[campo] = +v; // paginas, nota
  salvar();
  if (campo !== 'anotacoes') desenhar();
  if (['meta', 'metaLivros', 'importar', 'paginas'].includes(campo)) avisarSalvo();
});

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
desenhar();
