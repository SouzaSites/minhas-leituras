// O pôster da retrospectiva, desenhado aqui mesmo: nada é enviado a lugar nenhum.
const FORMATOS_POSTER = { vertical: { nome: 'Vertical', h: 1920 }, retrato: { nome: 'Retrato', h: 1350 } };
const MODELOS_POSTER = {
  sistema: { nome: 'Sistema', arte: true, fundo: ['#060a1f', '#03040c'], nuvens: ['#2a3f8f', '#6b3fc4'], destaque: '#f5bd32', claro: '#ffe29a', caixa: '#0b1230c4', borda: '#e7c77b55' },
  galaxia: { nome: 'Galáxia', fundo: ['#0b1533', '#04060f'], nuvens: ['#2a3f8f', '#4a2f7a'], destaque: '#f5bd32', claro: '#ffe29a', caixa: '#101c3be6', borda: '#e7c77b55' },
  eclipse: { nome: 'Eclipse', fundo: ['#0c0a07', '#000000'], nuvens: ['#5a3d08', '#2b1d05'], destaque: '#f5bd32', claro: '#ffe9ae', caixa: '#14100ae6', borda: '#f5bd3255' },
  nebulosa: { nome: 'Nebulosa', fundo: ['#14103a', '#07071c'], nuvens: ['#3b5bd6', '#8a3fbf'], destaque: '#9fd4ff', claro: '#e4d8ff', caixa: '#1a1648e6', borda: '#9b7bff66' },
};
const METRICAS_POSTER = [['horas', 'Horas de leitura'], ['paginas', 'Páginas'], ['livros', 'Livros concluídos'], ['dias', 'Dias de leitura'],
  ['ofensiva', 'Maior ofensiva'], ['genero', 'Gênero'], ['capas', 'Capas dos livros']];
const CHAVE_POSTER = ano => `leituras-retro-poster-${ano}`;

