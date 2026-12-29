// Companheiro de leitura (sem inteligência artificial) e "Fotografar página".
// A foto é lida no próprio aparelho: só o leitor de texto é baixado, a imagem não sai daqui.
const OCR_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
const ROTULO_ITEM = { citacao: 'Citação', anotacao: 'Anotação', reflexao: 'Reflexão', sessao: 'Nota da sessão', palavra: 'Palavra' };
let trechoAberto = null; // { livro, texto, pagina } — fica até o app fechar, para voltar depois de salvar
let leitorDeTexto = null, pedidoDeFoto = 0;

const paginaDoLivro = l => Memoria.onde(l).pagina || '';
const lugarEm = l => {
  const a = Memoria.onde(l);
  if ('pct' in a) return `${a.capitulo ? esc(a.capitulo) + ' · ' : ''}${Math.round(a.pct * 100)}% do livro`;
  return a.pagina ? `página ${a.pagina}${l.paginas ? ' de ' + l.paginas : ''}` : 'sem página registrada';
};

/* O botão que aparece no livro e no cronômetro. */
function atalhosDoCompanheiro(l) {
  if (!l) return '';
  const dias = Memoria.diasSem(dados, l);
  const faz = dias >= 3 ? `<small>Faz ${dias} dias desde a última leitura</small>` : '<small>Suas anotações até aqui e um trecho para entender</small>';
  return `<div class="comp-atalhos">
    <button class="comp-lembrar${dias >= 3 ? ' chama' : ''}" data-comp="abrir" data-v="${l.id}">${Ph('book-open-text')}<span><b>Relembrar onde parei</b>${faz}</span></button>
    <button class="contorno" data-comp="foto" data-v="${l.id}">${Ph('camera')} Fotografar página</button>
  </div>`;
}

function itemDaMemoria(i) {
  const meta = [ROTULO_ITEM[i.tipo], i.capitulo && 'cap. ' + esc(i.capitulo), i.pagina && 'pág. ' + esc(i.pagina)].filter(Boolean).join(' · ');
  return `<li class="comp-item"><small>${meta}</small>${i.tipo === 'palavra'
    ? `<button type="button" class="comp-palavra" data-voc="ver" data-v="${esc(i.id)}">${esc(i.texto)}</button>${i.comentario ? `<p>${esc(i.comentario)}</p>` : ''}`
    : `<p>${esc(i.texto)}</p>`}</li>`;
}

function folhaCompanheiro(livroId) {
  const l = livro(livroId);
  if (!l) return;
  const { antes, depois } = Memoria.reunir(dados, l);
  const ultima = Memoria.sessoesDe(dados, l)[0], dias = Memoria.diasSem(dados, l);
  const resumo = Memoria.resumo(antes);
  const quando = dias === null ? '' : dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
  const andou = ultima && !ultima.semPaginas && ultima.paginas > 0 ? `, da página ${ultima.paginaInicial} à ${ultima.paginaFinal}` : '';
  const voltarALer = l.digital?.so
    ? `<button class="dourado" data-dig="ler" data-v="${l.id}">Continuar no leitor</button>`
    : `<button class="dourado" data-comp="continuar" data-v="${l.id}">${Ph('play-cheio')} Continuar a leitura</button>`;
  abrirFolha(`<div class="d-form comp">
    <h2>Relembrar onde parei</h2>
    <p class="comp-livro">${esc(l.titulo)}</p>
    <p class="comp-onde">Você está na <b>${lugarEm(l)}</b>${quando ? `.<br><small>Última leitura ${quando}${andou}.</small>` : '.'}</p>
    ${Leitor.aberto?.() ? '' : voltarALer}

    <h3>${resumo.length ? 'Nas suas palavras' : 'O que você guardou'}</h3>
    ${resumo.length ? `<ul class="comp-lista">${resumo.map(itemDaMemoria).join('')}</ul>
      ${antes.length > resumo.length ? `<details><summary>Ver tudo até aqui (${antes.length})</summary><ul class="comp-lista">${antes.map(itemDaMemoria).join('')}</ul></details>` : ''}`
    : antes.length ? `<p class="fraco">Ainda é pouco para montar um resumo.</p><ul class="comp-lista">${antes.map(itemDaMemoria).join('')}</ul>`
    : '<p class="fraco">Ainda não há anotações deste livro até aqui. Ao encerrar uma leitura, escreva uma frase sobre o que aconteceu: é com isso que o resumo é montado.</p>'}
    ${depois.length ? `<details class="comp-adiante"><summary>${Ph('eye-slash')} ${plural(depois.length, 'registro está', 'registros estão')} à frente de onde você parou. Revelar</summary><ul class="comp-lista">${depois.map(itemDaMemoria).join('')}</ul></details>` : ''}

    <h3>Quem era? O que foi?</h3>
    <form class="comp-busca" data-livro="${l.id}" novalidate>
      <input id="comp-assunto" maxlength="80" placeholder="Um personagem, lugar ou palavra" aria-label="Personagem, lugar ou palavra" enterkeyhint="search">
      <button class="contorno">Procurar</button>
    </form>
    <div id="comp-achados" aria-live="polite"></div>

    <h3>Entender um trecho</h3>
    <div class="comp-botoes">
      <button class="contorno" data-comp="foto" data-v="${l.id}">${Ph('camera')} Fotografar página</button>
      <button class="contorno" data-comp="trecho" data-v="${l.id}">${Ph('pencil-simple')} Colar ou digitar</button>
    </div>
    <p class="voc-privado">Sem inteligência artificial: aqui só aparece o que você registrou.</p>
    <button type="button" class="botao sec" data-acao="fechar">Fechar</button>
  </div>`);
}

