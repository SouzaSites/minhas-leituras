// "Relembrar onde parei": a linha do tempo literária de um livro. Sem inteligência artificial:
// só aparece o que a própria pessoa registrou. A foto da página fica em scanner.js.
const ROTULO_ITEM = { citacao: 'Citação', anotacao: 'Anotação', reflexao: 'Reflexão', sessao: 'Nota da sessão', palavra: 'Vocabulário' };
/* O que o seletor da "Sua memória" mostra. Anotações e reflexões ficam num atalho discreto no fim. */
const VISTAS_DA_MEMORIA = {
  sessao: { rotulo: 'Notas da sessão', tipos: ['sessao'], vazio: ['Nenhuma nota de sessão ainda', 'Quando registrar uma leitura, escreva uma frase sobre o que aconteceu. Ela aparece aqui, na página em que você parou.'] },
  citacao: { rotulo: 'Citações', tipos: ['citacao'], vazio: ['Nenhuma citação ainda', 'As frases que você guardar deste livro aparecem aqui.'], novo: ['citacao', 'Salvar citação'] },
  palavra: { rotulo: 'Vocabulário', tipos: ['palavra'], vazio: ['Nenhuma palavra ainda', 'As palavras que você guardar durante este livro aparecem aqui.'] },
  escritos: { rotulo: 'Anotações e reflexões', tipos: ['anotacao', 'reflexao'], vazio: ['Nenhuma anotação ainda', 'Suas anotações e reflexões deste livro aparecem aqui.'], novo: ['anotacao', 'Escrever agora'] },
};
const lugarEm = l => {
  const a = Memoria.onde(l);
  if ('pct' in a) return `${a.capitulo ? esc(a.capitulo) + ' · ' : ''}${Math.round(a.pct * 100)}% do livro`;
  return a.pagina ? `página ${a.pagina}${l.paginas ? ' de ' + l.paginas : ''}` : 'sem página registrada';
};

/* O botão que aparece no livro e no cronômetro. */
function botaoLembrar(l) {
  const dias = Memoria.diasSem(dados, l);
  const faz = dias >= 3 ? `<small>Faz ${dias} dias desde a última leitura</small>` : '<small>Suas anotações até aqui e um trecho para entender</small>';
  return `<button class="comp-lembrar${dias >= 3 ? ' chama' : ''}" data-comp="abrir" data-v="${l.id}">${Ph('book-open-text')}<span><b>Relembrar onde parei</b>${faz}</span></button>`;
}
function atalhosDoCompanheiro(l) {
  if (!l) return '';
  return `<div class="comp-atalhos">
    ${botaoLembrar(l)}
    <button class="contorno" data-comp="foto" data-v="${l.id}">${Ph('camera')} Fotografar página</button>
  </div>`;
}

/* ---------- a tela ---------- */
const mm = { livro: null, aba: 'memoria', tipo: 'sessao', revelado: false, busca: '', itens: [] };
const telaMemoria = document.createElement('dialog');
telaMemoria.id = 'memoria';
telaMemoria.setAttribute('aria-label', 'Relembrar onde parei');
document.body.append(telaMemoria);

const ESTRELA_DO_TEMPO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5l2.4 7.2L22 12l-7.6 3.3L12 22.5l-2.4-7.2L2 12l7.6-3.3z"/></svg>';
const ORBITAS_DA_MEMORIA = '<svg class="mm-orbitas" viewBox="0 0 220 220" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1"><ellipse cx="110" cy="110" rx="106" ry="42" transform="rotate(-24 110 110)"/><ellipse cx="110" cy="110" rx="78" ry="30" transform="rotate(-24 110 110)" stroke-dasharray="2 6"/></g><circle cx="203" cy="65" r="4" fill="#ffd76a"/><circle cx="33" cy="143" r="2.5" fill="#8fb4ff"/></svg>';

/* Um registro na linha do tempo. O tipo vem no alto, o texto embaixo, a ação no rodapé. */
function noDaLinha(item, i, ordem) {
  const pagina = item.pagina ? `pág. ${esc(item.pagina)}` : item.capitulo ? `cap. ${esc(item.capitulo)}` : 'sem página';
  const texto = item.trecho || item.texto;
  return `<li class="mm-no ${item.tipo}" style="--i:${Math.min(ordem, 8)}">
    <button type="button" class="mm-estrela" data-mm="abrir" data-v="${i}" aria-label="Abrir ${ROTULO_ITEM[item.tipo]}, ${pagina}">${ESTRELA_DO_TEMPO}</button>
    <article>
      <header><span class="mm-tipo">${ROTULO_ITEM[item.tipo]}</span><span class="mm-pag">${pagina}</span></header>
      ${item.titulo ? `<h4>${esc(item.titulo)}</h4>` : ''}
      <p class="mm-texto">${esc(texto)}</p>
      <button type="button" class="mm-abrir" data-mm="abrir" data-v="${i}">Abrir registro ${Ph('caret-right')}</button>
    </article>
  </li>`;
}

