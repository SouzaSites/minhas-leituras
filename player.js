// Experimental: mostra a leitura na tela de bloqueio como se fosse uma faixa tocando.
// Um site não tem cronômetro nativo no iPhone; um áudio mudo faz o sistema exibir o player,
// com capa, título, tempo correndo e botão de pausar. Desligado até a pessoa ligar.
const CHAVE_BLOQUEIO = 'leituras-bloqueio';
const VOLTA = 3600; // o áudio dura uma hora e recomeça

const player = (() => {
  let audio = null, correndo = null, metadados = '';
  const ligado = () => localStorage.getItem(CHAVE_BLOQUEIO) === '1';
  const sessao = 'mediaSession' in navigator ? navigator.mediaSession : null;

  // WAV de uma hora, 8 bits e 8 kHz, gerado na hora (não precisa baixar nada).
  function silencio() {
    const taxa = 8000, n = taxa * VOLTA, b = new Uint8Array(44 + n), v = new DataView(b.buffer);
    const texto = (p, t) => [...t].forEach((c, i) => { b[p + i] = c.charCodeAt(0); });
    texto(0, 'RIFF'); v.setUint32(4, 36 + n, true); texto(8, 'WAVEfmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, taxa, true); v.setUint32(28, taxa, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    texto(36, 'data'); v.setUint32(40, n, true);
    b.fill(128, 44); // 128 = silêncio em 8 bits
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }

  function criar() {
    if (audio) return audio;
    audio = new Audio(silencio());
    audio.loop = true;
    audio.setAttribute('playsinline', '');
    // os botões da tela de bloqueio mandam no cronômetro de verdade
    const comandar = acao => () => {
      const c = cron();
      if (!c || c.ausencia) return;
      Tempo[acao](c, Date.now());
      bater(); salvar(); desenhar(); sincronizarPlayer(true);
    };
    for (const [nome, fn] of [['play', comandar('continuar')], ['pause', comandar('pausar')]])
      try { sessao?.setActionHandler(nome, fn); } catch { /* aparelho sem esse botão */ }
    return audio;
  }

  function descrever(c, l, seg) {
    if (!sessao || !window.MediaMetadata) return;
    const inicio = new Date(c.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const texto = `${Tempo.rodando(c) ? 'Lendo' : 'Pausado'} · começou às ${inicio}`;
    if (metadados !== c.sid + texto) {
      metadados = c.sid + texto;
      const capaDoLivro = l.capa || new URL('icone-512.png', location.href).href;
      sessao.metadata = new MediaMetadata({ title: l.titulo, artist: texto, album: 'Minhas Leituras', artwork: [{ src: capaDoLivro, sizes: '512x512' }] });
    }
    sessao.playbackState = Tempo.rodando(c) ? 'playing' : 'paused';
    try { sessao.setPositionState({ duration: VOLTA, playbackRate: 1, position: seg % VOLTA }); } catch { /* sem barra de tempo */ }
  }

  function parar() {
    if (!audio) return;
    audio.pause();
    correndo = null; metadados = '';
    if (sessao) { sessao.metadata = null; sessao.playbackState = 'none'; }
  }

  /* toque = veio de um toque da pessoa: só assim o iPhone deixa o áudio começar. */
  function sincronizar(toque) {
    const c = dados.cronometro && cron(), l = c && livro(c.livro);
    if (!ligado() || !l) return parar();
    if (!audio && !toque) return;
    criar();
    const anda = Tempo.rodando(c), seg = Tempo.segundos(c, Date.now());
    const mudou = anda !== correndo;
    if (anda && audio.paused && (toque || mudou)) {
      audio.currentTime = seg % VOLTA;
      audio.play().catch(() => { correndo = null; });
    } else if (!anda && !audio.paused) audio.pause();
    correndo = anda;
    if (mudou || toque) descrever(c, l, seg);
  }

  return { ligado, sincronizar, tocando: () => !!audio && !audio.paused, audio: () => audio };
})();

const sincronizarPlayer = toque => player.sincronizar(toque);

/* Roda depois do clique já ter mudado o cronômetro, ainda dentro do mesmo toque. */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-l]');
  if (!b) return;
  if (b.dataset.l === 'bloqueio') {
    localStorage.setItem(CHAVE_BLOQUEIO, player.ligado() ? '0' : '1');
    desenhar();
  }
  sincronizarPlayer(true);
});
document.addEventListener('DOMContentLoaded', () => setInterval(() => sincronizarPlayer(false), 1000));
