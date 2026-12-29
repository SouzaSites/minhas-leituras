// A retrospectiva do ano em tela cheia: a janela, a navegação e o som. As cenas estão em retro-cenas.js,
// as contas em retro-contas.js e as imagens em retro-poster.js.
const retro = { ano: null, r: null, telas: [], passo: 0, toque: null, poster: '', memoria: {} };
const CHAVE_CITACAO_ANO = ano => `leituras-retro-citacao-${ano}`;

const nomePublico = () => { const n = (dados.perfil?.nome || '').trim(); return n.includes('@') ? '' : n; };
const numero = n => Math.round(n).toLocaleString('pt-BR');
const plural2 = (n, um, varios) => n === 1 ? um : varios;
const listar = nomes => nomes.length < 2 ? nomes[0] || '' : nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1);
const dataCurta = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

/* A prévia da nova viagem mostra só o começo: da abertura até o gigante dourado. */
const CENAS_DA_PREVIA = ['abertura', 'comeco', 'dias', 'paginas', 'suspense', 'tempo'];
const motorDaRetro = () => retro.cine ? ViagemCine : Viagem;
function telasDaVez(r) {
  const telas = montarTelas(r);
  if (!retro.cine || !r.temDados) return telas;
  return [...telas.filter(t => CENAS_DA_PREVIA.includes(t.id)), { id: 'fim-previa', html: `<p class="rotulo">Prévia da nova viagem</p>
    <h2>A prévia termina aqui.</h2><p class="retro-legenda">As próximas paradas entram depois que você aprovar este começo.</p>
    <button class="dourado" data-retro="rever">Ver de novo</button><button class="retro-ligacao" data-retro="fechar">Voltar ao aplicativo</button>` }];
}

/* A coleção na aba Conquistas: uma constelação para cada ano lido. */
function colecaoDoCeu() {
  const ceus = [...new Set(RetroContas.anos(dados))].sort((a, b) => b - a)
    .map(ano => Constelacao.montar(dados.sessoes, ano)).filter(c => c.estrelas.length);
  if (!ceus.length) return '';
  requestAnimationFrame(() => document.querySelectorAll('canvas[data-ceu]').forEach(tela => {
    const ceu = ceus.find(c => c.ano === +tela.dataset.ceu), g = tela.getContext('2d');
    if (!ceu) return; // a tela já foi redesenhada com outros dados
    tela.width = tela.height = 360;
    g.setTransform(.9, 0, 0, .9, 0, 0);
    Constelacao.pintar(g, ceu, 200, 200, 400);
  }));
  return `<section class="ceus">
    <p class="rotulo">Seu céu</p>
    <h2>Constelações literárias</h2>
    <div class="ceus-lista">${ceus.map(c => `<button data-retro="ceu" data-v="${c.ano}" aria-label="Ver a constelação de ${c.ano}: ${c.nome}">
      <canvas data-ceu="${c.ano}" aria-hidden="true"></canvas><b>${c.nome}</b><span>${c.ano} · ${diasNoCeu(c.estrelas.length)}</span></button>`).join('')}</div>
  </section>`;
}

/* O acesso, na aba Conquistas. */
function cartaoRetro() {
  const atual = new Date().getFullYear();
  const anos = [...new Set([atual, ...RetroContas.anos(dados)])].sort((a, b) => b - a);
  if (!anos.includes(anoRetro)) anoRetro = atual;
  const previa = anoRetro === atual && new Date().getMonth() < 11;
  return `<section class="retro-acesso">
    <p class="rotulo">${previa ? 'Prévia do ano' : 'Seu universo literário'}</p>
    <h2>Retrospectiva ${anoRetro}</h2>
    <p>${previa ? 'O ano ainda está sendo escrito. Espie como ele está ficando.' : 'Relembre seu ano de leitura.'}</p>
    <button class="dourado" data-retro="abrir">Abrir retrospectiva</button>
    <button class="previa-nova" data-retro="cine">Ver a prévia da nova viagem</button>
    ${anos.length > 1 ? `<div class="chips" aria-label="Escolher o ano">${anos.map(a => `<button class="${a === anoRetro ? 'ativo' : ''}" aria-pressed="${a === anoRetro}" data-acao="ano" data-v="${a}">${a}</button>`).join('')}</div>` : ''}
  </section>`;
}

