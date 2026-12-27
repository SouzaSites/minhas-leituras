// Os dois motores de leitura, com a mesma interface para o leitor:
//   avancar, voltar, ir(pos), irPct(p), sumario(), irDestino(d), aparencia(prefs), marcas(lista), limparSelecao, destruir
// Posição: { cfi | pagina, pct, capitulo }. O CFI não muda com o tamanho da letra nem com a tela.
const CORES_DESTAQUE = { dourado: '#f5bd32', azul: '#67c7ff', roxo: '#9b7bff', verde: '#38b887' };
const TEMAS_LEITURA = { claro: ['#fbf8f1', '#1b1a17'], sepia: ['#f1e6cf', '#3f3122'], escuro: ['#0b1120', '#e8e3d6'] };
const FAMILIAS = { livro: '', serifa: 'Georgia, "Times New Roman", serif', semserifa: '-apple-system, system-ui, Arial, sans-serif' };

/* Deslizar o dedo para o lado vira a página. */
function aoDeslizar(alvo, fn) {
  let x = 0, y = 0, t = 0;
  alvo.addEventListener('touchstart', e => { x = e.changedTouches[0].screenX; y = e.changedTouches[0].screenY; t = e.touches.length > 1 ? 0 : Date.now(); }, { passive: true });
  alvo.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].screenX - x, dy = e.changedTouches[0].screenY - y;
    if (Date.now() - t < 600 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) fn(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* Dois dedos se afastando ou juntando. `mover` acompanha o gesto, `soltar` recebe o fator final. */
function aoPincar(alvo, mover, soltar) {
  let inicio = 0, fator = 1, meio = null;
  const distancia = t => Math.hypot(t[0].screenX - t[1].screenX, t[0].screenY - t[1].screenY);
  alvo.addEventListener('touchstart', e => {
    if (e.touches.length !== 2) return;
    inicio = distancia(e.touches); fator = 1;
    meio = { x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 };
  }, { passive: true });
  alvo.addEventListener('touchmove', e => {
    if (!inicio || e.touches.length !== 2) return;
    e.preventDefault();
    fator = distancia(e.touches) / inicio;
    mover(fator, meio);
  }, { passive: false });
  const fim = e => { if (inicio && e.touches.length < 2) { inicio = 0; soltar(fator, meio); } };
  alvo.addEventListener('touchend', fim);
  alvo.addEventListener('touchcancel', fim);
}
const ZOOM_PDF = [.5, 4];

/* ================= EPUB ================= */
/* O livro é conteúdo de fora: sai tudo o que executa ou busca coisas na internet. */
function limparCapitulo(doc) {
  doc.querySelectorAll('script, iframe, object, embed, form, base, meta[http-equiv]').forEach(x => x.remove());
  doc.querySelectorAll('*').forEach(el => [...el.attributes].forEach(a => {
    if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) el.removeAttribute(a.name);
  }));
  const cabeca = doc.querySelector('head');
  if (!cabeca) return;
  const regra = doc.createElementNS(cabeca.namespaceURI, 'meta');
  regra.setAttribute('http-equiv', 'Content-Security-Policy');
  regra.setAttribute('content', "default-src 'none'; img-src blob: data:; style-src blob: data: 'unsafe-inline'; font-src blob: data:; media-src blob: data:");
  cabeca.insertBefore(regra, cabeca.firstChild);
}

