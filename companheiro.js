// Companheiro de leitura, sem inteligência artificial. A foto da página fica em scanner.js.
const ROTULO_ITEM = { citacao: 'Citação', anotacao: 'Anotação', reflexao: 'Reflexão', sessao: 'Nota da sessão', palavra: 'Palavra' };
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
  if (i.tipo === 'palavra') return `<li class="comp-item"><small>${meta}</small><button type="button" class="comp-palavra" data-voc="ver" data-v="${esc(i.id)}">${esc(i.texto)}</button></li>`;
  return `<li><details class="comp-item"><summary><small>${meta}</small><p>${esc(i.texto)}</p></summary></details></li>`;
}
const listaDaMemoria = itens => `<ul class="comp-lista">${itens.map(itemDaMemoria).join('')}</ul>`;

function folhaCompanheiro(livroId) {
  const l = livro(livroId);
  if (!l) return;
  const { antes, depois } = Memoria.reunir(dados, l);
  const ultima = Memoria.sessoesDe(dados, l)[0], dias = Memoria.diasSem(dados, l);
  const quando = dias === null ? '' : dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`;
  const andou = ultima && !ultima.semPaginas && ultima.paginas > 0 ? `, da página ${ultima.paginaInicial} à ${ultima.paginaFinal}` : '';
  const voltarALer = l.digital?.so
    ? `<button class="dourado" data-dig="ler" data-v="${l.id}">Continuar no leitor</button>`
    : `<button class="dourado" data-comp="continuar" data-v="${l.id}">${Ph('play-cheio')} Continuar a leitura</button>`;
  abrirFolha(`<div class="d-form comp comp-mem">
    <header class="comp-cabeca"><h2>Relembrar onde parei</h2><button type="button" class="cad-x" data-acao="fechar" aria-label="Fechar">${Ph('x')}</button></header>
    <div class="comp-ficha">${capa(l)}<div><b>${esc(l.titulo)}</b>
      <p>Você está na <strong>${lugarEm(l)}</strong></p>
      ${quando ? `<small>Última leitura ${quando}${andou}</small>` : ''}</div></div>
    ${Leitor.aberto?.() ? '' : voltarALer}
    <div class="comp-botoes">
      <button class="comp-destaque" data-comp="foto" data-v="${l.id}">${Ph('camera')}Fotografar página</button>
      <button class="comp-destaque" data-comp="trecho" data-v="${l.id}">${Ph('pencil-simple')}Colar ou digitar um trecho</button>
    </div>

    <h3>Até onde você leu</h3>
    ${antes.length ? `${listaDaMemoria(antes.slice(0, 3))}
      ${antes.length > 3 ? `<details class="comp-mais"><summary>Ver os outros ${antes.length - 3}</summary>${listaDaMemoria(antes.slice(3))}</details>` : ''}`
    : '<p class="fraco">Ainda não há anotações deste livro até aqui. Ao encerrar uma leitura, escreva uma frase sobre o que aconteceu.</p>'}
    ${depois.length ? `<details class="comp-adiante"><summary>${Ph('eye-slash')} ${plural(depois.length, 'registro está', 'registros estão')} à frente de onde você parou. Revelar</summary>${listaDaMemoria(depois)}</details>` : ''}

    ${antes.length > 1 ? `<h3>Quem era? O que foi?</h3>
    <form class="comp-busca" data-livro="${l.id}" novalidate>
      <input id="comp-assunto" maxlength="80" placeholder="Personagem, lugar ou palavra" aria-label="Personagem, lugar ou palavra" enterkeyhint="search">
      <button class="contorno">Procurar</button>
    </form>
    <div id="comp-achados" aria-live="polite"></div>` : ''}
    <p class="voc-privado">Sem inteligência artificial: aqui só aparece o que você registrou.</p>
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

/* ---------- toques ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-comp]');
  if (!b) return;
  const { comp: acao, v } = b.dataset;
  if (acao === 'abrir') return folhaCompanheiro(v);
  if (acao === 'foto') return fotografar(v);
  if (acao === 'trecho') { novoScan(v); scan.sel = null; return telaRevisao(scan.texto ? 'ler' : 'editar'); }
  if (acao === 'continuar') { folha.close(); return irParaCronometro(v); }
});
document.addEventListener('submit', e => {
  if (!e.target.matches('.comp-busca')) return;
  e.preventDefault();
  procurarNaMemoria(e.target);
});
// abrir o leitor a partir desta janela: ela sai da frente
document.addEventListener('click', e => { if (e.target.closest('.comp [data-dig=ler]')) folha.close(); }, true);