/* ---------- a janela ---------- */
/* Aparelho fraco ou quem pede menos movimento recebe a versão parada, com tudo no lugar. */
const poucoFolego = () => matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2;

function janelaRetro() {
  let d = document.getElementById('retro');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'retro';
  d.innerHTML = `<div class="retro-ceu-fundo" aria-hidden="true"></div>
    <div class="retro-topo"><div class="retro-passos" role="img"></div>
      <button class="retro-pausa" data-retro="pausa" aria-label="Pausar animação" aria-pressed="false">${iconeRetro('pausar')}</button>
      <button class="retro-som" data-retro="som"></button>
      <button class="retro-x" data-retro="fechar" aria-label="Fechar retrospectiva">${iconeRetro('fechar')}</button></div>
    <div class="retro-palco"></div>
    <button class="retro-pular" data-retro="pular">Pular viagem ›</button>
    <div class="retro-nav"><button data-retro="voltar" aria-label="Voltar">‹ Voltar</button><button data-retro="avancar">Avançar <i aria-hidden="true">↑</i></button></div>`;
  d.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); andarRetro(1); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); andarRetro(-1); }
  });
  // deslizar para cima avança, para baixo volta; uma cena mais alta que a tela rola normalmente antes disso
  d.addEventListener('touchstart', e => {
    const p = d.querySelector('.retro-palco');
    retro.toque = e.touches.length === 1 && !e.target.closest('[data-sem-gesto], .retro-exemplar, input, select')
      ? { x: e.touches[0].clientX, y: e.touches[0].clientY, noTopo: p.scrollTop <= 2, noFim: p.scrollTop + p.clientHeight >= p.scrollHeight - 2 } : null;
  }, { passive: true });
  d.addEventListener('touchend', e => {
    const t = retro.toque;
    if (!t) return;
    retro.toque = null;
    const dx = e.changedTouches[0].clientX - t.x, dy = e.changedTouches[0].clientY - t.y;
    if (Math.abs(dy) < 60 || Math.abs(dy) < Math.abs(dx) * 1.3) return;
    if (dy < 0 && t.noFim) andarRetro(1);
    else if (dy > 0 && t.noTopo) andarRetro(-1);
  }, { passive: true });
  // puxar a aba do envelope
  let puxando = null;
  d.addEventListener('pointerdown', e => { if (e.target.closest('.retro-palco :is(button, [data-sem-gesto], [data-retro], .ca-livro), .retro-exemplar')) retro.corrido = 0; });
  d.addEventListener('pointerdown', e => { puxando = e.target.closest('.en-aba') ? e.clientY : null; });
  d.addEventListener('pointermove', e => { if (puxando !== null && puxando - e.clientY > 28) { puxando = null; abrirEnvelope(); } });
  d.addEventListener('pointerup', () => { puxando = null; });
  d.addEventListener('close', () => { if (d.open) return; Som.parar(); Viagem.parar(); ViagemCine.parar(); d.querySelector('.retro-palco').replaceChildren(); d.querySelectorAll('.retro-luz, .retro-exemplar').forEach(x => x.remove()); });
  document.body.append(d);
  return d;
}

/* A luz com a cor da capa, sobre a viagem, na cena do livro do ano. O resto do fundo é a viagem (retro-viagem.js). */
function trocarLuz(d, t) {
  d.querySelectorAll('.retro-luz').forEach(x => x.remove());
  if (!t.capaCor && t.id !== 'top5' && t.id !== 'horario') return;
  const luz = document.createElement('div');
  luz.className = `retro-luz f-${t.id} ${t.ceu ? 'ceu-' + t.ceu : ''}`;
  luz.setAttribute('aria-hidden', 'true');
  if (t.capaCor) {
    luz.style.setProperty('--capa', Estante.corGenero(t.capaCor.genero));
    corDaCapa(t.capaCor).then(c => { if (c) luz.style.setProperty('--capa', c); });
  }
  d.insertBefore(luz, d.querySelector('.retro-topo'));
}

