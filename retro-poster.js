// O pôster da retrospectiva, desenhado aqui mesmo: nada é enviado a lugar nenhum.
const FORMATOS_POSTER = { vertical: { nome: 'Vertical', h: 1920 }, retrato: { nome: 'Retrato', h: 1350 } };
const CORES_POSTER = { nuvens: ['#2a3f8f', '#6b3fc4'], destaque: '#f5bd32', claro: '#ffe29a', caixa: '#0b1230', borda: '#e7c77b55' };
/* cada modelo é uma das artes; u é o trecho dela que fica no meio */
const MODELOS_POSTER = Object.fromEntries([['viagem', 'Viagem', .5, 'viagem/poster-0.jpg'], ['mundo', 'Mundo azul', .5, 'viagem/poster-9.jpg'], ['ceu', 'Céu profundo', .5, 'viagem/poster-14.jpg'], ['sistema', 'Sistema', .5], ['abertura', 'Abertura', .58], ['aneis', 'Anéis', .66], ['nebulosa', 'Nebulosa', .5], ['asteroides', 'Asteroides', .5]]
  .map(([v, nome, u, imagem]) => [v, { ...CORES_POSTER, nome, u, imagem }]));
const METRICAS_POSTER = [['horas', 'Horas de leitura'], ['paginas', 'Páginas'], ['livros', 'Livros concluídos'], ['dias', 'Dias de leitura'],
  ['ofensiva', 'Maior ofensiva'], ['genero', 'Gênero'], ['capas', 'Capas dos livros']];
const CHAVE_POSTER = ano => `leituras-retro-poster-${ano}`;

const lerPoster = () => {
  let g = {};
  try { g = JSON.parse(localStorage.getItem(CHAVE_POSTER(retro.ano))) || {}; } catch { /* escolha padrão */ }
  const o = { formato: 'vertical', modelo: 'viagem', nome: true, livro: '', titulo: '', ocultas: [], ...g };
  if (!MODELOS_POSTER[o.modelo]) o.modelo = 'viagem';
  return o;
};
const guardarPoster = muda => localStorage.setItem(CHAVE_POSTER(retro.ano), JSON.stringify({ ...lerPoster(), ...muda }));
const tituloEscolhido = r => { const e = lerPoster().titulo; return e === 'nenhum' ? r.titulos[0] : r.titulos.find(t => t.id === e) || r.titulos[0]; };

/* Exatamente o que vai para a imagem. */
function conteudoPoster(r, o) {
  const fora = new Set(o.ocultas);
  // sem escolha própria, vale o livro do ano revelado na apresentação
  const doAno = livroDoAno(r);
  const destaque = o.livro === 'nenhum' ? null : r.lidos.find(x => x.livro.id === (o.livro || doAno?.livro.id)) || r.destaque;
  const numeros = [
    !fora.has('horas') && r.segundos > 0 && [r.segundos >= 3600 ? `${numero(Math.floor(r.segundos / 3600))} h` : `${Math.floor(r.segundos / 60)} min`, 'de leitura'],
    !fora.has('paginas') && r.paginas > 0 && [numero(r.paginas), plural2(r.paginas, 'página', 'páginas')],
    !fora.has('livros') && r.concluidos.length > 0 && [numero(r.concluidos.length), plural2(r.concluidos.length, 'livro concluído', 'livros concluídos')],
    !fora.has('dias') && r.dias > 0 && [numero(r.dias), plural2(r.dias, 'dia de leitura', 'dias de leitura')],
  ].filter(Boolean);
  const linhas = [
    !fora.has('ofensiva') && r.sequencia?.dias > 1 && `${r.sequencia.dias} dias de ofensiva`,
    !fora.has('genero') && r.generosDestaque.length === 1 && r.comGenero >= 2 && `Gênero: ${r.generosDestaque[0].nome}`,
  ].filter(Boolean);
  const capas = fora.has('capas') ? [] : [...new Set([...r.concluidos, ...r.lidos.map(x => x.livro)])].filter(l => l !== destaque?.livro);
  return { ano: r.ano, parcial: r.parcial, nome: o.nome ? nomePublico() : '', titulo: o.titulo === 'nenhum' ? '' : tituloEscolhido(r)?.nome || '',
    destaque, numeros, linhas, capas };
}

const capasCarregadas = new Map();
const capaPoster = l => {
  if (!capasCarregadas.has(l.capa)) capasCarregadas.set(l.capa, carregar(l.capa));
  return capasCarregadas.get(l.capa);
};

