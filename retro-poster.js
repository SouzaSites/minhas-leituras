// O pôster da retrospectiva, desenhado aqui mesmo: nada é enviado a lugar nenhum.
const FORMATOS_POSTER = { vertical: { nome: 'Vertical', h: 1920 }, retrato: { nome: 'Retrato', h: 1350 } };
const MODELOS_POSTER = {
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
  return { formato: 'vertical', modelo: 'galaxia', nome: true, livro: '', titulo: '', ocultas: [], ...g };
};
const guardarPoster = muda => localStorage.setItem(CHAVE_POSTER(retro.ano), JSON.stringify({ ...lerPoster(), ...muda }));
const tituloEscolhido = r => { const e = lerPoster().titulo; return e === 'nenhum' ? r.titulos[0] : r.titulos.find(t => t.id === e) || r.titulos[0]; };

/* Exatamente o que vai para a imagem. */
function conteudoPoster(r, o) {
  const fora = new Set(o.ocultas);
  const destaque = o.livro === 'nenhum' ? null : r.lidos.find(x => x.livro.id === o.livro) || r.destaque;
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

  const sobra = H - topo - pe - alturas();
  const vao = Math.min(baixo ? 34 : 54, Math.max(minimo, sobra / Math.max(1, blocos.length - 1)));
  let y = topo + Math.max(0, (sobra - vao * (blocos.length - 1)) / 2);
  for (const b of blocos) { b.p(y); y += b.h + vao; }
  texto('Um universo de histórias.', W / 2, H - 70, { tam: 30, familia: 'Fraunces', peso: 700, cor: m.claro });
  texto('MINHAS LEITURAS', W / 2, H - 32, { tam: 20, cor: '#8d99b3', espaco: 8 });
  return fora;
}

/* ---------- prévia e personalização ---------- */
function htmlDoPoster() {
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
    const fora = await pintarPoster(cv, conteudoPoster(retro.r, o), o.formato, o.modelo);
    const blob = await new Promise(ok => cv.toBlob(ok, 'image/png'));
    if (vez !== vezPoster || !previa.isConnected) return;
    previa.width = cv.width; previa.height = cv.height;
    previa.getContext('2d').drawImage(cv, 0, 0);
    arquivoPoster = new File([blob], `retrospectiva-${retro.ano}.png`, { type: 'image/png' });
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