/* Enquanto a câmera viaja, o texto espera; ao chegar, ele entra e os números começam a contar. */
function chegar(d, t) {
  d.classList.remove('voando');
  const tela = d.querySelector('.retro-tela');
  if (tela?.dataset.tela === t.id) animarCena(tela, t, retro.calmo);
}

/* Cada cena tem o seu tempo, que a barrinha do alto vai enchendo; no fim dele, a próxima entra sozinha.
   As que pedem um toque (quiz, envelope, selo, frase) esperam mais. */
const SEGUNDOS = { abertura: 9, mes: 10, capitulos: 10, genero: 10, horario: 10, galeria: 10, constelacao: 15, medalhas: 9, perfil: 9, quiz: 14, top5: 14, destaque: 14, memoria: 14 };
let tempoDaCena = 0;

/* O tempo para enquanto a câmera viaja, na pausa, no pôster, num livro aberto e no meio do quiz. */
function tempoCorre(d, t) {
  return !retro.cine && !retro.calmo && !retro.parada && !retro.semAuto && !retro.poster && retro.passo < retro.telas.length - 1
    && !d.classList.contains('voando') && !d.querySelector('.retro-exemplar')
    && !(t.id === 'quiz' && retro.quiz.i >= 0 && retro.quiz.i < retro.r.quiz.length);
}
function correrTempo() {
  cancelAnimationFrame(tempoDaCena);
  let antes = performance.now();
  const passo = agora => {
    const d = document.getElementById('retro');
    if (!d?.open) return;
    const dt = Math.min(.1, Math.max(0, (agora - antes) / 1000)); // voltar de outro app não pula cenas
    antes = agora;
    tempoDaCena = requestAnimationFrame(passo);
    const t = retro.telas[retro.passo], barra = d.querySelector('.retro-passos i.agora');
    if (!barra) return;
    const dura = SEGUNDOS[t.id] || 7;
    if (tempoCorre(d, t)) retro.corrido += dt;
    barra.style.setProperty('--p', Math.min(1, retro.corrido / dura));
    if (retro.corrido >= dura) andarRetro(1);
  };
  tempoDaCena = requestAnimationFrame(passo);
}

function pausarRetro(sim) {
  const d = janelaRetro(), b = d.querySelector('.retro-pausa');
  retro.parada = sim;
  d.classList.toggle('pausado', sim);
  motorDaRetro().pausar(sim);
  b.setAttribute('aria-pressed', sim);
  b.setAttribute('aria-label', sim ? 'Continuar animação' : 'Pausar animação');
  b.innerHTML = iconeRetro(sim ? 'tocar' : 'pausar');
}