/* Pincel do pôster: texto que quebra em linhas, capas sem esticar e a arte do fundo com o escurecimento. */
function riscador(cv, W, H) {
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const letra = (tam, serifa, italico) => { g.font = serifa === 'livro' ? `400 ${tam}px Lora, Georgia, serif`
    : `${italico ? 'italic ' : ''}${serifa ? 800 : 700} ${tam}px ${serifa ? "'Cormorant Garamond', Georgia, serif" : 'Manrope, system-ui, sans-serif'}`; };
  const quebrar = (t, larg, max) => {
    const linhas = [];
    for (const paragrafo of String(t).split('\n')) {
      let linha = '';
      for (let palavra of paragrafo.split(/\s+/).filter(Boolean)) {
        while (g.measureText(palavra).width > larg) { let n = palavra.length; while (n > 1 && g.measureText(palavra.slice(0, n)).width > larg) n--; if (linha) { linhas.push(linha); linha = ''; } linhas.push(palavra.slice(0, n)); palavra = palavra.slice(n); }
        const teste = linha ? linha + ' ' + palavra : palavra;
        if (g.measureText(teste).width <= larg) linha = teste; else { linhas.push(linha); linha = palavra; }
      }
      if (linha) linhas.push(linha);
    }
    if (linhas.length <= max) return linhas;
    return [...linhas.slice(0, max - 1), linhas[max - 1].replace(/.{1,2}$/, '') + '…'];
  };
  /* escreve centralizado (ou à esquerda), quebrando em linhas; devolve onde terminou */
  const texto = (t, x, y, { tam, cor = '#f5f1e8', serifa, italico, larg = 920, max = 1, alinhar = 'center', passo = 1.22, espaco = 0, sombra = true }) => {
    letra(tam, serifa, italico);
    g.save();
    g.fillStyle = cor; g.textAlign = alinhar; g.letterSpacing = espaco + 'px';
    if (sombra) { g.shadowColor = '#000c'; g.shadowBlur = 18; g.shadowOffsetY = 2; }
    const linhas = quebrar(t, larg, max);
    linhas.forEach((l, i) => g.fillText(l, x, y + i * tam * passo));
    g.restore();
    return y + (linhas.length - 1) * tam * passo;
  };
  const linha = (x1, y1, x2, y2, cor = '#e7c77b66') => { g.strokeStyle = cor; g.lineWidth = 2; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const capa = (l, img, x, y, w) => {
    const h = w * 1.5, r = Math.max(6, w * .03);
    g.save(); g.shadowColor = '#000d'; g.shadowBlur = w * .14; g.shadowOffsetY = w * .06;
    g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = CORES_POSTER.caixa; g.fill(); g.restore();
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
    if (img) { const e = Math.max(w / img.width, h / img.height); g.drawImage(img, x + (w - img.width * e) / 2, y + (h - img.height * e) / 2, img.width * e, img.height * e); }
    else { // capa que não veio: uma lombada com o título
      const grad = g.createLinearGradient(x, y, x + w, y + h); grad.addColorStop(0, CORES_POSTER.nuvens[0]); grad.addColorStop(1, '#131b3c');
      g.fillStyle = grad; g.fillRect(x, y, w, h);
      texto(l.titulo, x + w / 2, y + h * .4, { tam: Math.max(14, w / 10), serifa: true, larg: w * .84, max: 4, sombra: false });
    }
    g.fillStyle = '#0000003d'; g.fillRect(x, y, Math.max(3, w * .025), h); // o vinco da lombada
    g.restore();
  };
  /* a arte cobre tudo; as faixas [altura, opacidade] escurecem só onde há texto */
  const fundo = async (modelo, faixas) => {
    const { imagem, u } = MODELOS_POSTER[modelo];
    if (!imagem) await Viagem.retrato(g, W, H, modelo, u);
    else { // cenário da viagem, cobrindo a folha toda
      const img = await carregar(imagem);
      g.fillStyle = '#04060f'; g.fillRect(0, 0, W, H);
      if (img) { const e = Math.max(W / img.width, H / img.height); g.drawImage(img, (W - img.width * e) / 2, (H - img.height * e) / 2, img.width * e, img.height * e); }
    }
    const d = g.createLinearGradient(0, 0, 0, H);
    faixas.forEach(([p, a]) => d.addColorStop(p, `rgba(3,5,16,${a})`));
    g.fillStyle = d; g.fillRect(0, 0, W, H);
  };
  return { g, letra, quebrar, texto, linha, capa, fundo };
}
const fontesDoPoster = () => Promise.all(['700 40px "Cormorant Garamond"', '700 40px Manrope', 'italic 600 40px "Cormorant Garamond"'].map(f => document.fonts.load(f).catch(() => {})));

/* Desenha e devolve o que precisou ficar de fora para o texto não encolher. */
async function pintarPoster(cv, c, formato, modelo) {
  const W = 1080, H = FORMATOS_POSTER[formato].h, alto = formato === 'vertical', fora = [];
  await fontesDoPoster();
  const capasAlem = alto ? c.capas.slice(0, 6) : [];
  const imagens = new Map(await Promise.all([c.destaque?.livro, ...capasAlem].filter(Boolean).map(async l => [l, await capaPoster(l)])));
  const { texto, linha, capa, fundo, letra, quebrar } = riscador(cv, W, H);
  const { claro, destaque } = CORES_POSTER, apagado = '#c3cbe0';
  await fundo(modelo, alto ? [[0, .78], [.2, .3], [.36, 0], [.52, .2], [.66, .82], [1, .95]] : [[0, .8], [.3, .28], [.55, .5], [.72, .86], [1, .95]]);

  // topo: o ano é o que se lê primeiro
  texto('RETROSPECTIVA DE LEITURA', W / 2, alto ? 120 : 84, { tam: 28, cor: claro, espaco: 9 });
  texto(c.ano, W / 2, alto ? 345 : 252, { tam: alto ? 250 : 182, serifa: true, cor: destaque });
  let y = alto ? 425 : 316;
  if (c.nome) { texto(c.nome, W / 2, y, { tam: alto ? 50 : 42, serifa: true }); y += alto ? 50 : 42; }
  const abaixo = [c.titulo, c.parcial ? 'prévia do ano' : ''].filter(Boolean).join('  ·  ');
  if (abaixo) texto(abaixo, W / 2, y, { tam: 30, cor: claro });

  // meio: a capa do livro de destaque
  if (c.destaque) {
    const l = c.destaque.livro, img = imagens.get(l), tem = `${tempo(c.destaque.segundos)} de leitura`;
    if (alto) {
      capa(l, img, 370, 540, 340);
      texto('LIVRO DE DESTAQUE', W / 2, 1122, { tam: 24, cor: destaque, espaco: 6 });
      const fim = texto(l.titulo, W / 2, 1184, { tam: 50, serifa: true, larg: 900, max: 2, passo: 1.16 });
      texto([l.autor, tem].filter(Boolean).join('  ·  '), W / 2, fim + 50, { tam: 30, cor: apagado, larg: 900 });
    } else {
      capa(l, img, 100, 450, 260);
      texto('LIVRO DE DESTAQUE', 420, 540, { tam: 23, cor: destaque, alinhar: 'left', espaco: 4 });
      const fim = texto(l.titulo, 420, 610, { tam: 48, serifa: true, larg: 560, max: 3, alinhar: 'left', passo: 1.16 });
      if (l.autor) texto(l.autor, 420, fim + 56, { tam: 30, cor: apagado, larg: 560, alinhar: 'left' });
      texto(tem, 420, fim + (l.autor ? 104 : 58), { tam: 32, cor: claro, larg: 560, alinhar: 'left' });
    }
  }

  // os números, separados por fios e sem caixas
  const n = c.numeros.length;
  if (n) {
    const porLinha = c.destaque ? n : Math.min(2, n), fileiras = Math.ceil(n / porLinha);
    const topo = c.destaque ? (alto ? 1366 : 916) : (alto ? 900 : 620), h = c.destaque ? (alto ? 190 : 168) : 230, larg = 940 / porLinha;
    linha(70, topo, 1010, topo);
    linha(70, topo + h * fileiras, 1010, topo + h * fileiras);
    c.numeros.forEach(([valor, nome], i) => {
      const na = Math.min(porLinha, n - Math.floor(i / porLinha) * porLinha), l2 = 940 / na, x = 70 + l2 * (i % porLinha), y2 = topo + h * Math.floor(i / porLinha);
      if (i % porLinha) linha(x, y2 + 30, x, y2 + h - 30, '#ffffff33');
      let tam = c.destaque ? 74 : 108;
      letra(tam, true);
      while (tam > 40 && riscador.medida(cv, valor) > l2 - 30) letra(tam -= 4, true);
      texto(valor, x + l2 / 2, y2 + h * .52, { tam, serifa: true, cor: claro, larg: l2 - 20 });
      texto(nome, x + l2 / 2, y2 + h * .8, { tam: 25, cor: apagado, larg: l2 - 16 });
    });
  }

  const resumo = c.linhas.join('  ·  ');
  if (resumo) texto(resumo, W / 2, alto ? 1630 : 1160, { tam: 32, larg: 940 });
  if (capasAlem.length) {
    const w = 92, vao = 18, cabem = capasAlem.length, x0 = (W - cabem * w - (cabem - 1) * vao) / 2;
    capasAlem.forEach((l, i) => capa(l, imagens.get(l), x0 + i * (w + vao), 1668, w));
  } else if (!alto && c.capas.length) fora.push('capas');

  texto('Minhas Leituras', W / 2, H - 56, { tam: 34, serifa: true, cor: claro });
  return fora;
}
riscador.medida = (cv, t) => cv.getContext('2d').measureText(String(t)).width;

/* ---------- prévia e personalização ---------- */
/* ---------- imagens de uma cena só (1080 x 1920) ---------- */
const NOME_DA_CENA = { ofensiva: 'Minha maior ofensiva', generos: 'Meus gêneros', top5: 'Meu top de livros', livro: 'Meu livro do ano', memoria: 'Uma lembrança', galeria: 'Histórias que terminei', constelacao: 'Minha constelação' };
const ARTE_DA_CENA = { ofensiva: 'aneis', generos: 'asteroides', top5: 'asteroides', livro: 'viagem', memoria: 'nebulosa', galeria: 'nebulosa', constelacao: 'ceu' };

async function pintarCena(cv, tipo) {
  const r = retro.r, W = 1080, H = 1920;
  await fontesDoPoster();
  const { g, letra, quebrar, texto, linha, capa: desenharCapa, fundo } = riscador(cv, W, H);
  const { claro, destaque } = CORES_POSTER;
  const capa = async (l, x, y, w) => desenharCapa(l, await capaPoster(l), x, y, w);
  await fundo(ARTE_DA_CENA[tipo], [[0, .82], [.2, .45], [.5, .42], [.8, .72], [1, .92]]);
  texto(tipo === 'constelacao' ? 'CONSTELAÇÃO LITERÁRIA' : `RETROSPECTIVA ${r.ano}`, 540, 130, { tam: 28, cor: claro, espaco: 9 });
  const titulo = t => texto(t, 540, 250, { tam: 72, serifa: true, max: 2 });

  if (tipo === 'ofensiva') {
    titulo('Minha maior ofensiva');
    texto(r.sequencia.dias, 540, 900, { tam: 360, serifa: true, cor: claro });
    texto('dias seguidos lendo', 540, 1010, { tam: 52, serifa: true });
    // a fila de dias, na mesma inclinação dos anéis
    const n = Math.min(30, r.sequencia.dias), ponto = i => { const p = n === 1 ? .5 : i / (n - 1); return [120 + 840 * p, 1300 - 170 * p]; };
    linha(...ponto(0), ...ponto(n - 1), '#e7c77b99');
    g.save(); g.shadowColor = destaque; g.shadowBlur = 24; g.fillStyle = claro;
    for (let i = 0; i < n; i++) { g.beginPath(); g.arc(...ponto(i), 10, 0, 7); g.fill(); }
    g.restore();
    texto(`De ${dataCurta(r.sequencia.de)} a ${dataCurta(r.sequencia.ate)}`, 540, 1440, { tam: 38, cor: '#c3cbe0' });
  } else if (tipo === 'generos') {
    titulo('Meus mundos deste ano');
    const [um, ...resto] = r.generos, livros = r.concluidos.filter(l => l.genero === um.nome).slice(0, 3);
    for (const [i, l] of livros.entries()) await capa(l, 540 - livros.length * 135 + i * 270 + 10, 430, 250);
    texto(um.nome, 540, 990, { tam: 108, serifa: true, cor: destaque, max: 2 });
    texto(`${um.quantos} ${plural2(um.quantos, 'livro concluído', 'livros concluídos')}`, 540, 1140, { tam: 38, cor: '#c3cbe0' });
    resto.slice(0, 4).forEach((x, i) => {
      const y = 1300 + i * 110;
      linha(140, y - 70, 940, y - 70);
      texto(`${i + 2}. ${x.nome}`, 140, y, { tam: 44, serifa: true, alinhar: 'left', larg: 660 });
      texto(`${x.quantos}`, 940, y, { tam: 40, cor: claro, alinhar: 'right' });
    });
  } else if (tipo === 'top5') {
    titulo(`Meu top ${r.top.length}`);
    for (const [i, x] of r.top.entries()) {
      const y = 340 + i * 272;
      if (i) linha(90, y - 9, 990, y - 9);
      texto(i + 1, 140, y + 150, { tam: i ? 76 : 100, serifa: true, cor: destaque });
      await capa(x.livro, 220, y + 22, 144);
      const fim = texto(x.livro.titulo, 410, y + 100, { tam: 44, serifa: true, alinhar: 'left', larg: 580, max: 2 });
      texto(`${tempo(x.segundos)} de leitura`, 410, fim + 64, { tam: 30, cor: claro, alinhar: 'left' });
    }
    texto('Os livros que mais receberam meu tempo', 540, 1735, { tam: 30, cor: '#c3cbe0' });
  } else if (tipo === 'livro') {
    const e = livroDoAno(r), l = e.livro;
    titulo(e.porNota ? 'Meu livro do ano' : 'O livro que mais recebeu meu tempo');
    await capa(l, 250, 470, 580);
    let y = texto(l.titulo, 540, 1460, { tam: 68, serifa: true, max: 3 });
    if (l.autor) y = texto(l.autor, 540, y + 66, { tam: 40, cor: '#c3cbe0' });
    if (e.porNota) texto('★'.repeat(l.nota), 540, y + 90, { tam: 50, cor: destaque, espaco: 10 });
  } else if (tipo === 'memoria') {
    const x = memoriaEscolhida(), l = livro(x.livro);
    // uma página de livro, do tamanho da frase: a letra diminui até caber inteira
    const frase = x.tipo === 'citacao' ? `“${x.texto}”` : x.texto, rodape = l ? [l.titulo, [l.autor || x.autor, x.pagina ? `página ${x.pagina}` : ''].filter(Boolean).join(', ')] : [];
    let tam = x.texto.length < 90 ? 66 : x.texto.length < 260 ? 52 : 42, linhas;
    for (;;) { letra(tam, 'livro'); linhas = quebrar(frase, 720, 999).length; if ((linhas - 1) * tam * 1.5 <= 1040 || tam <= 18) break; tam -= 2; }
    const alto = (linhas - 1) * tam * 1.5, max = 999;
    const hp = alto + tam + 470, y = 200 + Math.max(0, (1540 - hp) / 2);
    g.save(); g.shadowColor = '#000d'; g.shadowBlur = 60; g.shadowOffsetY = 30;
    const papel = g.createLinearGradient(90, y, 990, y + hp);
    papel.addColorStop(0, '#fbf5e6'); papel.addColorStop(1, '#e8dcbf');
    g.fillStyle = papel; g.beginPath(); g.roundRect(90, y, 900, hp, [10, 26, 26, 10]); g.fill(); g.restore();
    const vinco = g.createLinearGradient(90, 0, 190, 0); vinco.addColorStop(0, '#0000003d'); vinco.addColorStop(1, '#0000');
    g.fillStyle = vinco; g.fillRect(90, y, 100, hp);
    texto({ citacao: 'FRASE QUE GUARDEI', anotacao: 'ANOTAÇÃO MINHA', reflexao: 'REFLEXÃO MINHA' }[x.tipo], 180, y + 100, { tam: 24, cor: '#8a7648', alinhar: 'left', espaco: 6, sombra: false });
    linha(180, y + 132, 900, y + 132, '#8a764866');
    const fim = texto(frase, 180, y + 160 + tam, { tam, serifa: 'livro', cor: '#2b2430', larg: 720, max, passo: 1.5, alinhar: 'left', sombra: false });
    linha(180, fim + 80, 900, fim + 80, '#8a764866');
    if (rodape[0]) {
      const f2 = texto(rodape[0], 180, fim + 140, { tam: 36, serifa: true, cor: '#2b2430', alinhar: 'left', larg: 720, max: 2, sombra: false });
      if (rodape[1]) texto(rodape[1], 180, f2 + 52, { tam: 28, cor: '#6a5f70', alinhar: 'left', larg: 720, sombra: false });
    }
  } else if (tipo === 'galeria') {
    titulo(`${r.concluidos.length} ${plural2(r.concluidos.length, 'história terminada', 'histórias terminadas')}`);
    const total = r.concluidos.length, col = total <= 4 ? 2 : total <= 9 ? 3 : total <= 16 ? 4 : 5, lista = r.concluidos.slice(0, col * col);
    const w = Math.min((900 - (col - 1) * 28) / col, (1300 - (col - 1) * 28) / Math.ceil(lista.length / col) / 1.5), linhas = Math.ceil(lista.length / col);
    const topo = 410 + (1300 - linhas * w * 1.5 - (linhas - 1) * 28) / 2;
    for (const [i, l] of lista.entries()) {
      const naLinha = Math.min(col, lista.length - Math.floor(i / col) * col);
      await capa(l, 540 - (naLinha * w + (naLinha - 1) * 28) / 2 + (i % col) * (w + 28), topo + Math.floor(i / col) * (w * 1.5 + 28), w);
    }
    if (total > lista.length) texto(`e mais ${total - lista.length}`, 540, 1780, { tam: 34, cor: claro });
  } else if (tipo === 'constelacao') {
    const ceu = Constelacao.montar(dados.sessoes, r.ano);
    titulo(ceu.nome);
    texto(String(r.ano), 540, 345, { tam: 48, serifa: true, cor: destaque, espaco: 14 });
    Constelacao.pintar(g, ceu, 540, 950, 990);
    // moldura fina de pôster
    g.save(); g.strokeStyle = '#e7c77b55'; g.lineWidth = 2; g.strokeRect(22, 22, W - 44, H - 44); g.strokeRect(34, 34, W - 68, H - 68); g.restore();
    texto(diasNoCeu(ceu.estrelas.length), 540, 1610, { tam: 58, serifa: true, cor: claro });
    texto(ceu.porque, 540, 1680, { tam: 30, cor: '#c3cbe0', larg: 860, max: 2 });
  }
  const nome = lerPoster().nome ? nomePublico() : '';
  if (nome) texto(nome, 540, H - 112, { tam: 36, serifa: true });
  texto('Minhas Leituras', 540, H - 52, { tam: 28, serifa: true, cor: claro });
}

function htmlDoPoster() {
  if (retro.poster !== 'resumo') return `<section class="retro-tela retro-editor">
    <p class="rotulo">${NOME_DA_CENA[retro.poster]}</p>
    <canvas id="retro-canvas" role="img" aria-label="Prévia da imagem"></canvas>
    <p class="retro-aviso" id="retro-aviso" role="status"></p>
    <button class="dourado" data-retro="salvar" disabled>Salvar imagem</button>
    <button class="retro-botao" data-retro="compartilhar" disabled>Compartilhar</button>
    <p class="retro-nota">${retro.poster === 'memoria' ? 'O texto acima vai dentro da imagem. ' : ''}Criada no seu aparelho. Nada é publicado sem você pedir.</p>
    <button class="retro-ligacao" data-retro="sair-poster">Voltar à retrospectiva</button>
  </section>`;
  const r = retro.r, o = lerPoster(), nome = nomePublico();
  const escolha = (campo, rotulo, opcoes) => `<fieldset><legend>${rotulo}</legend><div class="retro-opcoes">${opcoes.map(([v, t]) =>
    `<label><input type="radio" name="p-${campo}" data-poster="${campo}" value="${v}" ${o[campo] === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
  const lista = (campo, rotulo, opcoes, atual) => `<label class="retro-campo">${rotulo}<select data-poster="${campo}">${opcoes.map(([v, t]) =>
    `<option value="${esc(v)}" ${v === atual ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  return `<section class="retro-tela retro-editor">
    <p class="rotulo">Seu pôster de ${retro.ano}</p>
    <canvas id="retro-canvas" role="img" aria-label="Prévia do pôster"></canvas>
    <p class="retro-aviso" id="retro-aviso" role="status"></p>
    <button class="dourado" data-retro="salvar" disabled>Salvar imagem</button>
    <button class="retro-botao" data-retro="compartilhar" disabled>Compartilhar</button>
    ${escolha('modelo', 'Fundo', Object.entries(MODELOS_POSTER).map(([v, x]) => [v, x.nome]))}
    ${escolha('formato', 'Formato', Object.entries(FORMATOS_POSTER).map(([v, x]) => [v, x.nome]))}
    ${r.lidos.length ? lista('livro', 'Livro de destaque', [...r.lidos.slice(0, 40).map(x => [x.livro.id, x.livro.titulo]), ['nenhum', 'Não mostrar']], o.livro || r.destaque.livro.id) : ''}
    ${r.titulos.length ? lista('titulo', 'Título de leitor', [...r.titulos.map(t => [t.id, t.nome]), ['nenhum', 'Não mostrar']], o.titulo || r.titulos[0].id) : ''}
    <fieldset><legend>O que aparece</legend><div class="retro-marcas">
      ${nome ? `<label><input type="checkbox" data-poster="nome" ${o.nome ? 'checked' : ''}> Meu nome (${esc(nome)})</label>` : ''}
      ${METRICAS_POSTER.map(([v, t]) => `<label><input type="checkbox" data-poster="metrica" value="${v}" ${o.ocultas.includes(v) ? '' : 'checked'}> ${t}</label>`).join('')}</div></fieldset>
    <p class="retro-nota">A imagem é criada no seu aparelho. Nada é publicado sem você pedir.</p>
    <button class="retro-ligacao" data-retro="sair-poster">Voltar à retrospectiva</button>
  </section>`;
}

let arquivoPoster = null, vezPoster = 0;
async function desenharPoster() {
  const vez = ++vezPoster, o = lerPoster(), previa = document.getElementById('retro-canvas');
  const botoes = () => [...document.querySelectorAll('#retro [data-retro=salvar], #retro [data-retro=compartilhar]')];
  arquivoPoster = null;
  botoes().forEach(b => { b.disabled = true; });
  const cv = document.createElement('canvas'), aviso = () => document.getElementById('retro-aviso');
  try {
    const tipo = retro.poster;
    const fora = tipo === 'resumo' ? await pintarPoster(cv, conteudoPoster(retro.r, o), o.formato, o.modelo) : (await pintarCena(cv, tipo), []);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    if (vez !== vezPoster || !previa.isConnected) return;
    previa.width = cv.width; previa.height = cv.height;
    previa.getContext('2d').drawImage(cv, 0, 0);
    arquivoPoster = new File([blob], `retrospectiva-${retro.ano}${tipo === 'resumo' ? '' : '-' + tipo}.png`, { type: 'image/png' });
    aviso().textContent = fora.length ? `Ficaram de fora, para o texto não encolher: ${listar(fora)}. Desmarque algo para abrir espaço.` : '';
    botoes().forEach(b => { b.disabled = false; });
  } catch {
    if (vez === vezPoster && aviso()) aviso().textContent = 'Não consegui criar a imagem agora. Tente de novo.';
  }
}

function baixar(arquivo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(arquivo); a.download = arquivo.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const podeCompartilhar = () => !!arquivoPoster && !!navigator.canShare?.({ files: [arquivoPoster] });
const avisarPoster = t => { const a = document.getElementById('retro-aviso'); if (a) a.textContent = t; };

async function mandarPoster() {
  try { await navigator.share({ files: [arquivoPoster] }); }
  catch (e) { if (e.name !== 'AbortError') { baixar(arquivoPoster); avisarPoster('Não deu para compartilhar direto, então baixei a imagem.'); } }
}
/* No iPhone, o caminho até as Fotos é a folha de compartilhar ("Salvar imagem"). */
function salvarPoster() {
  if (!arquivoPoster) return;
  if (/iP(hone|ad|od)/.test(navigator.userAgent) && podeCompartilhar()) return mandarPoster();
  baixar(arquivoPoster);
  avisarPoster('Imagem salva nos downloads.');
}
function compartilharPoster() {
  if (!arquivoPoster) return;
  if (podeCompartilhar()) return mandarPoster();
  baixar(arquivoPoster);
  avisarPoster('Este navegador não compartilha imagens, então ela foi baixada.');
}

document.addEventListener('change', e => {
  const campo = e.target.dataset?.poster;
  if (!campo || !retro.r) return;
  const v = e.target.value, o = lerPoster();
  if (campo === 'nome') guardarPoster({ nome: e.target.checked });
  else if (campo === 'metrica') guardarPoster({ ocultas: e.target.checked ? o.ocultas.filter(x => x !== v) : [...o.ocultas, v] });
  else guardarPoster({ [campo]: v });
  desenharPoster();
});
