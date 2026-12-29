// Citação do Dia em tela cheia: aparece na primeira abertura de cada dia e pode ser revista nos Ajustes.
const CitacaoDia = (() => {
  // chave própria: 'leituras-citacao-dia' é da frase do diário, e dividir as duas fazia esta tela se achar já vista
  const CHAVE_VISTA = 'leituras-frase-tela';
  const lido = () => { try { return JSON.parse(localStorage.getItem(CHAVE_VISTA)) || {}; } catch { return {}; } };
  const dataLonga = d => d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  /* A mesma o dia inteiro; no dia seguinte, a próxima do catálogo. */
  function doDia(agora = new Date()) {
    const hoje = dia(agora.getTime()), guardado = lido();
    const porId = id => CITACOES.find(c => c.id === id);
    const n = Math.floor(Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate()) / 864e5);
    return porId(AGENDA_CITACOES[hoje]) || (guardado.dia === hoje && porId(guardado.id)) || CITACOES[n % CITACOES.length];
  }

  const salva = c => (dados.diario || []).some(r => r.catalogo === c.id);
  function salvarNoDiario(c) {
    if (salva(c)) return;
    (dados.diario ||= []).push({ id: `cat-${c.id}-${Date.now().toString(36)}`, tipo: 'citacao', livro: '', texto: c.texto, catalogo: c.id,
      autor: c.autor, obra: c.obra, fonte: c.fonte, favorita: true, tags: [], criado: Date.now() });
    salvar();
  }

  let janela = null;
  function abrir(c = doDia()) {
    janela?.remove();
    const d = janela = document.createElement('dialog');
    d.id = 'citacao-dia';
    d.setAttribute('aria-label', 'Citação do dia');
    const tamanho = c.texto.length < 60 ? 'curta' : c.texto.length < 130 ? 'media' : 'longa';
    d.className = `cit ${ArteCitacao.claro(c.arte) && !c.imagem ? 'clara' : ''} ${tamanho}`;
    d.innerHTML = `<canvas class="cit-arte" aria-hidden="true"></canvas>
      <div class="cit-pagina">
        <header><p><b>Citação do dia</b><span>${dataLonga(new Date())}</span></p><button data-cit="fechar" aria-label="Fechar">${Ph('x')}</button></header>
        <div class="cit-meio"><blockquote>${esc(c.texto)}</blockquote></div>
        <footer><p><b>${esc(c.autor)}</b><span>${esc(c.obra)}</span></p>
          <div class="cit-acoes"><button data-cit="salvar" aria-pressed="${salva(c)}">${Ph('star')} ${salva(c) ? 'Salva no diário' : 'Salvar'}</button>${c.protegida ? '' : '<button data-cit="previa">Compartilhar</button>'}</div>
          <button class="cit-seguir" data-cit="fechar">Continuar</button>
          <details><summary>Fonte</summary><p>${esc(c.edicao)}. ${esc(c.direitos)}.${c.protegida ? '' : ' Grafia atualizada.'}${c.fonte ? ` <a href="${esc(c.fonte)}" target="_blank" rel="noopener">Ver o texto original</a>` : ''}${c.credito ? `<br>Imagem: ${esc(c.credito)}` : ''}</p></details>
        </footer>
      </div>`;
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-cit]');
      if (!b) return;
      if (b.dataset.cit === 'fechar') fechar();
      if (b.dataset.cit === 'salvar') { salvarNoDiario(c); b.innerHTML = `${Ph('star')} Salva no diário`; b.setAttribute('aria-pressed', 'true'); }
      if (b.dataset.cit === 'previa') previa(c);
      if (b.dataset.cit === 'voltar') d.querySelector('.cit-previa')?.remove();
      if (b.dataset.cit === 'enviar') enviarImagem(c);
    });
    d.addEventListener('cancel', e => { e.preventDefault(); d.querySelector('.cit-previa') ? d.querySelector('.cit-previa').remove() : fechar(); });
    document.body.append(d);
    d.showModal();
    d.tabIndex = -1; d.focus({ preventScroll: true });
    // sem a arte, a frase continua legível sobre o fundo do CSS
    try { desenharArte(d.querySelector('.cit-arte'), c, innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1)); } catch { /* aparelho sem memória para o desenho */ }
    localStorage.setItem(CHAVE_VISTA, JSON.stringify({ dia: dia(Date.now()), id: c.id }));
  }

  function fechar() {
    const d = janela;
    if (!d) return;
    janela = null;
    const sair = () => { d.close(); d.remove(); if (aba === 'estante' && !vista) desenhar(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return sair();
    d.classList.add('saindo');
    setTimeout(sair, 220);
  }

  /* Sem a arte (ou sem a imagem), o fundo azul do CSS continua dando leitura. */
  function desenharArte(tela, c, largura, altura, escala) {
    tela.width = Math.round(largura * escala); tela.height = Math.round(altura * escala);
    ArteCitacao.pintar(tela, c.arte, c.id);
    if (!c.imagem) return;
    const img = new Image();
    img.onload = () => { const k = Math.max(tela.width / img.width, tela.height / img.height); tela.getContext('2d').drawImage(img, (tela.width - img.width * k) / 2, (tela.height - img.height * k) / 2, img.width * k, img.height * k); };
    img.src = c.imagem;
  }

  /* ---------- imagem para compartilhar: só a obra, nada da pessoa ---------- */
  function imagem(c) {
    const tela = document.createElement('canvas');
    desenharArte(tela, c, 540, 960, 2);
    const g = tela.getContext('2d'), claro = ArteCitacao.claro(c.arte), tinta = claro ? '#2a2015' : '#fff';
    const veu = g.createRadialGradient(540, 800, 80, 540, 800, 900);
    veu.addColorStop(0, claro ? '#f6ecd5cc' : '#030512b3'); veu.addColorStop(1, claro ? '#f6ecd500' : '#03051200');
    g.fillStyle = veu; g.fillRect(0, 0, 1080, 1920);
    g.textAlign = 'center'; g.fillStyle = tinta; g.shadowColor = claro ? '#0000' : '#000b'; g.shadowBlur = 16;
    const corpo = c.texto.length < 60 ? 76 : c.texto.length < 130 ? 62 : 50;
    g.font = `400 ${corpo}px Lora, Georgia, serif`;
    const linhas = c.texto.split('\n').flatMap(verso => verso.split(' ').reduce((ls, p) => {
      const junto = ls.length ? `${ls.at(-1)} ${p}` : p;
      ls.length && g.measureText(junto).width <= 900 ? ls[ls.length - 1] = junto : ls.push(p);
      return ls;
    }, []));
    let y = 800 - linhas.length * corpo * .7;
    linhas.forEach(l => g.fillText(l, 540, y += corpo * 1.4));
    g.font = '700 36px Manrope, system-ui, sans-serif'; g.fillText(c.autor, 540, y += 120);
    g.font = '400 30px Manrope, system-ui, sans-serif'; g.fillText(c.obra, 540, y + 48);
    g.globalAlpha = .75; g.font = '600 26px Manrope, system-ui, sans-serif';
    g.fillText(`Minhas Leituras · ${new Date().toLocaleDateString('pt-BR')}`, 540, 1850);
    return tela;
  }
  function previa(c) {
    const p = document.createElement('div');
    p.className = 'cit-previa';
    p.innerHTML = `<img alt="Prévia da imagem para compartilhar" src="${imagem(c).toDataURL('image/jpeg', .9)}">
      <div><button data-cit="voltar">Voltar</button><button class="cit-seguir" data-cit="enviar">Enviar imagem</button></div>`;
    janela.append(p);
  }
  function enviarImagem(c) {
    imagem(c).toBlob(blob => enviar(new File([blob], `citacao-${dia(Date.now())}.jpg`, { type: 'image/jpeg' })), 'image/jpeg', .92);
  }

  /* Só na primeira entrada do dia, e nunca por cima de uma atividade. Se agora não dá (conta carregando,
     leitor ou outra janela aberta), a próxima tela, o fechar da janela ou a volta ao app tentam de novo.
     Uma leitura pausada ou correndo não impede: a frase não mexe no cronômetro. */
  function tentar() {
    if (document.visibilityState === 'hidden' || dados.semAbertura || janela || lido().dia === dia(Date.now())) return;
    if (carregando || precisaEntrar() || !dados.perfil || dados.refazendo || vista || livroAberto) return;
    if (document.querySelector('dialog[open]') || (typeof Leitor !== 'undefined' && Leitor.aberto()) || document.activeElement?.matches('input, textarea, select')) return;
    abrir();
  }
  let espera = null;
  const agendar = (ms = 300) => { clearTimeout(espera); espera = setTimeout(tentar, ms); };

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') agendar(); });
  addEventListener('pageshow', () => agendar());
  addEventListener('focus', () => agendar());
  // uma janela fechou (conquista, aviso, leitor): agora pode caber a frase
  document.addEventListener('close', e => { if (e.target !== janela) agendar(600); }, true);
  document.addEventListener('click', e => { if (e.target.closest('[data-citacao=ver]')) abrir(); });
  document.addEventListener('change', e => {
    if (e.target.id !== 'd-abertura') return;
    dados.semAbertura = !e.target.checked; salvar(); avisarSalvo();
  });

  return { doDia, abrir, fechar, tentar, agendar, salvarNoDiario, imagem };
})();