function procurarNaMemoria(form) {
  const l = livro(form.dataset.livro), assunto = document.getElementById('comp-assunto').value.trim();
  const caixa = document.getElementById('comp-achados');
  if (!assunto) return caixa.innerHTML = '';
  const achados = Memoria.procurar(Memoria.reunir(dados, l).antes, assunto);
  caixa.innerHTML = achados.length
    ? `<ul class="comp-lista">${achados.map(a => itemDaMemoria({ ...a, texto: a.tipo === 'palavra' ? a.texto : a.trecho })).join('')}</ul>`
    : '<p class="fraco">Não há informação sobre isso no que você registrou até aqui. Fotografe ou cole o trecho em que aparece.</p>';
}

/* ---------- o trecho: vindo da foto ou digitado ---------- */
function folhaTrecho(livroId, { texto, pagina, aviso = '' } = {}) {
  const l = livro(livroId);
  if (!l) return;
  const guardado = trechoAberto?.livro === livroId ? trechoAberto : null;
  trechoAberto = { livro: livroId, texto: texto ?? guardado?.texto ?? '', pagina: pagina ?? guardado?.pagina ?? String(paginaDoLivro(l)) };
  abrirFolha(`<div class="d-form comp comp-trecho" data-livro="${l.id}">
    <h2>Trecho da página</h2>
    <p class="comp-livro">${esc(l.titulo)}</p>
    ${aviso ? `<p class="comp-aviso" role="status">${esc(aviso)}</p>` : ''}
    <label>Texto (corrija o que precisar)<textarea id="comp-texto" rows="9" placeholder="Cole ou digite o trecho">${esc(trechoAberto.texto)}</textarea></label>
    <label>Página<input id="comp-pagina" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(trechoAberto.pagina)}"></label>
    <p class="fraco">Para usar só uma parte, selecione-a no texto antes de tocar no botão.</p>
    <p class="erro" id="comp-erro" role="alert" hidden></p>
    <div class="comp-botoes">
      <button class="dourado" data-comp="citar">Guardar como citação</button>
      <button class="contorno" data-comp="refletir">Criar reflexão</button>
      <button class="contorno" data-comp="palavra">Consultar palavra</button>
      <button class="contorno" data-comp="foto" data-v="${l.id}">${Ph('camera')} Outra foto</button>
    </div>
    <p class="voc-privado">Nada é salvo sem você confirmar na próxima tela.</p>
    <button type="button" class="botao sec" data-comp="abrir" data-v="${l.id}">Voltar</button>
  </div>`);
}

function usarTrecho(acao) {
  const campo = document.getElementById('comp-texto'), livroId = trechoAberto.livro;
  const escolhido = campo.value.slice(campo.selectionStart, campo.selectionEnd).trim();
  const pagina = trechoAberto.pagina.replace(/\D/g, '');
  if (acao === 'palavra') {
    const palavra = Vocab.limpar(escolhido);
    if (!palavra || /\s\S+\s/.test(escolhido)) return mostrarErro('comp-erro', 'Selecione a palavra no texto (toque duas vezes nela).');
    return folhaPalavra({ palavra, livroId, pagina, frase: Vocab.fraseEm(campo.value, campo.selectionStart) });
  }
  const trecho = (escolhido || campo.value).replace(/\s+/g, ' ').trim();
  if (!trecho) return mostrarErro('comp-erro', 'Escreva ou fotografe um trecho antes.');
  folhaEscrever(acao === 'citar' ? 'citacao' : 'reflexao', null, livroId,
    acao === 'citar' ? { texto: trecho, pagina } : { texto: `“${trecho}”\n\n`, pagina });
}