function abaMemoria(l, antes, depois) {
  const vista = VISTAS_DA_MEMORIA[mm.tipo], doTipo = lista => lista.filter(x => vista.tipos.includes(x.tipo));
  const meus = doTipo(antes), adiante = doTipo(depois);
  const nos = lista => lista.map((x, k) => noDaLinha(x, mm.itens.indexOf(x), k)).join('');
  const seletor = `<div class="mm-tipos" role="group" aria-label="Que registros mostrar">${['sessao', 'citacao', 'palavra'].map(k =>
    `<button type="button" data-mm="tipo" data-v="${k}" aria-pressed="${mm.tipo === k}">${VISTAS_DA_MEMORIA[k].rotulo}</button>`).join('')}</div>`;
  const outros = antes.concat(depois).filter(x => VISTAS_DA_MEMORIA.escritos.tipos.includes(x.tipo)).length;
  const atalho = mm.tipo === 'escritos' ? `<button type="button" class="mm-outros" data-mm="tipo" data-v="sessao">${Ph('caret-left')} Voltar às notas da sessão</button>`
    : outros ? `<button type="button" class="mm-outros" data-mm="tipo" data-v="escritos">Ver anotações e reflexões (${outros}) ${Ph('caret-right')}</button>` : '';
  if (!meus.length && !adiante.length) return `${seletor}<div class="mm-vazio">${ORBITAS_DA_MEMORIA}<h3>${vista.vazio[0]}</h3>
    <p>${vista.vazio[1]}</p>${vista.novo ? `<button type="button" class="dourado" data-d="novo" data-v="${vista.novo[0]}">${vista.novo[1]}</button>` : ''}</div>${atalho}`;
  return `${seletor}${mm.tipo === 'escritos' ? '<p class="mm-legenda">Anotações e reflexões</p>' : ''}${adiante.length ? (mm.revelado
      ? `<p class="mm-legenda">Adiante de onde você parou</p><ol class="mm-linha adiante">${nos(adiante)}</ol>`
      : `<button type="button" class="mm-veu" data-mm="revelar">${Ph('eye-slash')}<span><b>${plural(adiante.length, 'registro adiante', 'registros adiante')}</b>Fica escondido até você pedir</span><em>Revelar</em></button>`) : ''}
    <div class="mm-aqui"><i>${Ph('book-open')}</i><span><b>Você está aqui</b>${lugarEm(l)}</span></div>
    ${meus.length ? `<ol class="mm-linha">${nos(meus)}</ol><p class="mm-comeco">começo do livro</p>` : '<p class="mm-nada">Nada deste tipo antes deste ponto.</p>'}${atalho}`;
}

function abaBusca(l) {
  return `<div class="mm-busca-topo"><h3>Buscar nos seus registros</h3>
    <p>Procura nomes, lugares e palavras só no que <b>você</b> anotou deste livro, até onde você leu.</p></div>
    <form class="mm-busca" novalidate>
      ${Ph('magnifying-glass')}<input id="mm-assunto" maxlength="80" value="${esc(mm.busca)}" placeholder="Nome, lugar ou palavra" aria-label="Nome, lugar ou palavra" enterkeyhint="search">
      <button>Buscar</button>
    </form>
    <div id="mm-achados" aria-live="polite"></div>`;
}

const abaTrecho = l => `<div class="mm-busca-topo"><h3>Entender um trecho</h3>
    <p>Traga uma passagem do livro para consultar palavras, guardar citações ou escrever sobre ela.</p></div>
  <button type="button" class="mm-porta foto" data-comp="foto" data-v="${l.id}">${ORBITAS_DA_MEMORIA}<i>${Ph('camera')}</i><span><b>Fotografar página</b>A foto vira texto no próprio aparelho</span></button>
  <button type="button" class="mm-porta texto" data-comp="trecho" data-v="${l.id}">${ORBITAS_DA_MEMORIA}<i>${Ph('pencil-simple')}</i><span><b>Colar ou digitar</b>Para um trecho que você já copiou</span></button>`;

