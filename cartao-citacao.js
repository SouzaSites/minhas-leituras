// Card de imagem de uma citação, desenhado no próprio aparelho. A prévia é o mesmo canvas que é salvo.
const FORMATOS = { stories: ['Stories', 1920], vertical: ['Vertical', 1350], quadrado: ['Quadrado', 1080] };
const MODELOS = {
  eclipse: { nome: 'Eclipse', fundo: ['#02040a', '#0d1a3a'], texto: '#f6f0e4', fraco: '#a9b4cc', ceu: 90 },
  nebulosa: { nome: 'Nebulosa', fundo: ['#12163a', '#3a1d5c'], texto: '#f8f4ff', fraco: '#bdb4dd', ceu: 160 },
  antiga: { nome: 'Página Antiga', fundo: ['#f3e9d2', '#e7d8b6'], texto: '#2c2318', fraco: '#6d5d45', ceu: 0 },
  minima: { nome: 'Minimalista', fundo: ['#101218', '#101218'], texto: '#f2f2f2', fraco: '#9aa0ab', ceu: 0 },
};
const DESTAQUES = { dourado: ['Dourado', '#e9b949'], azul: ['Azul', '#6ea0ff'], rosa: ['Rosa', '#e58ab0'], vinho: ['Vinho', '#9c3848'] };
const MENOR_LETRA = 32; // abaixo disso não dá para ler no celular
let quadro = null; // { r, l, formato, modelo, cor, capa, pagina, trecho, imagemCapa, coube, vez }

function folhaCartaoImagem(r) {
  if (!r) return;
  const l = livro(r.livro);
  quadro = { r, l, formato: 'vertical', modelo: 'eclipse', cor: 'dourado', capa: !!l?.capa, pagina: !!r.pagina, trecho: r.texto, vez: 0 };
  const escolha = (nome, rotulo, opcoes) => `<label>${rotulo}<select data-q-card="${nome}">${Object.entries(opcoes).map(([k, x]) => `<option value="${k}" ${quadro[nome] === k ? 'selected' : ''}>${x.nome || x[0]}</option>`).join('')}</select></label>`;
  abrirFolha(`<div class="d-form d-card"><h2>Criar card</h2>
    <canvas id="k-tela" role="img" aria-label="Prévia do card"></canvas>
    <p class="erro" id="k-aviso" role="alert" hidden>O texto não cabe neste formato. Escolha um formato mais alto ou deixe abaixo só o trecho que quer mostrar.</p>
    <div class="l-dupla">${escolha('modelo', 'Modelo', MODELOS)}${escolha('formato', 'Formato', FORMATOS)}</div>
    ${escolha('cor', 'Cor de destaque', DESTAQUES)}
    <div class="d-marcar">${l?.capa ? `<label><input type="checkbox" data-q-card="capa" checked> Mostrar capa</label>` : ''}
      ${r.pagina ? `<label><input type="checkbox" data-q-card="pagina" checked> Mostrar página</label>` : ''}</div>
    <label>Trecho que vai no card<textarea data-q-card="trecho" rows="3">${esc(r.texto)}</textarea></label>
    <div class="d-salvar"><button class="dourado" data-k="compartilhar">Compartilhar</button>
      <button class="botao sec" data-k="salvar">Salvar imagem</button>
      <button class="cancelar" data-k="voltar">Voltar</button></div></div>`);
  desenharCartaoImagem();
}