/* ---------- a foto ---------- */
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
  const tela = document.createElement('canvas');
  tela.width = Math.round(img.width * escala); tela.height = Math.round(img.height * escala);
  const g = tela.getContext('2d');
  g.filter = 'grayscale(1) contrast(1.25)';
  g.drawImage(img, 0, 0, tela.width, tela.height);
  img.close?.();
  return tela;
}

const carregarScript = src => new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('sem rede')); };
  document.head.append(s);
});

/* Junta as linhas do mesmo parágrafo e as palavras partidas no fim da linha. */
const arrumarTexto = t => t.replace(/(\p{L})-\n(\p{Ll})/gu, '$1$2').split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean).join('\n\n');

async function reconhecer(tela, aoAndar) {
  if (!window.Tesseract) await carregarScript(OCR_URL);
  let andar = aoAndar;
  leitorDeTexto ||= await Tesseract.createWorker('por', 1, { logger: m => m.status === 'recognizing text' && andar?.(m.progress) });
  const { data } = await leitorDeTexto.recognize(tela);
  andar = null;
  return { texto: arrumarTexto(data.text || ''), certeza: data.confidence || 0 };
}

async function lerFoto(arquivo, livroId) {
  const vez = ++pedidoDeFoto;
  abrirFolha(`<div class="d-form comp"><h2>Lendo a página…</h2>
    <p class="fraco" id="comp-estado" role="status">Preparando. Na primeira vez baixa o leitor de texto (alguns MB); a foto não sai do aparelho.</p>
    <button type="button" class="botao sec" data-acao="fechar">Cancelar</button></div>`);
  const aindaQuer = () => vez === pedidoDeFoto && folha.open && document.getElementById('comp-estado');
  try {
    const { texto, certeza } = await reconhecer(await prepararImagem(arquivo), p => {
      const el = aindaQuer();
      if (el) el.textContent = `Lendo o texto: ${Math.round(p * 100)}%`;
    });
    if (!aindaQuer()) return;
    const ruim = certeza < 55 || texto.replace(/[^\p{L}]/gu, '').length < 12;
    folhaTrecho(livroId, ruim
      ? { texto: certeza < 30 ? '' : texto, aviso: 'A foto ficou difícil de ler. Tente de novo com mais luz, a página esticada e o celular paralelo a ela, ou digite o trecho.' }
      : { texto, aviso: 'Confira o texto: a leitura da foto pode errar letras e acentos.' });
  } catch (e) {
    console.warn('foto', e);
    leitorDeTexto = null;
    if (aindaQuer()) folhaTrecho(livroId, { aviso: navigator.onLine ? 'Não consegui ler esta foto neste aparelho. Você pode digitar ou colar o trecho.' : 'Sem internet não deu para baixar o leitor de texto. Você pode digitar o trecho.' });
  }
}

/* ---------- toques ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-comp]');
  if (!b) return;
  const { comp: acao, v } = b.dataset;
  if (acao === 'abrir') return folhaCompanheiro(v);
  if (acao === 'foto') return fotografar(v);
  if (acao === 'trecho') return folhaTrecho(v);
  if (acao === 'continuar') { folha.close(); return irParaCronometro(v); }
  usarTrecho(acao);
});
// o que foi corrigido não se perde ao sair para salvar ou consultar
document.addEventListener('input', e => {
  if (!trechoAberto) return;
  if (e.target.id === 'comp-texto') trechoAberto.texto = e.target.value;
  if (e.target.id === 'comp-pagina') trechoAberto.pagina = e.target.value;
});
document.addEventListener('submit', e => {
  if (!e.target.matches('.comp-busca')) return;
  e.preventDefault();
  procurarNaMemoria(e.target);
});
// abrir o leitor a partir desta janela: ela sai da frente
document.addEventListener('click', e => { if (e.target.closest('.comp [data-dig=ler]')) folha.close(); }, true);
