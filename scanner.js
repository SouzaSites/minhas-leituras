// Scanner literário: a foto da página em tela cheia, a leitura do texto e a escolha do trecho.
// A foto é lida no próprio aparelho: só o leitor de texto é baixado, a imagem não sai daqui.
const OCR_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let leitorDeTexto = null, pedidoDeFoto = 0, aoAndarNaLeitura = null;
/* O que está aberto no scanner. Fica até o app fechar, para voltar ao mesmo trecho. */
let scan = null; // { livro, texto, pagina, foto, modo, sel: [de, até] | null, aviso }

const scanner = document.createElement('dialog');
scanner.id = 'scanner';
scanner.setAttribute('aria-label', 'Scanner de página');
document.body.append(scanner);

function abrirScanner(html, estado) {
  if (folha.open) folha.close();
  scanner.dataset.estado = estado;
  scanner.innerHTML = html;
  if (!scanner.open) scanner.showModal();
  ajustarScanner();
  scanner.tabIndex = -1;
  scanner.focus({ preventScroll: true });
}

function novoScan(livroId) {
  if (scan?.livro === livroId) return scan;
  if (scan?.foto) URL.revokeObjectURL(scan.foto);
  return scan = { livro: livroId, texto: '', pagina: String(Memoria.onde(livro(livroId)).pagina || ''), foto: '', sel: null, aviso: '' };
}

const topoDoScanner = (l, extra = '') => `<header class="sc-topo">
  <button class="sc-redondo" data-scan="fechar" aria-label="Fechar o scanner">${Ph('x')}</button>
  <div class="sc-titulo"><b>${esc(l.titulo)}</b><small>${esc(l.autor || '')}</small></div>
  ${extra || '<span></span>'}
</header>`;

const molduraDaFoto = () => `<figure class="sc-foto"><div class="sc-quadro">
  <img src="${scan.foto}" alt="Foto da página">
  <i class="sc-canto a"></i><i class="sc-canto b"></i><i class="sc-canto c"></i><i class="sc-canto d"></i>
  <span class="sc-luz" aria-hidden="true"></span>
</div></figure>`;

/* ---------- etapa de captura ---------- */
function fotografar(livroId) {
  const entrada = document.createElement('input');
  entrada.type = 'file'; entrada.accept = 'image/*'; entrada.setAttribute('capture', 'environment');
  entrada.id = 'comp-arquivo'; entrada.hidden = true;
  document.getElementById('comp-arquivo')?.remove();
  document.body.append(entrada);
  entrada.onchange = () => { const f = entrada.files[0]; entrada.remove(); if (f) lerFoto(f, livroId); };
  entrada.click();
}

/* Reduz e tira a cor: o leitor de texto acerta mais e usa menos memória. */
async function prepararImagem(arquivo) {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, 2000 / Math.max(img.width, img.height));
  const quadro = document.createElement('canvas');
  quadro.width = Math.round(img.width * escala); quadro.height = Math.round(img.height * escala);
  const g = quadro.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.25)';
  g.drawImage(img, 0, 0, quadro.width, quadro.height);
  img.close?.();
  return quadro;
}

const carregarScript = src => new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('sem rede')); };
  document.head.append(s);
});

/* Junta as linhas do mesmo parágrafo e as palavras partidas no fim da linha. */
const arrumarTexto = t => t
  // o hífen de "sentou-se" fica; o de palavra partida ("minis-/tros") sai
  .replace(/(ou|eu|iu|am|ei|ndo|va|ia)-\n(se|me|te|lhe|lhes|lo|la|los|las)(?!\p{L})/gu, '$1-$2')
  .replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2').split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join('\n\n');

async function reconhecer(quadro, aoAndar) {
  if (!window.Tesseract) await carregarScript(OCR_URL);
  aoAndarNaLeitura = aoAndar;
  leitorDeTexto ||= await Tesseract.createWorker('por', 1, { logger: m => m.status === 'recognizing text' && aoAndarNaLeitura?.(m.progress) });
  const { data } = await leitorDeTexto.recognize(quadro);
  aoAndarNaLeitura = null;
  return { texto: arrumarTexto(data.text || ''), certeza: data.confidence || 0 };
}