const lerPoster = () => {
  let g = {};
  try { g = JSON.parse(localStorage.getItem(CHAVE_POSTER(retro.ano))) || {}; } catch { /* escolha padrão */ }
  return { formato: 'vertical', modelo: 'sistema', nome: true, livro: '', titulo: '', ocultas: [], ...g };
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

/* Desenha e devolve o que precisou ficar de fora para o texto não encolher. */
async function pintarPoster(cv, c, formato, modelo) {
  const W = 1080, H = FORMATOS_POSTER[formato].h, m = MODELOS_POSTER[modelo];
  await Promise.all(['800 40px Fraunces', '700 40px Archivo', '800 40px Archivo'].map(f => document.fonts.load(f).catch(() => {})));
  const imagens = new Map(await Promise.all([c.destaque?.livro, ...c.capas.slice(0, 6)].filter(Boolean).map(async l => [l, await capaPoster(l)])));

  // cada bloco diz a altura que ocupa; o que não couber sai, começando pelo menos importante
  const blocos = [], fora = [];
  const g = cv.getContext('2d');
  cv.width = W; cv.height = H;
  const letra = (tam, familia = 'Archivo', peso = 700) => { g.font = `${peso} ${tam}px ${familia}, ${familia === 'Fraunces' ? 'Georgia, serif' : 'system-ui, sans-serif'}`; };
  const texto = (t, x, y, { tam, cor = '#f5f1e8', familia, peso, alinhar = 'center', larg = 940, espaco = 0 }) => {
    letra(tam, familia, peso);
    g.fillStyle = cor; g.textAlign = alinhar; g.letterSpacing = espaco + 'px';
    let s = String(t);
    if (g.measureText(s).width > larg) { while (s.length > 1 && g.measureText(s + '…').width > larg) s = s.slice(0, -1); s = s.trimEnd() + '…'; }
    g.fillText(s, x, y);
    g.letterSpacing = '0px';
  };
  const quebrar = (t, tam, larg, max) => {
    letra(tam, 'Fraunces', 800);
    const linhas = [''];
    for (const p of String(t).split(/\s+/)) {
      const teste = linhas.at(-1) ? linhas.at(-1) + ' ' + p : p;
      if (g.measureText(teste).width <= larg || !linhas.at(-1)) linhas[linhas.length - 1] = teste;
      else linhas.push(p);
    }
    return linhas.length > max ? [...linhas.slice(0, max - 1), linhas.slice(max - 1).join(' ')] : linhas;
  };
  const caixa = (x, y, w, h) => {
    g.beginPath(); g.roundRect(x, y, w, h, 34);
    g.fillStyle = m.caixa; g.fill();
    g.strokeStyle = m.borda; g.lineWidth = 2; g.stroke();
  };
  const desenharCapa = (l, x, y, w, h) => {
    const img = imagens.get(l);
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 12); g.clip();
    if (img) {
      const e = Math.max(w / img.width, h / img.height);
      g.drawImage(img, x + (w - img.width * e) / 2, y + (h - img.height * e) / 2, img.width * e, img.height * e);
    } else { // capa que não veio: uma lombada com o título
      const grad = g.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, m.nuvens[0]); grad.addColorStop(1, m.nuvens[1]);
      g.fillStyle = grad; g.fillRect(x, y, w, h);
      const tam = Math.max(15, Math.round(w / 9));
      quebrar(l.titulo, tam, w - 20, 4).forEach((t, i) => texto(t, x + w / 2, y + h * .36 + i * tam * 1.2, { tam, familia: 'Fraunces', peso: 800, larg: w - 16 }));
    }
    g.restore();
    g.beginPath(); g.roundRect(x, y, w, h, 12); g.strokeStyle = m.borda; g.lineWidth = 2; g.stroke();
  };

  // no retrato o topo e o destaque são mais baixos, e as linhas viram uma só: a letra continua a mesma
  const baixo = formato === 'retrato';
  blocos.push({ h: baixo ? 220 : 250, p: y => {
    texto('RETROSPECTIVA DE LEITURA', W / 2, y + 36, { tam: 30, cor: m.claro, espaco: 7 });
    texto(c.ano, W / 2, y + (baixo ? 200 : 222), { tam: baixo ? 172 : 200, familia: 'Fraunces', peso: 800, cor: m.destaque });
  } });
  if (c.parcial) blocos.push({ h: 34, p: y => texto('prévia do ano', W / 2, y + 26, { tam: 28, cor: '#b5c0d1' }) });
  if (c.nome) blocos.push({ h: 58, p: y => texto(c.nome, W / 2, y + 46, { tam: 46, familia: 'Fraunces', peso: 800 }) });
  if (c.titulo) blocos.push({ h: 40, p: y => texto(`✦  ${c.titulo.toUpperCase()}  ✦`, W / 2, y + 30, { tam: 30, cor: m.destaque, espaco: 3 }) });
  if (c.destaque) blocos.push({ h: baixo ? 300 : 330, p: y => {
    const l = c.destaque.livro;
    caixa(70, y, 940, baixo ? 300 : 330);
    desenharCapa(l, 105, y + (baixo ? 20 : 35), 174, 260);
    const x = 320, larg = 650;
    if (baixo) y -= 15;
    texto('LIVRO DE DESTAQUE', x, y + 72, { tam: 26, cor: m.destaque, alinhar: 'left', espaco: 4 });
    const linhas = quebrar(l.titulo, 50, larg, 2);
    linhas.forEach((t, i) => texto(t, x, y + 140 + i * 60, { tam: 50, familia: 'Fraunces', peso: 800, alinhar: 'left', larg }));
    const base = y + 140 + (linhas.length - 1) * 60;
    if (l.autor) texto(l.autor, x, base + 50, { tam: 30, cor: '#b5c0d1', alinhar: 'left', larg });
    texto(`${tempo(c.destaque.segundos)} de leitura`, x, base + 104, { tam: 34, cor: m.claro, alinhar: 'left', larg });
  } });
  for (let i = 0; i < c.numeros.length; i += 2) {
    const par = c.numeros.slice(i, i + 2);
    blocos.push({ h: 172, junto: i > 0, p: y => par.forEach(([n, nome], j) => {
      const larg = par.length === 1 ? 940 : 460, x = 70 + j * 480;
      caixa(x, y, larg, 172);
      texto(n, x + larg / 2, y + 100, { tam: 82, familia: 'Fraunces', peso: 800, cor: m.claro, larg: larg - 40 });
      texto(nome, x + larg / 2, y + 144, { tam: 30, cor: '#c6cede', larg: larg - 30 });
    }) });
  }
  const linhas = baixo && c.linhas.length > 1 ? [c.linhas.join('  ✦  ')] : c.linhas;
  if (linhas.length) blocos.push({ h: linhas.length * 52 - 8, nome: 'ofensiva e gênero', sai: 1, p: y => linhas.forEach((t, i) =>
    texto(`✦  ${t}`, W / 2, y + 34 + i * 52, { tam: 36 })) });
  if (c.capas.length) blocos.push({ h: 220, nome: 'capas', sai: 2, p: y => {
    const vao = 16, cabem = c.capas.length > 6 ? 5 : c.capas.length, total = cabem * 146 + (cabem - 1) * vao + (c.capas.length > cabem ? 146 + vao : 0);
    let x = (W - total) / 2;
    c.capas.slice(0, cabem).forEach(l => { desenharCapa(l, x, y, 146, 220); x += 146 + vao; });
    if (c.capas.length > cabem) { caixa(x, y, 146, 220); texto(`+${c.capas.length - cabem}`, x + 73, y + 128, { tam: 44, cor: m.claro }); }
  } });

  const topo = baixo ? 60 : 80, pe = 110, minimo = baixo ? 16 : 26;
  const alturas = () => blocos.reduce((a, b) => a + b.h, 0);
  while (alturas() + (blocos.length - 1) * minimo > H - topo - pe) {
    const alvo = blocos.filter(b => b.sai).sort((a, b) => b.sai - a.sai)[0];
    if (!alvo) break;
    blocos.splice(blocos.indexOf(alvo), 1); fora.push(alvo.nome);
  }
  // fundo
  if (m.arte) {
    await Viagem.retrato(g, W, H);
    g.fillStyle = 'rgba(3,5,18,.34)'; g.fillRect(0, 0, W, H);
  } else {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, m.fundo[0]); grad.addColorStop(1, m.fundo[1]);
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  [[880, 180, 620, m.nuvens[0]], [120, H - 320, 680, m.nuvens[1]]].forEach(([x, y, r, cor]) => {
    const n = g.createRadialGradient(x, y, 0, x, y, r);
    n.addColorStop(0, cor + '73'); n.addColorStop(1, cor + '00');
    g.fillStyle = n; g.fillRect(0, 0, W, H);
  });
  let semente = c.ano; // as mesmas estrelas a cada vez
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 190; i++) {
    g.globalAlpha = .18 + sorte() * .55; g.fillStyle = i % 9 ? '#ffffff' : m.claro;
    g.beginPath(); g.arc(sorte() * W, sorte() * H, sorte() * 1.9 + .5, 0, 7); g.fill();
  }
  g.globalAlpha = 1; g.strokeStyle = m.borda; g.lineWidth = 2;
  [520, 640].forEach(r => { g.beginPath(); g.ellipse(W / 2, 190, r, r * .34, -.18, 0, 7); g.globalAlpha = .45; g.stroke(); });
  g.globalAlpha = 1;
  }

  const sobra = H - topo - pe - alturas();
  const vao = Math.min(baixo ? 34 : 54, Math.max(minimo, sobra / Math.max(1, blocos.length - 1)));
  let y = topo + Math.max(0, (sobra - vao * (blocos.length - 1)) / 2);
  for (const b of blocos) { b.p(y); y += b.h + vao; }
  texto('Um universo de histórias.', W / 2, H - 70, { tam: 30, familia: 'Fraunces', peso: 700, cor: m.claro });
  texto('MINHAS LEITURAS', W / 2, H - 32, { tam: 20, cor: '#8d99b3', espaco: 8 });
  return fora;
}

