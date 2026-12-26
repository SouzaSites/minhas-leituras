// Página do livro: o diário de citações e o cartão "Meu exemplar".
// As citações continuam guardadas em livro.frases: [{ texto, pagina }].
let rascunho = { livro: null, texto: '', pagina: '', editando: null };

const tracos = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ASPAS = 'M9 7C6 8 4 10.500 4 14v3h6v-6H7c0-1.500 1-2.500 2-3zM19 7c-3 1-5 3.500-5 7v3h6v-6h-3c0-1.500 1-2.500 2-3z';
const ESTRELA = 'M12 3.500l2.600 5.400 5.900.800-4.300 4.100 1.100 5.800L12 16.800l-5.300 2.800 1.100-5.800-4.300-4.100 5.900-.800z';

function diario(l) {
  // o que estava sendo escrito não se perde quando a página se redesenha
  if (rascunho.livro !== l.id) rascunho = { livro: l.id, texto: '', pagina: '', editando: null };
  const frases = l.frases || [], editando = rascunho.editando !== null;
  const cartoes = frases.map((f, i) => `<article class="citacao">
      <blockquote class="recolhida">${esc(f.texto)}</blockquote>
      <button class="ler-tudo" data-diario="expandir" aria-expanded="false" hidden>Ler tudo</button>
      <footer><span>${f.pagina ? 'página ' + esc(f.pagina) : ''}</span>
        <button data-diario="editar" data-i="${i}">${tracos('M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4')}Editar</button>
        <button data-diario="copiar" data-i="${i}">${tracos('M9 9h11v11H9zM5 15H4V4h11v1')}Copiar</button>
        <button class="excluir" data-diario="excluir" data-i="${i}">${tracos('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13')}Excluir</button>
      </footer></article>`).reverse().join(''); // a mais nova em cima

  return `<section class="caderno">
    <h2>${tracos(ASPAS)}Diário de citações${frases.length ? `<small>${frases.length}</small>` : ''}</h2>
    <form id="citacao" novalidate>
      ${editando ? '<p class="modo">Editando uma citação</p>' : ''}
      <textarea id="c-texto" rows="3" aria-label="Citação" placeholder="Escreva uma frase que marcou você…">${esc(rascunho.texto)}</textarea>
      <p class="erro" id="c-erro" role="alert" hidden></p>
      <div class="rodape">
        <label>Página<input id="c-pagina" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${esc(rascunho.pagina)}"></label>
        <button class="dourado">${editando ? 'Salvar mudanças' : 'Salvar citação'}</button>
      </div>
      ${editando ? '<button type="button" class="cancelar" data-diario="cancelar">Cancelar edição</button>' : ''}
    </form>
    ${cartoes || '<p class="convite-diario">Seu caderno ainda está em branco. Quando uma frase fizer você parar de ler por um instante, guarde-a aqui.</p>'}
  </section>`;
}

function exemplar(l) {
  return `<section class="caderno">
    <h2>${tracos('M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11')}Meu exemplar</h2>
    <p class="campo" id="r-situacao">Situação</p>
    <div class="situacoes" role="radiogroup" aria-labelledby="r-situacao">${Object.entries(STATUS).map(([k, v]) => `<button role="radio" aria-checked="${k === l.status}" data-diario="situacao" data-v="${k}">${v}</button>`).join('')}</div>

    <label class="campo" for="e-paginas">Total de páginas</label>
    <input id="e-paginas" inputmode="numeric" pattern="[0-9]*" maxlength="5" placeholder="Ex.: 320" data-muda="paginas" value="${l.paginas || ''}">
    <p class="erro" id="e-erro" role="alert" ${l.paginas && l.pagina > l.paginas ? '' : 'hidden'}>Você já está na página ${l.pagina}. Confira o total.</p>

    <p class="campo">Sua nota</p>
    <div class="nota-estrelas">${[1, 2, 3, 4, 5].map(n => `<button class="${n <= (l.nota || 0) ? 'on' : ''}" data-diario="nota" data-v="${n}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}" aria-pressed="${l.nota === n}">${tracos(ESTRELA)}</button>`).join('')}
      ${l.nota ? '<button class="tirar" data-diario="nota" data-v="0">Tirar nota</button>' : ''}</div>

    <label class="campo" for="e-anotacoes">Anotações</label>
    <textarea id="e-anotacoes" class="pautado" rows="5" placeholder="O que você achou desta leitura?">${esc(l.anotacoes)}</textarea>
    <p class="estado-salvo" id="e-salvo" role="status">${l.anotacoes ? 'Salvo' : 'Salva sozinho enquanto você escreve'}</p>
  </section>`;
}

