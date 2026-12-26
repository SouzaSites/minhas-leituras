// Arquivos PDF e EPUB: ficam só neste aparelho (IndexedDB). Importar, associar, gerenciar.
// Na conta vão apenas os dados do livro, a posição, os marcadores e o diário.

/* ---------- o cofre no aparelho ---------- */
const Cofre = (() => {
  let banco;
  const abrir = () => banco ||= new Promise((ok, falha) => {
    const pedido = indexedDB.open('leituras-arquivos', 1);
    pedido.onupgradeneeded = () => { pedido.result.createObjectStore('arquivos'); pedido.result.createObjectStore('mapas'); };
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => { banco = null; falha(pedido.error); };
  });
  const usar = async (loja, modo, fn) => {
    const db = await abrir();
    return new Promise((ok, falha) => {
      const t = db.transaction(loja, modo), r = fn(t.objectStore(loja));
      t.oncomplete = () => ok(r.result);
      t.onerror = t.onabort = () => falha(t.error);
    });
  };
  return {
    ler: (loja, k) => usar(loja, 'readonly', s => s.get(k)),
    gravar: (loja, k, v) => usar(loja, 'readwrite', s => s.put(v, k)),
    apagar: (loja, k) => usar(loja, 'readwrite', s => s.delete(k)),
    chaves: loja => usar(loja, 'readonly', s => s.getAllKeys()),
  };
})();

/* ---------- as bibliotecas de leitura, buscadas só quando precisa ---------- */
const Bibliotecas = (() => {
  const CDN = 'https://cdn.jsdelivr.net/npm/';
  const PDF = CDN + 'pdfjs-dist@4.10.38/';
  const carregados = {};
  const script = url => carregados[url] ||= new Promise((ok, falha) => {
    const s = document.createElement('script');
    s.src = url; s.crossOrigin = 'anonymous';
    s.onload = ok;
    s.onerror = () => { delete carregados[url]; s.remove(); falha(new Error('biblioteca')); };
    document.head.append(s);
  });
  async function pdf() {
    let m;
    try { m = await import(PDF + 'legacy/build/pdf.min.mjs'); } catch { throw new Error('biblioteca'); }
    m.GlobalWorkerOptions.workerSrc = PDF + 'legacy/build/pdf.worker.min.mjs';
    return m;
  }
  // nada de código vindo de dentro do PDF
  const opcoesPdf = buffer => ({ data: buffer, // o PDF.js toma o buffer para si
     isEvalSupported: false, cMapUrl: PDF + 'cmaps/', cMapPacked: true, standardFontDataUrl: PDF + 'standard_fonts/' });
  const zip = async () => { await script(CDN + 'jszip@3.10.1/dist/jszip.min.js'); return window.JSZip; };
  async function epub() { await zip(); await script(CDN + 'epubjs@0.3.93/dist/epub.min.js'); return window.ePub; }
  return { pdf, opcoesPdf, zip, epub };
})();