function mostrarRetro(mover = true, sentido = 1) {
  // cada cena é redesenhada com o que já foi escolhido nela (quiz, envelope, selo, frase)
  retro.telas = telasDaVez(retro.r);
  const d = janelaRetro(), t = retro.telas[retro.passo], poster = retro.poster;
  d.setAttribute('aria-label', `Retrospectiva ${retro.ano}`);
  d.classList.toggle('no-poster', !!poster);
  d.classList.toggle('calmo', retro.calmo);
  d.classList.toggle('cine', !!retro.cine);
  d.dataset.cena = poster ? 'editor' : t.id;
  const passos = d.querySelector('.retro-passos');
  passos.innerHTML = retro.telas.map((_, i) => `<i class="${i < retro.passo ? 'on' : i === retro.passo ? 'on agora' : ''}"></i>`).join('');
  passos.setAttribute('aria-label', `Cena ${retro.passo + 1} de ${retro.telas.length}`);
  const palco = d.querySelector('.retro-palco');
  const mudouDeCena = mover && !poster;
  if (mudouDeCena) { retro.corrido = 0; pausarRetro(false); trocarLuz(d, t); d.classList.toggle('voando', !retro.calmo); }
  palco.innerHTML = poster ? htmlDoPoster() : `<section class="retro-tela z-${motorDaRetro().ladoDoTexto(t.id)} ${mover ? '' : 'parada'}" data-tela="${t.id}">${t.html}</section>`;
  if (!poster && t.id === 'constelacao') ligarConstelacao(palco, mudouDeCena && !retro.calmo);
  d.querySelector('.retro-nav [data-retro=voltar]').disabled = !retro.passo;
  d.querySelector('.retro-nav [data-retro=avancar]').disabled = retro.passo === retro.telas.length - 1;
  if (mover) { palco.scrollTop = 0; d.focus({ preventScroll: true }); }
  if (!retro.cine && retro.passo > 0 && retro.passo < retro.telas.length - 1) retro.memoria[retro.ano] = retro.passo;
  if (poster) { if (poster === 'resumo') Som.encerrar(); desenharPoster(); }
  else {
    if (mudouDeCena) motorDaRetro().ir(d, t.id, { sentido, calmo: retro.calmo, passo: retro.passo, mes: retro.r.mesesDestaque?.[0]?.mes, aoChegar: () => chegar(d, t) });
    if (Som.tocando()) Som.tocarMusica(Som.nivelDaTela(t.id));
  }
  botaoDoSom();
}

function botaoDoSom(ligado = Som.tocando()) {
  const b = document.querySelector('#retro .retro-som');
  if (!b) return;
  const barrado = !ligado && retro.barrado;
  b.classList.toggle('barrado', !!barrado);
  b.setAttribute('aria-label', barrado ? 'Ativar som' : ligado ? 'Desligar música' : 'Ligar música');
  b.setAttribute('aria-pressed', ligado);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z${ligado ? 'M16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12' : 'M16 9l6 6M22 9l-6 6'}"/></svg>`;
  if (barrado) b.insertAdjacentText('beforeend', 'Ativar som');
}

/* A música só começa a partir de um toque. Se o navegador barrar, o botão fica ali para tentar de novo. */
async function musicaDaRetro() {
  if (!Som.prefs().musica || retro.pausada || retro.poster === 'resumo') return botaoDoSom();
  const tocou = await Som.tocarMusica(Som.nivelDaTela(retro.telas[retro.passo].id));
  retro.barrado = !tocou && !retro.pausada && Som.prefs().musica;
  botaoDoSom(tocou);
}
window.retroSemSom = () => { retro.pausada = true; botaoDoSom(false); };

function andarRetro(passo) {
  if (retro.poster) return;
  const n = Math.min(retro.telas.length - 1, Math.max(0, retro.passo + passo));
  if (n === retro.passo) return;
  retro.passo = n;
  mostrarRetro(true, passo);
}

const estadoDasCenas = () => ({ quiz: { i: -1, acertos: 0, escolha: null }, env: { fase: 'fechado', pos: 0 }, selo: false, medalhaSoou: false });

/* As contas são refeitas a cada abertura: sessões editadas ou apagadas já entram. */
function abrirRetro(ano = anoRetro, cine = false) {
  Viagem.parar(); ViagemCine.parar();
  const r = RetroContas.ano(dados, ano, Date.now());
  Object.assign(retro, { ano, r, cine, passo: 0, poster: '', pausada: false, calmo: poucoFolego() }, estadoDasCenas());
  retro.telas = telasDaVez(r);
  const d = janelaRetro();
  d.tabIndex = -1;
  if (!d.open) d.showModal();
  mostrarRetro();
  correrTempo();
  Som.parar(.1);
  musicaDaRetro();
}

const refazerTela = () => mostrarRetro(false);