async function desenharCartaoImagem() {
  const q = quadro, vez = ++q.vez;
  // fontes e capa podem falhar: o card sai mesmo assim, com a letra do aparelho e sem a capa
  await Promise.race([document.fonts?.load('700 60px Lora').catch(() => {}), new Promise(ok => setTimeout(ok, 1500))]);
  if (q.imagemCapa === undefined) q.imagemCapa = await carregar(q.l?.capa);
  const cv = document.getElementById('k-tela');
  if (!cv || vez !== q.vez) return;
  const m = MODELOS[q.modelo], destaque = DESTAQUES[q.cor][1], W = 1080, H = FORMATOS[q.formato][1];
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const fundo = g.createLinearGradient(0, 0, W * .4, H);
  fundo.addColorStop(0, m.fundo[0]); fundo.addColorStop(1, m.fundo[1]);
  g.fillStyle = fundo; g.fillRect(0, 0, W, H);
  // estrelas e grão sempre nos mesmos lugares, para a prévia não mudar
  let semente = 7;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < m.ceu; i++) {
    g.fillStyle = `rgba(255,255,255,${.15 + sorte() * .55})`;
    g.beginPath(); g.arc(sorte() * W, sorte() * H, .8 + sorte() * 2, 0, 7); g.fill();
  }
  if (q.modelo === 'antiga') for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(110,80,30,${sorte() * .07})`; g.fillRect(sorte() * W, sorte() * H, 3, 3); }
  if (q.modelo === 'eclipse') {
    g.strokeStyle = destaque; g.globalAlpha = .35; g.lineWidth = 5;
    g.beginPath(); g.arc(W - 60, 40, 260, 0, 7); g.stroke(); g.globalAlpha = 1;
  }
  if (q.modelo !== 'minima') { g.strokeStyle = destaque; g.globalAlpha = .45; g.lineWidth = 2; g.strokeRect(36, 36, W - 72, H - 72); g.globalAlpha = 1; }

  const margem = 100, largura = W - margem * 2;
  const serifa = t => `700 ${t}px Lora, Georgia, serif`, simples = (t, peso = 500) => `${peso} ${t}px Manrope, system-ui, sans-serif`;
  g.textBaseline = 'alphabetic';
  g.fillStyle = destaque; g.font = serifa(170); g.textAlign = 'left'; g.fillText('“', margem - 8, 230);

  // o rodapé ocupa o fim; o texto fica no espaço que sobra, diminuindo a letra se precisar
  const comCapa = q.capa && q.imagemCapa, xFonte = margem + (comCapa ? 150 : 0);
  const baseRodape = H - 130, topoRodape = baseRodape - (comCapa ? 190 : 140);
  const alto = 250, espaco = topoRodape - alto - 40;
  const medir = t => g.measureText(t).width;
  let tam = q.trecho.length < 90 ? 68 : 56, linhas;
  for (;; tam -= 2) {
    g.font = serifa(tam);
    linhas = Caderno.quebrar(q.trecho.trim(), largura, medir);
    if (linhas.length * tam * 1.38 <= espaco || tam <= MENOR_LETRA) break;
  }
  q.coube = !!q.trecho.trim() && linhas.length * tam * 1.38 <= espaco;
  document.getElementById('k-aviso').hidden = q.coube;
  document.querySelectorAll('[data-k=compartilhar],[data-k=salvar]').forEach(b => b.disabled = !q.coube);
  g.fillStyle = m.texto;
  let y = alto + Math.max(0, (espaco - linhas.length * tam * 1.38) / 2) + tam;
  if (q.coube) for (const linha of linhas) { g.fillText(linha, margem, y); y += tam * 1.38; }

  g.fillStyle = destaque; g.fillRect(margem, topoRodape, 90, 4);
  if (comCapa) g.drawImage(q.imagemCapa, margem, topoRodape + 34, 118, 176);
  const linhaUnica = (t, px, py, fonte, cor, max) => { g.fillStyle = cor; g.font = fonte; g.fillText(t, px, py, max); };
  const max = W - margem - xFonte;
  linhaUnica(q.l?.titulo || q.r.obra || q.r.autor || '', xFonte, topoRodape + 72, serifa(40), m.texto, max);
  linhaUnica(q.l?.autor || (q.r.obra && q.r.autor) || '', xFonte, topoRodape + 120, simples(30), m.fraco, max);
  if (q.pagina && q.r.pagina) linhaUnica('Página ' + q.r.pagina, xFonte, topoRodape + 164, simples(28), m.fraco, max);
  g.textAlign = 'right';
  linhaUnica('✦ Minhas Leituras', W - margem, H - 68, simples(24, 600), m.fraco);
}

async function arquivoDoCard() {
  const blob = await new Promise(ok => document.getElementById('k-tela').toBlob(ok, 'image/png'));
  if (!blob) throw new Error('sem imagem');
  return new File([blob], `citacao-${dia(Date.now())}.png`, { type: 'image/png' });
}

function mudouCartao(e) {
  const campo = e.target.dataset?.qCard;
  if (!campo || !quadro) return;
  quadro[campo] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  desenharCartaoImagem();
}
document.addEventListener('change', mudouCartao);
document.addEventListener('input', e => { if (e.target.dataset?.qCard === 'trecho') mudouCartao(e); });

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-k]');
  if (!b || !quadro) return; // outras telas também usam data-k
  if (b.dataset.k === 'voltar') return folhaLer(quadro.r.id);
  if (!quadro.coube) return;
  try {
    const arquivo = await arquivoDoCard();
    if (b.dataset.k === 'compartilhar') return await enviar(arquivo);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(arquivo); a.download = arquivo.name; a.click();
    avisarSalvo('✓ Imagem salva');
  } catch { alert('Não consegui gerar a imagem neste aparelho.'); }
});
