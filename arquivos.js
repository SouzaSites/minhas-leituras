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
  const comum = () => ({ isEvalSupported: false, cMapUrl: PDF + 'cmaps/', cMapPacked: true, standardFontDataUrl: PDF + 'standard_fonts/' });
  /* De um Blob, o PDF.js pede só os pedaços que precisa; o arquivo nunca vai inteiro para a memória. */
  function opcoesPdf(pdfjs, fonte) {
    if (!(fonte instanceof Blob)) return { data: fonte, ...comum() }; // livros importados antes; o PDF.js toma o buffer para si
    const partes = new pdfjs.PDFDataRangeTransport(fonte.size, null);
    partes.requestDataRange = (de, ate) => fonte.slice(de, ate).arrayBuffer()
      .then(b => partes.onDataRange(de, new Uint8Array(b)))
      .catch(e => console.warn('Não consegui ler um trecho do arquivo', e));
    return { range: partes, length: fonte.size, rangeChunkSize: 1 << 20, disableAutoFetch: true, disableStream: true, ...comum() };
  }
  const zip = async () => { await script(CDN + 'jszip@3.10.1/dist/jszip.min.js'); return window.JSZip; };
  async function epub() { await zip(); await script(CDN + 'epubjs@0.3.93/dist/epub.min.js'); return window.ePub; }
  return { pdf, opcoesPdf, zip, epub };
})();