function telaLendo(l) {
  abrirScanner(`${topoDoScanner(l)}${molduraDaFoto()}
    <div class="sc-base centro">
      <p class="sc-estado" role="status">Preparando a leitura…</p>
      <div class="sc-andamento"><i style="width:4%"></i></div>
      <p class="sc-nota">A foto não sai do seu aparelho.</p>
    </div>`, 'lendo');
}

function telaDeErro(l, mensagem) {
  abrirScanner(`${topoDoScanner(l)}${molduraDaFoto()}
    <div class="sc-base centro">
      <p class="sc-estado" role="alert">${esc(mensagem)}</p>
      <button class="dourado" data-scan="outra">${Ph('camera')} Fotografar novamente</button>
      <button class="sc-ligacao" data-scan="digitar">${scan.texto ? 'Ver o que consegui ler' : 'Digitar o trecho'}</button>
    </div>`, 'erro');
}

async function lerFoto(arquivo, livroId) {
  const vez = ++pedidoDeFoto, l = livro(livroId);
  novoScan(livroId);
  if (scan.foto) URL.revokeObjectURL(scan.foto);
  Object.assign(scan, { foto: URL.createObjectURL(arquivo), texto: '', sel: null, aviso: '' });
  telaLendo(l);
  const aindaQuer = () => vez === pedidoDeFoto && scanner.open && scanner.dataset.estado === 'lendo';
  try {
    const { texto, certeza } = await reconhecer(await prepararImagem(arquivo), p => {
      if (!aindaQuer()) return;
      scanner.querySelector('.sc-estado').textContent = 'Lendo a página…';
      scanner.querySelector('.sc-andamento i').style.width = `${Math.max(4, Math.round(p * 100))}%`;
    });
    if (!aindaQuer()) return;
    const letras = texto.replace(/[^\p{L}]/gu, '').length;
    scan.texto = certeza < 30 ? '' : texto;
    if (certeza < 55 || letras < 12) return telaDeErro(l, 'A foto ficou difícil de ler. Tente com mais luz, a página esticada e o celular paralelo a ela.');
    scanner.dataset.estado = 'lido';
    scanner.querySelector('.sc-estado').innerHTML = `${Ph('check')} Página lida`;
    scanner.querySelector('.sc-andamento i').style.width = '100%';
    scan.aviso = 'Confira com a foto: a leitura pode errar letras e acentos.';
    setTimeout(() => { if (vez === pedidoDeFoto && scanner.open && scanner.dataset.estado === 'lido') telaRevisao(); }, 800);
  } catch (e) {
    console.warn('foto', e);
    leitorDeTexto = null;
    if (aindaQuer()) telaDeErro(l, navigator.onLine ? 'Não consegui ler esta foto neste aparelho.' : 'Sem internet não deu para baixar o leitor de texto.');
  }
}

/* ---------- etapa de revisão ---------- */
/* O texto em palavras tocáveis; os espaços e parágrafos ficam como estão. */
const pedacosDe = texto => texto.split(/(\s+)/).filter(Boolean);

function textoTocavel() {
  let n = 0;
  return pedacosDe(scan.texto).map(p => /^\s+$/.test(p) ? `<span class="sc-e" data-i="${n - 1}">${p}</span>` : `<span class="sc-p" role="button" tabindex="0" data-scan="palavra" data-i="${n++}" aria-pressed="false">${esc(p)}</span>`).join('');
}

const palavrasDe = texto => pedacosDe(texto).filter(p => !/^\s+$/.test(p));

/* O trecho escolhido, com os espaços originais. */
function escolhido() {
  if (!scan.sel) return '';
  let n = -1, dentro = '';
  for (const p of pedacosDe(scan.texto)) {
    if (!/^\s+$/.test(p)) n++;
    if (n >= scan.sel[0] && n <= scan.sel[1] && (dentro || !/^\s+$/.test(p))) dentro += p;
  }
  return dentro.trim();
}