async function MotorEpub(palco, buffer, op) {
  const ePub = await Bibliotecas.epub();
  const livroEp = ePub(buffer); // lido do aparelho só para isto: sem cópia
  await livroEp.ready;
  livroEp.spine.hooks.content.register(limparCapitulo);
  palco.innerHTML = '<div class="lt-epub"></div>';
  const caixa = palco.firstChild;
  let prefs = op.prefs, atual = op.posInicial || null, desenhadas = [], morto = false, mapaPronto = false;
  let trecho = null, conversas = [], sublinhadas = [], tingidas = []; // o pedaço na tela e as conversas do clube

  // allowScriptedContent: sem isso o iPhone não avisa toques nem seleções; o que executaria já foi removido acima
  const tela_ = livroEp.renderTo(caixa, { width: '100%', height: '100%', flow: 'paginated', spread: 'none', allowScriptedContent: true });

  const toc = [];
  const nav = await livroEp.loaded.navigation.catch(() => ({ toc: [] }));
  const achatar = (itens, nivel) => itens.forEach(i => { toc.push({ nome: i.label.trim(), nivel, destino: i.href }); achatar(i.subitems || [], nivel + 1); });
  achatar(nav.toc || [], 0);
  const soArquivo = h => String(h || '').split('#')[0].split('/').pop();
  const capituloDe = href => toc.filter(t => soArquivo(t.destino) === soArquivo(href)).pop()?.nome || '';

  const estilo = () => {
    const [fundo, cor] = TEMAS_LEITURA[prefs.tema];
    return `html,body{background:${fundo}!important;color:${cor}!important;touch-action:pan-y!important;overscroll-behavior:none!important}
      body *{color:inherit!important;background-color:transparent!important}
      a{color:${prefs.tema === 'escuro' ? '#e7c77b' : '#8a5a00'}!important}
      body{line-height:${prefs.linha}!important;${FAMILIAS[prefs.familia] ? `font-family:${FAMILIAS[prefs.familia]}!important;` : ''}}
      p,li{line-height:${prefs.linha}!important;${prefs.alinhar === 'livro' ? '' : `text-align:${prefs.alinhar}!important;`}}
      ${FAMILIAS[prefs.familia] ? 'body *{font-family:inherit!important}' : ''}
      img,svg,video{max-width:100%!important;max-height:95vh!important;object-fit:contain}`;
  };
  const vestir = c => {
    const d = c.document;
    let s = d.getElementById('lt-estilo');
    if (!s) { s = d.createElement('style'); s.id = 'lt-estilo'; d.head.append(s); }
    s.textContent = estilo();
  };
  const pintar = () => {
    caixa.parentElement.style.background = TEMAS_LEITURA[prefs.tema][0];
    caixa.style.padding = `8px ${prefs.margem}px`;
    tela_.themes.fontSize(prefs.fonte + '%');
    tela_.getContents().forEach(vestir);
  };

  tela_.hooks.content.register(c => {
    vestir(c);
    const d = c.document;
    aoDeslizar(d, passo => passo > 0 ? tela_.next() : tela_.prev());
    aoPincar(d, () => {}, fator => op.onPinca(fator));
    d.addEventListener('click', e => {
      if (e.target.closest('a[href]') || !c.window.getSelection().isCollapsed) return;
      const x = e.clientX + d.defaultView.frameElement.getBoundingClientRect().left - caixa.getBoundingClientRect().left;
      const parte = x / caixa.clientWidth;
      if (parte < .22) tela_.prev(); else if (parte > .78) tela_.next(); else op.onToque();
    });
    d.addEventListener('keyup', e => op.onTecla(e));
    d.addEventListener('selectionchange', () => { if (c.window.getSelection().isCollapsed) op.onSelecao(null); });
  });
  tela_.on('selected', (cfi, c) => {
    const texto = c.window.getSelection().toString().trim();
    if (texto) op.onSelecao({ cfi, texto, pct: atual?.pct || 0, capitulo: atual?.capitulo || '', frase: fraseDaSelecao(c) });
  });

  /* A frase do próprio parágrafo, para quem quiser guardá-la com a palavra. */
  function fraseDaSelecao(c) {
    try {
      const faixa = c.window.getSelection().getRangeAt(0);
      const bloco = faixa.startContainer.parentElement.closest('p,li,blockquote,h1,h2,h3,h4,td,div') || c.document.body;
      const antes = c.document.createRange();
      antes.selectNodeContents(bloco); antes.setEnd(faixa.startContainer, faixa.startOffset);
      return Vocab.fraseEm(bloco.textContent, antes.toString().length);
    } catch { return ''; }
  }

  const percentual = loc => {
    if (mapaPronto) return livroEp.locations.percentageFromCfi(loc.start.cfi) || 0;
    // enquanto o mapa não fica pronto, a ordem dos capítulos dá uma noção
    return (loc.start.index + (loc.start.displayed.page - 1) / Math.max(1, loc.start.displayed.total)) / livroEp.spine.spineItems.length;
  };
  /* Girar, mudar a letra ou a tela cheia refaz as colunas. A posição é do trecho, não da coluna:
     enquanto se refaz, ela não muda, senão a cada giro o livro recuaria um pouco. */
  let refazendo = false, fimDoAjuste;
  async function redispor() {
    const cfi = atual?.cfi;
    refazendo = true;
    clearTimeout(fimDoAjuste);
    tela_.resize();
    if (cfi) await tela_.display(cfi).catch(() => {});
    clearTimeout(fimDoAjuste);
    fimDoAjuste = setTimeout(() => { refazendo = false; }, 600);
  }
  tela_.on('relocated', loc => {
    if (refazendo) return;
    const fim = !!loc.atEnd;
    atual = { cfi: loc.start.cfi, pct: fim ? 1 : percentual(loc), capitulo: capituloDe(loc.start.href) };
    trecho = [loc.start.cfi, loc.end.cfi];
    op.onPos(atual, fim);
  });

  const marcar = lista => {
    desenhadas.forEach(cfi => tela_.annotations.remove(cfi, 'highlight'));
    desenhadas = [];
    for (const m of lista.filter(x => x.tipo === 'destaque' && x.pos.cfi)) {
      if (tingidas.includes(m.pos.cfi)) { tela_.annotations.remove(m.pos.cfi, 'highlight'); tingidas = tingidas.filter(x => x !== m.pos.cfi); }
      tela_.annotations.highlight(m.pos.cfi, {}, () => op.onAbrirMarca(m.id), 'lt-hl', { fill: CORES_DESTAQUE[m.cor], 'fill-opacity': '0.38', 'mix-blend-mode': 'normal' });
      desenhadas.push(m.pos.cfi);
    }
  };

  /* Sublinhado pontilhado nas passagens com conversa: não muda o texto de lugar. */
  function sublinhar(lista) {
    const assinatura = JSON.stringify(lista.map(c => [c.pos.cfi, c.nova, c.cor]));
    if (assinatura === JSON.stringify(conversas.map(c => [c.pos.cfi, c.nova, c.cor]))) return;
    sublinhadas.forEach(cfi => { try { tela_.annotations.remove(cfi, 'underline'); } catch { /* já saiu */ } });
    sublinhadas = [];
    tingidas.forEach(cfi => { try { tela_.annotations.remove(cfi, 'highlight'); } catch { /* já saiu */ } });
    tingidas = [];
    conversas = lista;
    const trechos = new Map();
    for (const c of lista.filter(x => x.pos.cfi)) {
      const g = trechos.get(c.pos.cfi);
      if (!g) trechos.set(c.pos.cfi, { ...c });
      else { g.id = ''; g.nova ||= c.nova; g.cor ||= c.cor; } // várias no mesmo trecho: o toque abre a lista
    }
    for (const c of trechos.values()) {
      try {
        if (CORES_DESTAQUE[c.cor] && !desenhadas.includes(c.pos.cfi) && !tingidas.includes(c.pos.cfi)) {
          tela_.annotations.highlight(c.pos.cfi, {}, () => {}, 'mg-hl', { fill: CORES_DESTAQUE[c.cor], 'fill-opacity': '0.3', 'mix-blend-mode': 'normal' });
          tingidas.push(c.pos.cfi);
        }
        tela_.annotations.underline(c.pos.cfi, {}, () => op.onConversa(c.id), 'mg-sub', { stroke: c.nova ? '#f5bd32' : '#7aa8ff', 'stroke-opacity': '.95', 'stroke-width': '2', 'stroke-dasharray': '2 3' });
        sublinhadas.push(c.pos.cfi);
      } catch { /* posição que este arquivo não tem */ }
    }
  }
  const naTela = pos => {
    if (!pos?.cfi || !trecho) return false;
    try { const cmp = new ePub.CFI(); return cmp.compare(pos.cfi, trecho[0]) >= 0 && cmp.compare(pos.cfi, trecho[1]) <= 0; } catch { return false; }
  };

  pintar();
  await tela_.display(atual?.cfi).catch(() => tela_.display());
  marcar(op.marcas);

  // o mapa de posições (percentual exato) é calculado uma vez e guardado no aparelho
  (async () => {
    const salvo = await Cofre.ler('mapas', op.livroId).catch(() => null);
    if (morto) return;
    if (salvo?.hash === op.hash) livroEp.locations.load(salvo.mapa);
    else {
      await livroEp.locations.generate(1200);
      if (morto) return;
      Cofre.gravar('mapas', op.livroId, { hash: op.hash, mapa: livroEp.locations.save() }).catch(() => {});
    }
    mapaPronto = true;
    tela_.reportLocation();
  })().catch(() => {});

  // girar o aparelho refaz as colunas; volta ao mesmo trecho
  let ajuste;
  const aoRedimensionar = () => { refazendo = true; clearTimeout(fimDoAjuste); clearTimeout(ajuste); ajuste = setTimeout(() => { if (!morto) redispor(); }, 350); };
  addEventListener('resize', aoRedimensionar);

  return {
    avancar: () => tela_.next(),
    voltar: () => tela_.prev(),
    ir: pos => tela_.display(pos.cfi),
    irPct: p => tela_.display(mapaPronto ? livroEp.locations.cfiFromPercentage(p) : livroEp.spine.get(Math.floor(p * (livroEp.spine.spineItems.length - 1))).href),
    sumario: async () => toc,
    irDestino: d => tela_.display(d).catch(() => tela_.display(soArquivo(d))),
    aparencia(novas) { refazendo = true; prefs = novas; pintar(); redispor(); },
    ajustar: redispor,
    marcas: marcar,
    conversas: sublinhar,
    naTela,
    limparSelecao: () => tela_.getContents().forEach(c => c.window.getSelection().removeAllRanges()),
    destruir() { morto = true; removeEventListener('resize', aoRedimensionar); clearTimeout(ajuste); clearTimeout(fimDoAjuste); livroEp.destroy(); },
  };
}

