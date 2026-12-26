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
    if (texto) op.onSelecao({ cfi, texto, pct: atual?.pct || 0, capitulo: atual?.capitulo || '' });
  });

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
    op.onPos(atual, fim);
  });

  const marcar = lista => {
    desenhadas.forEach(cfi => tela_.annotations.remove(cfi, 'highlight'));
    desenhadas = [];
    for (const m of lista.filter(x => x.tipo === 'destaque' && x.pos.cfi)) {
      tela_.annotations.highlight(m.pos.cfi, {}, () => op.onAbrirMarca(m.id), 'lt-hl', { fill: CORES_DESTAQUE[m.cor], 'fill-opacity': '0.38', 'mix-blend-mode': 'normal' });
      desenhadas.push(m.pos.cfi);
    }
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
    limparSelecao: () => tela_.getContents().forEach(c => c.window.getSelection().removeAllRanges()),
    destruir() { morto = true; removeEventListener('resize', aoRedimensionar); clearTimeout(ajuste); clearTimeout(fimDoAjuste); livroEp.destroy(); },
  };
}

/* ================= PDF ================= */
async function MotorPdf(palco, buffer, op) {
  const pdfjs = await Bibliotecas.pdf();
  const tarefa = pdfjs.getDocument(Bibliotecas.opcoesPdf(buffer));
  const doc = await tarefa.promise;
  const primeira = (await doc.getPage(1)).getViewport({ scale: 1 });
  let prefs = op.prefs, lista = op.marcas, morto = false;
  let pagina = Math.min(doc.numPages, Math.max(1, op.posInicial?.pagina || 1));
  let avisouImagem = false;

  palco.innerHTML = '<div class="lt-pdf" tabindex="0"><div class="lt-pdf-paginas"></div></div>';
  const caixa = palco.firstChild, pilha = caixa.firstChild;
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

  async function renderizar(f) {
    if (f.estado || morto) return;
    f.estado = 'indo';
    try {
      const p = await doc.getPage(f.n);
      if (morto || f.estado !== 'indo') return;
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
      f.estado = 'pronta';
    } catch (e) {
      if (e?.name !== 'RenderingCancelledException' && !morto) f.el.innerHTML = '<p class="lt-falha">Não consegui mostrar esta página.</p>';
      if (f.estado === 'indo') f.estado = '';
    }
  }
  const soltar = f => { if (!f.estado) return; f.tarefa?.cancel(); f.estado = ''; f.el.innerHTML = ''; };

  /* Só as páginas perto da tela são desenhadas; as distantes são liberadas. */
  const perto = () => {
    const de = caixa.scrollTop - caixa.clientHeight, ate = caixa.scrollTop + caixa.clientHeight * 2;
    for (const f of folhas) {
      const topo = f.el.offsetTop;
      topo + f.el.offsetHeight >= de && topo <= ate ? renderizar(f) : soltar(f);
    }
  };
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
      if (n !== pagina) { pagina = n; op.onPos(posicao(), n === doc.numPages); }
    }, 120);
  };

  const irPagina = n => {
    pagina = Math.min(doc.numPages, Math.max(1, Math.round(n) || 1));
    caixa.scrollTop = folhas[pagina - 1].el.offsetTop - 8;
    perto();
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

  // um toque mostra ou esconde as barras; dois toques aproximam e voltam
  let toque = 0;
  caixa.addEventListener('click', e => {
    const m = e.target.closest('[data-marca]');
    if (m) return op.onAbrirMarca(m.dataset.marca);
    if (!getSelection().isCollapsed) return;
    if (toque) { clearTimeout(toque); toque = 0; return zoomPara(prefs.zoom > 1.2 ? 1 : 2, e.clientX, e.clientY); }
    toque = setTimeout(() => { toque = 0; if (!morto) op.onToque(); }, 260);
  });

  let espera;
  const aoSelecionar = () => {
    clearTimeout(espera);
    espera = setTimeout(() => {
      const sel = getSelection();
      if (sel.isCollapsed) return op.onSelecao(null);
      const faixa = sel.getRangeAt(0);
      const f = folhas.find(x => x.el.contains(faixa.startContainer));
      const texto = sel.toString().trim();
      if (!f || !texto) return;
      const caixaPag = f.el.getBoundingClientRect();
      const rects = [...faixa.getClientRects()]
        .filter(r => r.width > 1 && r.bottom <= caixaPag.bottom + 2 && r.top >= caixaPag.top - 2)
        .map(r => [(r.left - caixaPag.left) / caixaPag.width, (r.top - caixaPag.top) / caixaPag.height, r.width / caixaPag.width, r.height / caixaPag.height].map(v => +v.toFixed(4)));
      op.onSelecao({ pagina: f.n, rects: rects.slice(0, 60), texto, pct: posicao().pct });
    }, 350);
  };
  document.addEventListener('selectionchange', aoSelecionar);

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
    limparSelecao: () => getSelection().removeAllRanges(),
    destruir() {
      morto = true;
      folhas.forEach(soltar);
      clearTimeout(quadro); clearTimeout(ajuste); clearTimeout(espera);
      document.removeEventListener('selectionchange', aoSelecionar);
      removeEventListener('resize', aoRedimensionar);
      tarefa.destroy();
    },
  };
}