/* Primeiro toque: a palavra. Segundo, em outra: o trecho entre as duas. Depois disso, recomeça. */
function tocarPalavra(i) {
  const s = scan.sel;
  if (!s) scan.sel = [i, i];
  else if (s[0] === s[1]) scan.sel = i === s[0] ? null : [Math.min(i, s[0]), Math.max(i, s[0])];
  else scan.sel = [i, i];
  marcarSelecao();
}

function marcarSelecao() {
  const s = scan.sel;
  scanner.querySelectorAll('.sc-p').forEach(b => {
    const i = +b.dataset.i, on = !!s && i >= s[0] && i <= s[1];
    b.classList.toggle('on', on);
    b.classList.toggle('ini', on && i === s[0]);
    b.classList.toggle('fim', on && i === s[1]);
    b.setAttribute('aria-pressed', on);
  });
  scanner.querySelectorAll('.sc-e').forEach(e => e.classList.toggle('on', !!s && +e.dataset.i >= s[0] && +e.dataset.i < s[1]));
  acoesDoScanner();
}

function acoesDoScanner() {
  const base = scanner.querySelector('.sc-base');
  if (!base) return;
  scanner.querySelector('.sc-flutua')?.remove();
  if (scan.modo === 'editar') {
    base.innerHTML = `<button class="dourado" data-scan="pronto">${Ph('check')} Pronto</button>`;
    return;
  }
  const s = scan.sel;
  if (!s) {
    base.innerHTML = `<p class="sc-dica"><b>Toque numa palavra</b> e depois em outra para marcar um trecho.</p>
      <button class="sc-ligacao" data-scan="tudo">Usar a página toda</button>`;
    return;
  }
  const uma = s[0] === s[1], quantas = s[1] - s[0] + 1;
  base.innerHTML = `<div class="sc-escolha"><p>${uma ? `“${esc(Vocab.limpar(escolhido()) || escolhido())}”` : `${quantas} palavras selecionadas`}</p>
      <button class="sc-ligacao" data-scan="limpar">Limpar</button></div>`;
  const acao = (nome, icone, rotulo) => `<button type="button" data-scan="${nome}">${Ph(icone)}<span>${rotulo}</span></button>`;
  const barra = document.createElement('div');
  barra.className = 'sc-flutua'; barra.setAttribute('role', 'toolbar'); barra.setAttribute('aria-label', 'O que fazer com o trecho');
  barra.innerHTML = acao('citar', 'quotes', 'Salvar citação') + acao('refletir', 'feather', 'Reflexão') + (uma ? acao('consultar', 'book-open-text', 'Vocabulário') : '');
  scanner.append(barra);
  posicionarBarra();
}

/* Perto do trecho quando há espaço: em cima, senão embaixo, senão no pé da página. */
function posicionarBarra() {
  const barra = scanner.querySelector('.sc-flutua'), rolo = scanner.querySelector('.sc-rolo');
  if (!barra || !rolo) return;
  const area = rolo.getBoundingClientRect(), tela = scanner.getBoundingClientRect(), h = barra.offsetHeight, w = barra.offsetWidth;
  const linhas = [...scanner.querySelectorAll('.sc-p.on')].flatMap(e => [...e.getClientRects()]).filter(r => r.bottom > area.top && r.top < area.bottom);
  let y = area.bottom - h - 8, x = area.left + (area.width - w) / 2;
  if (linhas.length) {
    const alto = Math.min(...linhas.map(r => r.top)), baixo = Math.max(...linhas.map(r => r.bottom));
    if (alto - h - 10 >= area.top - 8) { y = alto - h - 10; x = linhas[0].left + linhas[0].width / 2 - w / 2; }
    else if (baixo + h + 10 <= area.bottom) { y = baixo + 10; x = linhas.at(-1).left + linhas.at(-1).width / 2 - w / 2; }
  }
  barra.style.top = `${y - tela.top}px`;
  barra.style.left = `${Math.max(10, Math.min(x - tela.left, tela.width - w - 10))}px`;
}

