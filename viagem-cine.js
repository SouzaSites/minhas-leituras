// A viagem da retrospectiva: cenários pré-renderizados no Blender atrás das cenas. Cada cena mora numa
// parada (um vídeo curto que se repete, para a tela nunca congelar); quando a parada muda, toca a travessia.
const ViagemCine = (() => {
  const PARADAS = 15, pasta = 'viagem/', DISSOLVE = 700; // o mesmo tempo de .sobe em retro.css
  /* onde cada cena acontece e onde fica o texto (b embaixo, t em cima, c no meio) */
  const ROTA = {
    vazio: [0, 'b'], abertura: [0, 'b'], comeco: [1, 'b'], dias: [2, 't'], paginas: [3, 'b'], suspense: [4, 'b'], tempo: [5, 'b'],
    ofensiva: [6, 'b'], mes: [7, 'c'], capitulos: [7, 'c'], horario: [8, 'c'],
    medalhas: [9, 'c'], 'suspense-livros': [9, 'b'], top5: [10, 'c'], destaque: [10, 'c'],
    galeria: [11, 'c'], genero: [11, 'c'], quiz: [11, 'c'], palavras: [12, 'c'], memoria: [12, 'c'], perfil: [13, 'c'],
    constelacao: [14, 't'], fim: [14, 'b'],
  };
  const paradaDe = cena => (ROTA[cena] || ROTA.vazio)[0];
  // um toque de cor na nebulosa, pelo mês em que a pessoa mais leu (sempre entre azul, roxo e dourado)
  const MESES_COR = ['#3f6bff', '#6a4cff', '#9a4dff', '#c254e0', '#e0609a', '#ff9d5c', '#ffc25a', '#e8a34a', '#b06ad0', '#7a58f0', '#4a63e8', '#2f86d8'];
  const e = { caixa: null, videos: [], vez: 0, parada: null, voo: null, pausado: false, calmo: false, pedido: 0, reserva: 0, troca: 0, soltar: null };

  function montar(dialogo) {
    if (e.caixa?.isConnected) return;
    e.caixa = document.createElement('div');
    e.caixa.className = 'cine-fundo';
    e.caixa.setAttribute('aria-hidden', 'true');
    e.caixa.innerHTML = '<img alt=""><video muted playsinline preload="auto"></video><video muted playsinline preload="auto"></video><i class="cine-tinta"></i><i class="cine-veu"></i>';
    e.videos = [...e.caixa.querySelectorAll('video')];
    e.videos.forEach(v => { v.muted = true; });
    dialogo.insertBefore(e.caixa, dialogo.querySelector('.retro-topo'));
    Object.assign(e, { vez: 0, parada: null, voo: null });
  }

  const imagem = k => { const i = e.caixa.querySelector('img'); i.src = `${pasta}s${k}.jpg`; return i; };

  function carregar(video, nome) {
    if (video.dataset.nome === nome) return;
    video.dataset.nome = nome;
    video.src = pasta + nome;
    video.load();
  }

  /* Toca no vídeo que está escondido e só o mostra quando o primeiro quadro existe: não pisca. */
  function tocar(nome, { repete = false, aoFim, aoMostrar, falhou }) {
    e.soltar?.(); // uma troca ainda dissolvendo termina agora: o vídeo de baixo vai ser reaproveitado
    const pedido = ++e.pedido, novo = e.videos[1 - e.vez], velho = e.videos[e.vez];
    carregar(novo, nome);
    novo.ontimeupdate = velho.ontimeupdate = null;
    novo.loop = repete;
    novo.onended = () => { if (pedido === e.pedido) aoFim?.(); };
    novo.onerror = () => { if (pedido === e.pedido) falhou(); };
    const mostrar = () => {
      if (pedido !== e.pedido) return;
      clearTimeout(e.reserva);
      /* O novo dissolve por cima do que estava na tela: o cenário em repetição nunca está no mesmo
         ponto em que a travessia começa, e a troca de uma vez aparecia como um corte. */
      novo.classList.add('sobe', 've');
      velho.classList.remove('sobe');
      e.vez = 1 - e.vez;
      if (e.pausado) novo.pause();
      e.soltar = () => { clearTimeout(e.troca); e.soltar = null; velho.classList.remove('ve'); velho.pause(); };
      e.troca = setTimeout(() => { e.soltar?.(); if (pedido === e.pedido) aoMostrar?.(); }, DISSOLVE + 50);
    };
    clearTimeout(e.reserva);
    e.reserva = setTimeout(() => { if (pedido === e.pedido) falhou(); }, 6000);
    try { novo.currentTime = 0; } catch { /* ainda sem dados */ }
    novo.play().then(mostrar).catch(() => { if (pedido === e.pedido) falhou(); });
    return novo;
  }

  /* Sem vídeo (movimento reduzido, economia de bateria ou sem internet): a imagem da parada. */
  function parado(k) {
    clearTimeout(e.reserva);
    e.soltar?.();
    e.pedido++;
    imagem(k);
    e.videos.forEach(v => { v.pause(); v.classList.remove('ve'); });
  }

  function chegarEm(k) {
    const v = e.voo;
    e.voo = null;
    if (v && !v.avisou) v.aoChegar?.();
    // só com a parada já na tela o vídeo que sobrou fica livre para carregar a próxima travessia
    const adiantar = () => { if (e.proxima === k + 1) carregar(e.videos[1 - e.vez], `t${k}.mp4`); };
    tocar(`p${k}.mp4`, { repete: true, aoMostrar: adiantar, falhou: () => parado(k) });
  }

  function ir(dialogo, cena, { proxima, calmo = false, mes, genero, aoChegar } = {}) {
    montar(dialogo);
    const k = paradaDe(cena), antes = e.parada;
    Object.assign(e, { calmo, parada: k, proxima: proxima ? paradaDe(proxima) : null });
    e.caixa.dataset.lado = ladoDoTexto(cena);
    // no mundo azul quem tinge é o gênero mais lido; no resto da viagem, o mês em que mais se leu
    e.caixa.style.setProperty('--mes', (k >= 9 && k <= 11 && genero) || (mes == null ? 'transparent' : MESES_COR[mes]));
    if (calmo) { e.voo = null; parado(k); return aoChegar?.(); }
    // outra cena na mesma parada: o cenário continua como está
    if (antes === k && !e.voo && e.videos[e.vez].dataset.nome === `p${k}.mp4`) {
      if (e.proxima === k + 1) carregar(e.videos[1 - e.vez], `t${k}.mp4`);
      return aoChegar?.();
    }
    const volta = antes === k + 1, avanca = antes != null && k > antes;
    e.voo = { aoChegar, avisou: false };
    if (!volta && !avanca) {
      imagem(k);
      return chegarEm(k);
    }
    // uma cena que não existe para esta pessoa: a travessia mostrada é a última do trecho, chegando ao destino
    imagem(volta ? antes : k - 1);
    const video = tocar(volta ? `v${k}.mp4` : `t${k - 1}.mp4`, {
      aoFim: () => chegarEm(k),
      falhou: () => { parado(k); const v = e.voo; e.voo = null; if (v && !v.avisou) v.aoChegar?.(); },
    });
    // o texto começa a entrar um pouco antes de a câmera parar
    video.ontimeupdate = () => {
      const v = e.voo;
      if (v && !v.avisou && video.duration && video.currentTime / video.duration > .72) { v.avisou = true; v.aoChegar?.(); }
    };
  }

  const ladoDoTexto = cena => (ROTA[cena] || ROTA.vazio)[1];

  return {
    ir, ladoDoTexto,
    pular() { if (e.voo) { e.videos.forEach(v => { v.ontimeupdate = null; }); chegarEm(e.parada); } },
    pausar(sim) { e.pausado = sim; const v = e.videos[e.vez]; if (!v) return; if (sim) v.pause(); else if (v.classList.contains('ve')) v.play().catch(() => {}); },
    parar() {
      clearTimeout(e.reserva);
      e.soltar?.();
      e.pedido++;
      e.videos.forEach(v => { v.pause(); v.removeAttribute('src'); delete v.dataset.nome; v.load(); });
      e.caixa?.remove();
      Object.assign(e, { caixa: null, videos: [], parada: null, voo: null, pausado: false });
    },
    estado: () => ({ parada: e.parada, voando: !!e.voo, video: e.videos[e.vez]?.dataset.nome, tocando: !!e.videos[e.vez] && !e.videos[e.vez].paused }),
  };
})();