/* A seleção nativa do iPhone se perde no texto invisível do PDF (pega linhas erradas ou a página toda).
   Aqui o app mede cada palavra e faz a sua: segurar marca uma, arrastar estende. */
function medirPalavras(folha) {
  const pag = folha.getBoundingClientRect(), palavras = [];
  const faixa = document.createRange();
  for (const trecho of folha.querySelectorAll('.textLayer span:not(.markedContent)')) {
    const no = trecho.firstChild;
    if (no?.nodeType !== 3) continue;
    for (const m of no.data.matchAll(/\S+/g)) {
      faixa.setStart(no, m.index); faixa.setEnd(no, m.index + m[0].length);
      const r = faixa.getBoundingClientRect();
      if (!r.width) continue;
      const p = { t: m[0], x: (r.left - pag.left) / pag.width, y: (r.top - pag.top) / pag.height, w: r.width / pag.width, h: r.height / pag.height };
      const antes = palavras[palavras.length - 1];
      // palavra que o PDF quebrou em dois pedaços encostados volta a ser uma só
      if (antes && mesmaLinha(antes, p) && !/^\s/.test(no.data) && m.index === 0 && (p.x - antes.x - antes.w) * pag.width < r.height * .12) {
        antes.t += p.t; antes.w = p.x + p.w - antes.x;
      } else palavras.push(p);
    }
  }
  return palavras;
}
const mesmaLinha = (a, b) => Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > Math.min(a.h, b.h) / 2;
/* Um retângulo por linha, em frações da página: valem em qualquer zoom. */
function porLinha(palavras) {
  const linhas = [];
  for (const p of palavras) {
    const l = linhas[linhas.length - 1];
    if (l && mesmaLinha(l, p) && p.x >= l.x) { const y = Math.min(l.y, p.y); Object.assign(l, { w: p.x + p.w - l.x, h: Math.max(l.y + l.h, p.y + p.h) - y, y }); }
    else linhas.push({ x: p.x, y: p.y, w: p.w, h: p.h });
  }
  return linhas;
}

