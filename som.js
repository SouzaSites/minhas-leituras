// A identidade sonora. Tudo é sintetizado aqui, na hora, pelo próprio app: não há arquivo de áudio
// nem nada baixado, então funciona sem internet.
// Para trocar a trilha sintetizada por uma gravada: ponha o arquivo na pasta (ex.: trilha.mp3),
// escreva o nome em TRILHA_GRAVADA, inclua-o em ARQUIVOS no sw.js e aumente a versão.
const Som = (() => {
  const TRILHA_GRAVADA = '';
  const CHAVE = 'leituras-audio', CHAVE_TOCADAS = 'leituras-audio-tocadas';
  const PADRAO = { efeitos: true, musica: true, volEfeitos: 70, volMusica: 55, noSilencioso: true };
  const GANHO = { efeitos: 2.4, musica: 4.5 }; // para o alto-falante do celular ouvir bem, ainda sem estourar
  const guarda = typeof localStorage !== 'undefined' ? localStorage : null;

  /* ---------- preferências (ficam neste aparelho) ---------- */
  const ler = (chave, vazio) => { try { return JSON.parse(guarda?.getItem(chave)) || vazio; } catch { return vazio; } };
  const gravar = (chave, v) => { try { guarda?.setItem(chave, JSON.stringify(v)); } catch { /* sem espaço */ } };
  const volume = (v, padrao) => Number.isFinite(+v) && v !== null && v !== '' ? Math.min(100, Math.max(0, Math.round(+v))) : padrao;
  function prefs() {
    const p = { ...PADRAO, ...ler(CHAVE, {}) };
    return { efeitos: p.efeitos !== false, musica: p.musica !== false, volEfeitos: volume(p.volEfeitos, PADRAO.volEfeitos), volMusica: volume(p.volMusica, PADRAO.volMusica), noSilencioso: p.noSilencioso !== false };
  }
  function mudar(muda) {
    gravar(CHAVE, { ...prefs(), ...muda });
    if (ctx) { const p = prefs(); busEfeitos.gain.value = p.volEfeitos / 100 * GANHO.efeitos; busMusica.gain.value = p.volMusica / 100 * GANHO.musica; }
  }

  /* ---------- regras ---------- */
  const RARIDADES = { bronze: 'comum', prata: 'rara', ouro: 'especial', cosmica: 'especial' };
  const raridade = medalha => RARIDADES[medalha] || 'comum';
  /* Guarda o que já teve som: a mesma conquista nunca toca duas vezes neste aparelho. */
  function estreia(chaves) {
    const tocadas = ler(CHAVE_TOCADAS, []), novas = chaves.filter(c => !tocadas.includes(c));
    if (novas.length) gravar(CHAVE_TOCADAS, [...tocadas, ...novas].slice(-300));
    return novas.length > 0;
  }
  // quão cheia a música fica em cada tela da retrospectiva
  const NIVEL_DA_TELA = { vazio: 1, abertura: 1, suspense: 1, 'suspense-livros': 2, comeco: 2, tempo: 2, dias: 2, paginas: 2, fim: 2, destaque: 4 };
  const nivelDaTela = id => NIVEL_DA_TELA[id] || 3;

  /* ---------- síntese: as funções recebem o contexto, então também servem para gravar amostras ---------- */
  const hz = nota => 440 * Math.pow(2, (nota - 69) / 12); // notas no padrão MIDI
  function tom(c, saida, { nota, t, dur, vol = .2, tipo = 'sine', ataque = .01, desafina = 0 }) {
    const o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.value = hz(nota); o.detune.value = desafina;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + ataque);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(saida);
    o.start(t); o.stop(t + dur + .05);
  }
  /* um toque de piano delicado: a fundamental e dois harmônicos que somem mais depressa */
  function piano(c, saida, nota, t, vol = .16, dur = 2.4) {
    tom(c, saida, { nota, t, dur, vol, ataque: .008 });
    tom(c, saida, { nota: nota + 12, t, dur: dur * .5, vol: vol * .28, ataque: .006 });
    tom(c, saida, { nota: nota + 19, t, dur: dur * .28, vol: vol * .1, ataque: .004 });
  }
  /* o brilho de cristal que assina todos os sons */
  function cristal(c, saida, nota, t, vol = .07, dur = .9) {
    tom(c, saida, { nota, t, dur, vol, ataque: .004 });
    tom(c, saida, { nota: nota + 7, t: t + .03, dur: dur * .8, vol: vol * .55, ataque: .004, desafina: 5 });
    tom(c, saida, { nota: nota + 16, t: t + .07, dur: dur * .55, vol: vol * .3, ataque: .004, desafina: -6 });
  }
  function colchao(c, saida, notas, t, dur, vol = .035, corte = 1400) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = corte; f.connect(saida);
    for (const nota of notas) for (const d of [-7, 7]) tom(c, f, { nota, t, dur, vol, tipo: 'triangle', ataque: Math.min(dur * .4, 1.2), desafina: d });
  }
  const impulsos = new WeakMap();
  /* reverberação feita de ruído que vai sumindo: o "espaço" em volta das notas */
  function eco(c, saida, quanto) {
    let b = impulsos.get(c);
    if (!b) {
      b = c.createBuffer(2, Math.round(c.sampleRate * 2.2), c.sampleRate);
      let semente = 7;
      for (let canal = 0; canal < 2; canal++) {
        const d = b.getChannelData(canal);
        for (let i = 0; i < d.length; i++) { semente = (semente * 16807) % 2147483647; d[i] = (semente / 1073741824 - 1) * Math.pow(1 - i / d.length, 3); }
      }
      impulsos.set(c, b);
    }
    const entrada = c.createGain(), conv = c.createConvolver(), molhado = c.createGain();
    conv.buffer = b; molhado.gain.value = quanto;
    entrada.connect(saida);
    entrada.connect(conv).connect(molhado).connect(saida);
    return entrada;
  }

  const DURACAO = { comum: 1.4, rara: 2, especial: 3 };
  /* A mesma ideia nas três: notas que sobem (ré, lá, ré…) e terminam num cristal. */
  function efeito(c, saida, tipo, t) {
    const s = eco(c, saida, tipo === 'comum' ? .2 : .32);
    if (tipo === 'especial') {
      [62, 69, 74, 78, 81].forEach((n, i) => piano(c, s, n, t + i * .14, .15, 1.8));
      colchao(c, s, [50, 57, 66, 69], t, 2.9, .03, 1800);
      cristal(c, s, 86, t + .72, .09, 1.6);
      [93, 90, 98].forEach((n, i) => cristal(c, s, n, t + 1.05 + i * .2, .035, .9));
    } else if (tipo === 'rara') {
      [62, 69, 74, 78].forEach((n, i) => piano(c, s, n, t + i * .13, .15, 1.4));
      colchao(c, s, [57, 66], t, 1.9, .03, 1500);
      cristal(c, s, 86, t + .55, .08, 1.3);
    } else {
      [69, 74].forEach((n, i) => piano(c, s, n, t + i * .13, .15, 1));
      cristal(c, s, 86, t + .3, .065, 1);
    }
    return DURACAO[tipo] || DURACAO.comum;
  }

  /* A trilha: quatro acordes em ré, um compasso de 3,6 s cada. */
  const COMPASSO = 3.6;
  const ACORDES = [[50, 57, 62, 66, 76], [47, 54, 59, 62, 73], [43, 50, 59, 66, 69], [45, 52, 57, 64, 71]];
  const ESTRELAS = [86, 88, 90, 93, 95, 98];
  const MELODIA = [[78, 81], [76, 74], [78, 83], [81, 76]];
  function compasso(c, saida, n, nivel, t) {
    const [baixo, ...acorde] = ACORDES[n % 4], passo = COMPASSO / 8;
    colchao(c, saida, acorde.slice(0, 3), t, COMPASSO + 1.4, nivel >= 3 ? .03 : .022, 700 + nivel * 280);
    // as estrelas: pontos altos, sempre nos mesmos lugares para o mesmo compasso
    for (let i = 0; i < (nivel >= 3 ? 3 : 2); i++) {
      const k = (n * 5 + i * 3) % 8;
      cristal(c, saida, ESTRELAS[(n * 2 + i * 5) % ESTRELAS.length], t + k * passo + .1, .014, 1.2);
    }
    if (nivel >= 2) {
      tom(c, saida, { nota: baixo, t, dur: COMPASSO, vol: .09, ataque: .25 });
      const desenho = nivel >= 3 ? [0, 1, 2, 3, 2, 1, 2, 3] : [0, null, 1, null, 2, null, 3, null];
      desenho.forEach((d, i) => { if (d !== null) piano(c, saida, acorde[d], t + i * passo, nivel >= 3 ? .075 : .085, 2); });
    }
    if (nivel >= 4) {
      MELODIA[n % 4].forEach((nota, i) => piano(c, saida, nota, t + i * COMPASSO / 2, .14, 3));
      colchao(c, saida, [acorde[1] + 12, acorde[3]], t, COMPASSO + 1, .016, 2600);
    }
  }

  /* ---------- tocar de verdade ---------- */
  let ctx = null, busEfeitos, busMusica, livre = 0, musica = null, gravada = null;
  let velho = false, pendente = null, soltura = 0;

  /* O "canal" do áudio no iPhone. Em "ambient" (o padrão) o modo silencioso deixa o app mudo;
     em "playback" o som sai como mídia, mas pode pausar a música de outro app. Por isso
     "playback" vale só enquanto o app está tocando. */
  function canal(tocar) {
    const s = typeof navigator !== 'undefined' && navigator.audioSession;
    // com a leitura na tela de bloqueio ligada, quem manda no canal é o player
    if (!s || navigator.mediaSession?.metadata) return;
    try { s.type = tocar && prefs().noSilencioso ? 'playback' : 'ambient'; } catch { /* aparelho sem isso */ }
  }
  function soltarCanal(segundos) {
    clearTimeout(soltura);
    soltura = setTimeout(() => { if (!musica) canal(false); }, segundos * 1000);
  }

  function contexto() {
    if (ctx) return ctx;
    const Ctx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!Ctx) return null;
    try {
      canal(false); // só de abrir o app, a música de outro app não para
      ctx = new Ctx();
      livre = 0;
      const limite = ctx.createDynamicsCompressor();
      limite.threshold.value = -10; limite.ratio.value = 8;
      limite.connect(ctx.destination);
      busEfeitos = ctx.createGain(); busMusica = ctx.createGain();
      busEfeitos.connect(limite); busMusica.connect(limite);
      mudar({});
    } catch { ctx = null; }
    return ctx;
  }

  /* Chamado dentro de um toque: é o que os navegadores exigem para liberar o som. */
  function destravar() {
    // o iPhone às vezes volta do segundo plano "tocando" e mudo: depois de uma saída, começa de novo
    if (velho && ctx) { try { ctx.close().catch(() => {}); } catch { /* já fechado */ } ctx = null; }
    velho = false;
    const c = contexto();
    if (!c) return;
    // um som de conquista que o navegador barrou toca neste toque
    if (pendente) { const p = pendente; pendente = null; if (Date.now() - p.quando < 30000) soar(p.tipo); }
    if (c.state === 'running') return;
    try {
      c.resume().catch(() => {});
      const s = c.createBufferSource();
      s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0);
    } catch { /* fica para o próximo toque */ }
  }

  /* true se o navegador deixou tocar. Nunca trava nem lança erro. */
  async function pronto() {
    const c = contexto();
    if (!c) return false;
    if (c.state !== 'running') await Promise.race([c.resume().catch(() => {}), new Promise(ok => setTimeout(ok, 400))]);
    return c.state === 'running';
  }

  async function soar(tipo) {
    try {
      clearTimeout(soltura);
      canal(true);
      if (!await pronto()) { soltarCanal(0); return false; }
      // um depois do outro, nunca por cima
      const t = Math.max(ctx.currentTime + .06, livre);
      livre = t + efeito(ctx, busEfeitos, tipo, t) + .15;
      soltarCanal(livre - ctx.currentTime + .5);
      return true;
    } catch { return false; }
  }

  function conquista(medalha, chaves) {
    if (!estreia(chaves) || !prefs().efeitos) return Promise.resolve(false);
    const tipo = raridade(medalha);
    return soar(tipo).then(ok => { if (!ok) pendente = { tipo, quando: Date.now() }; return ok; });
  }

  /* Não basta mandar tocar: confere se o relógio do áudio andou mesmo. */
  async function testar(medalha) {
    if (!await soar(raridade(medalha))) return false;
    const antes = ctx.currentTime;
    await new Promise(ok => setTimeout(ok, 300));
    if (ctx && ctx.currentTime > antes) return true;
    velho = true;
    return false;
  }
  /* Um efeito dentro de uma cena respeita a preferência dos efeitos. */
  const efeitoNaCena = medalha => prefs().efeitos ? soar(raridade(medalha)) : Promise.resolve(false);

  async function faixaGravada() {
    if (!TRILHA_GRAVADA) return null;
    try { gravada ||= await ctx.decodeAudioData(await (await fetch(TRILHA_GRAVADA)).arrayBuffer()); } catch { return null; }
    return gravada;
  }

  function agendar(m) {
    while (m.proximo < ctx.currentTime + 1.2) {
      if (m.proximo < ctx.currentTime) m.proximo = ctx.currentTime + .05; // depois de uma pausa, não acumula
      compasso(ctx, m.entrada, m.n++, m.nivel, m.proximo);
      m.proximo += COMPASSO;
    }
  }

  /* Começa (ou mantém) a trilha. Devolve false se o navegador não liberou o som. */
  async function tocarMusica(nivel = 1) {
    if (musica) { musica.nivel = nivel; return pronto(); }
    const c = contexto();
    if (!c) return false;
    clearTimeout(soltura);
    canal(true);
    const m = musica = { nivel, n: 0, saida: c.createGain(), timer: 0, proximo: 0 };
    if (!await pronto() || musica !== m) { if (musica === m) musica = null; return false; }
    try {
      m.saida.gain.setValueAtTime(0, c.currentTime);
      m.saida.gain.linearRampToValueAtTime(1, c.currentTime + 2.5); // entrada suave
      m.saida.connect(busMusica);
      const faixa = await faixaGravada();
      if (musica !== m) return false;
      if (faixa) {
        m.fonte = c.createBufferSource(); m.fonte.buffer = faixa; m.fonte.loop = true;
        m.fonte.connect(m.saida); m.fonte.start();
      } else {
        m.entrada = eco(c, m.saida, .45);
        m.proximo = c.currentTime + .1;
        agendar(m);
        m.timer = setInterval(() => agendar(m), 300);
      }
      return true;
    } catch { parar(0); return false; }
  }

  function parar(segundos = .8) {
    const m = musica;
    if (!m) return;
    musica = null;
    clearInterval(m.timer); clearTimeout(m.fim);
    soltarCanal(segundos + .3);
    if (!ctx) return;
    const agora = ctx.currentTime, g = m.saida.gain;
    g.cancelScheduledValues(agora); g.setValueAtTime(g.value, agora); g.linearRampToValueAtTime(0, agora + Math.max(.03, segundos));
    setTimeout(() => { try { m.fonte?.stop(); m.saida.disconnect(); } catch { /* já parou */ } }, segundos * 1000 + 200);
  }

  /* O fim da retrospectiva: um acorde de chegada e a música vai embora. */
  function encerrar() {
    const m = musica;
    if (!m) return;
    if (m.entrada) [62, 69, 74, 78].forEach((n, i) => piano(ctx, m.entrada, n, ctx.currentTime + .1 + i * .28, .12, 5));
    clearInterval(m.timer);
    parar(6);
  }

  /* A chegada do livro de destaque: um acorde que sobe na hora, sem esperar o próximo compasso. */
  function revelar() {
    const m = musica;
    if (!m?.entrada || ctx.state !== 'running') return;
    const t = ctx.currentTime + .08;
    [62, 66, 69, 74, 78].forEach((n, i) => piano(ctx, m.entrada, n, t + i * .16, .12, 3.5));
    cristal(ctx, m.entrada, 90, t + .9, .05, 2);
    colchao(ctx, m.entrada, [50, 57, 69], t, 4.5, .025, 2200);
  }

  /* Amostra curta, para os Ajustes. */
  async function previa(segundos = 14) {
    parar(.2);
    if (!await tocarMusica(2)) return false;
    const m = musica;
    setTimeout(() => { if (musica === m) m.nivel = 4; }, segundos * 400);
    m.fim = setTimeout(() => { if (musica === m) parar(3); }, segundos * 1000);
    return true;
  }

  const suspender = () => { parar(.05); velho = true; ctx?.suspend().catch(() => {}); };

  return { PADRAO, GANHO, revelar, DURACAO, COMPASSO, prefs, mudar, raridade, estreia, nivelDaTela, efeito, compasso, eco,
    destravar, conquista, testar, efeitoNaCena, tocarMusica, parar, encerrar, previa, suspender, tocando: () => !!musica && ctx?.state === 'running' };
})();

