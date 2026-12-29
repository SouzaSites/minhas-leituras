// Prévia da nova viagem: cenários pré-renderizados no Blender atrás das cenas da retrospectiva.
// Cada cena é uma parada (um vídeo curto que se repete, para a tela nunca congelar) e, entre duas
// paradas, toca a travessia. Tem a mesma interface de Viagem, então a retrospectiva não muda.
const ViagemCine = (() => {
  const PARADAS = 6, pasta = 'viagem/';
  // um toque de cor na nebulosa, pelo mês em que a pessoa mais leu (sempre entre azul, roxo e dourado)
  const MESES_COR = ['#3f6bff', '#6a4cff', '#9a4dff', '#c254e0', '#e0609a', '#ff9d5c', '#ffc25a', '#e8a34a', '#b06ad0', '#7a58f0', '#4a63e8', '#2f86d8'];
  const e = { caixa: null, videos: [], vez: 0, parada: null, voo: null, pausado: false, calmo: false, pedido: 0, reserva: 0 };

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
    const pedido = ++e.pedido, novo = e.videos[1 - e.vez], velho = e.videos[e.vez];
    carregar(novo, nome);
    novo.ontimeupdate = velho.ontimeupdate = null;
    novo.loop = repete;
    novo.onended = () => { if (pedido === e.pedido) aoFim?.(); };
    novo.onerror = () => { if (pedido === e.pedido) falhou(); };
    const mostrar = () => {
      if (pedido !== e.pedido) return;
      clearTimeout(e.reserva);
      novo.classList.add('ve');
      velho.classList.remove('ve');
      velho.pause();
      e.vez = 1 - e.vez;
      if (e.pausado) novo.pause();
      aoMostrar?.();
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
    e.pedido++;
    imagem(k);
    e.videos.forEach(v => { v.pause(); v.classList.remove('ve'); });
  }

  function chegarEm(k) {
    const v = e.voo;
    e.voo = null;
    if (v && !v.avisou) v.aoChegar?.();
    // só com a parada já na tela o vídeo que sobrou fica livre para carregar a próxima travessia
    const adiantar = () => { if (k + 1 < PARADAS) carregar(e.videos[1 - e.vez], `t${k}.mp4`); };
    tocar(`p${k}.mp4`, { repete: true, aoMostrar: adiantar, falhou: () => parado(k) });
  }

  function ir(dialogo, cena, { passo = 0, calmo = false, mes, aoChegar } = {}) {
    montar(dialogo);
    const k = Math.max(0, Math.min(PARADAS - 1, cena === 'fim-previa' ? PARADAS - 1 : passo)), antes = e.parada;
    e.calmo = calmo;
    e.parada = k;
    e.caixa.dataset.lado = ladoDoTexto(cena);
    e.caixa.style.setProperty('--mes', mes == null ? 'transparent' : MESES_COR[mes]);
    if (calmo) { e.voo = null; parado(k); return aoChegar?.(); }
    // a última cena divide a parada com a anterior: o cenário continua como está
    if (antes === k && !e.voo && e.videos[e.vez].dataset.nome === `p${k}.mp4`) return aoChegar?.();
    const vizinha = antes != null && Math.abs(k - antes) === 1;
    if (!vizinha) {
      imagem(k);
      if (antes !== k) e.videos.forEach(v => v.classList.remove('ve'));
      e.voo = { aoChegar, avisou: false };
      return chegarEm(k);
    }
    imagem(antes);
    e.voo = { aoChegar, avisou: false };
    const video = tocar(k > antes ? `t${antes}.mp4` : `v${k}.mp4`, {
      aoFim: () => chegarEm(k),
      falhou: () => { parado(k); const v = e.voo; e.voo = null; if (v && !v.avisou) v.aoChegar?.(); },
    });
    // o texto começa a entrar um pouco antes de a câmera parar
    video.ontimeupdate = () => {
      const v = e.voo;
      if (v && !v.avisou && video.duration && video.currentTime / video.duration > .72) { v.avisou = true; v.aoChegar?.(); }
    };
  }

  const ladoDoTexto = cena => cena === 'dias' ? 't' : 'b';

  return {
    ir, ladoDoTexto,
    pular() { if (e.voo) { e.videos.forEach(v => { v.ontimeupdate = null; }); chegarEm(e.parada); } },
    pausar(sim) { e.pausado = sim; const v = e.videos[e.vez]; if (!v) return; if (sim) v.pause(); else if (v.classList.contains('ve')) v.play().catch(() => {}); },
    parar() {
      clearTimeout(e.reserva);
      e.pedido++;
      e.videos.forEach(v => { v.pause(); v.removeAttribute('src'); delete v.dataset.nome; v.load(); });
      e.caixa?.remove();
      Object.assign(e, { caixa: null, videos: [], parada: null, voo: null, pausado: false });
    },
    estado: () => ({ parada: e.parada, voando: !!e.voo, video: e.videos[e.vez]?.dataset.nome, tocando: !!e.videos[e.vez] && !e.videos[e.vez].paused }),
  };
})();