function telaRevisao(modo = 'ler') {
  const l = livro(scan.livro);
  scan.modo = scan.texto.trim() ? modo : 'editar';
  abrirScanner(`<header class="sc-topo revisao">
      <button class="sc-redondo" data-scan="fechar" aria-label="Fechar o scanner">${Ph('x')}</button>
      <div class="sc-obra">${capa(l)}<div class="sc-titulo"><b>${esc(l.titulo)}</b><small>${esc(l.autor || '')}</small></div></div>
      <button class="sc-redondo" data-scan="outra" aria-label="Fotografar novamente">${Ph('camera')}</button>
    </header>
    <div class="sc-barra">
      <label class="sc-pagina">Página <input id="sc-pagina" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(scan.pagina)}" placeholder="—"></label>
      ${scan.foto ? `<button class="sc-miniatura" data-scan="ver-foto" aria-label="Ver a foto"><img src="${scan.foto}" alt=""><span>Ver foto</span></button>` : ''}
      ${scan.modo === 'ler' ? `<button class="sc-corrigir" data-scan="editar">${Ph('pencil-simple')} Corrigir</button>` : ''}
    </div>
    <div class="sc-papel">
      <div class="sc-rolo">
        <p class="sc-cabeco" aria-hidden="true">✦ ${esc(l.titulo)} ✦</p>
        ${scan.modo === 'editar'
          ? `<textarea id="sc-texto" aria-label="Texto da página" placeholder="Digite ou cole o trecho do livro">${esc(scan.texto)}</textarea>`
          : `<div class="sc-texto">${textoTocavel()}</div>${scan.aviso ? `<p class="sc-nota">${esc(scan.aviso)}</p>` : ''}`}
      </div>
    </div>
    <div class="sc-feito" role="status" hidden></div>
    <div class="sc-base"></div>`, 'revisao');
  scanner.querySelector('.sc-rolo').addEventListener('scroll', posicionarBarra, { passive: true });
  marcarSelecao();
}

