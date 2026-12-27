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
  const usar = async (loja, modo, fn, sinal) => {
    const db = await abrir();
    return new Promise((ok, falha) => {
      sinal?.throwIfAborted();
      const t = db.transaction(loja, modo), r = fn(t.objectStore(loja));
      const desistir = () => { try { t.abort(); } catch { /* já terminou */ } };
      sinal?.addEventListener('abort', desistir);
      const fim = () => sinal?.removeEventListener('abort', desistir);
      t.oncomplete = () => { fim(); ok(r.result); };
      t.onerror = t.onabort = () => { fim(); falha(sinal?.aborted ? sinal.reason : t.error); };
    });
  };
  return {
    ler: (loja, k) => usar(loja, 'readonly', s => s.get(k)),
    gravar: (loja, k, v, sinal) => usar(loja, 'readwrite', s => s.put(v, k), sinal),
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
  function opcoesPdf(pdfjs, fonte, lidos) {
    if (!(fonte instanceof Blob)) return { data: fonte, ...comum() }; // livros importados antes; o PDF.js toma o buffer para si
    const partes = new pdfjs.PDFDataRangeTransport(fonte.size, null);
    partes.requestDataRange = (de, ate) => fonte.slice(de, ate).arrayBuffer()
      .then(b => { lidos?.(b.byteLength); partes.onDataRange(de, new Uint8Array(b)); })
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
  let escolhido = null;       // arquivo marcado, ainda não importado
  let emCurso = null;         // AbortController da importação ou da gravação
  let tela_acesa = null;
  const INTERROMPIDA = 'leituras-importando';

  /* Enquanto trabalha: dá para cancelar, a tela não apaga sozinha e, se o app fechar, ele avisa na volta. */
  function comecar(arquivo) {
    emCurso?.abort();
    emCurso = new AbortController();
    try { localStorage.setItem(INTERROMPIDA, arquivo.nome || arquivo.name); } catch { /* sem espaço: segue sem o aviso */ }
    navigator.wakeLock?.request('screen').then(t => { emCurso ? tela_acesa = t : t.release(); }).catch(() => {});
    return emCurso.signal;
  }
  function terminar(sinal) {
    if (sinal && emCurso?.signal !== sinal) return; // outra já começou
    emCurso = null;
    localStorage.removeItem(INTERROMPIDA);
    tela_acesa?.release().catch(() => {}); tela_acesa = null;
  }
  const cancelar = () => { emCurso?.abort(); terminar(); };

  const tem = id => locais.has(id);
  Cofre.chaves('arquivos').then(ks => { ks.forEach(k => locais.add(k)); if (ks.length && typeof desenhar === 'function') desenhar(); }).catch(() => {});

  const erroDe = (e, formato) => {
    if (e?.name === 'RangeError' || /out of memory|allocation failed/i.test(e?.message || '')) return 'O aparelho não teve memória para abrir este arquivo. Feche outros aplicativos e tente de novo, ou use um arquivo menor. Os seus livros continuam como estavam.';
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
  async function hashDe(blob, progresso, sinal) {
    if (blob.size <= PEQUENO) return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(b => b.toString(16).padStart(2, '0')).join('');
    const soma = Digital.sha256();
    for (let i = 0; i < blob.size; i += PEDACO) {
      sinal?.throwIfAborted();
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

  async function lerPdf(blob, sinal) {
    const pdfjs = await Bibliotecas.pdf();
    sinal?.throwIfAborted();
    const tarefa = pdfjs.getDocument(Bibliotecas.opcoesPdf(pdfjs, blob));
    const desistir = () => tarefa.destroy();
    sinal?.addEventListener('abort', desistir);
    try {
      const doc = await tarefa.promise;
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
    } finally { sinal?.removeEventListener('abort', desistir); tarefa.destroy(); }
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

  async function examinar(arquivo, sinal) {
    const inicio = new Uint8Array(await arquivo.slice(0, 1024).arrayBuffer());
    const tipo = Digital.formatoDe(inicio);
    if (!tipo) throw new Error(/\.(pdf|epub)$/i.test(arquivo.name) ? 'quebrado' : 'formato');
    const formato = tipo === 'pdf' ? 'pdf' : 'epub';
    let meta, hash;
    try {
      const limite = Digital.LIMITES[formato];
      if (arquivo.size > limite) throw Object.assign(new Error('grande'), { tamanho: arquivo.size, limite });
      await conferirEspaco(arquivo.size);
      hash = await hashDe(arquivo, f => andamento('Conferindo o arquivo…', f), sinal);
      andamento('Lendo o livro…');
      meta = formato === 'pdf' ? await lerPdf(arquivo, sinal) : await lerEpub(await arquivo.arrayBuffer());
      sinal?.throwIfAborted();
    } catch (e) { e.formato = Digital.FORMATOS[formato]; throw e; }
    return { blob: arquivo, formato, nome: arquivo.name, tamanho: arquivo.size, hash, meta };
  }

  /* ---------- telas ---------- */
  function folhaEscolher(livroId = '') {
    destino = livroId; pendente = null; escolhido = null;
    const l = livroId && livro(livroId);
    abrirFolha(`<div class="d-form"><h2>${l ? 'Adicionar arquivo neste aparelho' : 'Adicionar livro digital'}</h2>
      ${l ? `<p class="fraco">Escolha o arquivo de “${esc(l.titulo)}”.</p>` : ''}
      <p class="fraco">Formatos aceitos: <b>PDF</b> (até ${Digital.tamanho(Digital.LIMITES.pdf)}) e <b>EPUB</b> (até ${Digital.tamanho(Digital.LIMITES.epub)}), sem proteção DRM. Use apenas arquivos que você tem autorização para ler.</p>
      <label class="botao sec dg-escolher" tabindex="0">Escolher arquivo<input type="file" data-dig-arquivo accept=".pdf,.epub,application/pdf,application/epub+zip" hidden></label>
      <p class="dg-arquivo" id="dg-arquivo" hidden><b></b><span></span></p>
      <button class="dourado" id="dg-importar" data-dig="confirmar-arquivo" hidden>Importar livro</button>
      <p class="fraco">O arquivo fica só neste aparelho. O navegador pode apagá-lo numa limpeza ou falta de espaço; se acontecer, é só adicionar de novo, sem perder o histórico.</p>
      <p class="erro" id="dg-erro" role="alert" hidden></p><p class="fraco" id="dg-andamento" role="status"></p><progress class="dg-barra" id="dg-barra" max="1" aria-label="Andamento da importação" hidden></progress>
      <button class="botao sec" data-acao="fechar">Cancelar</button></div>`);
  }

  /* Mostra o que foi escolhido; a importação só começa no toque em "Importar livro". */
  function marcar(arquivo) {
    if (!arquivo) return;
    cancelar(); andamento('');
    const nome = document.getElementById('dg-arquivo'), botao = document.getElementById('dg-importar'), erro = document.getElementById('dg-erro');
    nome.hidden = false;
    nome.firstChild.textContent = arquivo.name; nome.lastChild.textContent = Digital.tamanho(arquivo.size);
    const formato = /\.epub$/i.test(arquivo.name) ? 'epub' : 'pdf', limite = Digital.LIMITES[formato];
    const grande = arquivo.size > limite;
    erro.hidden = !grande;
    if (grande) erro.textContent = erroDe(Object.assign(new Error('grande'), { tamanho: arquivo.size, limite }), Digital.FORMATOS[formato]);
    escolhido = grande ? null : arquivo;
    botao.hidden = grande; botao.disabled = false;
  }

  async function receber(arquivo) {
    if (!arquivo) return;
    if (!folha.open || !document.getElementById('dg-erro')) folhaEscolher(destino);
    const erro = document.getElementById('dg-erro');
    erro.hidden = true; andamento('Abrindo o arquivo…');
    const sinal = comecar(arquivo), botao = document.getElementById('dg-importar');
    if (botao) botao.disabled = true;
    try {
      const pronto = await examinar(arquivo, sinal);
      if (sinal.aborted || !folha.open) return; // a pessoa desistiu enquanto abria
      pendente = pronto;
      terminar(sinal);
      destino ? await associar(destino) : folhaConfirmar();
    } catch (e) {
      if (sinal.aborted) return;
      terminar(sinal);
      andamento('');
      if (botao) botao.disabled = false;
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

  async function guardar(livroId, sinal) {
    const { blob, formato, nome, tamanho, hash } = pendente, ficha = { formato, nome, tamanho, hash };
    try { await Cofre.gravar('arquivos', livroId, { ...ficha, blob }, sinal); }
    catch (e) {
      if (sinal?.aborted) throw e;
      // há navegadores que não guardam arquivos (Blob) no banco: os menores ainda podem ir como bytes
      if (e?.name === 'QuotaExceededError' || tamanho > Digital.LIMITES.epub) throw e;
      await Cofre.gravar('arquivos', livroId, { ...ficha, buffer: await blob.arrayBuffer() }, sinal);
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
    const sinal = comecar(p);
    try { await guardar(novo, sinal); sinal.throwIfAborted(); }
    catch (e) {
      if (sinal.aborted) return void esquecer(novo);
      andamento(''); return mostrarErro('dg-erro', erroDe(e));
    }
    finally { gravando = false; terminar(sinal); }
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
    andamento('Guardando no aparelho…');
    const sinal = comecar(p);
    try { await guardar(livroId, sinal); }
    catch (e) {
      if (sinal.aborted) return;
      return abrirFolha(`<div class="d-form"><p class="erro">${erroDe(e)}</p><button class="botao sec" data-acao="fechar">Fechar</button></div>`);
    }
    finally { terminar(sinal); }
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
    if (acao === 'confirmar-arquivo') return receber(escolhido);
    if (acao === 'vincular') return associar(v);
    if (acao === 'outra' && pendente) return criar(pendente.campos);
    if (acao === 'ler') { if (folha.open) folha.close(); return Leitor.abrir(v); }
    if (acao === 'ir') { if (folha.open) folha.close(); return Leitor.abrirNoRegistro(v); }
    if (acao === 'remover') {
      if (!confirm('Remover o arquivo deste aparelho? O livro e o seu histórico continuam.')) return;
      esquecer(v).then(() => { folha.close(); desenhar(); avisarSalvo('Arquivo removido deste aparelho'); });
    }
  });
  document.addEventListener('change', e => { if (e.target.matches('[data-dig-arquivo]')) marcar(e.target.files[0]); });
  // fechar a janela (botão Cancelar, voltar ou Esc) interrompe o que estiver em andamento
  document.addEventListener('close', e => { if (e.target.id === 'folha' && !e.target.open) cancelar(); }, true);
  addEventListener('load', () => {
    const nome = localStorage.getItem(INTERROMPIDA);
    if (!nome) return;
    localStorage.removeItem(INTERROMPIDA);
    abrirFolha(`<div class="d-form"><h2>A importação não terminou</h2><p class="fraco">“${esc(nome)}” não foi adicionado. Os seus livros continuam como estavam. Se o app fechou sozinho, o aparelho pode não ter memória para um arquivo desse tamanho.</p>
      <button class="botao sec" data-acao="fechar">Fechar</button></div>`);
  });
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