/* Os dados do exemplar, sem sair da apresentação. */
function livroNaRetro(lid) {
  const l = livro(lid);
  if (!l) return;
  const x = retro.r.lidos.find(y => y.livro.id === lid);
  const info = [['Situação', STATUS[l.status]], ['Gênero', l.genero], ['Páginas', l.paginas], ['Tempo no ano', x && tempo(x.segundos)],
    ['Sessões no ano', x?.sessoes], ['Sua nota', l.nota && `${l.nota} de 5`]].filter(i => i[1]);
  const painel = document.createElement('div');
  painel.className = 'retro-exemplar';
  painel.setAttribute('role', 'group');
  painel.setAttribute('aria-label', l.titulo);
  painel.innerHTML = `<div>${capaR(l)}<b>${esc(l.titulo)}</b><p>${esc(l.autor || '')}</p>
    <dl>${info.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    <button class="dourado" data-retro="voltar-do-livro">Voltar à retrospectiva</button>
    <button class="retro-ligacao" data-retro="estante" data-v="${l.id}">Abrir na estante</button></div>`;
  janelaRetro().append(painel);
  painel.querySelector('button').focus({ preventScroll: true });
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-retro]');
  if (!b) {
    // tocar no lado direito avança, no esquerdo volta; o que se toca dentro da cena não troca de página
    if (e.target.closest('#retro') && !retro.poster && !e.target.closest('button, a, input, select, textarea, label, [data-sem-gesto], .retro-exemplar, .ca-livro, .retro-topo'))
      andarRetro(e.clientX < innerWidth / 2 ? -1 : 1);
    return;
  }
  const acao = b.dataset.retro, v = b.dataset.v, d = () => janelaRetro();
  const sairDoLivro = () => d().querySelector('.retro-exemplar')?.remove();
  if (acao === 'abrir') return abrirRetro();
  if (acao === 'cine') return abrirRetro(anoRetro, true);
  if (acao === 'ceu') {
    abrirRetro(+v);
    retro.passo = Math.max(0, retro.telas.findIndex(t => t.id === 'constelacao'));
    return mostrarRetro();
  }
  if (acao === 'avancar') return andarRetro(1);
  if (acao === 'pausa') return pausarRetro(!retro.parada);
  if (acao === 'pular') return motorDaRetro().pular();
  if (acao === 'voltar') return andarRetro(-1);
  if (acao === 'retomar') { retro.passo = Math.min(retro.memoria[retro.ano], retro.telas.length - 1); return mostrarRetro(); }
  if (acao === 'rever') { Object.assign(retro, { passo: 0 }, estadoDasCenas()); delete retro.memoria[retro.ano]; retro.telas = telasDaVez(retro.r); mostrarRetro(); return musicaDaRetro(); }
  if (acao === 'som') {
    if (Som.tocando()) { Som.mudar({ musica: false }); Som.parar(.5); return botaoDoSom(false); }
    Som.mudar({ musica: true }); retro.pausada = false;
    return musicaDaRetro();
  }
  if (acao === 'fechar') { sairDoLivro(); return d().close(); }
  if (acao === 'iniciar') { d().close(); if (dados.livros.length) return irParaCronometro(); aba = 'buscar'; vista = null; livroAberto = null; desenhar(); return scrollTo(0, 0); }
  if (acao === 'livro') return livroNaRetro(v);
  if (acao === 'voltar-do-livro') return sairDoLivro();
  if (acao === 'estante') { sairDoLivro(); d().close(); aba = 'minha'; vista = null; livroAberto = v; desenhar(); return scrollTo(0, 0); }
  if (acao === 'poster') { retro.poster = v || 'resumo'; return mostrarRetro(false); }
  if (acao === 'sair-poster') {
    const eraResumo = retro.poster === 'resumo';
    retro.poster = '';
    mostrarRetro(false);
    if (eraResumo) { Som.parar(.3); return musicaDaRetro(); }
    return;
  }
  if (acao === 'salvar') return salvarPoster();
  if (acao === 'compartilhar') return compartilharPoster();
  ACOES_DA_CENA[acao]?.(v, b, d().querySelector('.retro-tela'));
});
