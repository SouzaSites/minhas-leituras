// Experimental: mostra a leitura na tela de bloqueio como se fosse uma faixa tocando.
// Um site não tem cronômetro nativo no iPhone; um áudio mudo faz o sistema exibir o player,
// com capa, título, tempo correndo e botão de pausar. Desligado até a pessoa ligar.
const CHAVE_BLOQUEIO = 'leituras-bloqueio';
const VOLTA = 3600; // o áudio dura uma hora e recomeça

const player = (() => {
  let audio = null, correndo = null, metadados = '', falha = '';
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
    // no iPhone: avisa que é reprodução de mídia, que continua com a tela bloqueada
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* aparelho sem isso */ }
    audio = new Audio(silencio());
    audio.loop = true;
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.onerror = () => { falha = 'erro no áudio ' + (audio.error?.code ?? ''); };
    document.body.append(audio); // alguns iPhones só mostram o player com o áudio na página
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

  /* A capa guardada é pequena, boa para as listas; a tela de bloqueio é grande e pede a maior. */
  const capaGrande = url => /mzstatic\.com/.test(url) ? url.replace(/\/\d+x\d+[a-z-]*\.(jpg|jpeg|png|webp)$/i, '/1200x1200bb.jpg')
    : /covers\.openlibrary\.org/.test(url) ? url.replace(/-[SM]\.jpg$/, '-L.jpg')
    : url;

  function descrever(c, l, seg) {
    if (!sessao || !window.MediaMetadata) return;
    const inicio = new Date(c.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const texto = `${Tempo.rodando(c) ? 'Lendo' : 'Pausado'} · começou às ${inicio}`;
    if (metadados !== c.sid + texto) {
      metadados = c.sid + texto;
      const capaDoLivro = l.capa ? capaGrande(l.capa) : new URL('icone-512.png', location.href).href;
      sessao.metadata = new MediaMetadata({ title: l.titulo, artist: texto, album: 'Minhas Leituras', artwork: [{ src: capaDoLivro, sizes: '1200x1200' }] });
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
      const posicionar = () => { audio.currentTime = seg % VOLTA; };
      if (audio.readyState) posicionar(); else audio.addEventListener('loadedmetadata', posicionar, { once: true });
      audio.play().then(() => { falha = ''; descrever(c, l, Tempo.segundos(c, Date.now())); })
        .catch(e => { correndo = null; falha = e.name; });
    } else if (!anda && !audio.paused) audio.pause();
    correndo = anda;
    if (mudou || toque) descrever(c, l, seg);
  }

  /* O que dizer embaixo da opção, para saber o que o aparelho fez. */
  function situacao() {
    if (falha) return `O aparelho não deixou o áudio tocar (${falha}).`;
    if (!audio) return 'Toque em Pausar e Continuar para ligar o player.';
    if (audio.paused) return 'Player pausado.';
    return `Áudio tocando há ${Math.floor(audio.currentTime)} s. Bloqueie a tela.`;
  }

  return { ligado, sincronizar, situacao, tocando: () => !!audio && !audio.paused, audio: () => audio };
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
document.addEventListener('DOMContentLoaded', () => setInterval(() => {
  sincronizarPlayer(false);
  const el = document.getElementById('bloqueio-estado');
  if (el && player.ligado()) el.textContent = player.situacao();
}, 500));