/* ---------- prévia e personalização ---------- */
/* ---------- imagens de uma cena só (1080 x 1920) ---------- */
const NOME_DA_CENA = { ofensiva: 'Minha maior ofensiva', generos: 'Meus gêneros', top5: 'Meu top de livros', livro: 'Meu livro do ano', memoria: 'Uma lembrança', galeria: 'Histórias que terminei', constelacao: 'Minha constelação' };

async function pintarCena(cv, tipo) {
  const r = retro.r, W = 1080, H = 1920, m = MODELOS_POSTER[lerPoster().modelo];
  await Promise.all(['800 40px Fraunces', '700 40px Archivo', 'italic 700 40px Fraunces'].map(f => document.fonts.load(f).catch(() => {})));
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const letra = (tam, serifa, italico) => { g.font = `${italico ? 'italic ' : ''}${serifa ? 800 : 700} ${tam}px ${serifa ? 'Fraunces, Georgia, serif' : 'Archivo, system-ui, sans-serif'}`; };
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
  const texto = (t, x, y, { tam, cor = '#f5f1e8', serifa, italico, larg = 920, max = 1, alinhar = 'center', passo = 1.22, espaco = 0 }) => {
    letra(tam, serifa, italico);
    g.fillStyle = cor; g.textAlign = alinhar; g.letterSpacing = espaco + 'px';
    const linhas = quebrar(t, larg, max);
    linhas.forEach((l, i) => g.fillText(l, x, y + i * tam * passo));
    g.letterSpacing = '0px';
    return y + (linhas.length - 1) * tam * passo;
  };
  const capa = async (l, x, y, w) => {
    const h = w * 1.5, img = await capaPoster(l);
    g.save(); g.shadowColor = '#000a'; g.shadowBlur = 30; g.shadowOffsetY = 14;
    g.beginPath(); g.roundRect(x, y, w, h, 14); g.fillStyle = m.caixa; g.fill(); g.restore();
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 14); g.clip();
    if (img) { const e = Math.max(w / img.width, h / img.height); g.drawImage(img, x + (w - img.width * e) / 2, y + (h - img.height * e) / 2, img.width * e, img.height * e); }
    else {
      const grad = g.createLinearGradient(x, y, x + w, y + h); grad.addColorStop(0, m.nuvens[0]); grad.addColorStop(1, m.nuvens[1]);
      g.fillStyle = grad; g.fillRect(x, y, w, h);
      texto(l.titulo, x + w / 2, y + h * .4, { tam: Math.max(14, w / 9), serifa: true, larg: w - 16, max: 4 });
    }
    g.restore();
    g.beginPath(); g.roundRect(x, y, w, h, 14); g.strokeStyle = m.borda; g.lineWidth = 2; g.stroke();
  };

  const fundo = g.createLinearGradient(0, 0, 0, H); fundo.addColorStop(0, m.fundo[0]); fundo.addColorStop(1, m.fundo[1]);
  g.fillStyle = fundo; g.fillRect(0, 0, W, H);
  [[880, 160, 700, m.nuvens[0]], [120, H - 260, 760, m.nuvens[1]]].forEach(([x, y, raio, cor]) => {
    const n = g.createRadialGradient(x, y, 0, x, y, raio); n.addColorStop(0, cor + '80'); n.addColorStop(1, cor + '00');
    g.fillStyle = n; g.fillRect(0, 0, W, H);
  });
  const sorte = RetroContas.sorteio(r.ano);
  for (let i = 0; i < 200; i++) { g.globalAlpha = .18 + sorte() * .55; g.fillStyle = i % 9 ? '#fff' : m.claro; g.beginPath(); g.arc(sorte() * W, sorte() * H, sorte() * 1.9 + .5, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  texto(`RETROSPECTIVA ${r.ano}`, 540, 130, { tam: 30, cor: m.claro, espaco: 8 });
  const titulo = t => texto(t, 540, 240, { tam: 72, serifa: true, max: 2 });

  if (tipo === 'ofensiva') {
    titulo('Minha maior ofensiva');
    const n = Math.min(45, r.sequencia.dias), pontos = Array.from({ length: n }, (_, i) => { const a = Math.PI * (1.15 - (n === 1 ? .5 : i / (n - 1)) * 1.3); return [540 + 420 * Math.cos(a), 980 - 420 * Math.sin(a)]; });
    g.strokeStyle = m.destaque; g.lineWidth = 4; g.beginPath(); pontos.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    g.shadowColor = m.destaque; g.shadowBlur = 24; g.fillStyle = m.claro; pontos.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }); g.shadowBlur = 0;
    texto(r.sequencia.dias, 540, 1080, { tam: 280, serifa: true, cor: m.claro });
    texto('dias seguidos lendo', 540, 1180, { tam: 48 });
    texto(`De ${dataCurta(r.sequencia.de)} a ${dataCurta(r.sequencia.ate)}`, 540, 1270, { tam: 36, cor: '#b5c0d1' });
  } else if (tipo === 'generos') {
    titulo('Meus mundos deste ano');
    const [um, ...resto] = r.generos, livros = r.concluidos.filter(l => l.genero === um.nome).slice(0, 3);
    for (const [i, l] of livros.entries()) await capa(l, 540 - livros.length * 135 + i * 270 + 10, 420, 250);
    texto(um.nome, 540, 940, { tam: 100, serifa: true, cor: m.destaque, max: 2 });
    texto(`${um.quantos} ${plural2(um.quantos, 'livro concluído', 'livros concluídos')}`, 540, 1110, { tam: 40, cor: '#b5c0d1' });
    resto.slice(0, 5).forEach((x, i) => {
      texto(`${i + 2}. ${x.nome}`, 140, 1250 + i * 96, { tam: 46, serifa: true, alinhar: 'left', larg: 640 });
      texto(`${x.quantos}`, 940, 1250 + i * 96, { tam: 46, cor: m.claro, alinhar: 'right' });
    });
  } else if (tipo === 'top5') {
    titulo(`Meu top ${r.top.length}`);
    for (const [i, x] of r.top.entries()) {
      const y = 320 + i * 272;
      g.beginPath(); g.roundRect(70, y, 940, 254, 30); g.fillStyle = m.caixa; g.fill(); g.strokeStyle = i ? m.borda : m.destaque; g.lineWidth = i ? 2 : 5; g.stroke();
      texto(i + 1, 140, y + 155, { tam: 90, serifa: true, cor: m.destaque });
      await capa(x.livro, 210, y + 22, 140);
      const fim = texto(x.livro.titulo, 390, y + 90, { tam: 44, serifa: true, alinhar: 'left', larg: 590, max: 2 });
      texto(`${tempo(x.segundos)} de leitura`, 390, fim + 70, { tam: 32, cor: m.claro, alinhar: 'left' });
    }
    texto('Os livros que mais receberam meu tempo', 540, 1725, { tam: 30, cor: '#b5c0d1' });
  } else if (tipo === 'livro') {
    const e = livroDoAno(r), l = e.livro;
    titulo(e.porNota ? 'Meu livro do ano' : 'O livro que mais recebeu meu tempo');
    await capa(l, 260, 450, 560);
    let y = texto(l.titulo, 540, 1440, { tam: 70, serifa: true, max: 3 });
    if (l.autor) y = texto(l.autor, 540, y + 66, { tam: 40, cor: '#b5c0d1' });
    if (e.porNota) texto('★'.repeat(l.nota), 540, y + 90, { tam: 56, cor: m.destaque, espaco: 8 });
  } else if (tipo === 'memoria') {
    const x = memoriaEscolhida(), l = livro(x.livro);
    titulo({ citacao: 'Uma frase que guardei', anotacao: 'Uma anotação minha', reflexao: 'Uma reflexão minha' }[x.tipo]);
    // a página acompanha o tamanho do texto e fica no meio da imagem
    const longo = x.texto.length > 260, frase = x.tipo === 'citacao' ? `“${x.texto}”` : x.texto, tam = longo ? 42 : 58;
    letra(tam, true, true);
    const alto = (quebrar(frase, 780, longo ? 18 : 11).length - 1) * tam * 1.4, caixaH = alto + 380, y = 340 + Math.max(0, (1400 - caixaH) / 2);
    g.beginPath(); g.roundRect(80, y, 920, caixaH, 30); g.fillStyle = m.caixa; g.fill(); g.strokeStyle = m.borda; g.lineWidth = 2; g.stroke();
    const fim = texto(frase, 540, y + 140, { tam, serifa: true, italico: true, larg: 780, max: longo ? 18 : 11, passo: 1.4 });
    if (l) texto([l.titulo, l.autor || x.autor].filter(Boolean).join(' · ') + (x.pagina ? ` · p. ${x.pagina}` : ''), 540, fim + 130, { tam: 32, cor: m.claro, larg: 780, max: 2 });
  } else if (tipo === 'galeria') {
    titulo(`${r.concluidos.length} ${plural2(r.concluidos.length, 'história terminada', 'histórias terminadas')}`);
    const total = r.concluidos.length, col = total <= 4 ? 2 : total <= 9 ? 3 : total <= 16 ? 4 : 5, lista = r.concluidos.slice(0, col * col);
    const w = Math.min((940 - (col - 1) * 24) / col, (1340 - (col - 1) * 24) / Math.ceil(lista.length / col) / 1.5), linhas = Math.ceil(lista.length / col);
    const topo = 400 + (1340 - linhas * w * 1.5 - (linhas - 1) * 24) / 2;
    for (const [i, l] of lista.entries()) {
      const naLinha = Math.min(col, lista.length - Math.floor(i / col) * col);
      await capa(l, 540 - (naLinha * w + (naLinha - 1) * 24) / 2 + (i % col) * (w + 24), topo + Math.floor(i / col) * (w * 1.5 + 24), w);
    }
    if (total > lista.length) texto(`e mais ${total - lista.length}`, 540, 1790, { tam: 34, cor: m.claro });
  } else if (tipo === 'constelacao') {
    titulo('Minha constelação');
    const p = pontosDaConstelacao(r), X = v => 540 + (v - 50) * 10.4, Y = v => 960 + (v - 50) * 10.4;
    g.strokeStyle = m.borda; g.lineWidth = 2; g.beginPath(); g.arc(540, 960, 354, 0, 7); g.stroke();
    MESES_CURTOS.forEach((mes, i) => { const a = (i + .5) / 12 * Math.PI * 2 - Math.PI / 2; texto(mes.toUpperCase(), 540 + 480 * Math.cos(a), 970 + 480 * Math.sin(a), { tam: 30, cor: '#8d99b3' }); });
    g.strokeStyle = m.destaque; g.lineWidth = 3;
    p.forEach((b, i) => { if (i && b.n - p[i - 1].n === 1) { g.beginPath(); g.moveTo(X(p[i - 1].x), Y(p[i - 1].y)); g.lineTo(X(b.x), Y(b.y)); g.stroke(); } });
    g.shadowColor = m.destaque; g.shadowBlur = 20; g.fillStyle = m.claro;
    p.forEach(e => { g.beginPath(); g.arc(X(e.x), Y(e.y), 5 + e.t * 9, 0, 7); g.fill(); }); g.shadowBlur = 0;
    texto(`${p.length} dias de leitura, ${p.length} estrelas`, 540, 1620, { tam: 46, serifa: true });
  }
  const nome = lerPoster().nome ? nomePublico() : '';
  if (nome) texto(nome, 540, H - 100, { tam: 36, serifa: true });
  texto('MINHAS LEITURAS', 540, H - 45, { tam: 22, cor: '#8d99b3', espaco: 8 });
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
    ${escolha('modelo', 'Modelo', Object.entries(MODELOS_POSTER).map(([v, x]) => [v, x.nome]))}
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