/* "Ler tudo" só aparece nas citações que não cabem. */
function ajustarDiario() {
  document.querySelectorAll('.citacao blockquote').forEach(q => {
    q.nextElementSibling.hidden = q.scrollHeight <= q.clientHeight + 2;
  });
}

let gravacao;
function gravarAnotacoes() {
  const campo = document.getElementById('e-anotacoes'), l = livro(livroAberto);
  clearTimeout(gravacao);
  if (!campo || !l || campo.value === (l.anotacoes || '')) return;
  l.anotacoes = campo.value;
  salvar();
  document.getElementById('e-salvo').textContent = '✓ Salvo';
}

document.addEventListener('input', e => {
  if (e.target.id === 'c-texto') { rascunho.texto = e.target.value; document.getElementById('c-erro').hidden = true; }
  else if (e.target.id === 'c-pagina') rascunho.pagina = e.target.value = e.target.value.replace(/\D/g, '');
  else if (e.target.id === 'e-paginas') e.target.value = e.target.value.replace(/\D/g, '');
  else if (e.target.id === 'e-anotacoes') {
    document.getElementById('e-salvo').textContent = 'Salvando…';
    clearTimeout(gravacao);
    gravacao = setTimeout(gravarAnotacoes, 700);
  }
});

document.addEventListener('submit', e => {
  if (e.target.id !== 'citacao') return;
  e.preventDefault();
  const l = livro(livroAberto), texto = rascunho.texto.trim(), pagina = rascunho.pagina;
  const erro = !texto ? 'Escreva a frase antes de salvar.'
    : l.paginas && +pagina > l.paginas ? `O livro tem ${l.paginas} páginas.` : '';
  if (erro) {
    const aviso = document.getElementById('c-erro');
    aviso.textContent = erro; aviso.hidden = false;
    return;
  }
  l.frases ||= [];
  if (rascunho.editando !== null) l.frases[rascunho.editando] = { ...l.frases[rascunho.editando], texto, pagina };
  else l.frases.push({ texto, pagina });
  rascunho = { livro: l.id, texto: '', pagina: '', editando: null };
  document.activeElement?.blur();
  salvar(); desenhar(); avisarSalvo('✓ Citação salva');
});

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-diario]');
  if (!b) return;
  const { diario: acao, v } = b.dataset, i = +b.dataset.i, l = livro(livroAberto);
  if (acao === 'expandir') {
    const aberta = !b.previousElementSibling.classList.toggle('recolhida');
    b.textContent = aberta ? 'Mostrar menos' : 'Ler tudo';
    b.setAttribute('aria-expanded', aberta);
  } else if (acao === 'copiar') {
    const f = l.frases[i];
    try {
      await navigator.clipboard.writeText(`“${f.texto}” — ${l.titulo}${l.autor ? ', ' + l.autor : ''}${f.pagina ? ', p. ' + f.pagina : ''}`);
      avisarSalvo('✓ Copiada');
    } catch { alert('Não consegui copiar neste aparelho.'); }
  } else if (acao === 'editar') {
    rascunho = { livro: l.id, texto: l.frases[i].texto, pagina: l.frases[i].pagina || '', editando: i };
    desenhar();
    document.getElementById('citacao').scrollIntoView({ block: 'center' });
    document.getElementById('c-texto').focus({ preventScroll: true });
  } else if (acao === 'cancelar') {
    rascunho = { livro: l.id, texto: '', pagina: '', editando: null };
    desenhar();
  } else if (acao === 'excluir') {
    if (!confirm('Excluir esta citação? Isso não pode ser desfeito.')) return;
    l.frases.splice(i, 1);
    // a edição aberta acompanha a nova posição
    if (rascunho.editando === i) rascunho = { livro: l.id, texto: '', pagina: '', editando: null };
    else if (rascunho.editando > i) rascunho.editando--;
    salvar(); desenhar(); avisarSalvo('Citação excluída');
  } else if (acao === 'situacao' || acao === 'nota') {
    gravarAnotacoes();
    if (acao === 'situacao') mudarStatus(l, v);
    else l.nota = +v === l.nota ? 0 : +v; // tocar de novo na mesma estrela tira a nota
    salvar(); desenhar(); avisarSalvo();
  }
});

/* Com o teclado aberto, a barra de baixo sai do caminho. */
document.addEventListener('focusin', e => {
  if (e.target.matches('textarea, input:not([type=checkbox]):not([type=range]):not([type=file])') && matchMedia('(pointer:coarse)').matches)
    document.body.classList.add('digitando');
});
document.addEventListener('focusout', e => {
  if (e.target.id === 'e-anotacoes') gravarAnotacoes();
  setTimeout(() => {
    if (!document.activeElement?.matches('textarea, input')) document.body.classList.remove('digitando');
  }, 100);
});
window.addEventListener('pagehide', gravarAnotacoes);