/* ---------- importar e gerenciar ---------- */
const Arquivos = (() => {
  const LIMITE = 200 * 1048576;
  const locais = new Set();   // ids de livros com arquivo neste aparelho
  let pendente = null;        // arquivo examinado, esperando a confirmação
  let destino = '';           // id do livro, quando é para associar

  const tem = id => locais.has(id);
  Cofre.chaves('arquivos').then(ks => { ks.forEach(k => locais.add(k)); if (ks.length && typeof desenhar === 'function') desenhar(); }).catch(() => {});

  const erroDe = (e, formato) => {
    if (e?.message === 'biblioteca') return 'Não consegui baixar o leitor. Confira a internet e tente de novo. Depois da primeira vez ele fica guardado.';
    if (e?.name === 'PasswordException') return 'Este PDF é protegido por senha e o leitor não abre arquivos protegidos.';
    if (e?.message === 'protegido') return 'Este arquivo tem proteção (DRM) e não pode ser aberto aqui. Importe um arquivo que você tenha autorização para usar sem proteção.';
    if (e?.message === 'formato') return 'Formato não suportado. Escolha um arquivo .pdf ou .epub.';
    if (e?.message === 'grande') return 'Este arquivo passa de 200 MB, o limite do leitor.';
    if (e?.name === 'QuotaExceededError') return 'Não há espaço livre neste aparelho para guardar o arquivo.';
    return `Não foi possível abrir este ${formato || 'arquivo'}. Verifique se ele está completo e em um formato compatível.`;
  };

  const hashDe = async buffer => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map(b => b.toString(16).padStart(2, '0')).join('');

  async function miniatura(fonte, largura, altura) {
    const cv = document.createElement('canvas');
    cv.width = 240; cv.height = Math.round(altura * 240 / largura);
    cv.getContext('2d').drawImage(fonte, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', .75);
  }

  async function lerPdf(buffer) {
    const pdfjs = await Bibliotecas.pdf();
    const tarefa = pdfjs.getDocument(Bibliotecas.opcoesPdf(buffer.slice(0))); // o original ainda será guardado
    const doc = await tarefa.promise;
    try {
      const { info = {} } = await doc.getMetadata().catch(() => ({}));
      let capa = '';
      try {
        const p = await doc.getPage(1), v = p.getViewport({ scale: 240 / p.getViewport({ scale: 1 }).width });
        const cv = document.createElement('canvas');
        cv.width = Math.round(v.width); cv.height = Math.round(v.height);
        await p.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise;
        capa = cv.toDataURL('image/jpeg', .75);
      } catch { /* sem capa */ }
      return { titulo: info.Title || '', autor: info.Author || '', idioma: info.Language || '', capa, paginas: doc.numPages };
    } finally { tarefa.destroy(); }
  }

  async function lerEpub(buffer) {
    const JSZip = await Bibliotecas.zip();
    const z = await JSZip.loadAsync(buffer.slice(0));
    if (!z.file('META-INF/container.xml')) throw new Error('formato');
    if (Digital.protegido(await z.file('META-INF/encryption.xml')?.async('string'), !!z.file('META-INF/rights.xml'))) throw new Error('protegido');
    const ePub = await Bibliotecas.epub();
    const livroEp = ePub(buffer.slice(0));
    try {
      const prazo = new Promise((_, falha) => setTimeout(() => falha(new Error('estrutura')), 20000));
      await Promise.race([livroEp.ready, prazo]);
      if (!livroEp.spine?.spineItems?.length) throw new Error('estrutura');
      const m = livroEp.packaging.metadata;
      let capa = '';
      try {
        const url = await livroEp.coverUrl();
        if (url) { const img = await createImageBitmap(await (await fetch(url)).blob()); capa = await miniatura(img, img.width, img.height); }
      } catch { /* sem capa */ }
      const isbn = (String(m.identifier || '').match(/97[89][\d-]{10,}/) || [''])[0].replace(/-/g, '');
      return { titulo: m.title || '', autor: m.creator || '', idioma: m.language || '', editora: m.publisher || '',
        descricao: limpar(m.description), identificador: m.identifier || '', isbn, capa, paginas: 0 };
    } finally { livroEp.destroy(); }
  }

  async function examinar(arquivo) {
    if (arquivo.size > LIMITE) throw new Error('grande');
    const buffer = await arquivo.arrayBuffer();
    const tipo = Digital.formatoDe(new Uint8Array(buffer, 0, Math.min(1024, buffer.byteLength)));
    if (!tipo) throw new Error(/\.(pdf|epub)$/i.test(arquivo.name) ? 'quebrado' : 'formato');
    const formato = tipo === 'pdf' ? 'pdf' : 'epub';
    let meta;
    try { meta = formato === 'pdf' ? await lerPdf(buffer) : await lerEpub(buffer); }
    catch (e) { e.formato = Digital.FORMATOS[formato]; throw e; }
    return { buffer, formato, nome: arquivo.name, tamanho: arquivo.size, hash: await hashDe(buffer), meta };
  }

  /* ---------- telas ---------- */
  function folhaEscolher(livroId = '') {
    destino = livroId; pendente = null;
    const l = livroId && livro(livroId);
    abrirFolha(`<div class="d-form"><h2>${l ? 'Adicionar arquivo neste aparelho' : 'Adicionar livro digital'}</h2>
      ${l ? `<p class="fraco">Escolha o arquivo de “${esc(l.titulo)}”.</p>` : ''}
      <p class="fraco">Formatos aceitos: <b>PDF</b> e <b>EPUB</b> (sem proteção DRM). Use apenas arquivos que você tem autorização para ler.</p>
      <label class="dourado dg-escolher" tabindex="0">Escolher arquivo<input type="file" data-dig-arquivo accept=".pdf,.epub,application/pdf,application/epub+zip" hidden></label>
      <p class="fraco">O arquivo fica só neste aparelho. O navegador pode apagá-lo numa limpeza ou falta de espaço; se acontecer, é só adicionar de novo, sem perder o histórico.</p>
      <p class="erro" id="dg-erro" role="alert" hidden></p><p class="fraco" id="dg-andamento" role="status"></p>
      <button class="botao sec" data-acao="fechar">Cancelar</button></div>`);
  }

  async function receber(arquivo) {
    if (!arquivo) return;
    if (!folha.open || !document.getElementById('dg-erro')) folhaEscolher(destino);
    const andamento = document.getElementById('dg-andamento'), erro = document.getElementById('dg-erro');
    erro.hidden = true; andamento.textContent = 'Abrindo o arquivo…';
    try {
      pendente = await examinar(arquivo);
      if (!folha.open) return void (pendente = null); // a pessoa desistiu enquanto abria
      destino ? associar(destino) : folhaConfirmar();
    } catch (e) {
      andamento.textContent = '';
      erro.textContent = erroDe(e, e.formato); erro.hidden = false;
    }
  }

  function folhaConfirmar() {
    const { meta, formato, tamanho, nome } = pendente;
    const titulo = meta.titulo || nome.replace(/\.(pdf|epub)$/i, '');
    const campo = (n, rotulo, v, extra = '') => `<label>${rotulo}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
    abrirFolha(`<form id="dg-form" class="d-form" novalidate><h2>Conferir o livro</h2>
      ${meta.capa ? `<img class="dg-capa" src="${esc(meta.capa)}" alt="Prévia da capa">` : '<p class="fraco">O arquivo não traz capa.</p>'}
      <p class="fraco">${Digital.FORMATOS[formato]} · ${Digital.tamanho(tamanho)}${meta.paginas ? ' · ' + meta.paginas + ' páginas' : ''}</p>
      ${campo('titulo', 'Título', titulo)}${campo('autor', 'Autor', meta.autor)}
      ${campo('editora', 'Editora (opcional)', meta.editora || '')}
      <div class="l-dupla">${campo('idioma', 'Idioma', meta.idioma || '')}${campo('isbn', 'ISBN (opcional)', meta.isbn || '', 'inputmode="numeric" maxlength="20"')}</div>
      <p class="erro" id="dg-erro" role="alert" hidden></p>
      <div class="d-salvar"><button class="dourado">Adicionar à estante</button><button type="button" class="cancelar" data-acao="fechar">Cancelar</button></div></form>`);
  }

  const campos = f => Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]));
  const exemplarDigital = (p, so) => ({ formato: p.formato, hash: p.hash, tamanho: p.tamanho, nome: p.nome, so, identificador: p.meta.identificador || '', paginas: p.meta.paginas || 0 });

  function confirmar(f, outraEdicao = false) {
    const c = campos(f);
    if (!c.titulo) return mostrarErro('dg-erro', 'Escreva o título do livro.');
    const mesmoArquivo = dados.livros.find(l => l.digital?.hash === pendente.hash);
    const parecido = !outraEdicao && (mesmoArquivo || Estante.duplicata(dados.livros, c));
    if (parecido) {
      pendente.campos = c;
      return abrirFolha(`<div class="d-form"><h2>${mesmoArquivo ? 'Este arquivo já está na estante.' : 'Este livro parece já estar na sua estante.'}</h2>
        <p class="fraco">${esc(parecido.titulo)}${parecido.autor ? ' · ' + esc(parecido.autor) : ''} · ${parecido.digital ? Digital.FORMATOS[parecido.digital.formato] : 'Físico'}</p>
        <button class="dourado" data-b="abrir" data-v="${parecido.id}">Abrir o livro existente</button>
        <button class="botao sec" data-dig="vincular" data-v="${parecido.id}">Associar o arquivo a este exemplar</button>
        ${mesmoArquivo ? '' : '<button class="botao sec" data-dig="outra">Adicionar outra edição</button>'}
        <button class="botao sec" data-acao="fechar">Cancelar</button></div>`);
    }
    criar(c);
  }

  async function guardar(livroId) {
    const { buffer, formato, nome, tamanho, hash } = pendente;
    await Cofre.gravar('arquivos', livroId, { buffer, formato, nome, tamanho, hash });
    locais.add(livroId);
    navigator.storage?.persist?.();
  }

  async function criar(c) {
    const p = pendente, novo = id();
    try { await guardar(novo); } catch (e) { return mostrarErro('dg-erro', erroDe(e)); }
    dados.livros.unshift({ id: novo, ...c, descricao: p.meta.descricao || '', capa: p.meta.capa || '', paginas: p.meta.paginas || 0,
      pagina: 0, nota: 0, anotacoes: '', status: 'quero', adicionado: Date.now(), digital: exemplarDigital(p, true) });
    pendente = null;
    salvar(); folha.close();
    vista = null; livroAberto = novo; desenhar(); scrollTo(0, 0);
    avisarSalvo('✓ Na sua estante');
  }

  /* Liga o arquivo a um exemplar que já existe, sem mexer no histórico dele. */
  async function associar(livroId) {
    const l = livro(livroId), p = pendente, antes = l.digital;
    const outro = antes && antes.hash !== p.hash;
    if (outro && !confirm('Este arquivo é diferente do anterior (pode ser outra edição). Posição e destaques do outro arquivo não serão aplicados a ele. Usar mesmo assim?')) return folha.close();
    try { await guardar(livroId); }
    catch (e) { return abrirFolha(`<div class="d-form"><p class="erro">${erroDe(e)}</p><button class="botao sec" data-acao="fechar">Fechar</button></div>`); }
    const fisico = !antes && (l.pagina > 0 || l.paginas > 0 || dados.sessoes.some(s => s.livro === l.id));
    const so = antes ? antes.so : !fisico;
    l.digital = outro || !antes ? exemplarDigital(p, so) : antes;
    if (so && (outro || !antes)) { l.paginas = p.meta.paginas || 0; l.pagina = 0; }
    l.capa ||= p.meta.capa || '';
    pendente = null; destino = '';
    salvar(); folha.close(); desenhar();
    avisarSalvo('✓ Arquivo neste aparelho');
  }

  function folhaGerenciar(livroId) {
    const l = livro(livroId), d = l.digital;
    abrirFolha(`<div class="d-form"><h2>Gerenciar arquivo</h2>
      <dl class="b-info"><div><dt>Formato</dt><dd>${Digital.FORMATOS[d.formato]}</dd></div><div><dt>Tamanho</dt><dd>${Digital.tamanho(d.tamanho)}</dd></div>
        <div><dt>Arquivo</dt><dd>${esc(d.nome)}</dd></div><div><dt>Neste aparelho</dt><dd>${tem(l.id) ? 'Disponível' : 'Não está aqui'}</dd></div></dl>
      <button class="botao sec" data-dig="associar" data-v="${l.id}">${tem(l.id) ? 'Trocar o arquivo' : 'Adicionar arquivo neste aparelho'}</button>
      ${tem(l.id) ? `<button class="botao perigo" data-dig="remover" data-v="${l.id}">Remover arquivo deste aparelho</button>
        <p class="fraco">Remover o arquivo libera espaço e mantém o livro, a posição, as sessões e o diário. Para apagar tudo, use “Excluir da estante”.</p>` : ''}
      <button class="botao sec" data-acao="fechar">Fechar</button></div>`);
  }

  async function esquecer(livroId) {
    locais.delete(livroId);
    try { await Cofre.apagar('arquivos', livroId); await Cofre.apagar('mapas', livroId); } catch { /* já não estava lá */ }
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-dig]');
    if (!b) return;
    const { dig: acao, v } = b.dataset;
    if (acao === 'importar') return folhaEscolher();
    if (acao === 'associar') return folhaEscolher(v);
    if (acao === 'gerenciar') return folhaGerenciar(v);
    if (acao === 'vincular') return associar(v);
    if (acao === 'outra' && pendente) return criar(pendente.campos);
    if (acao === 'ler') { if (folha.open) folha.close(); return Leitor.abrir(v); }
    if (acao === 'ir') { if (folha.open) folha.close(); return Leitor.abrirNoRegistro(v); }
    if (acao === 'remover') {
      if (!confirm('Remover o arquivo deste aparelho? O livro e o seu histórico continuam.')) return;
      esquecer(v).then(() => { folha.close(); desenhar(); avisarSalvo('Arquivo removido deste aparelho'); });
    }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-dig-arquivo]')) receber(e.target.files[0]); });
  document.addEventListener('submit', e => { if (e.target.id === 'dg-form') { e.preventDefault(); if (pendente) confirmar(e.target); } });
  // no computador, dá para soltar o arquivo em qualquer lugar do app
  document.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', e => {
    const arquivo = e.dataTransfer?.files[0];
    if (!arquivo || e.target.matches('input[type=file]') || !/\.(pdf|epub)$/i.test(arquivo.name)) return;
    e.preventDefault(); destino = ''; receber(arquivo);
  });

  return { tem, receber, escolher: folhaEscolher, esquecer, examinar, erroDe };
})();
