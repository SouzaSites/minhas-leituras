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
