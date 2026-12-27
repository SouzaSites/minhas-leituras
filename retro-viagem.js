// A viagem pelo universo atrás da retrospectiva: as cinco artes separadas em camadas, cada uma a uma distância,
// e uma câmera que anda entre elas. Os planetas só crescem por igual ou mudam de lugar: nunca se deformam.
const Viagem = (() => {
  const ARTES = {"abertura":{"w":1024,"h":1536,"itens":[{"a":"abertura-mundos","x":330,"y":0,"w":694,"h":947,"z":5.0},{"a":"abertura-lua1","x":149,"y":266,"w":75,"h":75,"z":6.5},{"a":"abertura-lua2","x":826,"y":724,"w":46,"h":47,"z":6.0},{"a":"abertura-perto","x":0,"y":1062,"w":384,"h":474,"z":2.6}]},"aneis":{"w":941,"h":1672,"itens":[{"a":"aneis-planeta","x":0,"y":0,"w":941,"h":881,"z":4.5},{"a":"aneis-lua1","x":175,"y":190,"w":79,"h":79,"z":6.5},{"a":"aneis-lua2","x":782,"y":925,"w":81,"h":81,"z":3.0},{"a":"aneis-pedrinha","x":473,"y":728,"w":27,"h":27,"z":2.2}]},"asteroides":{"w":941,"h":1672,"itens":[{"a":"asteroides-g1","x":0,"y":0,"w":297,"h":354,"z":1.5},{"a":"asteroides-g2","x":0,"y":824,"w":213,"h":356,"z":1.35},{"a":"asteroides-g3","x":0,"y":1357,"w":482,"h":315,"z":1.2},{"a":"asteroides-g4","x":795,"y":448,"w":146,"h":265,"z":1.7},{"a":"asteroides-g5","x":769,"y":1084,"w":172,"h":468,"z":1.45},{"a":"asteroides-m1","x":601,"y":1033,"w":126,"h":117,"z":2.6},{"a":"asteroides-m2","x":799,"y":961,"w":95,"h":79,"z":2.9},{"a":"asteroides-m3","x":190,"y":702,"w":70,"h":70,"z":3.2},{"a":"asteroides-m4","x":0,"y":696,"w":85,"h":97,"z":2.4},{"a":"asteroides-m5","x":618,"y":1408,"w":83,"h":61,"z":3.0},{"a":"asteroides-m6","x":485,"y":1518,"w":76,"h":79,"z":2.8},{"a":"asteroides-m7","x":68,"y":463,"w":66,"h":65,"z":3.4},{"a":"asteroides-m8","x":284,"y":1141,"w":65,"h":47,"z":3.6},{"a":"asteroides-planeta","x":634,"y":337,"w":273,"h":273,"z":7.0}]},"sistema":{"w":941,"h":1672,"itens":[{"a":"sistema-terra","x":0,"y":820,"w":359,"h":561,"z":2.8},{"a":"sistema-anelado","x":574,"y":534,"w":367,"h":199,"z":4.2},{"a":"sistema-sol","x":368,"y":720,"w":205,"h":205,"z":7.0},{"a":"sistema-a","x":200,"y":432,"w":131,"h":133,"z":5.4},{"a":"sistema-b","x":198,"y":688,"w":87,"h":87,"z":6.0},{"a":"sistema-c","x":670,"y":940,"w":173,"h":175,"z":3.6},{"a":"sistema-d","x":617,"y":836,"w":53,"h":55,"z":8.0}]},"nebulosa":{"w":941,"h":1672,"itens":[{"a":"nebulosa-veu","x":0,"y":0,"w":941,"h":1672,"z":2.4,"veu":1}]}};

  // por arte: o que fica no meio da tela estreita (fx) e para onde a câmera se aproxima (vx, vy)
  const MIRA = {
    abertura: { fx: .56, vx: .65, vy: .37 }, aneis: { fx: .56, vx: .72, vy: .27 }, nebulosa: { fx: .5, vx: .5, vy: .46 },
    asteroides: { fx: .5, vx: .6, vy: .4 }, sistema: { fx: .5, vx: .5, vy: .49, inteiro: true }, // o sistema cabe inteiro na largura
  };
  // onde a câmera para em cada cena: arte, deslocamento x, y e quanto avançou (z)
  const PARADAS = {
    vazio: ['abertura', 0, 0, 0], abertura: ['abertura', 0, 0, .15], comeco: ['abertura', 130, -70, 1],
    dias: ['aneis', 0, 0, 0], suspense: ['aneis', 40, 10, .55], tempo: ['aneis', 100, -30, 1.2], paginas: ['aneis', -340, 50, .8], ofensiva: ['aneis', 140, 110, 1.55],
    mes: ['nebulosa', 0, 0, 0], capitulos: ['nebulosa', 110, -80, .45], quiz: ['nebulosa', -120, 60, .7], genero: ['nebulosa', 70, 90, .95], horario: ['nebulosa', -60, -50, 1.2],
    'suspense-livros': ['asteroides', 0, 0, -.3], top5: ['asteroides', 70, 0, .05], destaque: ['asteroides', -90, -40, .3], galeria: ['asteroides', 100, 40, .42],
    palavras: ['asteroides', -50, 10, .2], memoria: ['asteroides', 40, -30, .34], medalhas: ['asteroides', -70, 30, .52],
    perfil: ['nebulosa', 40, 0, .25], constelacao: ['nebulosa', -30, 20, .65], fim: ['sistema', 0, 0, 0],
  };
  const FUNDO = 14; // distância do céu

  const imagens = new Map();
  function imagem(nome) {
    let i = imagens.get(nome);
    if (!i) {
      i = new Image(); i.decoding = 'async'; i.src = `arte/${nome}.webp`;
      i.onload = () => { i.pronta = true; if (e.calmo) desenhar(); };
      i.onerror = () => imagens.delete(nome);
      imagens.set(nome, i);
    }
    return i;
  }
  const carregarArte = a => { imagem(a); ARTES[a].itens.forEach(x => imagem(x.a)); };

  const e = { tela: null, g: null, W: 0, H: 0, dpr: 1, quadro: 0, antes: 0, relogio: 0, percurso: 0, velocidade: 0,
    arte: '', cena: '', cam: [0, 0, 0], voo: null, parado: 0, leitura: 0, calmo: false, pausado: false, estrelas: [], rochas: [] };

  // sorteio fixo: o mesmo céu a cada abertura
  let semente = 7;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;

  function povoar() {
    semente = 7;
    e.estrelas = Array.from({ length: 170 }, () => ({ x: sorte() * 2 - 1, y: sorte() * 2.4 - 1.2, z: sorte() * 5, cor: ['#fff', '#cfe0ff', '#e2c9ff', '#ffe9b0'][sorte() * 4 | 0], t: .5 + sorte() }));
    e.nuvens = Array.from({ length: 14 }, (_, i) => ({ nome: 'nuvem' + (1 + i % 4), x: (i % 2 ? 1 : -1) * (.12 + sorte() * .55), y: sorte() * 2 - 1, z: i / 14 * 3, g: sorte() * 6.3 }));
    e.rochas = Array.from({ length: 12 }, (_, i) => ({ nome: 'asteroides-m' + [1, 2, 3, 5, 7, 8][i % 6], x: (i % 2 ? 1 : -1) * (.34 + sorte() * .5), y: sorte() * 2 - 1, z: sorte() * 3, g: sorte() * 6.3, v: sorte() * .5 - .25 }));
  }

  function medir() {
    const r = e.tela.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (W === e.W && H === e.H) return;
    e.tela.width = e.W = W; e.tela.height = e.H = H; e.dpr = dpr;
  }

  /* Uma arte vista pela câmera. z <= 0 afasta; camada perto cresce e se desloca mais que a distante. */
  function pintarArte(arte, cam, alfa) {
    if (alfa <= .003) return;
    const g = e.g, A = ARTES[arte], M = MIRA[arte], { W, H } = e;
    const limite = (v, tam, tela) => Math.min(0, Math.max(tela - tam, v));
    // onde a arte fica na tela: o céu sempre cobre; os astros podem caber inteiros na largura, mais para o alto
    const enquadrar = k => { const x = limite(W / 2 - M.fx * A.w * k, A.w * k, W), y = (H - A.h * k) / 2; return { k, x, y, vx: x + M.vx * A.w * k, vy: y + M.vy * A.h * k }; };
    const ceu = enquadrar(Math.max(W / A.w, H / A.h) * 1.1);
    const astros = M.inteiro ? { k: W / A.w, x: 0, y: -H * .085, vx: W * M.vx, vy: -H * .085 + M.vy * A.h * W / A.w } : ceu;
    const camada = (nome, x, y, w, h, z, extra, teto) => {
      const img = imagem(nome);
      if (!img.pronta) return;
      const beira = !teto && { e: x <= 1, c: y <= 1, d: x + w >= A.w - 1, b: y + h >= A.h - 1 };
      const dist = Math.max(.22, z - cam[2]);
      let s = Math.min(teto || 3.4, z / dist);
      if (teto) s = Math.max(.93, s); else if (beira.e || beira.c || beira.d || beira.b) s = Math.max(1, s);
      const { k: escala, x: x0, y: y0, vx, vy } = teto ? ceu : astros;
      const dx = -cam[0] / dist * escala, dy = -cam[1] / dist * escala;
      let px = vx + (x0 + x * escala - vx) * s + dx, py = vy + (y0 + y * escala - vy) * s + dy;
      const pw = w * escala * s, ph = h * escala * s;
      if (teto) { px = limite(px, pw, W); py = limite(py, ph, H); } // o céu nunca mostra a beirada
      else {
        if (beira.e) px = Math.min(px, x0); if (beira.d) px = Math.max(px, x0 + A.w * escala - pw);
        if (beira.c) py = Math.min(py, y0); if (beira.b) py = Math.max(py, y0 + A.h * escala - ph);
      }
      if (px > W || py > H || px + pw < 0 || py + ph < 0) return;
      g.globalAlpha = alfa * (extra ?? 1);
      g.drawImage(img, px, py, pw, ph);
    };
    camada(arte, 0, 0, A.w, A.h, FUNDO, 1, 1.5);
    const itens = [...A.itens].sort((a, b) => b.z - a.z);
    itens.forEach((it, i) => {
      if (it.veu) { g.globalCompositeOperation = 'screen'; camada(it.a, it.x, it.y, it.w, it.h, it.z, .55 * Math.max(0, Math.min(1, (it.z - cam[2] - .25) / .9))); g.globalCompositeOperation = 'source-over'; return; }
      // o que está solto flutua um pouco; o sol respira
      const solto = !e.calmo && it.z < 8 && !/mundos|planeta$|anelado|terra|perto/.test(it.a);
      const fx = solto ? Math.sin(e.relogio * .21 + i * 2.1) * 4 : 0, fy = solto ? Math.cos(e.relogio * .17 + i * 1.3) * 5 : 0;
      camada(it.a, it.x + fx, it.y + fy, it.w, it.h, it.z);
      if (it.a === 'sistema-sol') {
        const { k: escala, x: x0, y: y0, vx, vy } = astros;
        const s = it.z / Math.max(.22, it.z - cam[2]), cx = vx + (x0 + (it.x + it.w / 2) * escala - vx) * s, cy = vy + (y0 + (it.y + it.h / 2) * escala - vy) * s, raio = it.w * escala * s * (1.7 + Math.sin(e.relogio * 1.3) * .1);
        const luz = g.createRadialGradient(cx, cy, raio * .15, cx, cy, raio);
        luz.addColorStop(0, '#ffc06a8c'); luz.addColorStop(.35, '#e8804a45'); luz.addColorStop(1, '#9a50c000');
        g.globalAlpha = alfa; g.globalCompositeOperation = 'lighter'; g.fillStyle = luz; g.fillRect(cx - raio, cy - raio, raio * 2, raio * 2); g.globalCompositeOperation = 'source-over';
      }
    });
    g.globalAlpha = 1;
  }

  /* Estrelas em três dimensões: passam pela câmera e, na velocidade, viram riscos. */
  function pintarEstrelas() {
    const g = e.g, { W, H, dpr } = e, cx = W / 2, cy = H * .45, rasto = Math.min(.13, Math.abs(e.velocidade) * .045);
    g.lineCap = 'round';
    for (const s of e.estrelas) {
      const z = (((s.z - e.percurso) % 5) + 5) % 5 + .12;
      const x = cx + s.x / z * W * .55, y = cy + s.y / z * W * .55;
      if (x < 0 || x > W || y < 0 || y > H) continue;
      const brilho = Math.min(1, (5.12 - z) / 2.5) * Math.min(1, z * 1.4), raio = Math.min(2.1, .42 + s.t * .5 / z) * dpr;
      g.globalAlpha = brilho * (.75 + Math.sin(e.relogio * 1.7 + s.z * 9) * .25);
      if (rasto > .02) {
        const zr = Math.max(z * .82, z + rasto * Math.sign(e.velocidade)); // perto da câmera o risco não dispara
        g.globalAlpha *= .6; g.strokeStyle = s.cor; g.lineWidth = raio * .8; g.beginPath(); g.moveTo(cx + s.x / zr * W * .55, cy + s.y / zr * W * .55); g.lineTo(x, y); g.stroke();
      } else { g.fillStyle = s.cor; g.beginPath(); g.arc(x, y, raio * .7, 0, 6.29); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  /* Rochas soltas que passam rente pelas laterais enquanto a câmera atravessa o campo. */
  function pintarRochas(forca) {
    if (forca <= .01) return;
    const g = e.g, { W, H } = e;
    for (const r of e.rochas) {
      const img = imagem(r.nome);
      if (!img.pronta) continue;
      const z = (((r.z - e.percurso) % 3) + 3) % 3 + .28;
      const tam = img.naturalWidth * (W / 941) * .8 / z, x = W / 2 + r.x / z * W * .75, y = H * .45 + r.y / z * H * .32;
      if (x < -tam || x > W + tam || y < -tam || y > H + tam) continue;
      g.save();
      g.globalAlpha = forca * Math.min(1, (3.28 - z) / 1.2) * Math.min(1, (z - .28) * 4);
      g.translate(x, y); g.rotate(r.g + e.relogio * r.v);
      g.drawImage(img, -tam / 2, -tam / 2, tam, tam * img.naturalHeight / img.naturalWidth);
      g.restore();
    }
    g.globalAlpha = 1;
  }

  /* Bancos de gás que crescem do fundo e saem pelas laterais: é o que dá a sensação de atravessar. */
  function pintarNuvens(forca) {
    if (forca <= .01) return;
    const g = e.g, { W, H } = e;
    g.globalCompositeOperation = 'screen';
    for (const n of [...e.nuvens].map(n => ({ ...n, p: (((n.z - e.percurso) % 3) + 3) % 3 + .22 })).sort((a, b) => b.p - a.p)) {
      const img = imagem(n.nome);
      if (!img.pronta) continue;
      const tam = W * .95 / n.p, x = W / 2 + n.x / n.p * W * .6, y = H * .46 + n.y / n.p * H * .3;
      if (x < -tam / 2 || x > W + tam / 2 || y < -tam / 2 || y > H + tam / 2) continue;
      g.save();
      g.globalAlpha = forca * Math.min(1, (3.22 - n.p) / 1.3) * Math.min(1, (n.p - .22) * 2.6);
      g.translate(x, y); g.rotate(n.g);
      g.drawImage(img, -tam / 2, -tam / 2, tam, tam);
      g.restore();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /* A travessia da nebulosa entre um destino e outro: o véu passa pela câmera. */
  function atravessar(p, sentido) {
    const g = e.g, { W, H } = e, forca = Math.sin(Math.PI * p);
    if (forca <= .01) return;
    const veu = imagem('nebulosa-veu'), ceu = imagem('nebulosa');
    const desenha = (img, s, a, modo) => {
      if (!img.pronta) return;
      const k = Math.max(W / 941, H / 1672) * s;
      g.globalAlpha = a; g.globalCompositeOperation = modo; g.drawImage(img, W / 2 - 470 * k, H / 2 - 836 * k, 941 * k, 1672 * k);
    };
    const t = sentido < 0 ? 1 - p : p;
    desenha(ceu, 1.05 + t * .35, Math.pow(forca, 3) * .55, 'source-over');
    desenha(veu, 1 + t * 1.6, forca * .9, 'screen');
    pintarNuvens(Math.min(1, forca * 1.5));
    // um clarão suave no meio da passagem
    const luz = g.createRadialGradient(W / 2, H * .45, 0, W / 2, H * .45, H * .55);
    luz.addColorStop(0, '#c9b4ff'); luz.addColorStop(1, '#3b2b7400');
    g.globalAlpha = Math.pow(forca, 4) * .26; g.globalCompositeOperation = 'screen'; g.fillStyle = luz; g.fillRect(0, 0, W, H);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  /* Escurece só onde e quando há texto para ler. */
  function sombra() {
    const g = e.g, { W, H } = e, v = e.leitura;
    let d;
    if (e.cena === 'abertura' || e.cena === 'fim') {
      d = g.createLinearGradient(0, 0, 0, H);
      const ini = e.cena === 'fim' ? .5 : .4;
      d.addColorStop(0, `rgba(2,4,14,${.3 * v})`); d.addColorStop(ini, 'rgba(2,4,14,0)');
      d.addColorStop(ini + .24, `rgba(2,4,14,${.72 * v})`); d.addColorStop(1, `rgba(2,4,14,${.88 * v})`);
    } else {
      d = g.createRadialGradient(W / 2, H * .48, 0, W / 2, H * .48, H * .6);
      d.addColorStop(0, `rgba(3,5,18,${.5 * v})`); d.addColorStop(.6, `rgba(3,5,18,${.3 * v})`); d.addColorStop(1, `rgba(3,5,18,${.06 * v})`);
    }
    g.fillStyle = d; g.fillRect(0, 0, W, H);
  }

  const suave = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const acelera = p => p * p * p, freia = p => 1 - Math.pow(1 - p, 3);
  const entre = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
  const corta = p => Math.max(0, Math.min(1, p));

  /* A câmera já parada ainda respira: um avanço lento, que vai freando. Abertura e fim têm o seu movimento. */
  function camParada() {
    const [, x, y, z] = PARADAS[e.cena] || PARADAS.vazio, t = e.parado;
    if (e.calmo) return [x, y, z];
    if (e.cena === 'abertura') return [x, y, -.75 + 1.25 * freia(corta(t / 11))];
    if (e.cena === 'fim') return [x, y, 2 - 2 * suave(corta(t / 9))];
    return [x + Math.sin(t * .23) * 16, y + Math.cos(t * .19) * 11 - 11, z + .22 * (1 - Math.exp(-t / 7))];
  }

  function desenhar() {
    if (!e.tela?.isConnected) return;
    medir();
    const g = e.g;
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#04060f'; g.fillRect(0, 0, e.W, e.H);
    const v = e.voo;
    if (v) {
      const p = v.t / v.dur;
      if (v.mesma) { pintarArte(e.arte, e.cam, 1); atravessar(corta(p) * (v.longe ? 1 : 0), v.sentido); }
      else {
        const saindo = 1 - corta((p - .18) / .34), chegando = corta((p - .34) / .3);
        if (v.de) pintarArte(v.de, v.camDe, saindo);
        pintarArte(e.arte, e.cam, chegando);
        atravessar(corta((p - .06) / .88), v.sentido);
      }
    } else pintarArte(e.arte, e.cam, 1);
    pintarEstrelas();
    if (e.arte === 'asteroides') pintarRochas(e.calmo ? 0 : v ? 1 : Math.max(.35, 1 - e.parado / 5));
    sombra();
  }

  function passo(agora) {
    e.quadro = 0;
    const d = document.getElementById('retro');
    if (!d?.open || !e.tela?.isConnected) return;
    const dt = Math.min(.05, (agora - (e.antes || agora)) / 1000);
    e.antes = agora;
    if (!e.pausado && !d.classList.contains('no-poster')) {
      e.relogio += dt;
      const zAntes = e.cam[2];
      let empurrao = 0;
      const v = e.voo;
      if (v) {
        v.t = Math.min(v.dur, v.t + dt);
        const p = v.t / v.dur;
        const destino = camParada();
        if (v.mesma) e.cam = entre(v.de3, destino, suave(p));
        else {
          // quem sai acelera para a frente; quem chega vem de longe e freia
          const lado = v.sentido < 0 ? -1 : 1;
          v.camDe = [v.de3[0] * (1 + p), v.de3[1], v.de3[2] + lado * 2.1 * acelera(corta(p / .55))];
          e.cam = [destino[0] + lado * 190 * (1 - freia(p)), destino[1], destino[2] - lado * 3.2 * (1 - freia(corta((p - .3) / .7)))];
        }
        empurrao = (v.longe ? 3.4 : .9) * Math.sin(Math.PI * p) * (v.sentido < 0 ? -1 : 1);
        if (!v.avisou && p >= (v.mesma ? .62 : .72)) { v.avisou = true; v.aoChegar?.(); }
        if (p >= 1) e.voo = null;
      } else {
        e.parado += dt;
        e.cam = camParada();
      }
      e.percurso += (.035 + empurrao) * dt;
      e.velocidade = empurrao || (e.cam[2] - zAntes) / Math.max(dt, .001) * .2;
      // o escurecimento entra quando os dados aparecem e sai durante a viagem
      const alvo = e.voo && !e.voo.avisou ? .12 : 1;
      e.leitura += (alvo - e.leitura) * Math.min(1, dt * 3.5);
      desenhar();
    }
    agendar();
  }
  const agendar = () => { if (!e.quadro && !e.calmo) e.quadro = requestAnimationFrame(passo); };

  /* Leva a câmera até a cena. aoChegar avisa quando é hora de mostrar o texto. */
  function ir(dialogo, cena, { sentido = 1, calmo = false, aoChegar } = {}) {
    if (!e.tela || e.tela.parentNode !== dialogo) {
      e.tela = document.createElement('canvas');
      e.tela.className = 'retro-ceu-3d';
      e.tela.setAttribute('aria-hidden', 'true');
      dialogo.prepend(e.tela);
      e.g = e.tela.getContext('2d', { alpha: false });
      e.W = e.H = 0; e.arte = ''; e.cena = ''; e.voo = null;
      povoar();
    }
    const parada = PARADAS[cena] || PARADAS.vazio, arte = parada[0], antes = e.arte, camDe = [...e.cam];
    Object.assign(e, { calmo, pausado: false, antes: 0 });
    carregarArte(arte);
    carregarArte('nebulosa');
    for (let i = 1; i <= 4; i++) imagem('nuvem' + i);
    // a próxima parada já vai sendo baixada
    const ordem = Object.keys(PARADAS), prox = ordem.slice(ordem.indexOf(cena) + 1).map(c => PARADAS[c][0]).find(a => a !== arte);
    if (prox) setTimeout(() => carregarArte(prox), 600);
    Object.assign(e, { arte, cena, parado: 0 });
    if (calmo) { e.voo = null; e.cam = camParada(); e.leitura = 1; e.velocidade = 0; desenhar(); aoChegar?.(); return; }
    const mesma = antes === arte;
    if (!antes) { e.voo = null; e.cam = camParada(); e.leitura = .2; aoChegar?.(); }
    else {
      const longe = !mesma, dur = longe ? 3.1 : 1.9;
      e.voo = { t: 0, dur, mesma, longe, sentido, de: antes, de3: camDe, camDe, aoChegar, avisou: false };
      if (!mesma) e.cam = [parada[1], parada[2], parada[3] - 3.2 * sentido];
    }
    desenhar();
    agendar();
  }

  /* O sistema planetário inteiro, parado, para o card compartilhável. */
  async function retrato(g, W, H) {
    const A = ARTES.sistema, nomes = ['sistema', ...A.itens.map(x => x.a)];
    nomes.forEach(imagem);
    await Promise.all(nomes.map(n => imagem(n).decode().catch(() => {})));
    const k = Math.max(W / A.w, H / A.h), x0 = (W - A.w * k) / 2, y0 = (H - A.h * k) / 2;
    const pinta = (nome, x, y, w, h) => { const i = imagem(nome); if (i.naturalWidth) g.drawImage(i, x0 + x * k, y0 + y * k, w * k, h * k); };
    pinta('sistema', 0, 0, A.w, A.h);
    A.itens.forEach(it => pinta(it.a, it.x, it.y, it.w, it.h));
  }

  return {
    ir, retrato,
    /* Termina a viagem na hora: chega ao destino e mostra o texto. */
    pular() { const v = e.voo; if (!v) return; e.voo = null; e.cam = camParada(); e.leitura = 1; e.velocidade = 0; if (!v.avisou) v.aoChegar?.(); desenhar(); },
    pausar(sim) { e.pausado = sim; e.antes = 0; agendar(); },
    parar() { cancelAnimationFrame(e.quadro); e.quadro = 0; e.tela?.remove(); e.tela = null; e.arte = ''; },
    precarregar: () => carregarArte('abertura'),
    estado: () => ({ arte: e.arte, cena: e.cena, voando: !!e.voo, pausado: e.pausado, cam: [...e.cam], carregadas: [...imagens.values()].filter(i => i.pronta).length }),
  };
})();