function desenharMemoria() {
  const l = livro(mm.livro);
  if (!l) return telaMemoria.close();
  const { antes, depois } = Memoria.reunir(dados, l);
  mm.itens = [...antes, ...depois];
  const dias = Memoria.diasSem(dados, l), a = Memoria.onde(l);
  const quando = dias === null ? '' : dias === 0 ? 'Última leitura hoje' : dias === 1 ? 'Última leitura ontem' : `Última leitura há ${dias} dias`;
  const parte = 'pct' in a ? a.pct * 100 : l.paginas ? Math.min(100, a.pagina / l.paginas * 100) : 0;
  const rolagem = telaMemoria.querySelector('.mm-rolagem')?.scrollTop || 0;
  const aba = (k, icone, rotulo) => `<button type="button" role="tab" data-mm="aba" data-v="${k}" aria-selected="${mm.aba === k}">${Ph(icone)}<span>${rotulo}</span></button>`;
  telaMemoria.innerHTML = `<div class="mm-rolagem">
    <header class="mm-capa">
      ${ORBITAS_DA_MEMORIA}
      <button type="button" class="mm-x" data-mm="fechar" aria-label="Fechar">${Ph('x')}</button>
      <p class="mm-sobre">Relembrar onde parei</p>
      <div class="mm-ficha">${capa(l)}<div>
        <h2>${esc(l.titulo)}</h2>
        <p>${esc(l.autor || 'Autor não informado')}</p>
        <strong>${lugarEm(l)}</strong>
        ${parte ? `<div class="mm-progresso"><i style="width:${parte}%"></i></div>` : ''}
        ${quando ? `<small>${quando}</small>` : ''}
      </div></div>
      ${Leitor.aberto?.() ? '' : l.digital?.so
        ? `<button class="dourado" data-dig="ler" data-v="${l.id}">Continuar no leitor</button>`
        : `<button class="dourado" data-mm="continuar">${Ph('play-cheio')} Continuar a leitura</button>`}
    </header>
    <nav class="mm-abas" role="tablist">${aba('memoria', 'shooting-star', 'Sua memória')}${aba('busca', 'magnifying-glass', 'Buscar')}${aba('trecho', 'camera', 'Um trecho')}</nav>
    <section class="mm-corpo ${mm.aba}" role="tabpanel">${mm.aba === 'memoria' ? abaMemoria(l, antes, depois) : mm.aba === 'busca' ? abaBusca(l) : abaTrecho(l)}</section>
  </div>`;
  telaMemoria.querySelector('.mm-rolagem').scrollTop = rolagem;
  if (mm.aba === 'busca' && mm.busca) mostrarAchados();
}

function folhaCompanheiro(livroId) {
  if (!livro(livroId)) return;
  if (mm.livro !== livroId) Object.assign(mm, { livro: livroId, aba: 'memoria', revelado: false, busca: '' });
  if (mm.tipo !== 'sessao') Object.assign(mm, { tipo: 'sessao', revelado: false });
  if (folha.open) folha.close();
  telaMemoria.innerHTML = '';
  desenharMemoria();
  if (!telaMemoria.open) telaMemoria.showModal();
  telaMemoria.tabIndex = -1;
  telaMemoria.focus({ preventScroll: true });
}

function mostrarAchados() {
  const caixa = document.getElementById('mm-achados');
  if (!caixa) return;
  if (!mm.busca) return caixa.innerHTML = '';
  const antes = mm.itens.filter(i => !Memoria.adiante(i, livro(mm.livro)));
  const achados = Memoria.procurar(antes, mm.busca);
  caixa.innerHTML = achados.length
    ? `<p class="mm-legenda">${plural(achados.length, 'registro encontrado', 'registros encontrados')}</p><ol class="mm-linha">${achados.map((a, k) => noDaLinha(a, mm.itens.findIndex(x => x.id === a.id && x.tipo === a.tipo && x.texto === a.texto), k)).join('')}</ol>`
    : '<p class="mm-nada">Nada sobre isso no que você registrou até aqui. Fotografe ou cole o trecho em que aparece.</p>';
}

