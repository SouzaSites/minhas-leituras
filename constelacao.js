// Constelação Literária: uma figura no céu por ano de leitura. Só dados reais: cada dia lido é uma estrela.
// Os primeiros dias acendem as estrelas que formam a figura; os seguintes viram estrelas menores em volta dela.
const Constelacao = (() => {
  /* Vértice = [x, y, ...ligado a] num quadro de 100 x 100. A ordem é a ordem em que os dias acendem. */
  const FIGURAS = {
    fenix: {
      nome: 'A Fênix', porque: 'Você volta à leitura com frequência, sempre renascendo nela.', cor: [255, 150, 90],
      estrelas: [[50, 44], [39, 36, 0], [61, 36, 0], [49, 32, 0], [27, 23, 1], [73, 23, 2], [52, 21, 3], [50, 58, 0], [15, 13, 4], [85, 13, 5], [50, 70, 7], [2, 8, 8], [98, 8, 9], [62, 23, 6], [45, 9, 6], [11, 28, 11], [89, 28, 12], [45, 82, 10], [19, 24, 15], [81, 24, 16], [21, 44, 18], [79, 44, 19], [53, 93, 17], [29, 35, 20], [71, 35, 21], [34, 56, 23], [66, 56, 24], [39, 45, 25, 0], [61, 45, 26, 0], [37, 70, 7], [63, 70, 7], [64, 99, 22], [25, 79, 29], [75, 79, 30], [22, 91, 32], [78, 91, 33], [31, 97, 34], [69, 97, 35]],
      ramos: [[[39, 36], [19, 24]], [[61, 36], [81, 24]], [[39, 36], [29, 35]], [[61, 36], [71, 35]], [[52, 21], [53, 8], [58, 2]], [[45, 9], [37, 4], [31, 6]], [[50, 70], [42, 80], [39, 92]], [[50, 70], [58, 80], [61, 89]], [[25, 79], [13, 80], [8, 88]], [[75, 79], [87, 80], [92, 88]], [[2, 8], [1, 22], [5, 36]], [[98, 8], [99, 22], [95, 36]]],
    },
    coruja: {
      nome: 'A Coruja', porque: 'A maior parte das suas leituras acontece à noite.', cor: [150, 170, 255],
      estrelas: [[50, 18], [27, 10, 0], [73, 10, 0], [39, 24], [61, 24], [50, 49], [47, 38, 5], [53, 38, 5], [22, 27, 1], [78, 27, 2], [31, 38], [69, 38], [24, 48, 8], [76, 48, 9], [47, 29, 3, 6], [53, 29, 7, 4], [39, 43, 6, 10], [61, 43, 11, 7], [31, 29, 10, 3], [69, 29, 4, 11], [22, 66, 12], [78, 66, 13], [32, 81, 20], [68, 81, 21], [50, 87, 22, 23], [37, 62, 12, 22], [63, 62, 13, 23], [12, 89, 22], [88, 89, 23], [43, 88, 22, 24], [57, 88, 24, 23], [42, 97, 29], [58, 97, 30]],
      ramos: [[[12, 89], [88, 89]], [[43, 60], [50, 65], [57, 60]], [[41, 70], [50, 76], [59, 70]], [[27, 10], [24, 3]], [[73, 10], [76, 3]], [[12, 89], [2, 85]], [[88, 89], [99, 94]], [[24, 48], [29, 68], [37, 62]], [[76, 48], [71, 68], [63, 62]], [[37, 33], [39, 31], [41, 33], [39, 35], [37, 33]], [[59, 33], [61, 31], [63, 33], [61, 35], [59, 33]], [[22, 66], [26, 80], [33, 92]], [[78, 66], [74, 80], [67, 92]]],
    },
    serpente: {
      nome: 'A Serpente Celestial', porque: 'Você lê em longas sequências, um dia puxando o outro.', cor: [90, 220, 200],
      estrelas: [[70, 14], [82, 12, 0], [62, 20, 0], [78, 21, 0, 1], [51, 24, 2], [91, 6, 1], [93, 17, 1], [41, 29, 4], [34, 37, 7], [33, 46, 8],
        [39, 53, 9], [49, 57, 10], [60, 61, 11], [68, 68, 12], [69, 78, 13], [63, 87, 14], [52, 93, 15], [40, 95, 16], [28, 92, 17], [19, 85, 18],
        [18, 76, 19], [24, 71, 20], [31, 74, 21], [66, 6, 0], [55, 9, 23]],
      ramos: [[[51, 24], [46, 14], [41, 29]], [[34, 37], [22, 36], [33, 46]], [[39, 53], [33, 64], [49, 57]], [[60, 61], [68, 55], [68, 68]],
        [[69, 78], [81, 80], [63, 87]], [[52, 93], [47, 102], [40, 95]], [[28, 92], [17, 97], [19, 85]], [[62, 20], [56, 33], [47, 36], [44, 44], [50, 49], [63, 53], [75, 63], [78, 75]]],
    },
    livro: {
      nome: 'O Livro Aberto', porque: 'Cada página que você abre acende um pouco mais este céu.', cor: [255, 205, 120],
      estrelas: [[50, 45], [50, 76, 0], [31, 37, 0], [69, 37, 0], [11, 41, 2], [89, 41, 3], [12, 68, 4], [88, 68, 5], [31, 66, 6, 1], [69, 66, 7, 1],
        [50, 29, 0], [44, 18, 10], [58, 14, 10], [50, 4, 11, 12], [5, 47, 4], [95, 47, 5], [6, 76, 14, 6], [94, 76, 15, 7], [33, 74, 16], [67, 74, 17],
        [50, 83, 18, 19, 1], [33, 9, 11], [68, 24, 12]],
      ramos: [[[19, 48], [31, 45], [43, 51]], [[57, 51], [69, 45], [81, 48]], [[19, 56], [31, 53], [43, 59]], [[57, 59], [69, 53], [81, 56]],
        [[50, 45], [38, 27], [24, 22]], [[50, 45], [63, 27], [78, 20]], [[33, 9], [22, 6]], [[68, 24], [80, 8]], [[50, 4], [61, -2]], [[20, 63], [32, 60], [44, 66]], [[56, 66], [68, 60], [80, 63]]],
    },
  };

  const marca = t => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
  const sorteio = semente => () => (semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0) / 4294967296;
  const chaveDoDia = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const numeroDoDia = k => Math.round(Date.parse(k + 'T12:00:00Z') / 864e5);

  /* O jeito de ler daquele ano: o que escolhe a figura. */
  function habitos(sessoes, ano, agora = Date.now()) {
    const dias = new Map();
    let noite = 0, comHora = 0;
    for (const s of sessoes || []) {
      if (!(s.segundos > 0) || new Date(s.inicio).getFullYear() !== ano) continue;
      const k = chaveDoDia(s.inicio), d = dias.get(k) || { data: k, segundos: 0 };
      d.segundos += s.segundos; dias.set(k, d);
      if (s.semHora) continue;
      const h = new Date(s.inicio).getHours();
      comHora += s.segundos;
      if (h >= 19 || h < 5) noite += s.segundos;
    }
    const lista = [...dias.values()].sort((a, b) => a.data.localeCompare(b.data));
    let maior = 0, corrida = 0, antes = null;
    for (const d of lista) { const n = numeroDoDia(d.data); corrida = antes === n - 1 ? corrida + 1 : 1; antes = n; maior = Math.max(maior, corrida); }
    const fim = Math.min(numeroDoDia(chaveDoDia(agora)), numeroDoDia(`${ano}-12-31`));
    const frequencia = lista.length ? Math.min(1, lista.length / Math.max(1, fim - numeroDoDia(lista[0].data) + 1)) : 0;
    return { dias: lista, maior, frequencia, noite: comHora ? noite / comHora : 0 };
  }
  function escolher(h) {
    const n = h.dias.length;
    if (n >= 30 && h.frequencia >= .55) return 'fenix';
    if (h.maior >= 14 || (h.maior >= 7 && h.maior / n >= .2)) return 'serpente';
    if (h.noite >= .5) return 'coruja';
    return 'livro';
  }

  /* Onde fica cada dia. As estrelas já acesas nunca mudam de lugar quando chegam dias novos. */
  function montar(sessoes, ano, agora) {
    const h = habitos(sessoes, ano, agora), chave = escolher(h), f = FIGURAS[chave];
    const trechos = [];
    f.ramos.forEach((r, i) => r.slice(1).forEach((b, j) => trechos.push({ a: r[j], b, ramo: i })));
    f.estrelas.forEach(([x, y, ...de]) => de.forEach(k => trechos.push({ a: f.estrelas[k], b: [x, y], ramo: -1 })));
    const comprimentos = trechos.map(t => Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1])), total = comprimentos.reduce((a, b) => a + b, 0);
    const noCaminho = p => { let i = 0, andado = p * total; while (andado > comprimentos[i] && i < trechos.length - 1) andado -= comprimentos[i++]; return [trechos[i], andado / comprimentos[i]]; };

    const estrelas = h.dias.map((d, i) => {
      const sorte = sorteio(marca(`${ano}-${d.data}`)), forca = Math.min(1, d.segundos / 3600);
      if (i < f.estrelas.length) return { ...d, forca, guia: true, x: f.estrelas[i][0], y: f.estrelas[i][1] };
      const k = i - f.estrelas.length;
      // a razão áurea espalha as menores por toda a figura sem amontoar
      const [t, u] = noCaminho((.137 + k * .618034) % 1);
      const dx = t.b[0] - t.a[0], dy = t.b[1] - t.a[1], m = Math.hypot(dx, dy) || 1;
      const lado = (sorte() - .5) * (k < 90 ? 6 : 13);
      return { ...d, forca, guia: false, x: t.a[0] + dx * u - dy / m * lado, y: t.a[1] + dy * u + dx / m * lado };
    });
    const linhas = [];
    f.estrelas.slice(0, estrelas.length).forEach(([, , ...de], i) => de.forEach(k => { if (k < i) linhas.push([k, i]); }));
    const extras = Math.max(0, estrelas.length - f.estrelas.length);
    const ramos = f.ramos.slice(0, Math.floor(extras / 4));
    const destaques = new Set(estrelas.filter(e => e.guia).sort((a, b) => b.segundos - a.segundos).slice(0, Math.min(5, Math.ceil(estrelas.length / 5))));
    estrelas.forEach(e => { e.destaque = destaques.has(e); });
    return { ano, chave, nome: f.nome, porque: f.porque, cor: f.cor, figura: f, estrelas, linhas, ramos };
  }

  /* ---------- desenho ---------- */
  const brilhos = new Map();
  function brilho(cor) {
    const k = cor.join();
    if (brilhos.has(k)) return brilhos.get(k);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, `rgba(${k},.95)`); r.addColorStop(.18, `rgba(${k},.45)`); r.addColorStop(.5, `rgba(${k},.1)`); r.addColorStop(1, `rgba(${k},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    brilhos.set(k, cv);
    return cv;
  }
  const entre = v => Math.max(0, Math.min(1, v));
  const suave = v => { v = entre(v); return v * v * (3 - 2 * v); };
  const DURACAO = 7;
  /* Onde a figura fica na tela naquele instante: começa perto e a câmera se afasta. */
  const quadro = (cx, cy, lado, t) => { const z = 1 + .34 * (1 - suave((t - .8) / 5.6)), k = lado / 108 * z; return { k, X: x => cx + (x - 50) * k, Y: y => cy + (y - 50) * k }; };

  /* Pinta no pincel dado. `t` em segundos desde o começo; sem `t`, o céu já completo. */
  function pintar(g, ceu, cx, cy, lado, t = DURACAO) {
    const { X, Y, k } = quadro(cx, cy, lado, t), u = lado / 400, sorte = sorteio(marca(`${ceu.ano}-${ceu.chave}`));
    const azul = [185, 208, 255], ouro = [255, 222, 160], cor = ceu.cor;
    const luz = (x, y, r, c, a) => { if (a <= 0) return; g.globalAlpha = a; g.drawImage(brilho(c), x - r, y - r, r * 2, r * 2); };
    const traco = (a, b, ate, largura, estilo, alfa) => {
      if (alfa <= 0 || ate <= 0) return;
      g.globalAlpha = alfa; g.strokeStyle = estilo; g.lineWidth = largura;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(a[0] + (b[0] - a[0]) * ate, a[1] + (b[1] - a[1]) * ate); g.stroke();
    };
    g.save();
    g.lineCap = 'round';
    g.globalCompositeOperation = 'lighter';
    // nebulosas na cor da figura, em violeta e azul
    const nuvem = suave(t / 2);
    [cor, [120, 80, 220], [60, 110, 230], cor, [120, 80, 220]].forEach((c, i) =>
      luz(cx + (sorte() - .5) * lado * .8, cy + (sorte() - .5) * lado * .8, lado * (.3 + sorte() * .22), c, nuvem * (i ? .13 : .2)));
    // poeira distante, bem mais fraca que as estrelas dos dias
    for (let i = 0; i < 170; i++) {
      const x = cx + (sorte() - .5) * lado * 1.08, y = cy + (sorte() - .5) * lado * 1.08;
      g.globalAlpha = nuvem * (.08 + sorte() * .22); g.fillStyle = '#cfdcff';
      g.beginPath(); g.arc(x, y, (.35 + sorte() * .6) * u, 0, 7); g.fill();
    }
    const ponto = p => [X(p[0]), Y(p[1])], claro = `rgb(${cor.map(v => Math.round((v + 510) / 3)).join()})`, tinta = `rgb(${cor.join()})`;
    // a silhueta por vir: só um risco muito leve, sem estrela nenhuma onde não houve leitura
    const vulto = suave((t - .8) / 1.6);
    ceu.figura.estrelas.forEach(([x, y, ...de]) => de.forEach(j => traco(ponto(ceu.figura.estrelas[j]), ponto([x, y]), 1, 1 * u, tinta, vulto * .13)));

    const n = ceu.linhas.length || 1;
    ceu.linhas.forEach(([a, b], i) => {
      const ate = suave((t - 1.9 - i / n * 2.4) / .5), de = ponto([ceu.estrelas[a].x, ceu.estrelas[a].y]), para = ponto([ceu.estrelas[b].x, ceu.estrelas[b].y]);
      traco(de, para, ate, 4.5 * u, tinta, .13);
      traco(de, para, ate, 1.05 * u, claro, .7);
    });
    const detalhe = suave((t - 4.2) / 1.2);
    ceu.ramos.forEach(r => r.slice(1).forEach((b, i) => traco(ponto(r[i]), ponto(b), detalhe, .7 * u, claro, .34 * detalhe)));

    const guias = ceu.estrelas.filter(e => e.guia).length || 1, muitas = ceu.estrelas.length - guias;
    const miudeza = muitas > 200 ? .72 : muitas > 90 ? .85 : 1;
    let ig = 0, im = 0;
    ceu.estrelas.forEach(e => {
      const x = X(e.x), y = Y(e.y), r0 = sorte(), tom = r0 < .22 ? ouro : azul;
      if (!e.guia) {
        const a = suave((t - 3.9 - (im++ / Math.max(1, muitas)) * 1.6) / .5);
        if (a <= 0) return;
        luz(x, y, (3.5 + e.forca * 3) * u * miudeza, tom, a * .55);
        g.globalAlpha = a * (.45 + e.forca * .4 + r0 * .15); g.fillStyle = '#eef3ff';
        g.beginPath(); g.arc(x, y, (.55 + e.forca * .55) * u * miudeza, 0, 7); g.fill();
        return;
      }
      const a = suave((t - .9 - (ig++ / guias) * 2.2) / .6);
      if (a <= 0) return;
      const forte = e.destaque ? 1 : .35 + e.forca * .4 + r0 * .15;
      luz(x, y, (8 + 9 * forte) * u, e.destaque ? ouro : tom, a * (.55 + .4 * forte));
      if (e.destaque) {
        // quatro raios finos nas estrelas dos dias em que você mais leu
        const comp = (13 + e.forca * 9) * u;
        [[1, 0], [0, 1]].forEach(([dx, dy]) => {
          const f = g.createLinearGradient(x - dx * comp, y - dy * comp, x + dx * comp, y + dy * comp);
          f.addColorStop(0, '#ffe7b800'); f.addColorStop(.5, '#fff6dd'); f.addColorStop(1, '#ffe7b800');
          traco([x - dx * comp, y - dy * comp], [x + dx * comp, y + dy * comp], 1, .9 * u, f, a * .8);
        });
      }
      g.globalAlpha = a; g.fillStyle = '#fff';
      g.beginPath(); g.arc(x, y, (1.15 + forte * 1.25) * u, 0, 7); g.fill();
    });
    g.restore();
  }

  /* Liga o desenho a uma <canvas> da página. Devolve quem toca a animação e quem acha a estrela tocada. */
  function naTela(tela, ceu, { pausada = () => false, escala = Math.min(2, devicePixelRatio || 1), ritmo = 1 } = {}) {
    const lado = () => tela.clientWidth || 320;
    let t = 0;
    const desenhar = quando => {
      t = quando;
      const l = lado();
      if (tela.width !== Math.round(l * escala)) tela.width = tela.height = Math.round(l * escala);
      const g = tela.getContext('2d');
      g.setTransform(escala, 0, 0, escala, 0, 0);
      g.clearRect(0, 0, l, l);
      pintar(g, ceu, l / 2, l / 2, l, quando);
      // as bordas se desfazem no fundo do aplicativo
      g.globalCompositeOperation = 'destination-in';
      const borda = g.createRadialGradient(l / 2, l / 2, l * .47, l / 2, l / 2, l * .66);
      borda.addColorStop(0, '#000'); borda.addColorStop(1, '#0000');
      g.fillStyle = borda; g.fillRect(0, 0, l, l);
      g.globalCompositeOperation = 'source-over';
    };
    return {
      completo: () => desenhar(DURACAO),
      tocar() {
        let antes = performance.now(), passou = 0;
        const passo = agora => {
          if (!tela.isConnected) return;
          if (!pausada()) passou += Math.min(.05, Math.max(0, (agora - antes) / 1000)) * ritmo;
          antes = agora;
          desenhar(Math.min(DURACAO, passou));
          if (passou < DURACAO) requestAnimationFrame(passo);
        };
        desenhar(0);
        requestAnimationFrame(passo);
      },
      /* a estrela mais perto do toque, se houver alguma ao alcance do dedo */
      achar(px, py) {
        const l = lado(), { X, Y } = quadro(l / 2, l / 2, l, t);
        let melhor = null, menor = 20;
        for (const e of ceu.estrelas) { const d = Math.hypot(X(e.x) - px, Y(e.y) - py); if (d < menor) { menor = d; melhor = e; } }
        return melhor;
      },
    };
  }

  return { FIGURAS, habitos, escolher, montar, pintar, naTela, DURACAO };
})();

if (typeof module !== 'undefined') module.exports = Constelacao;
