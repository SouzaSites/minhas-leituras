const CHAVE = 'minhas-leituras';
const STATUS = { lendo: 'Lendo', quero: 'Quero ler', lido: 'Lido', abandonado: 'Abandonado' };
const dados = Object.assign(
  { livros: [], sessoes: [], cronometro: null, meta: 20 },
  JSON.parse(localStorage.getItem(CHAVE) || '{}')
);
const tela = document.getElementById('tela');
const folha = document.getElementById('folha');
let aba = 'estante', filtro = 'lendo', filtroColecao = 'quero', livroAberto = null, tique = null;
let anoRetro = new Date().getFullYear();
let resultados = [], termo = '', aviso = '', pedido = 0;

function salvar() {
  dados.atualizado = Date.now();
  agendarEnvio();
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); }
  catch { alert('Não foi possível salvar: o armazenamento está cheio.'); }
}
const limpar = h => new DOMParser().parseFromString(String(h || '').replace(/<(br|\/p)[^>]*>/gi, ' '), 'text/html').body.textContent.trim();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const livro = i => dados.livros.find(l => l.id === i);
const dia = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const duracao = s => s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`;
const relogio = s => [s / 3600, s % 3600 / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
const capa = (l, extra = '') => `<div class="capa ${extra}">${l.capa ? `<img src="${esc(l.capa)}" alt="" onerror="this.replaceWith('📖')">` : '📖'}</div>`;

function sequencia() {
  const dias = new Set(dados.sessoes.map(s => dia(s.inicio)));
  const d = new Date();
  if (!dias.has(dia(d))) d.setDate(d.getDate() - 1); // hoje ainda não acabou
  let n = 0;
  while (dias.has(dia(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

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
      descricao: v.description || '', capa: (v.imageLinks?.thumbnail || '').replace('http:', 'https:'),
    })));
  const aberta = json(`https://openlibrary.org/search.json?limit=20&fields=key,title,author_name,cover_i,number_of_pages_median&${ehIsbn ? 'isbn=' + isbn : 'q=' + encodeURIComponent(q)}`)
    .then(j => (j.docs || []).map(d => ({
      titulo: d.title, autor: (d.author_name || []).join(', '), paginas: d.number_of_pages_median || 0,
      descricao: '', obra: d.key,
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
    <p class="centro fraco">${esc(r.autor)}${r.paginas ? ` · ${r.paginas} páginas` : ''}</p>
    <p id="descricao">${esc(limpar(r.descricao) || (r.obra ? 'Carregando descrição…' : 'Sem descrição no catálogo.'))}</p>
    <button class="botao" data-acao="adicionar" data-v="lendo">Estou lendo este</button>
    <button class="botao sec" data-acao="adicionar" data-v="quero">Quero ler</button>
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

/* O tempo é calculado pelo relógio do celular, então continua valendo com o app fechado. */
const decorrido = () => {
  const c = dados.cronometro;
  return c.acumulado + (c.desde ? (Date.now() - c.desde) / 1000 : 0);
};

async function enviar(arquivo) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    try { await navigator.share({ files: [arquivo] }); } catch { /* cancelado */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo); a.download = arquivo.name; a.click();
}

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
      ${meta('metaLivros', 'No ano', 'livros', dados.metaLivros || 12, 1)}`)}

    ${cartaoAjuste('Seus dados', 'M5 6c0-4 14-4 14 0s-14 4-14 0v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0', `
      <p class="ajuda">${usuario ? 'Tudo fica salvo na sua conta. O arquivo é uma garantia a mais.' : 'Por enquanto fica tudo neste aparelho. Vale guardar uma cópia.'}</p>
      <button class="acao" data-acao="exportar">${acao('Exportar dados', 'Salva um arquivo com livros e leituras', 'M12 4v11m-4-4 4 4 4-4M5 20h14')}</button>
      <label class="acao" tabindex="0">${acao('Importar dados', 'Traz de volta um arquivo exportado', 'M12 16V5m-4 4 4-4 4 4M5 20h14')}<input type="file" accept=".json,application/json" data-muda="importar" hidden></label>`)}

    ${usuario ? cartaoAjuste('Conta', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-7 16-7 16 0', `
      <p class="email">${esc(usuario.email)}</p>
      <button class="sair" id="sair">Sair da conta</button>`) : ''}
  </div>`;
}

/* Aviso curtinho de que a mudança foi guardada. */
let avisoSalvo;
function avisarSalvo() {
  let el = document.getElementById('salvo');
  if (!el) {
    el = document.createElement('div');
    el.id = 'salvo';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = '✓ Salvo';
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
}

function folhaSessao(manual) {
  const l = livro(livroAberto);
  abrirFolha(`<h2>${manual ? 'Registrar leitura' : 'Leitura encerrada: ' + duracao(decorrido())}</h2>
    <form id="sessao" data-manual="${manual ? 1 : ''}">
      ${manual ? `<label>Data<input type="date" name="data" value="${dia(Date.now())}" max="${dia(Date.now())}" required></label>
        <label>Minutos lidos<input type="number" name="minutos" inputmode="numeric" min="1" max="1440" required></label>` : ''}
      <label>Em que página você parou? (estava na ${l.pagina || 0})<input type="number" name="pagina" inputmode="numeric" min="0" ${l.paginas ? `max="${l.paginas}"` : ''} value="${l.pagina || 0}" required></label>
      <label><input type="checkbox" name="terminou" style="width:auto"> Terminei o livro</label>
      <button class="botao">Salvar</button>
      <button type="button" class="botao sec" data-acao="fechar">Cancelar</button>
    </form>`);
}

function folhaManual() {
  abrirFolha(`<h2>Novo livro</h2><form id="novo">
    <label>Título<input name="titulo" required></label>
    <label>Autor<input name="autor"></label>
    <label>Páginas<input type="number" name="paginas" inputmode="numeric" min="0"></label>
    <label>Descrição<textarea name="descricao" rows="3"></textarea></label>
    <label>Foto da capa<input type="file" name="foto" accept="image/*"></label>
    <button class="botao">Adicionar</button>
    <button type="button" class="botao sec" data-acao="fechar">Cancelar</button></form>`);
}

async function reduzirFoto(arquivo) {
  const img = await createImageBitmap(arquivo);
  const cv = document.createElement('canvas');
  cv.width = 240; cv.height = Math.round(img.height * 240 / img.width);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/jpeg', .75);
}

function adicionar(base, status) {
  const { obra, ...campos } = base;
  const igual = dados.livros.find(l => l.titulo === base.titulo && l.autor === base.autor);
  const l = igual || { ...campos, id: id(), status, pagina: 0, nota: 0, anotacoes: '' };
  if (igual) igual.status = status; else dados.livros.unshift(l);
  salvar(); folha.close();
  livroAberto = l.id; desenhar(); scrollTo(0, 0);
}

function mudarStatus(l, status) {
  l.status = status;
  if (status === 'lido') l.terminado ||= Date.now(); else delete l.terminado;
}

/* ---------- eventos ---------- */
const acoes = {
  abrir: v => { livroAberto = v; scrollTo(0, 0); },
  voltar: () => { livroAberto = null; },
  filtro: v => { filtro = v; },
  colecao: v => { filtroColecao = v; },
  desejos: () => { aba = 'minha'; filtroColecao = 'quero'; scrollTo(0, 0); },
  ano: v => { anoRetro = +v; },
  comecar: v => { livroAberto = v; acoes.iniciar(); scrollTo(0, 0); },
  apagarFrase: v => { if (confirm('Apagar esta frase?')) livro(livroAberto).frases.splice(+v, 1); },
  iniciar: () => {
    const agora = Date.now();
    dados.cronometro = { livro: livroAberto, inicio: agora, desde: agora, acumulado: 0 };
    mudarStatus(livro(livroAberto), 'lendo');
  },
  pausar: () => {
    const c = dados.cronometro;
    c.acumulado = decorrido();
    c.desde = c.desde ? null : Date.now();
  },
  descartar: () => { if (confirm('Descartar esta leitura sem salvar?')) dados.cronometro = null; },
  apagarSessao: v => { if (confirm('Apagar esta sessão?')) dados.sessoes = dados.sessoes.filter(s => s.id !== v); },
  remover: () => {
    if (!confirm('Remover o livro e todo o tempo registrado nele?')) return;
    dados.livros = dados.livros.filter(l => l.id !== livroAberto);
    dados.sessoes = dados.sessoes.filter(s => s.livro !== livroAberto);
    if (dados.cronometro?.livro === livroAberto) dados.cronometro = null;
    livroAberto = null;
  },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-acao], [data-aba]');
  if (!b) return;
  const { acao, v } = b.dataset;
  if (b.dataset.aba) { aba = b.dataset.aba; livroAberto = null; desenhar(); scrollTo(0, 0); return; }
  if (acao === 'resultado') return verResultado(resultados[+v]);
  if (acao === 'ver') { const [lista, i] = v.split(':'); return verResultado(vitrine[lista].itens[+i]); }
  if (acao === 'genero') return abrirCategoria(+v);
  if (acao === 'girar') return girar(+v);
  if (acao === 'rolar') return rolar(+v, b.dataset.alvo);
  if (acao === 'adicionar') return adicionar(folha.resultado, v);
  if (acao === 'manual') return folhaManual();
  if (acao === 'surpresa') return surpresa();
  if (acao === 'sugestao') { buscar(v); desenhar(); return; }
  if (acao === 'limparBusca') { pedido++; termo = ''; aviso = ''; resultados = []; desenhar(); return; }
  if (acao === 'esquecer') { localStorage.removeItem(CHAVE_BUSCAS); desenhar(); return; }
  if (acao === 'registrar') return folhaSessao(true);
  if (acao === 'encerrar') return folhaSessao(false);
  if (acao === 'fechar') return folha.close();
  if (acao === 'imagem') return gerarImagem();
  if (acao === 'exportar') return enviar(new File([JSON.stringify({ ...dados, chaveGoogle: undefined })], `leituras-${dia(Date.now())}.json`, { type: 'application/json' }));
  acoes[acao](v);
  salvar(); desenhar();
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, d = new FormData(f);
  if (f.id === 'busca') {
    f.q.blur();
    if (d.get('q').trim()) buscar(d.get('q').trim());
  } else if (f.id === 'novo') {
    const foto = d.get('foto');
    let imagem = '';
    if (foto?.size) try { imagem = await reduzirFoto(foto); } catch { alert('Não consegui ler a foto; o livro ficará sem capa.'); }
    adicionar({ titulo: d.get('titulo').trim(), autor: d.get('autor').trim(), paginas: +d.get('paginas'), descricao: d.get('descricao'), capa: imagem }, 'quero');
  } else if (f.id === 'sessao') {
    const l = livro(livroAberto), manual = !!f.dataset.manual;
    const terminou = d.has('terminou');
    const pagina = terminou && l.paginas ? l.paginas : +d.get('pagina');
    const inicio = manual ? new Date(d.get('data') + 'T12:00').getTime() : dados.cronometro.inicio;
    dados.sessoes.push({
      id: id(), livro: l.id, inicio,
      segundos: manual ? d.get('minutos') * 60 : Math.round(decorrido()),
      paginas: Math.max(0, pagina - (l.pagina || 0)),
    });
    l.pagina = Math.max(l.pagina || 0, pagina);
    if (!manual) dados.cronometro = null;
    if (terminou) { mudarStatus(l, 'lido'); l.terminado = inicio; }
    else if (l.status === 'quero') mudarStatus(l, 'lendo');
    salvar(); folha.close(); desenhar();
  }
});

document.addEventListener('change', async e => {
  const campo = e.target.dataset.muda;
  if (!campo) return;
  const v = e.target.value, l = livro(livroAberto);
  if (campo === 'importar') {
    try {
      const copia = JSON.parse(await e.target.files[0].text());
      if (!Array.isArray(copia.livros) || !Array.isArray(copia.sessoes)) throw new Error();
      const arquivo = e.target;
      if (!confirm(`Substituir seus dados atuais (${dados.livros.length} livros) pelos do arquivo (${copia.livros.length} livros)? Isso não pode ser desfeito.`)) { arquivo.value = ''; return; }
      Object.assign(dados, copia);
    } catch { return alert('Este arquivo não é uma cópia válida.'); }
  } else if (campo === 'meta') dados.meta = Math.max(1, +v || 20);
  else if (campo === 'metaLivros') dados.metaLivros = Math.max(1, +v || 12);
  else if (campo === 'status') mudarStatus(l, v);
  else if (campo === 'anotacoes') l.anotacoes = v;
  else l[campo] = +v; // paginas, nota
  salvar();
  if (campo !== 'anotacoes') desenhar();
  if (campo === 'meta' || campo === 'metaLivros' || campo === 'importar') avisarSalvo();
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'frase') return;
  const d = new FormData(e.target), texto = d.get('texto').trim();
  if (!texto) return;
  (livro(livroAberto).frases ||= []).push({ texto, pagina: d.get('pagina') });
  salvar(); desenhar();
});

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
desenhar();