/* A estrela se abre como uma folha do caderno. */
function abrirRegistro(i) {
  const item = mm.itens[i];
  if (!item) return;
  const editavel = item.id && item.tipo !== 'palavra' && !String(item.id).startsWith('res-');
  const onde = [item.pagina && `Página ${esc(item.pagina)}`, item.capitulo && `Capítulo ${esc(item.capitulo)}`].filter(Boolean).join(' · ');
  const data = item.quando ? new Date(item.quando).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  const detalhe = item.tipo === 'citacao' ? '<i class="cad-aspas fecha" aria-hidden="true">”</i>' : item.tipo === 'reflexao' ? CONSTELACAO_DO_CADERNO : ORBITA_DO_CADERNO;
  const veu = document.createElement('div');
  veu.className = 'mm-veu-folha';
  veu.innerHTML = `<div class="mm-aberta cad ${item.tipo}" role="dialog" aria-label="${ROTULO_ITEM[item.tipo]}" tabindex="-1">
    <div class="cad-folha">
      <div class="cad-cabeca">${desenhoDaPagina('estrelas')}<time>${data || ROTULO_ITEM[item.tipo]}</time>${desenhoDaPagina('planeta')}</div>
      <div class="mm-escrito">
        <small>${[ROTULO_ITEM[item.tipo], onde].filter(Boolean).join(' · ')}</small>
        ${item.titulo ? `<h3>${esc(item.titulo)}</h3>` : ''}
        ${item.tipo === 'citacao' ? '<i class="cad-aspas abre" aria-hidden="true">“</i>' : ''}
        <p>${esc(item.texto)}</p>
        ${item.comentario ? `<p class="mm-comentario">${esc(item.comentario)}</p>` : ''}
      </div>
      <div class="cad-pe">${detalhe}${desenhoDaPagina('foguete')}</div>
    </div>
    <div class="mm-botoes">
      ${item.tipo === 'palavra' ? `<button type="button" class="dourado" data-voc="ver" data-v="${esc(item.id)}">Ver no vocabulário</button>`
        : item.sid ? `<button type="button" class="dourado" data-caderno="${esc(item.sid)}">${Ph('pencil-simple')} Editar no caderno</button>`
        : editavel ? `<button type="button" class="dourado" data-d="editar" data-v="${esc(item.id)}">${Ph('pencil-simple')} Editar</button>` : ''}
      <button type="button" class="mm-voltar" data-mm="fechar-folha">Fechar a página</button>
    </div>
  </div>`;
  telaMemoria.append(veu);
  veu.querySelector('.mm-aberta').focus({ preventScroll: true });
}
const fecharRegistro = () => telaMemoria.querySelector('.mm-veu-folha')?.remove();

/* ---------- toques ---------- */
telaMemoria.addEventListener('click', e => {
  if (e.target.classList.contains('mm-veu-folha')) return fecharRegistro();
  // o que abre outra janela tira a folha da frente
  if (e.target.closest('.mm-aberta [data-d], .mm-aberta [data-voc], .mm-aberta [data-caderno]')) return queueMicrotask(fecharRegistro);
  if (e.target.closest('[data-dig=ler]')) return queueMicrotask(() => telaMemoria.close());
  const b = e.target.closest('[data-mm]');
  if (!b) return;
  const { mm: acao, v } = b.dataset;
  if (acao === 'fechar') return telaMemoria.close();
  if (acao === 'continuar') { telaMemoria.close(); return irParaCronometro(mm.livro); }
  if (acao === 'aba') { mm.aba = v; return desenharMemoria(); }
  if (acao === 'tipo') { Object.assign(mm, { tipo: v, revelado: false }); return desenharMemoria(); }
  if (acao === 'revelar') { mm.revelado = true; return desenharMemoria(); }
  if (acao === 'abrir') return abrirRegistro(+v);
  if (acao === 'fechar-folha') return fecharRegistro();
});
telaMemoria.addEventListener('input', e => { if (e.target.id === 'mm-assunto') mm.busca = e.target.value.trim(); });
telaMemoria.addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur(); mostrarAchados(); });
// Esc fecha primeiro a folha, depois a tela
telaMemoria.addEventListener('cancel', e => { if (telaMemoria.querySelector('.mm-veu-folha')) { e.preventDefault(); fecharRegistro(); } });
// escreveu, editou ou voltou do scanner: a linha do tempo se atualiza
document.addEventListener('close', e => {
  if (telaMemoria.open && (e.target.id === 'folha' || e.target.id === 'scanner') && !e.target.open) desenharMemoria();
}, true);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-comp]');
  if (!b) return;
  const { comp: acao, v } = b.dataset;
  if (acao === 'abrir') return folhaCompanheiro(v);
  if (acao === 'foto') return fotografar(v);
  if (acao === 'trecho') { novoScan(v); scan.sel = null; return telaRevisao(scan.texto ? 'ler' : 'editar'); }
});