/* Depois de guardar: um cartão discreto, com o caminho para o registro. */
let sumirAviso = 0;
function confirmarNoScanner(titulo, trecho, ver, origem) {
  const aviso = scanner.querySelector('.sc-feito');
  if (!aviso) return;
  aviso.innerHTML = `<i>${Ph('check')}</i><div><b>${titulo}</b><small>${esc(trecho)}</small></div>${ver}
    <button type="button" class="sc-fechar-aviso" data-scan="fechar-aviso" aria-label="Fechar o aviso">${Ph('x')}</button>`;
  aviso.hidden = false;
  clearTimeout(sumirAviso);
  sumirAviso = setTimeout(() => { aviso.hidden = true; }, 8000);
  // o trecho "voa" para dentro do Diário
  if (!origem || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tela = scanner.getBoundingClientRect(), fim = aviso.getBoundingClientRect();
  const voa = document.createElement('p');
  voa.className = 'sc-voa'; voa.textContent = trecho.slice(0, 70); voa.setAttribute('aria-hidden', 'true');
  Object.assign(voa.style, { left: `${Math.max(16, Math.min(origem.left - tela.left, tela.width - 236))}px`, top: `${origem.top - tela.top}px` });
  scanner.append(voa);
  voa.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(0,-18px) rotate(-3deg) scale(1.04)', opacity: 1, offset: .3 },
    { transform: `translate(${fim.left - tela.left + 8 - parseFloat(voa.style.left)}px, ${fim.top - tela.top - parseFloat(voa.style.top)}px) rotate(2deg) scale(.25)`, opacity: 0 }],
    { duration: 850, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.finally(() => voa.remove());
}

function guardarDoScanner(tipo) {
  const trecho = escolhido().replace(/\s+/g, ' ').trim(), pagina = scan.pagina.replace(/\D/g, '');
  const origem = scanner.querySelector('.sc-p.on')?.getBoundingClientRect();
  const antes = new Set((dados.diario || []).map(r => r.id));
  folha.addEventListener('close', () => {
    const novo = (dados.diario || []).find(r => !antes.has(r.id));
    if (!novo) return marcarSelecao();
    scan.sel = null; marcarSelecao();
    confirmarNoScanner(`${tipo === 'citacao' ? 'Citação guardada' : 'Reflexão guardada'} no Diário`, trecho,
      `<button type="button" class="sc-ver" data-scan="ver-registro" data-v="${novo.id}">Ver</button>`, origem);
  }, { once: true });
  folhaEscrever(tipo, null, scan.livro, tipo === 'citacao' ? { texto: trecho, pagina } : { texto: `“${trecho}”\n\n`, pagina });
}

function consultarDoScanner() {
  const palavra = Vocab.limpar(escolhido());
  if (!palavra) return;
  const antes = palavrasDe(scan.texto).slice(0, scan.sel[0]).join(' ');
  const corrido = palavrasDe(scan.texto).join(' ');
  const quantas = () => Vocab.lista(dados).reduce((a, p) => a + 1 + p.ocorrencias.length, 0), tinha = quantas();
  folha.addEventListener('close', () => {
    if (quantas() === tinha) return marcarSelecao();
    const p = Vocab.achar(dados, palavra);
    confirmarNoScanner('Palavra no vocabulário', p?.palavra || palavra, p ? `<button type="button" class="sc-ver" data-voc="ver" data-v="${p.id}">Ver</button>` : '');
  }, { once: true });
  folhaPalavra({ palavra, livroId: scan.livro, pagina: scan.pagina.replace(/\D/g, ''), frase: Vocab.fraseEm(corrido, antes.length + (antes ? 1 : 0)) });
}

function fecharScanner() {
  pedidoDeFoto++;
  if (scanner.open) scanner.close();
}

scanner.addEventListener('click', e => {
  const b = e.target.closest('[data-scan]');
  if (!b) return;
  const acao = b.dataset.scan;
  if (acao === 'fechar') return fecharScanner();
  if (acao === 'outra') return fotografar(scan.livro);
  if (acao === 'digitar' || acao === 'editar') { scan.sel = null; return telaRevisao('editar'); }
  if (acao === 'pronto') { scan.aviso = ''; return scan.texto.trim() ? telaRevisao() : fecharScanner(); }
  if (acao === 'palavra') return tocarPalavra(+b.dataset.i);
  if (acao === 'tudo') { const n = palavrasDe(scan.texto).length; scan.sel = [0, n - 1]; return marcarSelecao(); }
  if (acao === 'limpar') { scan.sel = null; return marcarSelecao(); }
  if (acao === 'citar') return guardarDoScanner('citacao');
  if (acao === 'refletir') return guardarDoScanner('reflexao');
  if (acao === 'consultar') return consultarDoScanner();
  if (acao === 'ver-registro') return folhaLer(b.dataset.v);
  if (acao === 'fechar-aviso') { scanner.querySelector('.sc-feito').hidden = true; return; }
  if (acao === 'ver-foto') {
    const grande = document.createElement('button');
    grande.className = 'sc-lupa'; grande.setAttribute('aria-label', 'Fechar a foto');
    grande.innerHTML = `<img src="${scan.foto}" alt="Foto da página">`;
    grande.onclick = () => grande.remove();
    scanner.append(grande);
  }
});
scanner.addEventListener('input', e => {
  if (e.target.id === 'sc-texto') scan.texto = e.target.value;
  if (e.target.id === 'sc-pagina') scan.pagina = e.target.value;
});
scanner.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.sc-p')) { e.preventDefault(); tocarPalavra(+e.target.dataset.i); }
});
scanner.addEventListener('cancel', () => { pedidoDeFoto++; });
/* Com o teclado aberto, o scanner ocupa só o que está visível: o texto e o botão continuam à vista. */
function ajustarScanner() {
  const v = window.visualViewport;
  if (!v || !scanner.open) return;
  Object.assign(scanner.style, { height: v.height + 'px', top: v.offsetTop + 'px' });
  scanner.classList.toggle('teclado', v.height < 560);
  posicionarBarra();
}
window.visualViewport?.addEventListener('resize', ajustarScanner);
window.visualViewport?.addEventListener('scroll', ajustarScanner);
