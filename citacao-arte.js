// Arte da Citação do Dia: paisagens originais desenhadas na hora, sem baixar imagem nenhuma.
const ArteCitacao = (() => {
  const semente = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const sorteio = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function pintar(tela, tipo, chave) {
    const g = tela.getContext('2d');
    if (!g) return;
    const L = tela.width, A = tela.height, r = sorteio(semente(chave)), u = L / 400;
    const faixa = (cores, y0 = 0, y1 = A) => { const d = g.createLinearGradient(0, y0, 0, y1); cores.forEach(([p, c]) => d.addColorStop(p, c)); g.fillStyle = d; g.fillRect(0, y0, L, y1 - y0); };
    const luz = (x, y, raio, cor, forca = 1) => { const d = g.createRadialGradient(x, y, 0, x, y, raio); d.addColorStop(0, cor); d.addColorStop(1, cor.slice(0, 7) + '00'); g.globalAlpha = forca; g.fillStyle = d; g.fillRect(x - raio, y - raio, raio * 2, raio * 2); g.globalAlpha = 1; };
    const disco = (x, y, raio, cor) => { g.fillStyle = cor; g.beginPath(); g.arc(x, y, raio, 0, 7); g.fill(); };
    const estrelas = (n, ate) => { for (let i = 0; i < n; i++) { g.globalAlpha = .15 + r() ** 2 * .85; disco(r() * L, r() * ate, (.25 + r() ** 4 * 1.2) * u, r() < .2 ? '#ffe9bd' : '#e8efff'); } g.globalAlpha = 1; };
    /* crista de montanha: ruído suave em várias escalas */
    const crista = (base, alto, cor, passos = 5) => {
      const ondas = Array.from({ length: passos }, (_, i) => ({ f: (i + 1) ** 1.6 * (1 + r()), fase: r() * 7, a: 1 / (i + 1) ** 1.3 }));
      g.fillStyle = cor; g.beginPath(); g.moveTo(0, A);
      for (let x = 0; x <= L + 4; x += 3) g.lineTo(x, base - ondas.reduce((s, o) => s + Math.sin(x / L * o.f * 3 + o.fase) * o.a, 0) * alto);
      g.lineTo(L, A); g.fill();
    };
    const reflexo = (x, y0, y1, larg, cor) => { g.fillStyle = cor; for (let y = y0; y < y1; y += 3.4 * u) { const k = (y - y0) / (y1 - y0), w = larg * (.35 + k) * (.3 + r()); g.globalAlpha = (1 - k) * .75; g.fillRect(x - w / 2 + (r() - .5) * larg * .5, y, w, 1.3 * u); } g.globalAlpha = 1; };
    const ondas = (y0, cor) => { g.strokeStyle = cor; for (let i = 0; i < 190; i++) { const y = y0 + r() ** 1.7 * (A - y0), k = (y - y0) / (A - y0), x = r() * L, w = (8 + k * 46) * u; g.globalAlpha = .04 + r() * .13; g.lineWidth = (.6 + k * 1.6) * u; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 2 * u * k, x + w, y); g.stroke(); } g.globalAlpha = 1; };

    const cenas = {
      noite() {
        faixa([[0, '#04061a'], [.45, '#0b1446'], [.75, '#1d2463'], [1, '#2b2560']]);
        g.globalCompositeOperation = 'screen';
        for (let i = 0; i < 46; i++) { const k = r(); luz(k * L * 1.2 - L * .1, A * (.62 - k * .5) + (r() - .5) * A * .12, (30 + r() * 90) * u, ['#3b49a8', '#6a3fa0', '#21618c'][i % 3], .16); }
        g.globalCompositeOperation = 'source-over';
        estrelas(420, A * .82);
        for (let i = 0; i < 260; i++) { const k = r(); g.globalAlpha = .2 + r() * .5; disco(k * L, A * (.62 - k * .5) + (r() - .5) * A * .09, .45 * u, '#dfe6ff'); }
        g.globalAlpha = 1;
        const px = L * .8, py = A * .2, pr = 34 * u;
        luz(px, py, pr * 2.6, '#5f7fe0', .35);
        const d = g.createRadialGradient(px - pr * .5, py - pr * .5, pr * .1, px, py, pr); d.addColorStop(0, '#b9c8ff'); d.addColorStop(.55, '#4a55a8'); d.addColorStop(1, '#141844'); disco(px, py, pr, d);
        crista(A * .86, 18 * u, '#0d1238'); crista(A * .92, 14 * u, '#060920');
      },
      mar() {
        const h = A * .64;
        faixa([[0, '#0a1030'], [.45, '#2a2458'], [.75, '#8a4568'], [.92, '#e0835a'], [1, '#ffc57a']], 0, h);
        estrelas(90, h * .4);
        for (let i = 0; i < 26; i++) { const y = h * (.55 + r() * .4), x = r() * L; g.save(); g.translate(x, y); g.scale(4.5, 1); luz(0, 0, (7 + r() * 16) * u, i % 2 ? '#3a2350' : '#ffb183', .3); g.restore(); }
        luz(L * .66, h, 150 * u, '#ffd9a0', .75); disco(L * .66, h - 6 * u, 26 * u, '#ffedc4');
        faixa([[0, '#7a4a66'], [.18, '#33294f'], [1, '#070a1e']], h, A);
        reflexo(L * .66, h + 2, A * .92, 58 * u, '#ffd59a'); ondas(h, '#c9b4e8');
        const bx = L * .22, by = h + 9 * u; g.fillStyle = '#120d24'; g.beginPath(); g.moveTo(bx, by - 34 * u); g.lineTo(bx + 16 * u, by - 5 * u); g.lineTo(bx, by - 5 * u); g.fill(); g.beginPath(); g.moveTo(bx - 2 * u, by - 28 * u); g.lineTo(bx - 13 * u, by - 5 * u); g.lineTo(bx - 2 * u, by - 5 * u); g.fill(); g.beginPath(); g.moveTo(bx - 17 * u, by - 3 * u); g.lineTo(bx + 19 * u, by - 3 * u); g.lineTo(bx + 11 * u, by + 3 * u); g.lineTo(bx - 11 * u, by + 3 * u); g.fill();
      },
      lua() {
        const h = A * .7;
        faixa([[0, '#050a1e'], [.6, '#12305a'], [1, '#2f5f83']], 0, h); estrelas(220, h * .8);
        const x = L * .72, y = A * .17; luz(x, y, 130 * u, '#bfe0ff', .42); disco(x, y, 30 * u, '#f3f1e2');
        g.globalAlpha = .12; for (let i = 0; i < 9; i++) disco(x + (r() - .5) * 38 * u, y + (r() - .5) * 38 * u, (2 + r() * 6) * u, '#6d7a96'); g.globalAlpha = 1;
        crista(h - 22 * u, 24 * u, '#14304f'); crista(h - 6 * u, 11 * u, '#0a1a31');
        faixa([[0, '#1d466c'], [1, '#050b1a']], h, A); reflexo(x, h + 3, A * .94, 46 * u, '#e9f1ff'); ondas(h, '#9fc4ee');
      },
      jardim() {
        faixa([[0, '#171238'], [.4, '#4a2c5e'], [.7, '#a9567a'], [1, '#f0a07c']]);
        estrelas(80, A * .3); luz(L * .3, A * .66, 170 * u, '#ffd2a0', .55);
        for (let i = 0; i < 34; i++) luz(r() * L, A * (.3 + r() * .6), (5 + r() * 20) * u, ['#ffd9b0', '#f4a8c4', '#c9a8ff'][i % 3], .12 + r() * .18);
        crista(A * .8, 16 * u, '#3a2148');
        for (let i = 0; i < 260; i++) {
          const x = r() * L, alto = (20 + r() ** 2 * 100) * u, y = A + 4, topo = y - alto - 14 * u, tx = x + (r() - .5) * 30 * u;
          g.strokeStyle = i % 3 ? '#160d28' : '#241238'; g.lineWidth = (.7 + r() * 1.3) * u; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - alto * .6, tx, topo); g.stroke();
          if (i % 9 === 0) { const cor = ['#e96d8a', '#f2a65e', '#d9c2ff'][(i / 9) % 3]; for (let p = 0; p < 5; p++) disco(tx + Math.cos(p * 1.26) * 3.4 * u, topo + Math.sin(p * 1.26) * 3.4 * u, 2.7 * u, cor); disco(tx, topo, 1.8 * u, '#ffe29a'); }
        }
        for (let i = 0; i < 26; i++) { const x = r() * L, y = A * (.62 + r() * .33); luz(x, y, 7 * u, '#ffe9a0', .6); disco(x, y, u, '#fff6cf'); }
      },
      rio() {
        const h = A * .62;
        faixa([[0, '#0b1232'], [.5, '#27376b'], [.85, '#8b6488'], [1, '#e2a07a']], 0, h); estrelas(130, h * .5);
        luz(L * .5, h, 160 * u, '#ffc890', .5); crista(h - 34 * u, 30 * u, '#3d3a68'); crista(h - 8 * u, 16 * u, '#232447');
        faixa([[0, '#171a35'], [1, '#090b1c']], h, A);
        g.fillStyle = '#4a5590'; g.beginPath(); g.moveTo(L * .5 - 6 * u, h); g.bezierCurveTo(L * .72, h + (A - h) * .3, L * .1, h + (A - h) * .55, L * .02, A); g.lineTo(L * .82, A); g.bezierCurveTo(L * .5, h + (A - h) * .6, L * .88, h + (A - h) * .3, L * .5 + 6 * u, h); g.fill();
        g.save(); g.clip(); reflexo(L * .5, h + 4, A, 90 * u, '#ffcf96'); ondas(h, '#cdd6ff'); g.restore();
        for (let i = 0; i < 13; i++) { const x = L * (.06 + r() * .32) + (i % 2 ? L * .54 : 0), y = h + (4 + r() * 30) * u, w = (11 + r() * 13) * u, a = (9 + r() * 9) * u; g.fillStyle = '#0d0f24'; g.fillRect(x, y, w, a); g.beginPath(); g.moveTo(x - 2 * u, y); g.lineTo(x + w / 2, y - a * .6); g.lineTo(x + w + 2 * u, y); g.fill(); luz(x + w * .5, y + a * .5, 10 * u, '#ffc36b', .45); g.fillStyle = '#ffd68a'; g.fillRect(x + w * .35, y + a * .3, 2.6 * u, 3.4 * u); }
        crista(A * .96, 14 * u, '#05060f');
      },
      entardecer() {
        faixa([[0, '#1b1a45'], [.35, '#5a3566'], [.62, '#c9606a'], [.8, '#f39a63'], [1, '#ffd08a']]);
        for (let i = 0; i < 44; i++) { g.save(); g.translate(r() * L, A * (.08 + r() * .52)); g.scale(3.4, 1); luz(0, 0, (9 + r() * 24) * u, i % 2 ? '#ffb49a' : '#4c2b5c', .3); g.restore(); }
        luz(L * .42, A * .7, 160 * u, '#fff0c2', .75); disco(L * .42, A * .71, 24 * u, '#fff1cc');
        crista(A * .76, 34 * u, '#8a3f62'); crista(A * .84, 30 * u, '#56284f'); crista(A * .93, 22 * u, '#24122f');
        g.strokeStyle = '#2a1533'; g.lineWidth = 1.6 * u; for (let i = 0; i < 6; i++) { const x = L * (.6 + r() * .28), y = A * (.17 + r() * .09), w = (5 + r() * 5) * u; g.beginPath(); g.moveTo(x - w, y - w * .4); g.quadraticCurveTo(x - w * .4, y - w * .7, x, y); g.quadraticCurveTo(x + w * .4, y - w * .7, x + w, y - w * .4); g.stroke(); }
      },
      colinas() {
        faixa([[0, '#101c44'], [.4, '#33598c'], [.68, '#c59a9a'], [1, '#ffd9a8']]);
        estrelas(60, A * .28); luz(L * .7, A * .55, 190 * u, '#ffe2b0', .7);
        [['#7c86ae', .6, 46], ['#5a6795', .68, 42], ['#3b4a7a', .77, 36], ['#232f58', .86, 30], ['#0f1734', .95, 22]].forEach(([cor, y, alto]) => {
          crista(A * y, alto * u, cor, 7);
          for (let i = 0; i < 8; i++) { g.save(); g.translate(r() * L, A * y + 26 * u); g.scale(5, 1); luz(0, 0, (8 + r() * 14) * u, '#e8d2d8', .2); g.restore(); }
        });
      },
      deserto() {
        const h = A * .62;
        faixa([[0, '#2a1630'], [.4, '#7a3340'], [.62, '#d0713f'], [.8, '#f2ab62']], 0, h + 40 * u);
        estrelas(70, h * .35); luz(L * .68, h - 46 * u, 150 * u, '#ffd9a0', .7); disco(L * .68, h - 46 * u, 22 * u, '#ffeac2');
        /* dunas: cada uma com um lado na luz e outro na sombra */
        const duna = (y, pico, alto, luzCor, sombra) => {
          g.fillStyle = luzCor; g.beginPath(); g.moveTo(0, A); g.lineTo(0, y); g.bezierCurveTo(pico * .4, y, pico * .72, y - alto, pico, y - alto); g.bezierCurveTo(pico + (L - pico) * .3, y - alto * .9, pico + (L - pico) * .6, y, L, y - alto * .25); g.lineTo(L, A); g.fill();
          /* a sombra desce da crista num S e segue até o pé da duna */
          g.fillStyle = sombra; g.beginPath(); g.moveTo(pico, y - alto); g.bezierCurveTo(pico - 30 * u, y - alto * .2, pico + 70 * u, y + alto * .5, pico + 30 * u, A); g.lineTo(L, A); g.lineTo(L, y - alto * .25); g.bezierCurveTo(pico + (L - pico) * .6, y, pico + (L - pico) * .3, y - alto * .9, pico, y - alto); g.fill();
        };
        duna(h + 6 * u, L * .3, 30 * u, '#b8603a', '#8c432f'); duna(h + 56 * u, L * .74, 52 * u, '#a04e30', '#6b2f27');
        duna(A * .86, L * .36, 66 * u, '#7c3726', '#46201f'); duna(A * .99, L * .8, 48 * u, '#3f1c1b', '#220f13');
        for (let i = 0; i < 320; i++) { g.globalAlpha = .08 + r() * .3; disco(r() * L, h - 30 * u + r() ** 1.5 * (A - h) * .7, (.3 + r()) * u, '#ffd9a6'); }
        g.globalAlpha = 1;
      },
      arvore() {
        faixa([[0, '#050b1c'], [.45, '#10294a'], [.72, '#2c5a6e'], [1, '#4d7f7c']]);
        estrelas(240, A * .6);
        const lx = L * .24, ly = A * .19; luz(lx, ly, 120 * u, '#d8f0e8', .4); disco(lx, ly, 26 * u, '#eef3df');
        for (let i = 0; i < 14; i++) { g.save(); g.translate(r() * L, A * (.5 + r() * .2)); g.scale(5, 1); luz(0, 0, (10 + r() * 18) * u, '#9fc9c4', .16); g.restore(); }
        crista(A * .75, 16 * u, '#12303a');
        /* o morro e o teixo: tronco torcido, galhos que se dividem e copa em tufos */
        const tx = L * .74, base = A * .72;
        g.fillStyle = '#06131a'; g.beginPath(); g.moveTo(0, A); g.lineTo(0, A * .86); g.bezierCurveTo(L * .35, A * .82, L * .52, base, tx, base); g.bezierCurveTo(L * .9, base, L, A * .76, L, A * .77); g.lineTo(L, A); g.fill();
        g.strokeStyle = '#06131a'; g.lineCap = 'round';
        const galho = (x, y, ang, c, w, n) => {
          const x2 = x + Math.cos(ang) * c, y2 = y + Math.sin(ang) * c;
          g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(ang + (r() - .5)) * c * .55, y + Math.sin(ang + (r() - .5)) * c * .55, x2, y2); g.stroke();
          if (!n) { for (let i = 0; i < 9; i++) disco(x2 + (r() - .5) * 30 * u, y2 + (r() - .5) * 20 * u, (3 + r() * 7) * u, '#06131a'); return; }
          galho(x2, y2, ang - .35 - r() * .45, c * .76, w * .64, n - 1); galho(x2, y2, ang + .35 + r() * .45, c * .76, w * .64, n - 1);
        };
        g.fillStyle = '#06131a'; g.beginPath(); g.moveTo(tx - 22 * u, base + 6 * u); g.quadraticCurveTo(tx - 6 * u, base - 30 * u, tx - 9 * u, base - 62 * u); g.lineTo(tx + 9 * u, base - 62 * u); g.quadraticCurveTo(tx + 6 * u, base - 30 * u, tx + 24 * u, base + 6 * u); g.fill();
        [[-2.45, 46], [-1.75, 52], [-1.15, 48], [-.55, 36]].forEach(([ang, c]) => galho(tx, base - 56 * u, ang, c * u, 8 * u, 3));
        luz(L * .3, A * .9, 9 * u, '#ffd27a', .7); g.fillStyle = '#ffdf9c'; g.fillRect(L * .3, A * .9, 3 * u, 4 * u); // uma janela acesa lá embaixo
        crista(A * .97, 10 * u, '#030a0f');
      },
      papel() {
        faixa([[0, '#efe3ca'], [1, '#d9c6a3']]);
        for (let i = 0; i < 30; i++) luz(r() * L, r() * A, (30 + r() * 90) * u, i % 2 ? '#fff8e6' : '#b89a6c', .16);
        for (let i = 0; i < 2600; i++) { const x = r() * L, y = r() * A, a = r() * 7, c = (1.5 + r() * 5) * u; g.globalAlpha = .06 + r() * .1; g.strokeStyle = r() < .5 ? '#6d5535' : '#fffdf4'; g.lineWidth = .5 * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * c, y + Math.sin(a) * c); g.stroke(); }
        g.globalAlpha = 1;
        g.save(); g.translate(L * .5, A * .2); g.rotate(-.5); // luz de janela
        for (let i = -1; i <= 1; i++) { const d = g.createLinearGradient(-L, 0, L, 0); d.addColorStop(0, '#fffaea00'); d.addColorStop(.5, '#fffaea8c'); d.addColorStop(1, '#fffaea00'); g.fillStyle = d; g.fillRect(-L, i * 92 * u, L * 2, 60 * u); }
        g.restore();
        g.strokeStyle = '#4a3a22'; g.lineCap = 'round'; g.globalAlpha = .5; g.lineWidth = 1.6 * u; // um ramo seco
        const ramo = (x, y, ang, c, n) => { if (!n) return; const x2 = x + Math.cos(ang) * c, y2 = y + Math.sin(ang) * c; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(ang - .3) * c * .6, y + Math.sin(ang - .3) * c * .6, x2, y2); g.stroke(); disco(x2, y2, 2.4 * u, '#8a5a36'); ramo(x2, y2, ang - .35 - r() * .3, c * .75, n - 1); ramo(x2, y2, ang + .35 + r() * .3, c * .7, n - 1); };
        ramo(L * 1.02, A * .97, -2.3, 52 * u, 5); g.globalAlpha = 1;
        const v = g.createRadialGradient(L / 2, A / 2, L * .3, L / 2, A / 2, A * .75); v.addColorStop(0, '#5a432200'); v.addColorStop(1, '#5a432266'); g.fillStyle = v; g.fillRect(0, 0, L, A);
      },
    };
    (cenas[tipo] || cenas.noite)();
    /* grão fino, para não ficar liso como um degradê de computador */
    for (let i = 0; i < L * A / 260; i++) { g.globalAlpha = .025 + r() * .05; g.fillStyle = r() < .5 ? '#fff' : '#000'; g.fillRect(r() * L, r() * A, 1.4, 1.4); }
    g.globalAlpha = 1;
  }
  return { pintar, claro: tipo => tipo === 'papel' };
})();
