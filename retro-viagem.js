// A viagem pelo universo atrás da retrospectiva: as cinco artes separadas em camadas, cada uma a uma distância,
// e uma câmera que anda entre elas. Os planetas só crescem por igual ou mudam de lugar: nunca se deformam.
const Viagem = (() => {
  const ARTES = {"abertura":{"w":1024,"h":1536,"itens":[{"a":"abertura-mundos","x":330,"y":0,"w":694,"h":947,"z":5.0},{"a":"abertura-lua1","x":149,"y":266,"w":75,"h":75,"z":6.5},{"a":"abertura-lua2","x":826,"y":724,"w":46,"h":47,"z":6.0},{"a":"abertura-perto","x":0,"y":1062,"w":384,"h":474,"z":2.6}]},"aneis":{"w":941,"h":1672,"itens":[{"a":"aneis-planeta","x":0,"y":0,"w":941,"h":881,"z":4.5},{"a":"aneis-lua1","x":175,"y":190,"w":79,"h":79,"z":6.5},{"a":"aneis-lua2","x":782,"y":925,"w":81,"h":81,"z":3.0},{"a":"aneis-pedrinha","x":473,"y":728,"w":27,"h":27,"z":2.2}]},"asteroides":{"w":941,"h":1672,"itens":[{"a":"asteroides-g1","x":0,"y":0,"w":297,"h":354,"z":1.5},{"a":"asteroides-g2","x":0,"y":824,"w":213,"h":356,"z":1.35},{"a":"asteroides-g3","x":0,"y":1357,"w":482,"h":315,"z":1.2},{"a":"asteroides-g4","x":795,"y":448,"w":146,"h":265,"z":1.7},{"a":"asteroides-g5","x":769,"y":1084,"w":172,"h":468,"z":1.45},{"a":"asteroides-m1","x":601,"y":1033,"w":126,"h":117,"z":2.6},{"a":"asteroides-m2","x":799,"y":961,"w":95,"h":79,"z":2.9},{"a":"asteroides-m3","x":190,"y":702,"w":70,"h":70,"z":3.2},{"a":"asteroides-m4","x":0,"y":696,"w":85,"h":97,"z":2.4},{"a":"asteroides-m5","x":618,"y":1408,"w":83,"h":61,"z":3.0},{"a":"asteroides-m6","x":485,"y":1518,"w":76,"h":79,"z":2.8},{"a":"asteroides-m7","x":68,"y":463,"w":66,"h":65,"z":3.4},{"a":"asteroides-m8","x":284,"y":1141,"w":65,"h":47,"z":3.6},{"a":"asteroides-planeta","x":634,"y":337,"w":273,"h":273,"z":7.0}]},"sistema":{"w":941,"h":1672,"itens":[{"a":"sistema-terra","x":0,"y":820,"w":359,"h":561,"z":2.8},{"a":"sistema-anelado","x":574,"y":534,"w":367,"h":199,"z":4.2},{"a":"sistema-sol","x":368,"y":720,"w":205,"h":205,"z":7.0},{"a":"sistema-a","x":200,"y":432,"w":131,"h":133,"z":5.4},{"a":"sistema-b","x":198,"y":688,"w":87,"h":87,"z":6.0},{"a":"sistema-c","x":670,"y":940,"w":173,"h":175,"z":3.6},{"a":"sistema-d","x":617,"y":836,"w":53,"h":55,"z":8.0}]},"nebulosa":{"w":941,"h":1672,"itens":[{"a":"nebulosa-veu","x":0,"y":0,"w":941,"h":1672,"z":2.4,"veu":1}]}};

  // por arte: o que fica no meio da tela estreita (fx) e para onde a câmera se aproxima (vx, vy)
  const MIRA = {
    abertura: { fx: .56, vx: .65, vy: .37 }, aneis: { fx: .56, vx: .72, vy: .27 }, nebulosa: { fx: .5, vx: .5, vy: .46 },
    asteroides: { fx: .5, vx: .6, vy: .4 }, sistema: { fx: .5, vx: .5, vy: .49, inteiro: true }, // o sistema cabe inteiro na largura
  };
  /* O roteiro da câmera. Cada cena: arte, onde fica o texto (b embaixo, t em cima, c no meio) e o trajeto:
     [zoom, u, v] de partida e de chegada (u, v = ponto da arte que a lente acompanha) e o avanço z entre as camadas. */
  const R = (arte, texto, de, ate, z = 0) => ({ arte, texto, de, ate, z });
  const PARADAS = {
    vazio: R('abertura', 'b', [1, .5, .5], [1.08, .55, .45]),
    abertura: R('abertura', 'b', [1, .5, .5], [1.14, .56, .44]),
    comeco: R('abertura', 'b', [1.75, .64, .37], [2, .66, .34], .5),            // chega perto do planeta anelado
    dias: R('nebulosa', 't', [1.25, .2, .14], [1.45, .42, .4]),                 // atravessa a nebulosa de cima para baixo
    paginas: R('nebulosa', 'b', [1.55, .2, .5], [1.85, .3, .32]),
    suspense: R('aneis', 'b', [1, .5, .42], [1.08, .55, .38]),                  // o planeta inteiro aparece
    tempo: R('aneis', 'b', [1.3, .68, .26], [1.9, .76, .22], .6),               // aproximação
    ofensiva: R('aneis', 'b', [2, .1, .36], [2, .56, .28], .4),                 // desliza ao longo dos anéis
    mes: R('aneis', 'c', [1.6, .7, .6], [1.75, .84, .56]),
    capitulos: R('aneis', 'c', [1.5, .2, .78], [1.5, .45, .7]),
    horario: R('aneis', 'c', [1.55, 0, .42], [1.45, .2, .46]),                    // a luz dourada no horizonte
    medalhas: R('asteroides', 'c', [1.05, .5, .5], [1.3, .55, .45], .3),
    'suspense-livros': R('asteroides', 'b', [1.3, .7, .3], [1.6, .8, .27], .2),
    top5: R('asteroides', 'c', [1.35, .15, .12], [1.35, .2, .3]),
    destaque: R('asteroides', 'c', [1.55, .82, .27], [1.75, .78, .3], .2),
    galeria: R('asteroides', 'c', [1.4, .2, .84], [1.35, .45, .72]),
    genero: R('asteroides', 'c', [1.3, .85, .72], [1.3, .7, .6], .1),
    quiz: R('nebulosa', 'c', [1.2, .8, .16], [1.3, .62, .3]),
    palavras: R('nebulosa', 'c', [1.6, .18, .8], [1.5, .34, .68]),
    memoria: R('nebulosa', 'c', [1.1, .5, .5], [1.22, .5, .46]),
    perfil: R('nebulosa', 'c', [1.7, .85, .5], [1.5, .66, .44]),
    constelacao: R('nebulosa', 't', [1.15, .3, .5], [1.35, .55, .6]),
    fim: R('sistema', 'b', [2.5, .5, .49], [1, .5, .5]),                        // afasta e revela o conjunto
  };
  const FUNDO = 14; // distância do céu

  /* ---------- o pincel: retângulos com imagem, desenhados pela placa de vídeo ---------- */
  // modos: 0 normal, 1 clarear (screen), 2 somar. Sem WebGL, o mesmo pedido vai para o canvas comum.
  function criarPincel(tela) {
    const gl = tela.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) {
      const g = tela.getContext('2d', { alpha: false }), MODOS = ['source-over', 'screen', 'lighter'];
      return {
        tipo: '2d', preparar() {}, soltar() {},
        limpar() { g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#04060f'; g.fillRect(0, 0, tela.width, tela.height); },
        quad(img, x, y, w, h, alfa, modo = 0, giro = 0) {
          g.globalAlpha = Math.min(1, alfa); g.globalCompositeOperation = MODOS[modo];
          if (!giro) return g.drawImage(img, x, y, w, h);
          g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(giro); g.drawImage(img, -w / 2, -h / 2, w, h); g.restore();
        },
      };
    }
    let prog, pos, uTela, uAlfa, texturas = new Map(), modoAtual = -1;
    const montar = () => {
      const parte = (tipo, fonte) => { const x = gl.createShader(tipo); gl.shaderSource(x, fonte); gl.compileShader(x); gl.attachShader(prog, x); };
      prog = gl.createProgram();
      parte(gl.VERTEX_SHADER, 'attribute vec4 p;uniform vec2 tela;varying vec2 uv;void main(){uv=p.zw;gl_Position=vec4(p.x/tela.x*2.-1.,1.-p.y/tela.y*2.,0.,1.);}');
      parte(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D t;uniform float a;varying vec2 uv;void main(){gl_FragColor=texture2D(t,uv)*a;}');
      gl.linkProgram(prog); gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      pos = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(pos); gl.vertexAttribPointer(pos, 4, gl.FLOAT, false, 0, 0);
      uTela = gl.getUniformLocation(prog, 'tela'); uAlfa = gl.getUniformLocation(prog, 'a');
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.enable(gl.BLEND);
      texturas = new Map(); modoAtual = -1;
    };
    montar();
    tela.addEventListener('webglcontextlost', ev => ev.preventDefault());
    tela.addEventListener('webglcontextrestored', () => { montar(); desenhar(); });
    const textura = img => {
      let t = texturas.get(img);
      if (t) { gl.bindTexture(gl.TEXTURE_2D, t); return t; }
      t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      texturas.set(img, t);
      return t;
    };
    const v = new Float32Array(16);
    return {
      tipo: 'webgl',
      preparar: textura, // envia para a placa assim que a imagem chega, e não no meio da viagem
      soltar() { texturas.forEach(t => gl.deleteTexture(t)); texturas.clear(); },
      limpar() { gl.viewport(0, 0, tela.width, tela.height); gl.uniform2f(uTela, tela.width, tela.height); gl.clearColor(4 / 255, 6 / 255, 15 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
      quad(img, x, y, w, h, alfa, modo = 0, giro = 0) {
        textura(img);
        if (modo !== modoAtual) { modoAtual = modo; gl.blendFunc(gl.ONE, [gl.ONE_MINUS_SRC_ALPHA, gl.ONE_MINUS_SRC_COLOR, gl.ONE][modo]); }
        const cx = x + w / 2, cy = y + h / 2, c = Math.cos(giro), sn = Math.sin(giro);
        for (let i = 0; i < 4; i++) {
          const u = i & 1, t = i >> 1, dx = (u - .5) * w, dy = (t - .5) * h;
          v[i * 4] = cx + dx * c - dy * sn; v[i * 4 + 1] = cy + dx * sn + dy * c; v[i * 4 + 2] = u; v[i * 4 + 3] = t;
        }
        gl.uniform1f(uAlfa, Math.min(1, alfa));
        gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
    };
  }

  /* As luzes e sombras são desenhadas uma vez, pequenas, e depois só esticadas. */
  const pintados = new Map();
  function pintado(chave, w, h, como) {
    let c = pintados.get(chave);
    if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; como(c.getContext('2d'), w, h); pintados.set(chave, c); }
    return c;
  }
  const brilho = (chave, paradas, t = 128) => pintado(chave, t, t, g => {
    const d = g.createRadialGradient(t / 2, t / 2, 0, t / 2, t / 2, t / 2);
    paradas.forEach(([onde, cor]) => d.addColorStop(onde, cor));
    g.fillStyle = d; g.fillRect(0, 0, t, t);
  });
  const ponto = cor => brilho('ponto' + cor, [[0, cor], [.55, cor], [1, cor + (cor.length === 4 ? '0' : '00')]], 32);

  const imagens = new Map();
  function imagem(nome) {
    let i = imagens.get(nome);
    if (!i) {
      i = new Image(); i.decoding = 'async';
      const pronta = () => { i.pronta = true; if (e.tela?.isConnected) e.p?.preparar(i); if (e.calmo) desenhar(); };
      // decodifica fora do desenho, para a viagem não engasgar quando a imagem chegar
      i.onload = () => i.decode().then(pronta, pronta);
      i.onerror = () => imagens.delete(nome);
      i.src = `arte/${nome}.webp`;
      imagens.set(nome, i);
    }
    return i;
  }
  const carregarArte = a => { imagem(a); ARTES[a].itens.forEach(x => imagem(x.a)); };

  const e = { tela: null, p: null, leve: false, lentos: 0, W: 0, H: 0, dpr: 1, quadro: 0, antes: 0, relogio: 0, percurso: 0, velocidade: 0,
    arte: '', cena: '', cam: [0, 0, 0, 1, .5, .5], voo: null, parado: 0, leitura: 0, calmo: false, pausado: false, estrelas: [], rochas: [] };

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
    const r = e.tela.getBoundingClientRect(), dpr = Math.min(e.leve ? 1 : 1.5, devicePixelRatio || 1); // a arte tem 941 px: mais que isso só custa
    const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr));
    if (W === e.W && H === e.H) return;
    e.tela.width = e.W = W; e.tela.height = e.H = H; e.dpr = dpr;
  }

  /* Uma arte vista pela câmera. z <= 0 afasta; camada perto cresce e se desloca mais que a distante. */
  function pintarArte(arte, cam, alfa) {
    if (alfa <= .003) return;
    const A = ARTES[arte], M = MIRA[arte], { W, H } = e;
    const limite = (v, tam, tela) => Math.min(0, Math.max(tela - tam, v));
    // onde a arte fica na tela: o céu sempre cobre; os astros podem caber inteiros na largura, mais para o alto
    const enquadrar = k => { const x = limite(W / 2 - M.fx * A.w * k, A.w * k, W), y = (H - A.h * k) / 2; return { k, x, y, vx: x + M.vx * A.w * k, vy: y + M.vy * A.h * k }; };
    const ceu = enquadrar(Math.max(W / A.w, H / A.h) * 1.1);
    const astros = M.inteiro ? { k: W / A.w, x: 0, y: -H * .085, vx: W * M.vx, vy: -H * .085 + M.vy * A.h * W / A.w } : ceu;
    // a lente: aproxima (zoom por igual) e acompanha um ponto da arte, sem nunca descobrir a beirada do céu
    const zoom = cam[3] || 1, Fx = ceu.x + cam[4] * A.w * ceu.k, Fy = ceu.y + cam[5] * A.h * ceu.k, Tx = W / 2, Ty = H * .46;
    const solta = Math.min(1, (zoom - 1) * 2.5); // sem aproximação, fica o enquadramento original
    const Mx = Fx + (Tx - Fx) * solta, My = Fy + (Ty - Fy) * solta;
    const sx = Mx + (ceu.x - Fx) * zoom, sy = My + (ceu.y - Fy) * zoom;
    const ox = limite(sx, A.w * ceu.k * zoom, W) - sx, oy = limite(sy, A.h * ceu.k * zoom, H) - sy;
    const lente = (img, px, py, pw, ph, a, modo, teto) => {
      let x = Mx + (px - Fx) * zoom + ox, y = My + (py - Fy) * zoom + oy;
      const w = pw * zoom, h = ph * zoom;
      if (teto) { x = limite(x, w, W); y = limite(y, h, H); }
      if (x > W || y > H || x + w < 0 || y + h < 0) return;
      e.p.quad(img, x, y, w, h, a, modo);
    };
    const camada = (nome, x, y, w, h, z, extra, teto, modo) => {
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
      lente(img, px, py, pw, ph, alfa * (extra ?? 1), modo, teto);
    };
    camada(arte, 0, 0, A.w, A.h, FUNDO, 1, 1.5);
    const itens = [...A.itens].sort((a, b) => b.z - a.z);
    itens.forEach((it, i) => {
      if (it.veu) return camada(it.a, it.x, it.y, it.w, it.h, it.z, .55 * Math.max(0, Math.min(1, (it.z - cam[2] - .25) / .9)), 0, 1);
      // o que está solto flutua um pouco; o sol respira
      const solto = !e.calmo && it.z < 8 && it.x > 1 && it.y > 1 && it.x + it.w < A.w - 1 && it.y + it.h < A.h - 1 && !/mundos|planeta$|anelado|terra|perto/.test(it.a);
      const fx = solto ? Math.sin(e.relogio * .21 + i * 2.1) * 4 : 0, fy = solto ? Math.cos(e.relogio * .17 + i * 1.3) * 5 : 0;
      camada(it.a, it.x + fx, it.y + fy, it.w, it.h, it.z);
      if (it.a === 'sistema-sol') {
        const { k: escala, x: x0, y: y0, vx, vy } = astros;
        const s = it.z / Math.max(.22, it.z - cam[2]), cx = vx + (x0 + (it.x + it.w / 2) * escala - vx) * s, cy = vy + (y0 + (it.y + it.h / 2) * escala - vy) * s, raio = it.w * escala * s * (1.7 + Math.sin(e.relogio * 1.3) * .1);
        lente(brilho('sol', [[0, '#ffc06a8c'], [.15, '#ffc06a8c'], [.45, '#e8804a45'], [1, '#9a50c000']]), cx - raio, cy - raio, raio * 2, raio * 2, alfa, 2);
      }
    });
  }

  /* Estrelas em três dimensões: passam pela câmera e, na velocidade, viram riscos. */
  function pintarEstrelas() {
    const { W, H, dpr } = e, cx = W / 2, cy = H * .45, rasto = Math.min(.13, Math.abs(e.velocidade) * .045);
    for (let i = 0; i < e.estrelas.length; i += e.leve ? 2 : 1) {
      const s = e.estrelas[i], z = (((s.z - e.percurso) % 5) + 5) % 5 + .12;
      const x = cx + s.x / z * W * .55, y = cy + s.y / z * W * .55;
      if (x < 0 || x > W || y < 0 || y > H) continue;
      const luz = Math.min(1, (5.12 - z) / 2.5) * Math.min(1, z * 1.4) * (.75 + Math.sin(e.relogio * 1.7 + s.z * 9) * .25);
      const raio = Math.min(2.1, .42 + s.t * .5 / z) * dpr;
      if (rasto > .02) {
        const zr = Math.max(z * .82, z + rasto * Math.sign(e.velocidade)); // perto da câmera o risco não dispara
        const x2 = cx + s.x / zr * W * .55, y2 = cy + s.y / zr * W * .55, longo = Math.hypot(x2 - x, y2 - y) + raio;
        e.p.quad(ponto(s.cor), (x + x2) / 2 - longo / 2, (y + y2) / 2 - raio / 2, longo, raio, luz * .7, 0, Math.atan2(y2 - y, x2 - x));
      } else e.p.quad(ponto(s.cor), x - raio, y - raio, raio * 2, raio * 2, luz);
    }
  }

  /* Rochas soltas que passam rente pelas laterais enquanto a câmera atravessa o campo. */
  function pintarRochas(forca) {
    if (forca <= .01) return;
    const { W, H } = e;
    for (const r of e.rochas) {
      const img = imagem(r.nome);
      if (!img.pronta) continue;
      const z = (((r.z - e.percurso) % 3) + 3) % 3 + .28;
      const tam = img.naturalWidth * (W / 941) * .8 / z, alto = tam * img.naturalHeight / img.naturalWidth, x = W / 2 + r.x / z * W * .75, y = H * .45 + r.y / z * H * .32;
      if (x < -tam || x > W + tam || y < -tam || y > H + tam) continue;
      e.p.quad(img, x - tam / 2, y - alto / 2, tam, alto, forca * Math.min(1, (3.28 - z) / 1.2) * Math.min(1, (z - .28) * 4), 0, r.g + e.relogio * r.v);
    }
  }

  /* Bancos de gás que crescem do fundo e saem pelas laterais: é o que dá a sensação de atravessar. */
  function pintarNuvens(forca) {
    if (forca <= .01) return;
    const { W, H } = e;
    const nuvens = (e.leve ? e.nuvens.filter((_, i) => i % 2 === 0) : e.nuvens).map(n => ({ ...n, p: (((n.z - e.percurso) % 3) + 3) % 3 + .22 })).sort((a, b) => b.p - a.p);
    for (const n of nuvens) {
      const img = imagem(n.nome);
      if (!img.pronta) continue;
      const tam = W * .95 / n.p, x = W / 2 + n.x / n.p * W * .6, y = H * .46 + n.y / n.p * H * .3;
      if (x < -tam / 2 || x > W + tam / 2 || y < -tam / 2 || y > H + tam / 2) continue;
      e.p.quad(img, x - tam / 2, y - tam / 2, tam, tam, forca * Math.min(1, (3.22 - n.p) / 1.3) * Math.min(1, (n.p - .22) * 2.6), 1, n.g);
    }
  }

  /* A travessia da nebulosa entre um destino e outro: o véu passa pela câmera. */
  function atravessar(p, sentido) {
    const { W, H } = e, forca = Math.sin(Math.PI * p);
    if (forca <= .01) return;
    const desenha = (img, s, a, modo) => {
      if (!img.pronta) return;
      const k = Math.max(W / 941, H / 1672) * s;
      e.p.quad(img, W / 2 - 470 * k, H / 2 - 836 * k, 941 * k, 1672 * k, a, modo);
    };
    const t = sentido < 0 ? 1 - p : p;
    desenha(imagem('nebulosa'), 1.05 + t * .35, Math.pow(forca, 3) * .55, 0);
    desenha(imagem('nebulosa-veu'), 1 + t * 1.6, forca * .9, 1);
    pintarNuvens(Math.min(1, forca * 1.5));
    // um clarão suave no meio da passagem
    const raio = H * .55;
    e.p.quad(brilho('clarao', [[0, '#c9b4ff'], [1, '#3b2b7400']]), W / 2 - raio, H * .45 - raio, raio * 2, raio * 2, Math.pow(forca, 4) * .26, 1);
  }

  /* Escurece só do lado em que o texto está, para a arte continuar à mostra no resto. */
  function sombra() {
    const { W, H } = e, tipo = (PARADAS[e.cena] || PARADAS.vazio).texto;
    const w = 96, h = Math.max(2, Math.round(96 * H / W));
    const veu = pintado(`sombra-${tipo}-${h}`, w, h, g => {
      let d;
      const cor = a => `rgba(2,4,14,${a})`;
      if (tipo === 'b') {
        d = g.createLinearGradient(0, 0, 0, h);
        [[0, .32], [.16, 0], [.4, 0], [.62, .68], [1, .9]].forEach(([p, a]) => d.addColorStop(p, cor(a)));
      } else if (tipo === 't') {
        d = g.createLinearGradient(0, 0, 0, h);
        [[0, .82], [.34, .62], [.55, .1], [1, .25]].forEach(([p, a]) => d.addColorStop(p, cor(a)));
      } else {
        d = g.createRadialGradient(w / 2, h * .48, 0, w / 2, h * .48, h * .6);
        [[0, .58], [.6, .38], [1, .08]].forEach(([p, a]) => d.addColorStop(p, cor(a)));
      }
      g.fillStyle = d; g.fillRect(0, 0, w, h);
    });
    e.p.quad(veu, 0, 0, W, H, e.leitura);
  }

  const suave = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const acelera = p => p * p * p, freia = p => 1 - Math.pow(1 - p, 3);
  const entre = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
  const corta = p => Math.max(0, Math.min(1, p));

  /* A câmera segue o trajeto da cena devagar e freando; a abertura e o final levam mais tempo. */
  function camParada() {
    const r = PARADAS[e.cena] || PARADAS.vazio, t = e.parado;
    const p = e.calmo ? 1 : suave(corta(t / (e.cena === 'fim' ? 8 : 11)));
    const [k, u, v] = entre(r.de, r.ate, p);
    const onda = e.calmo ? 0 : 1;
    const z = r.z * p + (e.cena === 'abertura' && !e.calmo ? -.6 * (1 - freia(corta(t / 10))) : 0);
    return [Math.sin(t * .23) * 12 * onda, Math.cos(t * .19) * 9 * onda - 9 * onda, z, k, u, v];
  }

  function desenhar() {
    if (!e.tela?.isConnected) return;
    medir();
    e.p.limpar();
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
      // se os quadros atrasam em sequência, alivia: menos resolução, menos estrelas e nuvens
      if (!e.leve) { e.lentos = dt > .024 ? e.lentos + 1 : Math.max(0, e.lentos - 1); if (e.lentos > 30) e.leve = true; }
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
          const saida = acelera(corta(p / .55));
          v.camDe = [v.de3[0] * (1 + p), v.de3[1], v.de3[2] + lado * 2.1 * saida, v.de3[3] * (1 + .25 * lado * saida), v.de3[4], v.de3[5]];
          e.cam = [destino[0] + lado * 190 * (1 - freia(p)), destino[1], destino[2] - lado * 3.2 * (1 - freia(corta((p - .3) / .7))), destino[3], destino[4], destino[5]];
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
    if (!e.tela) {
      // uma tela só para o app todo: o iPhone limita quantas podem usar a placa de vídeo
      e.tela = document.createElement('canvas');
      e.tela.className = 'retro-ceu-3d';
      e.tela.setAttribute('aria-hidden', 'true');
      e.p = criarPincel(e.tela);
      povoar();
    }
    if (e.tela.parentNode !== dialogo) {
      dialogo.prepend(e.tela);
      e.W = e.H = 0; e.arte = ''; e.cena = ''; e.voo = null; e.lentos = 0;
    }
    const parada = PARADAS[cena] || PARADAS.vazio, arte = parada.arte, antes = e.arte, camDe = [...e.cam];
    Object.assign(e, { calmo, pausado: false, antes: 0 });
    carregarArte(arte);
    carregarArte('nebulosa');
    for (let i = 1; i <= 4; i++) imagem('nuvem' + i);
    // a próxima parada já vai sendo baixada
    const ordem = Object.keys(PARADAS), prox = ordem.slice(ordem.indexOf(cena) + 1).map(c => PARADAS[c].arte).find(a => a !== arte);
    if (prox) setTimeout(() => carregarArte(prox), 600);
    Object.assign(e, { arte, cena, parado: 0 });
    if (calmo) { e.voo = null; e.cam = camParada(); e.leitura = 1; e.velocidade = 0; desenhar(); aoChegar?.(); return; }
    const mesma = antes === arte;
    if (!antes) { e.voo = null; e.cam = camParada(); e.leitura = .2; aoChegar?.(); }
    else {
      const longe = !mesma, dur = longe ? 3.1 : 1.9;
      e.voo = { t: 0, dur, mesma, longe, sentido, de: antes, de3: camDe, camDe, aoChegar, avisou: false };
      if (!mesma) e.cam = [0, 0, -3.2 * sentido, ...parada.de];
    }
    desenhar();
    agendar();
  }

  /* Uma das artes, montada e parada, para as imagens que se salvam. u é o ponto que fica no meio da largura. */
  async function retrato(g, W, H, arte = 'sistema', u = MIRA[arte].fx) {
    const A = ARTES[arte], nomes = [arte, ...A.itens.map(x => x.a)];
    nomes.forEach(imagem);
    await Promise.all(nomes.map(n => imagem(n).decode().catch(() => {})));
    const k = Math.max(W / A.w, H / A.h), x0 = Math.min(0, Math.max(W - A.w * k, W / 2 - u * A.w * k)), y0 = (H - A.h * k) / 2;
    const pinta = (nome, x, y, w, h, veu) => {
      const i = imagem(nome);
      if (!i.naturalWidth) return;
      g.globalCompositeOperation = veu ? 'screen' : 'source-over'; g.globalAlpha = veu ? .5 : 1;
      g.drawImage(i, x0 + x * k, y0 + y * k, w * k, h * k);
    };
    pinta(arte, 0, 0, A.w, A.h);
    A.itens.forEach(it => pinta(it.a, it.x, it.y, it.w, it.h, it.veu));
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }

  return {
    ir, retrato,
    ladoDoTexto: cena => (PARADAS[cena] || PARADAS.vazio).texto,
    /* Termina a viagem na hora: chega ao destino e mostra o texto. */
    pular() { const v = e.voo; if (!v) return; e.voo = null; e.cam = camParada(); e.leitura = 1; e.velocidade = 0; if (!v.avisou) v.aoChegar?.(); desenhar(); },
    pausar(sim) { e.pausado = sim; e.antes = 0; agendar(); },
    parar() { cancelAnimationFrame(e.quadro); e.quadro = 0; e.p?.soltar(); e.tela?.remove(); e.arte = ''; },
    precarregar: () => carregarArte('abertura'),
    estado: () => ({ motor: e.p?.tipo, leve: e.leve, arte: e.arte, cena: e.cena, voando: !!e.voo, pausado: e.pausado, cam: [...e.cam], carregadas: [...imagens.values()].filter(i => i.pronta).length }),
  };
})();