/* ---------- importar e gerenciar ---------- */
const Arquivos = (() => {
  const PEQUENO = 32 * 1048576, PEDACO = 4 * 1048576;
  const locais = new Set();   // ids de livros com arquivo neste aparelho
  let pendente = null;        // arquivo examinado, esperando a confirmação
  let destino = '';           // id do livro, quando é para associar
  let ligacao = null;         // { padrao, pronto } quando quem pediu o arquivo foi um clube

  const tem = id => locais.has(id);
  Cofre.chaves('arquivos').then(ks => { ks.forEach(k => locais.add(k)); if (ks.length && typeof desenhar === 'function') desenhar(); }).catch(() => {});

  const erroDe = (e, formato) => {
    if (e?.message === 'biblioteca') return 'Não consegui baixar o leitor. Confira a internet e tente de novo. Depois da primeira vez ele fica guardado.';
    if (e?.name === 'PasswordException') return 'Este PDF é protegido por senha e o leitor não abre arquivos protegidos.';
    if (e?.message === 'protegido') return 'Este arquivo tem proteção (DRM) e não pode ser aberto aqui. Importe um arquivo que você tenha autorização para usar sem proteção.';
    if (e?.message === 'formato') return 'Formato não suportado. Escolha um arquivo .pdf ou .epub.';
    if (e?.message === 'grande') return `Este ${formato} tem ${Digital.tamanho(e.tamanho)}. O limite do leitor é ${Digital.tamanho(e.limite)} para ${formato}.`;
    if (e?.message === 'espaco') return `Não há espaço suficiente neste aparelho: o arquivo tem ${Digital.tamanho(e.tamanho)} e o app só pode guardar mais ${Digital.tamanho(e.livre)}. Libere espaço no celular ou remova um arquivo já importado.`;
    if (e?.name === 'QuotaExceededError') return 'Não há espaço livre neste aparelho para guardar o arquivo. Libere espaço no celular ou remova um arquivo já importado.';
    return `Não foi possível abrir este ${formato || 'arquivo'}. Verifique se ele está completo e em um formato compatível.`;
  };

  /* Arquivo grande é conferido em partes, mostrando quanto já foi. */
  async function hashDe(blob, progresso) {
    if (blob.size <= PEQUENO) return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
    const soma = Digital.sha256();
    for (let i = 0; i < blob.size; i += PEDACO) {
      soma.somar(new Uint8Array(await blob.slice(i, i + PEDACO).arrayBuffer()));
      progresso(Math.min(1, (i + PEDACO) / blob.size));
      await new Promise(ok => setTimeout(ok)); // deixa a tela se mexer
    }
    return soma.fim();
  }

  /* A barra da janela: fracao de 0 a 1, ou sem número quando não dá para medir. */
  function andamento(texto, fracao) {
    const el = document.getElementById('dg-andamento'), barra = document.getElementById('dg-barra');
    if (el) el.textContent = texto + (fracao === undefined || !texto ? '' : ` ${Math.round(fracao * 100)}%`);
    if (!barra) return;
    barra.hidden = !texto;
    fracao === undefined ? barra.removeAttribute('value') : barra.value = fracao;
  }

  /* Quanto o navegador ainda deixa guardar; alguns não contam, e aí o erro aparece ao gravar. */
  async function conferirEspaco(tamanho) {
    const e = await navigator.storage?.estimate?.().catch(() => null);
    if (!e?.quota) return;
    const livre = Math.max(0, e.quota - (e.usage || 0));
    if (livre < tamanho + 20 * 1048576) throw Object.assign(new Error('espaco'), { tamanho, livre });
  }

  async function miniatura(fonte, largura, altura) {
    const cv = document.createElement('canvas');
    cv.width = 240; cv.height = Math.round(altura * 240 / largura);
    cv.getContext('2d').drawImage(fonte, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', .75);
  }

  async function lerPdf(blob) {
    const pdfjs = await Bibliotecas.pdf();
    const tarefa = pdfjs.getDocument(Bibliotecas.opcoesPdf(pdfjs, blob));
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
    const inicio = new Uint8Array(await arquivo.slice(0, 1024).arrayBuffer());
    const tipo = Digital.formatoDe(inicio);
    if (!tipo) throw new Error(/\.(pdf|epub)$/i.test(arquivo.name) ? 'quebrado' : 'formato');
    const formato = tipo === 'pdf' ? 'pdf' : 'epub';
    let meta, hash;
    try {
      const limite = Digital.LIMITES[formato];
      if (arquivo.size > limite) throw Object.assign(new Error('grande'), { tamanho: arquivo.size, limite });
      await conferirEspaco(arquivo.size);
      hash = await hashDe(arquivo, f => andamento('Conferindo o arquivo…', f));
      andamento('Lendo o livro…');
      meta = formato === 'pdf' ? await lerPdf(arquivo) : await lerEpub(await arquivo.arrayBuffer());
    } catch (e) { e.formato = Digital.FORMATOS[formato]; throw e; }
    return { blob: arquivo, formato, nome: arquivo.name, tamanho: arquivo.size, hash, meta };
  }

  /* ---------- telas ---------- */
  function folhaEscolher(livroId = '') {
    destino = livroId; pendente = null;
    const l = livroId && livro(livroId);
    abrirFolha(`<div class="d-form"><h2>${l ? 'Adicionar arquivo neste aparelho' : 'Adicionar livro digital'}</h2>
      ${l ? `<p class="fraco">Escolha o arquivo de “${esc(l.titulo)}”.</p>` : ''}
      <p class="fraco">Formatos aceitos: <b>PDF</b> (até 500 MB) e <b>EPUB</b> (até 200 MB), sem proteção DRM. Use apenas arquivos que você tem autorização para ler.</p>
      <label class="dourado dg-escolher" tabindex="0">Escolher arquivo<input type="file" data-dig-arquivo accept=".pdf,.epub,application/pdf,application/epub+zip" hidden></label>
      <p class="fraco">O arquivo fica só neste aparelho. O navegador pode apagá-lo numa limpeza ou falta de espaço; se acontecer, é só adicionar de novo, sem perder o histórico.</p>
      <p class="erro" id="dg-erro" role="alert" hidden></p><p class="fraco" id="dg-andamento" role="status"></p><progress class="dg-barra" id="dg-barra" max="1" aria-label="Andamento da importação" hidden></progress>
      <button class="botao sec" data-acao="fechar">Cancelar</button></div>`);
  }

  async function receber(arquivo) {
    if (!arquivo) return;
    if (!folha.open || !document.getElementById('dg-erro')) folhaEscolher(destino);
    const erro = document.getElementById('dg-erro');
    erro.hidden = true; andamento('Abrindo o arquivo…');
    try {
      pendente = await examinar(arquivo);
      if (!folha.open) return void (pendente = null); // a pessoa desistiu enquanto abria
      destino ? associar(destino) : folhaConfirmar();
    } catch (e) {
      andamento('');
      erro.textContent = erroDe(e, e.formato); erro.hidden = false;
    }
  }

  function folhaConfirmar() {
    const { meta, formato, tamanho, nome } = pendente;
    const padrao = ligacao?.padrao || {};
    const titulo = meta.titulo || padrao.titulo || nome.replace(/\.(pdf|epub)$/i, '');
    const campo = (n, rotulo, v, extra = '') => `<label>${rotulo}<input name="${n}" value="${esc(v)}" ${extra}></label>`;
    abrirFolha(`<form id="dg-form" class="d-form" novalidate><h2>Conferir o livro</h2>
      ${meta.capa ? `<img class="dg-capa" src="${esc(meta.capa)}" alt="Prévia da capa">` : '<p class="fraco">O arquivo não traz capa.</p>'}
      <p class="fraco">${Digital.FORMATOS[formato]} · ${Digital.tamanho(tamanho)}${meta.paginas ? ' · ' + meta.paginas + ' páginas' : ''}</p>
      ${campo('titulo', 'Título', titulo)}${campo('autor', 'Autor', meta.autor || padrao.autor || '')}
      ${campo('editora', 'Editora (opcional)', meta.editora || '')}
      <div class="l-dupla">${campo('idioma', 'Idioma', meta.idioma || '')}${campo('isbn', 'ISBN (opcional)', meta.isbn || padrao.isbn || '', 'inputmode="numeric" maxlength="20"')}</div>
      <p class="erro" id="dg-erro" role="alert" hidden></p><p class="fraco" id="dg-andamento" role="status"></p><progress class="dg-barra" id="dg-barra" max="1" aria-label="Guardando o arquivo" hidden></progress>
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
    const { blob, formato, nome, tamanho, hash } = pendente, ficha = { formato, nome, tamanho, hash };
    try { await Cofre.gravar('arquivos', livroId, { ...ficha, blob }); }
    catch (e) {
      // há navegadores que não guardam arquivos (Blob) no banco: os menores ainda podem ir como bytes
      if (e?.name === 'QuotaExceededError' || tamanho > Digital.LIMITES.epub) throw e;
      await Cofre.gravar('arquivos', livroId, { ...ficha, buffer: await blob.arrayBuffer() });
    }
    locais.add(livroId);
    navigator.storage?.persist?.();
  }

  let gravando = false; // um arquivo grande demora: dois toques não criam dois livros
  async function criar(c) {
    if (gravando) return;
    gravando = true;
    const p = pendente, novo = id();
    andamento('Guardando no aparelho…');
    try { await guardar(novo); }
    catch (e) { andamento(''); return mostrarErro('dg-erro', erroDe(e)); }
    finally { gravando = false; }
    dados.livros.unshift({ id: novo, ...c, descricao: p.meta.descricao || '', capa: p.meta.capa || '', paginas: p.meta.paginas || 0,
      pagina: 0, nota: 0, anotacoes: '', status: 'quero', adicionado: Date.now(), digital: exemplarDigital(p, true) });
    pendente = null;
    salvar(); folha.close();
    if (ligacao) ligar(novo);
    else { vista = null; livroAberto = novo; desenhar(); scrollTo(0, 0); }
    avisarSalvo('✓ Na sua estante');
  }

  function ligar(livroId) {
    const { pronto } = ligacao;
    ligacao = null;
    pronto(livroId);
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
    salvar(); folha.close();
    if (ligacao) ligar(livroId);
    desenhar();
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
    if (acao === 'importar' || acao === 'associar') { ligacao = null; return folhaEscolher(acao === 'associar' ? v : ''); }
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
    e.preventDefault(); destino = ''; ligacao = null; receber(arquivo);
  });

  /* Pedido de um clube: `pronto` recebe o livro que ficou com o arquivo. */
  const escolher = livroId => { ligacao = null; folhaEscolher(livroId); };
  const escolherPara = (livroId, padrao, pronto) => { folhaEscolher(livroId); ligacao = { padrao, pronto }; };

  return { tem, receber, escolher, escolherPara, esquecer, examinar, erroDe };
})();
