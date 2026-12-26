// Fundo de universo, desenhado no próprio aparelho: nenhuma imagem para baixar.
// Cada aba é uma parada da mesma viagem: o céu e as estrelas continuam, o astro principal muda.
(() => {
  const tela = document.createElement('canvas');
  tela.id = 'universo';
  tela.setAttribute('aria-hidden', 'true');
  document.body.prepend(tela);
  const g = tela.getContext('2d');
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const DOIS_PI = Math.PI * 2;

  let L = 0, A = 0, escala = 1, cena = 'entrada', fundo = null, anterior = null, troca = 1;
  let estrelas = [], cadente = null, proxima = 2500, antes = 0, quadro = 0;
  const prontas = new Map();

  /* ---------- sorteio e ruído ---------- */
  // Sorteio com semente: o céu é sempre o mesmo, não muda a cada abertura.
  const sorteio = semente => () => {
    let t = semente = (semente + 0x6d2b79f5) | 0;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const rede = Float32Array.from({ length: 65536 }, sorteio(5));
  function ruido(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const em = (a, b) => rede[((b & 255) << 8) | (a & 255)];
    const cima = em(xi, yi) + (em(xi + 1, yi) - em(xi, yi)) * u;
    const baixo = em(xi, yi + 1) + (em(xi + 1, yi + 1) - em(xi, yi + 1)) * u;
    return cima + (baixo - cima) * v;
  }
  function nuvem(x, y, camadas = 5) {
    let soma = 0, peso = .5;
    for (let i = 0; i < camadas; i++) { soma += ruido(x, y) * peso; x = x * 2.03 + 17; y = y * 2.03 + 31; peso *= .5; }
    return soma;
  }
  // Fios finos, como os filamentos de gás das nebulosas.
  const fio = (x, y) => { const f = 1 - Math.abs(nuvem(x, y) * 2 - .97); return f > 0 ? f * f * f * f * f * f : 0; };

  /* ---------- peças ---------- */
  function mancha(c, x, y, raio, cor, forca) {
    const d = c.createRadialGradient(x, y, 0, x, y, raio);
    d.addColorStop(0, `rgba(${cor},${forca})`);
    d.addColorStop(.5, `rgba(${cor},${forca * .35})`);
    d.addColorStop(1, `rgba(${cor},0)`);
    c.fillStyle = d;
    c.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  }

  const ponto = (c, x, y, r, cor) => { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, DOIS_PI); c.fill(); };

  // Céu e gás são somados em número, numa imagem menor que depois é ampliada: fica liso, sem trama.
  function gas(c, w, h, r, nuvens, especial) {
    const passo = Math.max(2, Math.round(Math.sqrt(w * h / 190000)));
    const W = Math.ceil(w / passo), H = Math.ceil(h / passo);
    const pequeno = document.createElement('canvas');
    pequeno.width = W;
    pequeno.height = H;
    const p = pequeno.getContext('2d'), img = p.createImageData(W, H), m = Math.max(w, h);
    const cor = [0, 0, 0];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = i * passo, y = j * passo, t = j / H;
      cor[0] = 6 - t * 5; cor[1] = 9 - t * 7; cor[2] = 25 - t * 17;
      for (const [nx, ny, raio, rgb, forca, semente] of nuvens) {
        const dx = (x - nx) / raio, dy = (y - ny) / raio, d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const u = x / m * 7 + semente, v = y / m * 7 + semente;
        const torce = nuvem(u * .8, v * .8, 3) * 3;
        const massa = nuvem(u + torce, v + torce);
        const a = (1 - d) * (1 - d) * forca * (Math.max(0, massa - .25) ** 1.7 * 3.2 + fio(u * 1.6 + torce, v * 1.6) * .5);
        cor[0] += rgb[0] * a; cor[1] += rgb[1] * a; cor[2] += rgb[2] * a;
      }
      especial?.(x, y, cor);
      const k = (j * W + i) * 4, grao = r() - .5;
      img.data[k] = cor[0] + grao; img.data[k + 1] = cor[1] + grao; img.data[k + 2] = cor[2] + grao; img.data[k + 3] = 255;
    }
    p.putImageData(img, 0, 0);
    c.imageSmoothingQuality = 'high';
    c.drawImage(pequeno, 0, 0, W * passo, H * passo);
  }

  function poeira(c, r, w, h, quantas, inclina = -.62) {
    c.save();
    c.translate(w / 2, h * .48);
    c.rotate(inclina);
    const meio = Math.hypot(w, h) / 2, larg = Math.min(w, h) * .24;
    for (let i = 0; i < quantas; i++) {
      ponto(c, (r() * 2 - 1) * meio, (r() + r() - 1) * larg, r() * .7 + .15, `rgba(225,232,255,${r() * .5})`);
    }
    c.restore();
    // estrelas distantes espalhadas, de várias cores
    const cores = ['255,255,255', '180,205,255', '255,214,170', '255,170,140'];
    for (let i = 0; i < w * h / 1100; i++) ponto(c, r() * w, r() * h, r() * r() * 1.1 + .15, `rgba(${cores[(r() * 4) | 0]},${.15 + r() * .6})`);
  }

  const mistura = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));

  /* ---------- estrela magnética ---------- */
  const EIXO = .62; // inclinação do eixo magnético na tela
  const magnetar = () => {
    const largo = L > 700;
    return { x: L * (largo ? .86 : .74), y: A * 1.15 * (largo ? .3 : .17), R: Math.max(34, Math.min(L, A * 1.15) * (largo ? .07 : .11)) };
  };
  // Linhas do campo magnético, em raios da estrela: saem de um polo e voltam pelo outro.
  const sorteioCampo = sorteio(91);
  const linhas = Array.from({ length: 30 }, (_, i) => ({
    tam: i < 8 ? 1.6 + sorteioCampo() * 1.2 : 2.8 + sorteioCampo() ** 1.5 * 5,
    giro: sorteioCampo() * DOIS_PI, forca: .35 + sorteioCampo() * .65,
  }));
  // Ponto da linha no instante t (0 a 1), e se ele está escondido atrás da estrela.
  function noCampo(linha, t) {
    const t0 = Math.asin(Math.sqrt(1 / linha.tam)), th = t0 + (Math.PI - 2 * t0) * t, raio = linha.tam * Math.sin(th) ** 2;
    const lado = raio * Math.sin(th), px = lado * Math.cos(linha.giro), py = -raio * Math.cos(th);
    const x = px * Math.cos(EIXO) - py * Math.sin(EIXO), y = px * Math.sin(EIXO) + py * Math.cos(EIXO);
    return [x, y, lado * Math.sin(linha.giro) < 0 && x * x + y * y < 1];
  }

  function estrelaMagnetica(c, r, x, y, R) {
    c.save();
    c.translate(x, y);
    c.globalCompositeOperation = 'lighter';
    mancha(c, 0, 0, R * 7, '20,110,255', .26);
    mancha(c, 0, 0, R * 3, '40,170,255', .45);
    c.lineCap = 'round';
    for (const linha of linhas) {
      // cada linha é um brilho largo e fraco com um fio claro por dentro
      for (const [grossura, cor, alfa] of [[R * .16, '30,130,255', .07], [R * .05, '60,175,255', .2], [1.1, '190,235,255', .55]]) {
        c.strokeStyle = `rgba(${cor},${alfa * linha.forca})`;
        c.lineWidth = grossura;
        c.beginPath();
        let solto = true;
        for (let k = 0; k <= 80; k++) {
          const [px, py, atras] = noCampo(linha, k / 80);
          if (atras) solto = true;
          else { c[solto ? 'moveTo' : 'lineTo'](px * R, py * R); solto = false; }
        }
        c.stroke();
      }
      if (r() < .7) { const [px, py, atras] = noCampo(linha, .2 + r() * .6); if (!atras) mancha(c, px * R, py * R, R * .16, '170,225,255', .8 * linha.forca); }
    }
    c.restore();

    // a superfície: branca e azul, fervendo, mais escura na borda
    const lado = Math.min(520, Math.ceil(R * 2 * escala));
    const bola = document.createElement('canvas');
    bola.width = bola.height = lado;
    const b = bola.getContext('2d'), img = b.createImageData(lado, lado), meio = lado / 2;
    for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) {
      const nx = (i - meio) / meio, ny = (j - meio) / meio, d = nx * nx + ny * ny;
      if (d > 1) continue;
      const nz = Math.sqrt(1 - d), u = Math.atan2(nx, nz) * 3, v = ny * 3.4;
      const grao = nuvem(u * 2.4 + nuvem(u * 3, v * 3) * 2, v * 2.4), veio = fio(u * 1.7 + 8, v * 1.7);
      const claro = Math.max(0, Math.min(1, (grao - .36) * 2.6 + veio * .6 + nz * .25));
      const cor = mistura([50, 175, 255], [235, 253, 255], claro), borda = (1 - nz) ** 2;
      const k = (j * lado + i) * 4;
      img.data[k] = cor[0] * (1 - borda * .6) + 40 * borda;
      img.data[k + 1] = cor[1] * (1 - borda * .35);
      img.data[k + 2] = cor[2];
      img.data[k + 3] = Math.min(1, (1 - Math.sqrt(d)) * meio / 1.5) * 255;
    }
    b.putImageData(img, 0, 0);
    c.drawImage(bola, x - R, y - R, R * 2, R * 2);

    c.save();
    c.translate(x, y);
    c.rotate(EIXO);
    c.globalCompositeOperation = 'lighter';
    mancha(c, 0, 0, R * 1.65, '110,210,255', .5);
    [-1, 1].forEach(polo => { mancha(c, 0, polo * R, R * .75, '190,240,255', .85); mancha(c, 0, polo * R * 1.15, R * .3, '255,255,255', .9); });
    c.restore();
  }

  function galaxia(c, r, x, y, raio, inclina, achata = .46) {
    c.save();
    c.translate(x, y);
    c.rotate(inclina);
    c.scale(1, achata);
    c.globalCompositeOperation = 'lighter';
    mancha(c, 0, 0, raio * 1.25, '90,110,220', .25);
    mancha(c, 0, 0, raio * .7, '210,150,190', .28);
    const passo = (t, braco, folga) => {
      const ang = braco * DOIS_PI / 3 + Math.log(t * 9 + 1) * 3.1 + (r() - .5) * folga, d = t * raio * (.93 + r() * .14);
      return [Math.cos(ang) * d, Math.sin(ang) * d];
    };
    for (let i = 0; i < raio * 30; i++) {
      const t = r() ** .85, [px, py] = passo(t, i % 3, .85 - t * .4);
      ponto(c, px, py, r() * r() * raio / 150 + .25, `rgba(${t < .28 ? '255,224,184' : r() < .1 ? '255,150,190' : '170,198,255'},${.9 - t * .62})`);
    }
    c.globalCompositeOperation = 'source-over'; // veios escuros de poeira entre os braços
    for (let i = 0; i < raio * 3; i++) {
      const t = .12 + r() * .68, [px, py] = passo(t, (i % 3) + .2, .25);
      ponto(c, px, py, r() * raio / 55 + .5, 'rgba(34,14,20,.34)');
    }
    c.globalCompositeOperation = 'lighter';
    mancha(c, 0, 0, raio * .42, '255,214,160', .8);
    mancha(c, 0, 0, raio * .17, '255,250,235', 1);
    c.restore();
  }

  // Eclipse dourado: um mundo escuro na frente da estrela, com a coroa de fogo escapando pelas bordas.
  function eclipse(c, r, x, y, R) {
    const meio = R * 3, res = Math.min(escala, Math.sqrt(900000 / (meio * meio * 4)));
    const lado = Math.ceil(meio * 2 * res);
    const quadro = document.createElement('canvas');
    quadro.width = quadro.height = lado;
    const q = quadro.getContext('2d'), img = q.createImageData(lado, lado);
    const rampa = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
    for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) {
      const px = (i / res - meio) / R, py = (j / res - meio) / R, rho = Math.hypot(px, py);
      if (rho > 3) continue;
      const ang = Math.atan2(py, px), co = Math.cos(ang), se = Math.sin(ang);
      const forte = .55 + Math.max(0, Math.cos(ang - 2.1)) ** 2 * 1.1; // mais aceso embaixo, à esquerda
      const chama = nuvem(co * 7 + rho * 1.5, se * 7 + 5), fina = nuvem(co * 26 + 40, se * 26 + rho * 7);
      const fora = Math.max(0, rho - 1);
      let luz = Math.exp(-(((rho - 1.015) / .022) ** 2)) * 2.2
        + Math.exp(-fora * (11 - chama * 9)) * (.35 + fina * 1.5)
        + Math.exp(-fora * 2.3) * .16;
      luz *= forte * rampa(.985, 1.005, rho) * (1 - rampa(2.4, 3, rho));
      const vr = 255 * (1 - Math.exp(-luz * 1.7)), vg = 255 * (1 - Math.exp(-luz * 1.02)), vb = 255 * (1 - Math.exp(-luz * .3));
      const sombra = 1 - rampa(.985, 1.008, rho);
      const alfa = Math.max(sombra, vr / 255);
      if (alfa < .004) continue;
      const k = (j * lado + i) * 4;
      img.data[k] = vr / alfa; img.data[k + 1] = vg / alfa; img.data[k + 2] = vb / alfa; img.data[k + 3] = alfa * 255;
    }
    q.putImageData(img, 0, 0);

    // círculos e riscos finos em volta, como um mapa de órbitas
    c.save();
    c.translate(x, y);
    c.globalCompositeOperation = 'lighter';
    mancha(c, 0, 0, R * 5, '190,120,30', .14);
    for (let i = 0; i < 26; i++) {
      const raio = R * (1.5 + r() * 2.6), ini = r() * DOIS_PI;
      c.strokeStyle = `rgba(226,176,90,${.05 + r() * .2})`;
      c.lineWidth = .5 + r() * .8;
      c.beginPath();
      c.arc((r() - .5) * R * .25, (r() - .5) * R * .25, raio, ini, ini + 1 + r() * 4.5);
      c.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const a = r() * DOIS_PI, raio = R * (1.7 + r() * 1.6), meia = R * (.7 + r() * 1.8);
      const cx = Math.cos(a) * raio, cy = Math.sin(a) * raio, tx = -Math.sin(a) * meia, ty = Math.cos(a) * meia;
      c.strokeStyle = `rgba(226,176,90,${.05 + r() * .16})`;
      c.lineWidth = .6;
      c.beginPath();
      c.moveTo(cx - tx, cy - ty);
      c.lineTo(cx + tx, cy + ty);
      c.stroke();
    }
    for (let i = 0; i < 700; i++) {
      const a = r() * DOIS_PI, d = R * (1.05 + r() ** 2.2 * 2.8);
      ponto(c, Math.cos(a) * d, Math.sin(a) * d, r() * r() * 1.4 + .15, `rgba(255,${180 + (r() * 60 | 0)},${80 + (r() * 80 | 0)},${.2 + r() * .7})`);
    }
    c.restore();
    c.drawImage(quadro, x - meio, y - meio, meio * 2, meio * 2);
  }

  // Buraco de minhoca: um funil de anéis que encolhem até a passagem de luz.
  // s = 0 é a boca, lá fora; s = 1 é a garganta. (x, y) é o lugar da garganta na tela.
  const INCLINA = .25, ACHATA = .8, FUNDURA = 14, TORCE = 5;
  const minhoca = () => {
    const largo = L > 700;
    const x = L * (largo ? .83 : .68), y = A * 1.15 * (largo ? .42 : .24), R = largo ? Math.min(L * .085, A * .19) : L * .24;
    return { x, y, R, boca: R * .75 * FUNDURA };
  };
  const deitar = (c, x, y) => { c.translate(x, y); c.rotate(INCLINA); c.scale(1, ACHATA); };
  // O anel de profundidade s: os de fora são maiores e ficam deslocados para cima e para a esquerda.
  const anelDe = (boca, s) => { const f = (1 - s) * (1 - s) * boca * -.17; return { x: f, y: f, raio: boca * FUNDURA ** -s }; };
  const noFunil = (boca, s, ang) => { const a = anelDe(boca, s); return [a.x + Math.cos(ang) * a.raio, a.y + Math.sin(ang) * a.raio]; };

  const TONS = [[0, [10, 12, 40]], [.2, [24, 46, 132]], [.42, [62, 92, 205]], [.58, [122, 128, 232]], [.72, [178, 176, 232]], [.86, [244, 218, 196]], [1, [255, 246, 214]]];
  const tom = s => {
    let i = 1;
    while (i < TONS.length - 1 && s > TONS[i][0]) i++;
    return mistura(TONS[i - 1][1], TONS[i][1], (s - TONS[i - 1][0]) / (TONS[i][0] - TONS[i - 1][0]));
  };

  // Cor de cada ponto do funil, somada ao céu.
  function pintarFunil() {
    const { x: tx, y: ty, boca } = minhoca(), co = Math.cos(INCLINA), se = Math.sin(INCLINA);
    return (x, y, cor) => {
      const px = (x - tx) * co + (y - ty) * se, py = (-(x - tx) * se + (y - ty) * co) / ACHATA;
      const fora = s => { const a = anelDe(boca, s); return Math.hypot(px - a.x, py - a.y) - a.raio; };
      if (fora(0) > 0) return;
      let s = 1;
      if (fora(1) > 0) {
        let de = 0, ate = 1;
        for (let i = 0; i < 12; i++) { const m = (de + ate) / 2; fora(m) > 0 ? ate = m : de = m; }
        s = de;
      }
      const a = anelDe(boca, s), ang = Math.atan2(py - a.y, px - a.x), u = ang + s * TORCE;
      const nx = Math.cos(u) * 3.2 + s * 6, ny = Math.sin(u) * 3.2 + s * 3;
      const massa = nuvem(nx, ny), veio = fio(nx * 1.7 + 5, ny * 1.7);
      const luz = Math.max(0, Math.min(1, (s - .68) / .3)); // perto da garganta a luz engole a textura
      const forca = (.12 + Math.max(0, massa - .3) * 2.5 + veio * .7) * (1 - luz) + luz;
      const base = tom(s), entra = Math.min(1, s * 3.5) * .97;
      const rubro = Math.max(0, nuvem(nx * .6 + 40, ny * .6) - .55) * 3 * (1 - s);
      for (let i = 0; i < 3; i++) cor[i] += (base[i] * forca + [150, 30, 60][i] * rubro - cor[i]) * entra;
    };
  }

  // Por cima da luz: a grade do espaço curvado, estrelas presas na espiral e rastros de partículas.
  function buracoDeMinhoca(c, r) {
    const { x, y, boca } = minhoca();
    const curva = (de, ate, passos, onde) => {
      c.beginPath();
      for (let k = 0; k <= passos; k++) {
        const [px, py] = onde(de + (ate - de) * k / passos);
        c[k ? 'lineTo' : 'moveTo'](px, py);
      }
      c.stroke();
    };
    c.save();
    deitar(c, x, y);
    c.globalCompositeOperation = 'lighter';

    c.strokeStyle = 'rgba(190,210,255,.13)';
    c.lineWidth = .7;
    for (let i = 0; i < 46; i++) curva(0, 1, 46, s => noFunil(boca, s, i / 46 * DOIS_PI - s * 1.7));
    for (let k = 0; k <= 16; k++) curva(0, DOIS_PI, 90, ang => noFunil(boca, k / 17, ang));

    for (let i = 0; i < 1500; i++) {
      const s = r() ** 1.15 * .86, u = r() * DOIS_PI, ang = u - s * TORCE, [px, py] = noFunil(boca, s, ang);
      const acesa = nuvem(Math.cos(u) * 3.2 + s * 6, Math.sin(u) * 3.2 + s * 3) > .52;
      const raio = r() * r() * (acesa ? 2.6 : 1.3) + .25;
      ponto(c, px, py, raio, `rgba(${r() < .75 ? '215,232,255' : '255,214,180'},${.25 + r() * .7})`);
      if (acesa && r() < .06) mancha(c, px, py, raio * 7, '130,180,255', .55);
    }

    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const s = .08 + r() * .6, u = r() * DOIS_PI, passo = .08 + r() * .22, giro = 1 + r() * 3.5;
      c.strokeStyle = `rgba(240,246,255,${.22 + r() * .4})`;
      c.lineWidth = .5 + r() * .9;
      curva(0, 1, 24, t => noFunil(boca, s + t * passo, u - t * giro * .35 - s));
      if (i % 3 === 0) {
        const [px, py] = noFunil(boca, s, u - s), t = 7 + r() * 12;
        [[1, .5], [.45, .25]].forEach(([a, b]) => { c.beginPath(); c.ellipse(px, py, t * a, t * b, u, 0, DOIS_PI); c.stroke(); });
        ponto(c, px, py, 1.8, '#fff');
      }
    }

    const fim = anelDe(boca, 1);
    mancha(c, fim.x + fim.raio * .2, fim.y + fim.raio * .35, fim.raio * 1.7, '255,238,196', .8);
    mancha(c, fim.x, fim.y, fim.raio * 3.4, '150,170,255', .28);
    c.restore();
  }

  // Um livro aberto de onde sai uma galáxia. (x, y) é a base da lombada.
  function livroCosmico(c, r, x, y, largura) {
    const k = largura / 200;
    // desenha os dois lados espelhados
    const lados = desenho => [-1, 1].forEach(l => { c.save(); c.translate(x, y); c.scale(k * l, k); desenho(); c.restore(); });
    const pagina = (desce = 0, abre = 0) => {
      c.beginPath();
      c.moveTo(0, 8 + desce);
      c.bezierCurveTo(30, -12 + desce, 65, -10 + desce, 100 + abre, 4 + desce);
      c.lineTo(92 + abre, -28 + desce);
      c.bezierCurveTo(62, -44 + desce, 30, -44 + desce, 0, -24 + desce);
      c.closePath();
    };

    c.save();
    c.globalCompositeOperation = 'lighter';
    mancha(c, x, y - 20 * k, 150 * k, '120,150,255', .2);
    // o facho de luz que sobe do meio das páginas, em camadas para não ter borda marcada
    const facho = c.createLinearGradient(0, y - 10 * k, 0, y - 110 * k);
    facho.addColorStop(0, 'rgba(255,226,170,.06)');
    facho.addColorStop(1, 'rgba(120,150,255,0)');
    c.fillStyle = facho;
    for (let i = 1; i <= 14; i++) {
      const abre = i * 6 * k;
      c.beginPath();
      c.moveTo(x - 6 * k, y - 16 * k);
      c.lineTo(x - abre, y - 110 * k);
      c.lineTo(x + abre, y - 110 * k);
      c.lineTo(x + 6 * k, y - 16 * k);
      c.fill();
    }
    c.restore();

    lados(() => { pagina(9, 6); c.fillStyle = '#2a1c55'; c.fill(); c.strokeStyle = 'rgba(233,216,166,.6)'; c.lineWidth = .7; c.stroke(); });
    lados(() => [6, 4, 2].forEach(d => { pagina(d, d / 2); c.fillStyle = '#b9ad98'; c.fill(); c.strokeStyle = 'rgba(60,45,40,.5)'; c.lineWidth = .5; c.stroke(); }));
    lados(() => {
      pagina();
      const papel = c.createLinearGradient(0, 0, 100, 0);
      papel.addColorStop(0, '#fff4da');
      papel.addColorStop(.25, '#e9ddc6');
      papel.addColorStop(1, '#8e87a8');
      c.fillStyle = papel;
      c.fill();
      c.strokeStyle = 'rgba(80,60,70,.28)'; // linhas de texto
      c.lineWidth = .8;
      for (let i = 0; i < 5; i++) {
        const d = i * 5.6;
        c.beginPath();
        c.moveTo(10, -17 + d);
        c.bezierCurveTo(32, -34 + d, 60, -34 + d, 84, -22 + d);
        c.stroke();
      }
    });

    galaxia(c, r, x, y - 92 * k, 74 * k, -.14, .42);
    // poeira de estrelas subindo das páginas até a galáxia
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 150; i++) {
      const t = r(), px = x + (r() - .5) * (16 + t * 130) * k, py = y - (18 + t * 78) * k;
      ponto(c, px, py, (r() * r() * 1.3 + .2) * Math.max(1, k * .7), `rgba(${r() < .5 ? '255,224,170' : '200,220,255'},${.9 - t * .5})`);
      if (i % 25 === 0) mancha(c, px, py, 7 * k, '255,205,140', .7);
    }
    mancha(c, x, y - 18 * k, 34 * k, '255,236,200', .7);
    c.restore();
  }

  // Uma noite de observação: a Via Láctea sobe do horizonte e um telescópio aponta para o céu.
  function observatorio(c, r, w, h) {
    const largo = w > 700, chao = A * (largo ? .84 : .9);
    const de = [w * (largo ? .71 : .5), chao], ate = [w * (largo ? .99 : 1.05), A * -.05];
    const dx = ate[0] - de[0], dy = ate[1] - de[1], comp = Math.hypot(dx, dy), larg = Math.min(w, A) * (largo ? .2 : .3);
    // onde o ponto está em relação à faixa: t ao longo dela, d para o lado (em larguras)
    const faixa = (x, y) => [((x - de[0]) * dx + (y - de[1]) * dy) / (comp * comp), ((x - de[0]) * -dy + (y - de[1]) * dx) / comp / larg];

    gas(c, w, h, r, [], (x, y, cor) => {
      // céu azul-petróleo, mais claro perto do horizonte
      const alto = Math.max(0, Math.min(1, y / chao));
      cor[0] = 4 + 14 * alto * alto; cor[1] = 11 + 33 * alto; cor[2] = 23 + 36 * alto;
      const [t, d] = faixa(x, y), torto = d + (nuvem(x / 90, y / 90, 3) - .5) * 1.3, perto = Math.exp(-torto * torto * 2.2);
      if (perto > .02) {
        const massa = nuvem(x / 55 + 7, y / 55), miolo = Math.exp(-torto * torto * 9);
        const forca = perto * Math.max(0, massa - .28) * 2.4;
        const poeirento = Math.max(0, nuvem(x / 34 + 21, y / 34 + nuvem(x / 80, y / 80) * 3) - .5) * 4 * miolo;
        const quente = Math.max(0, Math.min(1, (nuvem(x / 130 + 3, y / 130) - .42) * 4)) * miolo;
        const tinta = mistura([70, 130, 170], [255, 196, 140], quente);
        for (let i = 0; i < 3; i++) cor[i] = (cor[i] + tinta[i] * (forca + miolo * .22)) * (1 - Math.min(.75, poeirento));
      }
      // o clarão no horizonte
      const luz = Math.exp(-(((x - de[0]) / (w * .09)) ** 2) - ((y - chao) / (A * .09)) ** 2);
      cor[0] += 210 * luz; cor[1] += 120 * luz; cor[2] += 40 * luz;
    });

    c.save();
    c.globalCompositeOperation = 'lighter';
    const estrela = (x, y, raio, alfa) => ponto(c, x, y, raio, `rgba(${r() < .2 ? '255,224,190' : '205,228,255'},${alfa})`);
    for (let i = 0; i < w * chao / 500; i++) estrela(r() * w, r() * chao * .97, r() * r() * 1.1 + .12, .15 + r() * .65);
    for (let i = 0; i < comp * 3.2; i++) {
      const t = r(), lado = (r() + r() + r() - 1.5) * larg * .8;
      estrela(de[0] + dx * t - dy / comp * lado, de[1] + dy * t + dx / comp * lado, r() * r() * .9 + .15, .2 + r() * .7);
    }
    for (let i = 0; i < 14; i++) {
      const x = r() * w, y = r() * chao * .8;
      mancha(c, x, y, 7, '170,210,255', .5);
      ponto(c, x, y, 1.4, '#fff');
    }
    mancha(c, de[0], chao, A * .1, '255,180,90', .55);
    c.restore();

    // montanhas em duas camadas
    [[-A * .03, '#08131c', 41], [A * .012, '#02060b', 63]].forEach(([sobe, cor, semente]) => {
      c.fillStyle = cor;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 12; x += 12) c.lineTo(x, chao + sobe + (nuvem(x / 170 + semente, semente, 4) - .5) * A * .11);
      c.lineTo(w, h);
      c.fill();
    });

    const alto = largo ? A * .5 : A * .3, k = alto / 270;
    c.save();
    c.translate(w * (largo ? .16 : .74), chao + A * .05);
    c.scale(k, k);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const peca = (pontos, grossura, luz = true) => {
      const traco = (cor, esp, ox) => {
        c.strokeStyle = cor;
        c.lineWidth = esp;
        c.beginPath();
        pontos.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + ox, y));
        c.stroke();
      };
      traco('#01040a', grossura, 0);
      if (luz) traco('rgba(130,185,230,.55)', 1.3, grossura * .32); // o contorno que o céu ilumina
    };
    peca([[0, -138], [-68, 34]], 9);
    peca([[0, -138], [2, 40]], 7);
    peca([[0, -138], [66, 34]], 9);
    peca([[-34, -52], [1, -40], [33, -52]], 3, false);
    peca([[0, -138], [0, -176]], 13);
    peca([[-13, -150], [13, -150]], 9, false);
    peca([[-4, -176], [34, -150]], 6); // haste de ajuste
    ponto(c, 37, -148, 6, '#01040a');

    c.save();
    c.translate(0, -188);
    c.rotate(.62); // o tubo aponta para o alto, à esquerda
    const tubo = (x, largura, altura) => {
      c.fillStyle = '#02060d';
      c.fillRect(x, -altura / 2, largura, altura);
      c.fillStyle = 'rgba(130,185,230,.5)';
      c.fillRect(x, -altura / 2, largura, 1.6);
    };
    tubo(-108, 150, 27);
    tubo(-128, 26, 37); // boca da lente
    tubo(42, 20, 19);
    tubo(62, 16, 11); // ocular
    tubo(-22, 14, 33);
    tubo(12, 8, 31);
    tubo(-58, 52, 8);
    c.translate(0, -24);
    tubo(-50, 60, 10); // luneta buscadora
    c.restore();
    c.restore();
  }

  /* ---------- a Terra e o anel de satélites (a partir de terra.jpg e anel.jpg) ---------- */
  // Pequena, no canto superior direito. O anel ocupa cerca de 2,4 raios para cada lado.
  const terra = () => {
    const largo = L > 700, R = largo ? Math.min(A * .13, L * .072) : L * .08;
    return { x: L - R * (largo ? 2.7 : 2.3), y: R * (largo ? 1.75 : 1.65), R };
  };
  let globo = null, aro = null, reduzido = null, luzes = [];

  // Lê a imagem e devolve um canvas, deixando mudar cada ponto.
  function preparar(img, mudar) {
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const b = c.getContext('2d', { willReadFrequently: true });
    b.drawImage(img, 0, 0);
    const d = b.getImageData(0, 0, c.width, c.height);
    mudar(d.data, c.width, c.height);
    b.putImageData(d, 0, 0);
    return c;
  }

  // A foto da Terra: recorta o disco e acerta a luz pela referência (lado esquerdo na sombra, azul à direita).
  function montarGlobo(img) {
    const cx = 621, cy = 634, R = 551, lado = Math.ceil(R * 2.12);
    const c = document.createElement('canvas');
    c.width = c.height = lado;
    const b = c.getContext('2d', { willReadFrequently: true });
    b.drawImage(img, lado / 2 - cx, lado / 2 - cy);
    const d = b.getImageData(0, 0, lado, lado), p = d.data;
    for (let j = 0; j < lado; j++) for (let i = 0; i < lado; i++) {
      const nx = (i - lado / 2) / R, ny = (j - lado / 2) / R, rho = Math.hypot(nx, ny), k = (j * lado + i) * 4;
      const direita = Math.max(0, (nx * .96 - ny * .28) / Math.max(rho, .001));
      if (rho <= 1) {
        const t = Math.max(0, Math.min(1, (nx + .55) / 1.35)), sombra = .32 + .68 * t * t * (3 - 2 * t);
        const luzCidade = p[k] > p[k + 2] + 35; // as luzes douradas ficam acesas, só mais suaves
        const cinza = (p[k] + p[k + 1] + p[k + 2]) / 3, f = luzCidade ? .82 : sombra;
        const ar = Math.max(0, (rho - .8) / .2) ** 2 * direita ** 1.5;
        for (let q = 0; q < 3; q++) {
          const v = luzCidade ? p[k + q] + (cinza - p[k + q]) * .3 : p[k + q];
          p[k + q] = v * f + [120, 185, 255][q] * ar * 1.1;
        }
        p[k + 3] = Math.min(1, (1 - rho) * R / 1.5) * 255;
      } else {
        const halo = Math.max(0, 1 - (rho - 1) / .055) ** 2 * (.1 + direita ** 1.5 * .9);
        p[k] = 110; p[k + 1] = 175; p[k + 2] = 255; p[k + 3] = halo * 210;
      }
    }
    b.putImageData(d, 0, 0);
    return c;
  }

  // O anel já vem em perspectiva (anel.jpg). Aqui o preto vira transparente.
  // Medidas na imagem: o centro da Terra e o raio dela, na escala do anel.
  const CENTRO = [860, 450], RAIO_NA_FOTO = 365;
  function montarAro(img) {
    aro = preparar(img, (p, w) => {
      const claros = [];
      for (let k = 0; k < p.length; k += 4) {
        const brilho = Math.max(p[k], p[k + 1], p[k + 2]);
        p[k + 3] = Math.max(0, Math.min(255, (brilho - 10) * 8));
        if (brilho > 248) claros.push([(k / 4) % w, k / 4 / w | 0]);
      }
      // algumas das luzes da própria imagem piscam, sem se juntar num ponto só
      luzes = [];
      for (let n = 0; n < 4000 && luzes.length < 40 && claros.length; n++) {
        const [x, y] = claros[Math.random() * claros.length | 0];
        if (luzes.every(l => Math.hypot(l.x - x, l.y - y) > 60)) luzes.push({ x, y, fase: Math.random() * 6.28, ritmo: 500 + Math.random() * 700 });
      }
    });
    reduzido = null;
  }

  const carregar = (arquivo, pronto) => {
    const img = new Image();
    img.onload = () => {
      pronto(img);
      prontas.delete('terra');
      if (cena === 'terra') { fundo = obter('terra'); if (calmo.matches) desenharCeu(0); }
    };
    img.src = arquivo;
  };
  carregar('terra.jpg', img => { globo = montarGlobo(img); });
  carregar('anel.jpg', montarAro);

  function desenharGlobo(c, x, y, R) {
    if (!globo) return;
    const lado = globo.width / 551 * R;
    c.drawImage(globo, x - lado / 2, y - lado / 2, lado, lado);
  }

  function reduzir(origem, largura) {
    let atual = origem;
    while (true) {
      const w = Math.max(largura, Math.round(atual.width / 2)), c = document.createElement('canvas');
      c.width = w;
      c.height = Math.round(origem.height * w / origem.width);
      const b = c.getContext('2d', { willReadFrequently: true });
      b.imageSmoothingQuality = 'high';
      b.drawImage(atual, 0, 0, c.width, c.height);
      if (w === largura) return c;
      atual = c;
    }
  }

  // O anel fica exatamente como na imagem: a metade de trás antes do planeta, a da frente depois.
  function girarAnel(t, passou, desce) {
    if (!aro || !globo) return;
    const { x, y, R } = terra(), vivo = calmo.matches ? 1 : troca * troca, k = R / RAIO_NA_FOTO;
    turbo = Math.max(0, turbo - passou / 1000 * .6);
    const largura = Math.round(aro.width * k * escala);
    if (!reduzido || reduzido.width !== largura) reduzido = reduzir(aro, largura);
    const ex = x - CENTRO[0] * k, ey = y + desce - CENTRO[1] * k, w = aro.width * k, h = aro.height * k;

    // a linha que liga as duas pontas do anel separa o fundo da frente
    const metade = deTras => {
      g.save();
      g.beginPath();
      g.moveTo(ex, ey + 290 * k);
      g.lineTo(ex + w, ey + 548 * k);
      g.lineTo(ex + w, deTras ? ey : ey + h);
      g.lineTo(ex, deTras ? ey : ey + h);
      g.clip();
      g.globalAlpha = vivo;
      g.drawImage(reduzido, ex, ey, w, h);
      g.restore();
      for (const l of luzes) {
        if ((l.y < 290 + l.x * (548 - 290) / aro.width) !== deTras) continue;
        const pisca = Math.max(0, Math.sin(t / l.ritmo + l.fase)) ** 3;
        if (pisca > .02) mancha(g, ex + l.x * k, ey + l.y * k, R * .06, '255,226,180', vivo * pisca * .8);
      }
    };
    metade(true);
    g.globalAlpha = vivo;
    desenharGlobo(g, x, y + desce, R);
    g.globalAlpha = 1;
    metade(false);
  }

  /* ---------- as cenas ---------- */
  function pintar(nome) {
    const w = L, h = A * 1.15, r = sorteio(20261226), m = Math.max(w, h), largo = w > 700, menor = Math.min(w, h);
    const lona = document.createElement('canvas');
    lona.width = w * escala;
    lona.height = h * escala;
    // desenhado pelo processador: a placa de vídeo deixava riscos ao juntar milhares de pontos
    const c = lona.getContext('2d', { willReadFrequently: true });
    c.scale(escala, escala);
    const n = (x, y, raio, rgb, forca, semente) => [w * x, h * y, m * raio, rgb, forca, semente];
    const ceu = (nuvens, especial) => { gas(c, w, h, r, nuvens, especial); poeira(c, r, w, h, m * 2.4); };

    if (nome === 'magnetar') {
      ceu([n(.86, .3, .42, [20, 90, 210], .42, 3), n(.1, .85, .42, [60, 40, 150], .3, 11), n(.3, .1, .4, [20, 70, 140], .26, 31)]);
      // um campo de estrelas mais cheio, algumas com as quatro pontas de luz
      for (let i = 0; i < w * h / 2600; i++) ponto(c, r() * w, r() * h, r() * r() * 1.3 + .2, `rgba(${r() < .2 ? '255,205,165' : '210,230,255'},${.3 + r() * .6})`);
      c.lineWidth = .8;
      for (let i = 0; i < 9; i++) {
        const px = r() * w, py = r() * h, t = 5 + r() * 8, cor = r() < .4 ? '255,200,150' : '190,220,255';
        mancha(c, px, py, t * 1.2, cor, .6);
        c.strokeStyle = `rgba(${cor},.6)`;
        c.beginPath();
        c.moveTo(px - t, py); c.lineTo(px + t, py); c.moveTo(px, py - t); c.lineTo(px, py + t);
        c.stroke();
        ponto(c, px, py, 1.5, '#fff');
      }
      const m0 = magnetar();
      estrelaMagnetica(c, r, m0.x, h * (largo ? .3 : .17), m0.R);
    } else if (nome === 'buraco') {
      ceu([n(.95, .75, .42, [110, 66, 18], .26, 41), n(.08, .15, .4, [74, 46, 16], .2, 43)]);
      c.fillStyle = 'rgba(3,1,0,.45)'; // céu quase preto, para o dourado saltar
      c.fillRect(0, 0, w, h);
      eclipse(c, r, w * (largo ? .88 : .72), h * (largo ? .34 : .2), Math.max(36, menor * (largo ? .095 : .13)));
    } else if (nome === 'terra') {
      ceu([n(.1, .85, .4, [40, 50, 90], .22, 81), n(.92, .1, .4, [30, 60, 110], .2, 83)]);
      c.fillStyle = 'rgba(0,0,3,.55)'; // espaço fundo, quase preto
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < w * h / 1800; i++) ponto(c, r() * w, r() * h, r() * r() * .9 + .15, `rgba(220,230,255,${.2 + r() * .6})`);
      const t0 = terra();
      desenharGlobo(c, t0.x, t0.y, t0.R);
    } else if (nome === 'galaxia') {
      ceu([n(.1, .8, .45, [120, 50, 160], .42, 51), n(.9, .2, .45, [30, 90, 170], .4, 53)]);
      galaxia(c, r, w * (largo ? .85 : .66), h * (largo ? .4 : .2), Math.min(largo ? 330 : 260, menor * (largo ? .34 : .55)), -.42, .5);
      galaxia(c, r, w * (largo ? .09 : .14), h * .76, Math.max(46, menor * .09), .5, .38);
    } else if (nome === 'minhoca') {
      ceu([n(.08, .2, .42, [34, 60, 150], .34, 61), n(.15, .95, .4, [110, 40, 90], .3, 67)], pintarFunil());
      buracoDeMinhoca(c, r);
      // fundo bem baixo: aqui o que importa são os blocos por cima
      c.fillStyle = `rgba(3,4,15,${largo ? .56 : .66})`;
      c.fillRect(0, 0, w, h);
    } else if (nome === 'telescopio') {
      observatorio(c, r, w, h);
    } else {
      ceu([n(.1, .2, .5, [40, 70, 160], .38, 71), n(.9, .9, .4, [90, 40, 140], .34, 73)]);
      // o livro fica embaixo do formulário só na tela de entrar do computador:
      // no celular e nas perguntas ele passaria por trás dos botões
      if (nome === 'entrada' && largo) livroCosmico(c, r, w / 2, A * .87, Math.min(w * .72, A * .42));
    }

    // escurece um pouco o meio, onde ficam os textos
    if (largo && nome !== 'terra') {
      const d = c.createLinearGradient(0, 0, w, 0);
      d.addColorStop(.12, 'rgba(1,2,9,0)');
      d.addColorStop(.5, 'rgba(1,2,9,.38)');
      d.addColorStop(.88, 'rgba(1,2,9,0)');
      c.fillStyle = d;
      c.fillRect(0, 0, w, h);
    }
    return lona;
  }

  function obter(nome) {
    if (!prontas.has(nome)) prontas.set(nome, pintar(nome));
    return prontas.get(nome);
  }

  /* ---------- o que se mexe ---------- */
  // Onde o buraco negro está na tela (o mesmo lugar usado para pintá-lo).
  const buraco = () => {
    const largo = L > 700;
    return { x: L * (largo ? .88 : .72), y: A * 1.15 * (largo ? .34 : .2), R: Math.max(36, Math.min(L, A * 1.15) * (largo ? .095 : .13)) };
  };

  // Brasas que se soltam da coroa do eclipse.
  const brasas = Array.from({ length: 110 }, () => ({ d: 1.03 + Math.random() * 1.4, a: Math.random() * DOIS_PI, e: .6 + Math.random() * 1.4, v: .4 + Math.random() }));
  let turbo = 0;

  function girarBuraco(t, passou, desce) {
    const { x, y, R } = buraco(), seg = passou / 1000, vivo = troca * troca;
    g.save();
    g.translate(x, y + desce);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (const p of brasas) {
      p.d += p.v * (.06 + turbo * 1.3) * seg;
      p.a += .03 * seg;
      if (p.d > 2.5) { p.d = 1.03; p.a = Math.random() * DOIS_PI; }
      const rastro = .015 + turbo * .25, co = Math.cos(p.a), se = Math.sin(p.a);
      g.strokeStyle = `rgba(255,${p.d < 1.4 ? '220,150' : '170,70'},${vivo * Math.min(1, (2.5 - p.d) * .7)})`;
      g.lineWidth = p.e;
      g.beginPath();
      g.moveTo(co * (p.d - rastro) * R, se * (p.d - rastro) * R);
      g.lineTo(co * p.d * R, se * p.d * R);
      g.stroke();
    }
    // a coroa respira
    const folego = .5 + .5 * Math.sin(t / 1100);
    g.strokeStyle = `rgba(255,190,80,${vivo * (.05 + folego * .13 + turbo * .5)})`;
    g.lineWidth = R * (.05 + folego * .04);
    g.beginPath();
    g.arc(0, 0, R * 1.04, 0, DOIS_PI);
    g.stroke();
    if (turbo > 0) {
      g.strokeStyle = `rgba(255,214,130,${turbo * .7})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, R * (1.05 + (1 - turbo) * 3), 0, DOIS_PI);
      g.stroke();
      turbo = Math.max(0, turbo - seg * .7);
    }
    g.restore();
  }

  window.pulsarUniverso = () => { if (!calmo.matches) turbo = 1; };

  const viajantes = Array.from({ length: 130 }, () => ({ s: Math.random() * .9, u: Math.random() * DOIS_PI, e: .6 + Math.random() * 1.6 }));
  let fluxo = 0;

  // Anéis e poeira descendo pelo funil, e a luz da garganta respirando.
  function girarMinhoca(t, passou, desce) {
    const { x, y, boca } = minhoca(), seg = passou / 1000, vivo = troca * troca, pressa = 1 + turbo * 7;
    fluxo = (fluxo + seg * .012 * pressa) % 1;
    g.save();
    deitar(g, x, y + desce);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const s = (k / 7 + fluxo) % 1, a = anelDe(boca, s);
      g.strokeStyle = `rgba(200,225,255,${vivo * Math.sin(s * Math.PI) * (.09 + turbo * .35)})`;
      g.lineWidth = 1 + s;
      g.beginPath();
      g.arc(a.x, a.y, a.raio, 0, DOIS_PI);
      g.stroke();
    }
    for (const p of viajantes) {
      p.s += (.025 + p.s * .045) * pressa * seg;
      p.u = (p.u + .05 * seg) % DOIS_PI;
      if (p.s > .93) { p.s = Math.random() * .15; p.u = Math.random() * DOIS_PI; }
      const rastro = .012 + turbo * .05;
      g.strokeStyle = `rgba(${p.s > .65 ? '255,244,220' : '190,215,255'},${vivo * Math.min(.38 + turbo * .4, p.s * 2)})`;
      g.lineWidth = p.e;
      g.beginPath();
      for (let k = 0; k <= 3; k++) {
        const s = Math.max(0, p.s - rastro * (3 - k) / 3), [px, py] = noFunil(boca, s, p.u - s * TORCE);
        g[k ? 'lineTo' : 'moveTo'](px, py);
      }
      g.stroke();
    }
    const fim = anelDe(boca, 1), folego = .5 + .5 * Math.sin(t / 900);
    mancha(g, fim.x, fim.y, fim.raio * (1.5 + folego * .25 + turbo), '255,236,200', vivo * (.02 + folego * .05 + turbo * .4));
    g.restore();
    turbo = Math.max(0, turbo - seg * .6);
  }

  // Pulsos de energia correndo pelas linhas do campo, e a estrela pulsando.
  const pulsos = Array.from({ length: 26 }, (_, i) => ({ linha: (i * 7) % 30, t: Math.random(), v: .6 + Math.random() }));

  // Uma estrela magnética roxa, bem pequena, no canto de baixo à esquerda: esfera, arcos do campo e jatos.
  let roxa = null;
  function montarRoxa(R) {
    const lado = Math.ceil(R * 16), e = Math.min(devicePixelRatio || 1, 2), c = document.createElement('canvas');
    c.width = c.height = lado * e;
    const b = c.getContext('2d'), r = sorteio(53);
    b.scale(e, e);
    b.translate(lado / 2, lado / 2);
    b.globalCompositeOperation = 'lighter';
    b.lineCap = 'round';
    mancha(b, 0, 0, R * 4.5, '130,60,230', .34);

    // jatos: um leque de fios saindo para a esquerda, e um mais curto para o outro lado
    for (const [rumo, comprimento, fios] of [[Math.PI + .3, 6.8, 26], [.3, 3.6, 12]]) {
      for (let i = 0; i < fios; i++) {
        const a = rumo + (r() - .5) * .42, fim = R * comprimento * (.55 + r() * .45);
        const d = b.createLinearGradient(0, 0, Math.cos(a) * fim, Math.sin(a) * fim);
        d.addColorStop(0, `rgba(215,170,255,${.25 + r() * .3})`);
        d.addColorStop(1, 'rgba(120,50,220,0)');
        b.strokeStyle = d;
        b.lineWidth = R * (.03 + r() * r() * .22);
        b.beginPath();
        b.moveTo(Math.cos(a) * R * .8, Math.sin(a) * R * .8);
        b.quadraticCurveTo(Math.cos(a) * fim * .5, Math.sin(a) * fim * .5 + (r() - .5) * R, Math.cos(a) * fim, Math.sin(a) * fim);
        b.stroke();
      }
    }

    // arcos do campo magnético, que saem da estrela e voltam para ela
    for (const [giro, comprimento, largura] of [[-1.25, 3.7, 1.6], [1.7, 3.9, 1.9], [-2.15, 2.6, .9], [-.45, 2.9, 1.05], [.95, 2.1, .65], [2.6, 1.9, .6]]) {
      b.save();
      b.rotate(giro);
      for (const [grossura, cor] of [[R * .24, 'rgba(140,60,240,.16)'], [R * .09, 'rgba(185,120,255,.55)'], [R * .03, 'rgba(245,225,255,.85)']]) {
        b.strokeStyle = cor;
        b.lineWidth = grossura;
        b.beginPath();
        b.moveTo(R * .5, -R * .35);
        b.bezierCurveTo(R * comprimento * .6, -R * largura * 1.5, R * comprimento * 1.25, R * largura * 1.3, R * .5, R * .35);
        b.stroke();
      }
      b.restore();
    }

    // nuvens de gás em volta, para os arcos não ficarem soltos
    for (let i = 0; i < 46; i++) {
      const a = r() * DOIS_PI, d = R * (1.2 + r() * 2.6);
      mancha(b, Math.cos(a) * d, Math.sin(a) * d * .85, R * (.5 + r() * 1.1), r() < .7 ? '120,55,220' : '220,90,220', .04 + r() * .07);
    }
    // feixes finos acompanhando cada arco
    for (const [giro, comprimento, largura] of [[-1.25, 3.7, 1.6], [1.7, 3.9, 1.9], [-2.15, 2.6, .9], [-.45, 2.9, 1.05], [.95, 2.1, .65], [2.6, 1.9, .6]]) {
      for (let i = 0; i < 4; i++) {
        const cm = comprimento * (.72 + r() * .45), lg = largura * (.65 + r() * .6);
        b.save();
        b.rotate(giro + (r() - .5) * .2);
        b.strokeStyle = `rgba(${r() < .5 ? '200,150,255' : '235,130,245'},${.18 + r() * .3})`;
        b.lineWidth = Math.max(.5, R * .022);
        b.beginPath();
        b.moveTo(R * .5, -R * .3);
        b.bezierCurveTo(R * cm * .6, -R * lg * 1.5, R * cm * 1.25, R * lg * 1.3, R * .5, R * .3);
        b.stroke();
        b.restore();
      }
      // pontos de luz correndo por cima do arco
      for (let i = 0; i < 6; i++) {
        const u = .12 + r() * .76, v = 1 - u, c1 = 3 * v * v * u, c2 = 3 * v * u * u;
        const x = (v ** 3 + u ** 3) * R * .5 + c1 * R * comprimento * .6 + c2 * R * comprimento * 1.25;
        const y = (u ** 3 - v ** 3) * R * .35 - c1 * R * largura * 1.5 + c2 * R * largura * 1.3;
        mancha(b, x * Math.cos(giro) - y * Math.sin(giro), x * Math.sin(giro) + y * Math.cos(giro), R * (.08 + r() * .12), '245,220,255', .4 + r() * .35);
      }
    }
    // poeira brilhante
    for (let i = 0; i < 150; i++) {
      const a = r() * DOIS_PI, d = R * (1.2 + r() * r() * 5);
      ponto(b, Math.cos(a) * d, Math.sin(a) * d, .25 + r() * r() * .9, `rgba(${r() < .3 ? '255,215,245' : '205,175,255'},${.25 + r() * .6})`);
    }

    // a esfera, com manchas claras na superfície
    b.globalCompositeOperation = 'source-over';
    const corpo = b.createRadialGradient(-R * .25, -R * .3, 0, 0, 0, R);
    corpo.addColorStop(0, '#ecd6ff');
    corpo.addColorStop(.55, '#a662f0');
    corpo.addColorStop(1, '#4a149c');
    ponto(b, 0, 0, R, corpo);
    b.save();
    b.beginPath();
    b.arc(0, 0, R, 0, DOIS_PI);
    b.clip();
    b.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 170; i++) {
      const a = r() * DOIS_PI, d = Math.sqrt(r()) * R;
      mancha(b, Math.cos(a) * d, Math.sin(a) * d, R * (.04 + r() * r() * .22), r() < .5 ? '255,240,255' : '180,110,255', .1 + r() * .2);
    }
    // rachaduras claras e sombras, como crosta
    for (let i = 0; i < 46; i++) {
      let a = r() * DOIS_PI;
      const d = Math.sqrt(r()) * R;
      let x = Math.cos(a) * d, y = Math.sin(a) * d;
      b.globalCompositeOperation = i % 3 ? 'lighter' : 'source-over';
      b.strokeStyle = i % 3 ? `rgba(255,238,255,${.25 + r() * .4})` : `rgba(70,15,140,${.25 + r() * .3})`;
      b.lineWidth = Math.max(.4, R * (.02 + r() * .04));
      b.beginPath();
      b.moveTo(x, y);
      for (let k = 0; k < 4; k++) { a += (r() - .5) * 2.2; x += Math.cos(a) * R * .13; y += Math.sin(a) * R * .13; b.lineTo(x, y); }
      b.stroke();
    }
    b.restore();
    b.globalCompositeOperation = 'lighter';
    mancha(b, 0, 0, R * 1.8, '190,130,255', .16);
    // os dois polos, onde nascem os jatos
    for (const a of [Math.PI + .3, .3]) mancha(b, Math.cos(a) * R * .85, Math.sin(a) * R * .85, R * .42, '250,230,255', .45);
    return { tela: c, lado, R };
  }

  function desenharRoxa(t) {
    const largo = L > 700, R = largo ? 20 : 11;
    if (!roxa || roxa.R !== R) roxa = montarRoxa(R);
    const x = largo ? L * .11 : L * .17, y = A - (largo ? 170 : 150);
    g.save();
    g.globalAlpha = calmo.matches ? 1 : troca * troca;
    const vivo = g.globalAlpha, seg = calmo.matches ? 0 : t / 1000;
    // balança de leve, sem mudar de tamanho
    const giro = Math.sin(seg * .5) * .09;
    g.translate(x, y);
    g.rotate(giro);
    g.drawImage(roxa.tela, -roxa.lado / 2, -roxa.lado / 2, roxa.lado, roxa.lado);
    g.globalCompositeOperation = 'lighter';
    mancha(g, 0, 0, R * 2.2, '180,110,255', .14); // brilho fixo

    // luzes correndo pelos arcos, cada uma com um rastro curto
    [[-1.25, 3.7, 1.6], [1.7, 3.9, 1.9], [-2.15, 2.6, .9], [-.45, 2.9, 1.05], [.95, 2.1, .65], [2.6, 1.9, .6]].forEach(([rumo, comprimento, largura], i) => {
      const co = Math.cos(rumo), se = Math.sin(rumo);
      for (let n = 0; n < 2; n++) {
        for (let k = 0; k < 6; k++) {
          const u = ((seg * (.3 + i * .025) + n * .5 + i * .17 - k * .022) % 1 + 1) % 1, v = 1 - u, c1 = 3 * v * v * u, c2 = 3 * v * u * u;
          const px = (v ** 3 + u ** 3) * R * .5 + c1 * R * comprimento * .6 + c2 * R * comprimento * 1.25;
          const py = (u ** 3 - v ** 3) * R * .35 - c1 * R * largura * 1.5 + c2 * R * largura * 1.3;
          const some = Math.min(1, Math.sin(u * Math.PI) * 2.5) * (1 - k / 6);
          mancha(g, px * co - py * se, px * se + py * co, R * (k ? .17 : .3), k ? '200,140,255' : '255,240,255', vivo * some * .9);
        }
      }
    });

    // partículas saindo pelos jatos
    for (let i = 0; i < 26; i++) {
      const principal = i < 18, a = (principal ? Math.PI + .3 : .3) + Math.sin(i * 12.9) * .2;
      const u = (seg * (.35 + (i % 5) * .05) + i * .137) % 1, d = R * (.9 + u * (principal ? 5.2 : 2.6));
      ponto(g, Math.cos(a) * d, Math.sin(a) * d, R * .075 * (1 - u * .6), `rgba(235,205,255,${(1 - u) * .9})`);
    }
    g.restore();
  }

  function pulsarMagnetar(t, passou, desce) {
    const { x, y, R } = magnetar(), seg = passou / 1000, vivo = troca * troca;
    g.save();
    g.translate(x, y + desce);
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (const p of pulsos) {
      p.t = (p.t + p.v * (.07 + turbo * .5) * seg) % 1;
      const linha = linhas[p.linha];
      for (let k = 0; k < 6; k++) {
        const de = noCampo(linha, Math.max(0, p.t - (k + 1) * .012)), ate = noCampo(linha, Math.max(0, p.t - k * .012));
        if (de[2] || ate[2]) continue;
        g.strokeStyle = `rgba(200,240,255,${vivo * (1 - k / 6) * Math.sin(p.t * Math.PI) * .85})`;
        g.lineWidth = 2.4 - k * .3;
        g.beginPath();
        g.moveTo(de[0] * R, de[1] * R);
        g.lineTo(ate[0] * R, ate[1] * R);
        g.stroke();
      }
    }
    const folego = .5 + .5 * Math.sin(t / 700);
    mancha(g, 0, 0, R * (1.7 + folego * .25 + turbo), '90,190,255', vivo * (.08 + folego * .14 + turbo * .5));
    if (turbo > 0) {
      g.strokeStyle = `rgba(160,225,255,${turbo * .7})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, R * (1.1 + (1 - turbo) * 5), 0, DOIS_PI);
      g.stroke();
      turbo = Math.max(0, turbo - seg * .7);
    }
    g.restore();
  }

  const sobreOBuraco = e => {
    if (!['buraco', 'minhoca', 'magnetar', 'terra'].includes(cena) || e.target.closest('button, a, input, label, select, dialog, .busca-topo, .livro, .secao, .manual, .convite, .nivel, .painel, .medalha')) return false;
    const { x, y, R } = cena === 'minhoca' ? minhoca() : cena === 'magnetar' ? magnetar() : cena === 'terra' ? terra() : buraco();
    return Math.hypot(e.clientX - x, e.clientY - y + Math.min(A * .15, scrollY * .03)) < R * (cena === 'minhoca' ? 1.8 : 2.8);
  };
  addEventListener('click', e => { if (sobreOBuraco(e)) cena === 'buraco' ? window.aoTocarBuraco?.() : window.pulsarUniverso(); });
  addEventListener('mousemove', e => { document.body.style.cursor = sobreOBuraco(e) ? 'pointer' : ''; });
  function criarEstrelas() {
    const r = sorteio(77);
    const quantas = Math.min(300, Math.round(L * A / 4400));
    estrelas = [...Array(quantas)].map((_, i) => {
      const funda = r();
      return {
        x: r() * L, y: r() * A, r: funda * funda * 1.4 + .35, funda: .04 + funda * .16,
        fase: r() * 6.28, ritmo: .5 + r() * 1.8, brilha: i % 34 === 0,
        cor: ['255,255,255', '190,210,255', '255,228,196'][i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0],
      };
    });
  }

  // Troca de aba: o céu novo aparece por cima do antigo, curto e suave.
  const DURA = 260;

  function desenharCeu(t) {
    const rolagem = calmo.matches ? 0 : scrollY;
    const desce = -Math.min(A * .15, rolagem * .03); // o fundo distante desce devagar, dentro da folga
    g.clearRect(0, 0, L, A);
    const viajando = troca < 1 && anterior;
    if (viajando) {
      g.drawImage(anterior, 0, desce, L, A * 1.15);
      g.globalAlpha = troca * (2 - troca);
    }
    g.drawImage(fundo, 0, desce, L, A * 1.15);
    g.globalAlpha = 1;
    const vazio = cena === 'buraco' ? buraco() : cena === 'terra' ? terra() : null; // nem dentro da sombra nem na frente do planeta
    for (const e of estrelas) {
      const y = ((e.y - rolagem * e.funda) % A + A) % A;
      if (vazio && Math.hypot(e.x - vazio.x, y - vazio.y - desce) < vazio.R * 1.05) continue;
      const forca = calmo.matches ? .8 : .55 + .45 * Math.sin(t / 1000 * e.ritmo + e.fase);
      if (e.brilha) {
        mancha(g, e.x, y, 9, e.cor, forca * .5);
        g.strokeStyle = `rgba(${e.cor},${forca * .55})`;
        g.lineWidth = .7;
        g.beginPath();
        g.moveTo(e.x - 8, y); g.lineTo(e.x + 8, y);
        g.moveTo(e.x, y - 8); g.lineTo(e.x, y + 8);
        g.stroke();
      }
      ponto(g, e.x, y, e.brilha ? 1.6 : e.r, `rgba(${e.cor},${forca})`);
    }
    if (calmo.matches && cena === 'terra') girarAnel(0, 0, desce);
    if (calmo.matches && cena === 'magnetar') desenharRoxa(0);
  }

  function desenharCadente(passou) {
    if (!cadente) {
      proxima -= passou;
      if (proxima > 0) return;
      cadente = { x: L * (.25 + Math.random() * .7), y: Math.random() * A * .4, vida: 0 };
      proxima = 4000 + Math.random() * 6000;
    }
    cadente.vida += passou / 900;
    if (cadente.vida >= 1) { cadente = null; return; }
    const x = cadente.x - cadente.vida * 320, y = cadente.y + cadente.vida * 170;
    const rastro = g.createLinearGradient(x, y, x + 110, y - 58);
    rastro.addColorStop(0, `rgba(255,255,255,${Math.sin(cadente.vida * Math.PI)})`);
    rastro.addColorStop(1, 'rgba(150,180,255,0)');
    g.strokeStyle = rastro;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 110, y - 58);
    g.stroke();
  }

  function animar(t) {
    quadro = requestAnimationFrame(animar);
    const passou = t - antes;
    if (passou < 33 && troca >= 1) return; // parado, 30 quadros por segundo poupam bateria; na troca, todos
    antes = t;
    troca = Math.min(1, troca + Math.min(passou, 50) / DURA);
    desenharCeu(t);
    if (cena === 'terra') girarAnel(t, Math.min(passou, 100), -Math.min(A * .15, scrollY * .03));
    if (cena === 'magnetar') {
      pulsarMagnetar(t, Math.min(passou, 100), -Math.min(A * .15, scrollY * .03));
      desenharRoxa(t);
    }
    if (cena === 'minhoca') girarMinhoca(t, Math.min(passou, 100), -Math.min(A * .15, scrollY * .03));
    if (cena === 'buraco') girarBuraco(t, Math.min(passou, 100), -Math.min(A * .15, scrollY * .03));
    desenharCadente(Math.min(passou, 100));
  }

  function ligar() {
    cancelAnimationFrame(quadro);
    if (calmo.matches) { troca = 1; return desenharCeu(0); }
    if (!document.hidden) quadro = requestAnimationFrame(animar);
  }

  function medir() {
    const w = innerWidth, h = innerHeight;
    // no celular a barra do navegador muda a altura toda hora: só repinta se precisar
    if (w === L && h <= A && h > A - 140) return;
    L = w; A = h;
    escala = Math.min(devicePixelRatio || 1, 2);
    tela.width = w * escala;
    tela.height = h * escala;
    tela.style.height = h + 'px';
    g.setTransform(escala, 0, 0, escala, 0, 0);
    prontas.clear();
    anterior = null;
    fundo = obter(cena);
    criarEstrelas();
    ligar();
    adiantar();
  }

  // Deixa as outras cenas prontas com o app parado, para a troca não engasgar na primeira visita.
  let espera = 0;
  function adiantar() {
    clearTimeout(espera);
    const falta = ['magnetar', 'buraco', 'terra', 'telescopio', 'galaxia'].find(n => !prontas.has(n));
    if (falta) espera = setTimeout(() => { if (troca >= 1 || calmo.matches) obter(falta); adiantar(); }, 1500);
  }

  // Chamado pelo app a cada troca de tela.
  window.cenaUniverso = nome => {
    if (nome === cena) return;
    cena = nome;
    anterior = fundo;
    fundo = obter(nome);
    troca = 0;
    if (calmo.matches) { troca = 1; desenharCeu(0); return; }
    // o conteúdo entra junto, sem espera
    document.getElementById('tela')?.animate(
      [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'ease-out' });
  };

  addEventListener('resize', medir);
  document.addEventListener('visibilitychange', ligar);
  calmo.addEventListener('change', ligar);
  medir();
})();