if (typeof module !== 'undefined') module.exports = Som;

/* ---------- ligação com a tela ---------- */
if (typeof document !== 'undefined') {
  for (const tipo of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(tipo, () => Som.destravar(), { capture: true, passive: true });
  // em segundo plano o som para, e não volta sozinho
  document.addEventListener('visibilitychange', () => { if (document.hidden) { Som.suspender(); window.retroSemSom?.(); } });
  document.addEventListener('click', async e => {
    if (e.target.closest('[data-aba]')) return Som.parar();
    const b = e.target.closest('[data-audio]');
    if (!b) return;
    const p = Som.prefs();
    if (b.dataset.audio === 'efeito') {
      const aviso = t => { const el = document.querySelector('[data-som-aviso]'); if (el) el.textContent = t; };
      if (!p.efeitos) return aviso('Os sons de conquistas estão desligados. Marque a caixa acima para testar.');
      if (!p.volEfeitos) return aviso('O volume dos efeitos está em 0%. Aumente a barra acima.');
      aviso('Tocando…');
      aviso(await Som.testar('ouro')
        ? 'O som foi tocado. Não ouviu? Aperte o botão de aumentar volume na lateral enquanto testa de novo, e confira se há fone ou caixa Bluetooth conectados.'
        : 'O som não saiu. Toque em “Testar som” outra vez; se continuar, feche o app por completo e abra de novo.');
    } else {
      if (Som.tocando()) return Som.parar(.4);
      if (!p.musica) return avisarSalvo('A música da retrospectiva está desligada.');
      if (!await Som.previa()) avisarSalvo('O navegador não liberou o som.');
    }
  });
  document.addEventListener('input', e => {
    const campo = e.target.dataset?.som;
    if (!campo) return;
    Som.mudar({ [campo]: e.target.type === 'checkbox' ? e.target.checked : +e.target.value });
    const marca = e.target.parentElement.querySelector('output');
    if (marca) marca.textContent = e.target.value + '%';
    if (campo === 'musica' && !e.target.checked) Som.parar(.3);
  });
}

/* O miolo da seção "Áudio" nos Ajustes. */
function ajustesDeAudio() {
  const p = Som.prefs();
  const chave = (campo, nome) => `<label class="d-opcao"><input type="checkbox" data-som="${campo}" ${p[campo] ? 'checked' : ''}> ${nome}</label>`;
  const barra = (campo, nome) => `<label class="som-volume"><span>${nome}</span><output>${p[campo]}%</output><input type="range" min="0" max="100" step="5" value="${p[campo]}" data-som="${campo}"></label>`;
  // só onde o aparelho deixa escolher (iPhone)
  const silencioso = navigator.audioSession ? chave('noSilencioso', 'Tocar mesmo com o celular no silencioso') : '';
  return `${silencioso}${chave('efeitos', 'Sons de conquistas')}${barra('volEfeitos', 'Volume dos efeitos')}
    <button class="botao sec" data-audio="efeito">Testar som</button>
    <p class="fraco" data-som-aviso role="status"></p>
    ${chave('musica', 'Música da retrospectiva')}${barra('volMusica', 'Volume da música')}
    <button class="botao sec" data-audio="musica">Ouvir prévia da música</button>`;
}