/* ================= PDF ================= */
async function MotorPdf(palco, buffer, op) {
  const pdfjs = await Bibliotecas.pdf();
  /* O PDF.js guarda na memória tudo o que já leu do arquivo. Em quadrinhos grandes,
     depois de RECICLAR bytes o documento é reaberto e essa memória volta. */
  const RECICLAR = 128 * 1048576;
  let bytesLidos = 0;
  const abrirDocumento = () => pdfjs.getDocument(Bibliotecas.opcoesPdf(pdfjs, buffer, n => bytesLidos += n));
  let tarefa = abrirDocumento();
  let doc = await tarefa.promise;
  const primeira = (await doc.getPage(1)).getViewport({ scale: 1 });
  let prefs = op.prefs, lista = op.marcas, morto = false;
  let pagina = Math.min(doc.numPages, Math.max(1, op.posInicial?.pagina || 1));
  let avisouImagem = false;

  palco.innerHTML = '<div class="lt-pdf" tabindex="0"><div class="lt-pdf-paginas"></div></div>';
  const caixa = palco.firstChild, pilha = caixa.firstChild;
  let selecao = null; // { f, a, b }: primeira e última palavra marcadas
  const folhas = [...Array(doc.numPages)].map((_, i) => {
    const el = document.createElement('div');
    el.className = 'lt-pag'; el.dataset.p = i + 1;
    el.setAttribute('aria-label', `Página ${i + 1}`);
    pilha.append(el);
    return { el, n: i + 1, w: primeira.width, h: primeira.height, estado: '', tarefa: null };
  });

  const escala = f => {
    const larg = Math.min(caixa.clientWidth - 16, 900), alt = caixa.clientHeight - 16;
    return (prefs.ajuste === 'tela' ? Math.min(larg / f.w, alt / f.h) : larg / f.w) * prefs.zoom;
  };
  const medir = f => { const s = escala(f); f.el.style.width = f.w * s + 'px'; f.el.style.height = f.h * s + 'px'; return s; };

  const destacar = f => {
    f.el.querySelector('.lt-marcas')?.remove();
    const minhas = lista.filter(m => m.tipo === 'destaque' && m.pos.pagina === f.n && m.pos.rects?.length);
    if (!minhas.length) return;
    const camada = document.createElement('div');
    camada.className = 'lt-marcas';
    camada.innerHTML = minhas.map(m => m.pos.rects.map(([x, y, w, h]) =>
      `<button data-marca="${m.id}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%;background:${CORES_DESTAQUE[m.cor]}" aria-label="Destaque"></button>`).join('')).join('');
    f.el.append(camada);
  };

  /* Balões na margem direita; conversas próximas viram um só. */
  let conversas = [];
  const balonar = f => {
    f.el.querySelector('.mg-margem')?.remove();
    f.el.querySelector('.mg-tinta')?.remove();
    const tintas = conversas.filter(x => x.pos.pagina === f.n && CORES_DESTAQUE[x.cor] && x.pos.rects?.length);
    if (tintas.length) {
      const tinta = document.createElement('div');
      tinta.className = 'mg-tinta';
      tinta.setAttribute('aria-hidden', 'true');
      tinta.innerHTML = tintas.map(c => c.pos.rects.map(([x, y, w, h]) =>
        `<i style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${h * 100}%;background:${CORES_DESTAQUE[c.cor]}"></i>`).join('')).join('');
      f.el.append(tinta);
    }
    const grupos = [];
    for (const c of conversas.filter(x => x.pos.pagina === f.n).sort((a, b) => (a.pos.rects?.[0]?.[1] || 0) - (b.pos.rects?.[0]?.[1] || 0))) {
      const y = c.pos.rects?.[0]?.[1] ?? 0, g = grupos[grupos.length - 1];
      if (g && y - g.y < .06) { g.n += c.n; g.ids++; g.nova ||= c.nova; } else grupos.push({ y, id: c.id, n: c.n, ids: 1, nova: c.nova, onde: c.onde });
    }
    if (!grupos.length) return;
    const camada = document.createElement('div');
    camada.className = 'mg-margem';
    camada.innerHTML = grupos.map(g => `<button class="${g.nova ? 'nova' : ''}" data-conv="${g.ids > 1 ? '' : g.id}" style="top:${Math.min(.95, g.y) * 100}%" aria-label="Discussão disponível, ${g.onde}, ${g.n} ${g.n === 1 ? 'mensagem' : 'mensagens'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H10l-5 4v-4H4z"/></svg>${g.n}</button>`).join('');
    f.el.append(camada);
  };

  async function renderizar(f) {
    if (f.estado || morto) return;
    f.estado = 'indo';
    try {
      const p = await doc.getPage(f.n);
      if (morto || f.estado !== 'indo') return;
      f.pdf = p;
      const base = p.getViewport({ scale: 1 });
      f.w = base.width; f.h = base.height;
      const s = medir(f), v = p.getViewport({ scale: s });
      // o iPhone derruba telas de desenho grandes demais
      const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5e6 / (v.width * v.height)));
      const cv = document.createElement('canvas');
      cv.width = Math.floor(v.width * dpr); cv.height = Math.floor(v.height * dpr);
      f.tarefa = p.render({ canvasContext: cv.getContext('2d'), viewport: v, transform: dpr === 1 ? null : [dpr, 0, 0, dpr, 0, 0] });
      await f.tarefa.promise;
      const conteudo = await p.getTextContent();
      if (morto || f.estado !== 'indo') return;
      f.el.innerHTML = ''; f.el.append(cv);
      if (conteudo.items.some(i => i.str?.trim())) {
        const texto = document.createElement('div');
        texto.className = 'textLayer';
        texto.style.setProperty('--scale-factor', s);
        f.el.append(texto);
        await new pdfjs.TextLayer({ textContentSource: conteudo, container: texto, viewport: v }).render();
      } else if (!avisouImagem) {
        avisouImagem = true;
        op.onAviso('Este PDF é uma imagem: não há texto para selecionar ou ler em voz alta. Você pode anotar por página.');
      }
      destacar(f);
      balonar(f);
      f.estado = 'pronta';
    } catch (e) {
      if (e?.name !== 'RenderingCancelledException' && !morto) f.el.innerHTML = '<p class="lt-falha">Não consegui mostrar esta página.</p>';
      if (f.estado === 'indo') f.estado = '';
    }
  }
  const soltar = f => { if (!f.estado) return; if (selecao?.f === f) largarSelecao(); f.tarefa?.cancel(); f.estado = ''; f.palavras = null;
    const cv = f.el.querySelector('canvas'); if (cv) cv.width = cv.height = 0; // o iPhone só devolve a memória assim
    f.el.innerHTML = ''; try { f.pdf?.cleanup(); } catch { /* ainda desenhando */ } };

  /* Só as páginas perto da tela são desenhadas; as distantes são liberadas. */
  const perto = () => {
    const de = caixa.scrollTop - caixa.clientHeight, ate = caixa.scrollTop + caixa.clientHeight * 2;
    for (const f of folhas) {
      const topo = f.el.offsetTop;
      topo + f.el.offsetHeight >= de && topo <= ate ? renderizar(f) : soltar(f);
    }
  };
  let reciclando = false;
  async function reciclar() {
    if (reciclando || morto || bytesLidos < RECICLAR || !(buffer instanceof Blob)) return;
    reciclando = true;
    try {
      const nova = abrirDocumento(), novoDoc = await nova.promise;
      while (!morto && folhas.some(f => f.estado === 'indo')) await new Promise(ok => setTimeout(ok, 100));
      if (morto) return void nova.destroy();
      const velha = tarefa;
      tarefa = nova; doc = novoDoc; bytesLidos = 0;
      folhas.forEach(f => f.pdf = null); // as já desenhadas continuam na tela
      velha.destroy();
    } catch (e) { console.warn('Não consegui reabrir o PDF', e); }
    finally { reciclando = false; }
  }
  const posicao = () => ({ pagina, pct: doc.numPages > 1 ? (pagina - 1) / (doc.numPages - 1) : 1, capitulo: '' });
  let quadro = 0;
  const aoRolar = () => {
    if (quadro) return;
    quadro = setTimeout(() => {
      quadro = 0;
      if (morto) return;
      const meio = caixa.scrollTop + caixa.clientHeight * .4;
      const noFim = caixa.scrollTop + caixa.clientHeight >= caixa.scrollHeight - 4;
      const n = noFim ? doc.numPages : folhas.findLast(f => f.el.offsetTop <= meio)?.n || 1;
      perto();
      reciclar();
      if (n !== pagina) { pagina = n; op.onPos(posicao(), n === doc.numPages); }
    }, 120);
  };

  const irPagina = n => {
    pagina = Math.min(doc.numPages, Math.max(1, Math.round(n) || 1));
    caixa.scrollTop = folhas[pagina - 1].el.offsetTop - 8;
    perto();
    reciclar();
    op.onPos(posicao(), pagina === doc.numPages);
  };

  const refazer = () => { folhas.forEach(f => { soltar(f); medir(f); }); irPagina(pagina); };
  const pintar = () => {
    palco.style.background = TEMAS_LEITURA[prefs.fundo][0];
    caixa.classList.toggle('invertido', !!prefs.inverter);
  };
  pintar();
  folhas.forEach(medir);
  irPagina(pagina);
  caixa.addEventListener('scroll', aoRolar, { passive: true });

  /* Muda o zoom mantendo no lugar o ponto (x, y) da tela. */
  function zoomPara(z, x, y) {
    z = +Math.min(ZOOM_PDF[1], Math.max(ZOOM_PDF[0], z)).toFixed(2);
    if (z === prefs.zoom) return;
    const area = caixa.getBoundingClientRect();
    x ??= area.left + area.width / 2; y ??= area.top + area.height / 2;
    const f = folhas.find(p => p.el.getBoundingClientRect().bottom >= y) || folhas[folhas.length - 1];
    const antes = f.el.getBoundingClientRect();
    const fx = (x - antes.left) / antes.width, fy = (y - antes.top) / antes.height;
    prefs = { ...prefs, zoom: z };
    folhas.forEach(p => { soltar(p); medir(p); });
    const depois = f.el.getBoundingClientRect();
    caixa.scrollLeft += depois.left + fx * depois.width - x;
    caixa.scrollTop += depois.top + fy * depois.height - y;
    perto();
    op.onZoom(z);
  }
  aoPincar(caixa, (fator, meio) => {
    const area = pilha.getBoundingClientRect();
    if (!pilha.style.transform) pilha.style.transformOrigin = `${meio.x - area.left}px ${meio.y - area.top}px`;
    pilha.style.transform = `scale(${Math.min(ZOOM_PDF[1] / prefs.zoom, Math.max(ZOOM_PDF[0] / prefs.zoom, fator))})`;
  }, (fator, meio) => {
    pilha.style.transform = '';
    if (Math.abs(fator - 1) > .05) zoomPara(prefs.zoom * fator, meio.x, meio.y);
  });

  const folhaEm = y => folhas.find(f => f.el.getBoundingClientRect().bottom >= y);
  /* A palavra sob o ponto; arrastando, a mais próxima. */
  function palavraEm(f, x, y, perto) {
    f.palavras ||= medirPalavras(f.el);
    const pag = f.el.getBoundingClientRect();
    let melhor = -1, menor = perto ? Infinity : 14;
    f.palavras.forEach((p, i) => {
      const dx = Math.max(pag.left + p.x * pag.width - x, 0, x - pag.left - (p.x + p.w) * pag.width);
      const dy = Math.max(pag.top + p.y * pag.height - y, 0, y - pag.top - (p.y + p.h) * pag.height);
      const d = dx + dy * 4;
      if (d < menor) { menor = d; melhor = i; }
    });
    return melhor;
  }
  const marcadas = () => selecao.f.palavras.slice(selecao.a, selecao.b + 1);
  function pintarSelecao() {
    const linhas = porLinha(marcadas()), de = linhas[0], ate = linhas[linhas.length - 1];
    let camada = selecao.f.el.querySelector('.lt-sel');
    if (!camada) {
      camada = document.createElement('div');
      camada.className = 'lt-sel';
      camada.innerHTML = '<b data-alca="a" aria-label="Início da seleção"></b><b data-alca="b" aria-label="Fim da seleção"></b>';
      selecao.f.el.append(camada);
    }
    // as alças não são recriadas: o dedo que arrasta uma delas continua preso a ela
    camada.querySelectorAll('i').forEach(x => x.remove());
    camada.insertAdjacentHTML('afterbegin', linhas.map(r => `<i style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%"></i>`).join(''));
    const [a, b] = camada.querySelectorAll('b');
    Object.assign(a.style, { left: de.x * 100 + '%', top: (de.y + de.h) * 100 + '%' });
    Object.assign(b.style, { left: (ate.x + ate.w) * 100 + '%', top: (ate.y + ate.h) * 100 + '%' });
  }
  function entregarSelecao() {
    if (!selecao) return;
    const linhas = porLinha(marcadas()), pag = selecao.f.el.getBoundingClientRect();
    const todas = selecao.f.palavras.map(p => p.t);
    op.onSelecao({ frase: Vocab.fraseEm(todas.join(' '), todas.slice(0, selecao.a).join(' ').length + (selecao.a ? 1 : 0)),
      pagina: selecao.f.n, texto: marcadas().map(p => p.t).join(' '), pct: posicao().pct,
      rects: linhas.slice(0, 60).map(r => [r.x, r.y, r.w, r.h].map(v => +v.toFixed(4))),
      embaixo: pag.top + (linhas[linhas.length - 1].y * pag.height) > innerHeight * .55 });
  }
  function largarSelecao() {
    if (!selecao) return;
    selecao.f.el.querySelector('.lt-sel')?.remove();
    selecao = null;
    op.onSelecao(null);
  }
  function comecar(f, i) { largarSelecao(); selecao = { f, a: i, b: i }; pintarSelecao(); }
  function estender(fixa, x, y) {
    const i = palavraEm(selecao.f, x, y, true);
    if (i < 0) return;
    const a = Math.min(fixa, i), b = Math.max(fixa, i);
    if (a === selecao.a && b === selecao.b) return;
    Object.assign(selecao, { a, b }); pintarSelecao();
  }

  let pressao = 0, inicio = null, fixa = null, marcando = false, semClique = false;
  const parar = () => { clearTimeout(pressao); pressao = 0; };
  const apertar = (x, y, alvo, imediato) => {
    semClique = false;
    if (alvo.closest('[data-conv]')) return;
    const alca = alvo.closest('[data-alca]');
    if (alca && selecao) { fixa = alca.dataset.alca === 'a' ? selecao.b : selecao.a; marcando = true; return; }
    const f = folhaEm(y);
    if (!f || f.estado !== 'pronta') return;
    inicio = { x, y, f };
    if (!imediato) pressao = setTimeout(() => {
      const i = palavraEm(f, x, y);
      if (i < 0) return;
      comecar(f, i); fixa = i; marcando = true;
    }, 420);
  };
  const soltarDedo = () => { parar(); inicio = null; if (marcando) { marcando = false; semClique = true; entregarSelecao(); } };

  caixa.addEventListener('touchstart', e => {
    if (e.touches.length > 1) { parar(); marcando = false; return; }
    const t = e.touches[0];
    apertar(t.clientX, t.clientY, e.target);
  }, { passive: true });
  caixa.addEventListener('touchmove', e => {
    const t = e.touches[0];
    // na alça o dedo fica abaixo da linha: mira um pouco acima
    if (marcando) { e.preventDefault(); estender(fixa, t.clientX, t.clientY - (e.target.closest('[data-alca]') ? 18 : 0)); }
    else if (inicio && Math.hypot(t.clientX - inicio.x, t.clientY - inicio.y) > 9) parar(); // está rolando
  }, { passive: false });
  caixa.addEventListener('touchend', soltarDedo);
  caixa.addEventListener('touchcancel', soltarDedo);
  caixa.addEventListener('contextmenu', e => e.preventDefault());

  // no computador, arrastar com o mouse marca direto
  const comMouse = e => e.pointerType === 'mouse' && e.button === 0;
  caixa.addEventListener('pointerdown', e => { if (comMouse(e)) apertar(e.clientX, e.clientY, e.target, true); });
  caixa.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !(e.buttons & 1)) return;
    if (marcando) return estender(fixa, e.clientX, e.clientY);
    if (!inicio || Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < 5) return;
    const i = palavraEm(inicio.f, inicio.x, inicio.y);
    if (i >= 0) { comecar(inicio.f, i); fixa = i; marcando = true; }
  });
  caixa.addEventListener('pointerup', e => { if (comMouse(e)) soltarDedo(); });

  // um toque desfaz a seleção; dois toques aproximam e voltam
  let toque = 0;
  caixa.addEventListener('click', e => {
    const balao = e.target.closest('[data-conv]');
    if (balao) return op.onConversa(balao.dataset.conv);
    if (semClique) return void (semClique = false);
    if (selecao) return largarSelecao();
    const m = e.target.closest('[data-marca]');
    if (m) return op.onAbrirMarca(m.dataset.marca);
    if (toque) { clearTimeout(toque); toque = 0; return zoomPara(prefs.zoom > 1.2 ? 1 : 2, e.clientX, e.clientY); }
    toque = setTimeout(() => { toque = 0; if (!morto) op.onToque(); }, 260);
  });

  let ajuste, largura = caixa.clientWidth;
  const aoRedimensionar = () => {
    clearTimeout(ajuste);
    ajuste = setTimeout(() => { if (!morto && (caixa.clientWidth !== largura || prefs.ajuste === 'tela')) { largura = caixa.clientWidth; refazer(); } }, 300);
  };
  addEventListener('resize', aoRedimensionar);

  return {
    paginas: doc.numPages,
    ajustar() { prefs.ajuste === 'tela' ? refazer() : perto(); },
    zoom: zoomPara,
    avancar: () => irPagina(pagina + 1),
    voltar: () => irPagina(pagina - 1),
    ir: pos => irPagina(pos.pagina),
    irPct: p => irPagina(1 + p * (doc.numPages - 1)),
    async sumario() {
      const saida = [];
      const achatar = (itens, nivel) => itens.forEach(i => { saida.push({ nome: i.title, nivel, destino: i.dest }); achatar(i.items || [], nivel + 1); });
      achatar(await doc.getOutline() || [], 0);
      return saida;
    },
    async irDestino(d) {
      try {
        const alvo = typeof d === 'string' ? await doc.getDestination(d) : d;
        irPagina(await doc.getPageIndex(alvo[0]) + 1);
      } catch { op.onAviso('Este item do sumário não leva a nenhuma página.'); }
    },
    aparencia(novas) {
      const redesenhar = novas.zoom !== prefs.zoom || novas.ajuste !== prefs.ajuste;
      prefs = novas; pintar();
      if (redesenhar) refazer();
    },
    marcas(novas) { lista = novas; folhas.filter(f => f.estado === 'pronta').forEach(destacar); },
    conversas(novas) { conversas = novas; folhas.filter(f => f.estado === 'pronta').forEach(balonar); },
    naTela: pos => pos?.pagina === pagina,
    limparSelecao: largarSelecao,
    destruir() {
      morto = true;
      folhas.forEach(soltar);
      clearTimeout(quadro); clearTimeout(ajuste); parar(); clearTimeout(toque);
      removeEventListener('resize', aoRedimensionar);
      tarefa.destroy();
    },
  };
}
