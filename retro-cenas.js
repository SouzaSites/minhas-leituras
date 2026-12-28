// As cenas da retrospectiva. Cada uma devolve o seu desenho e, se precisar, o que acontece ao entrar.
// Só aparecem as que têm dados de verdade para contar.

const MESES_CURTOS = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
const atraso = ms => `style="--a:${Math.round(ms)}ms"`;
/* Capa que nunca estica: se a imagem faltar, fica uma lombada com o título. */
const capaR = (l, extra = '') => `<span class="rc ${extra}" style="--cor:${Estante.corGenero(l.genero)}"><b>${esc(l.titulo)}</b>${l.capa
  ? `<img src="${esc(l.capa)}" alt="" loading="lazy" decoding="async" onload="this.parentNode.classList.add('tem')" onerror="this.remove()">` : ''}</span>`;
const salvarCena = (tipo, texto = 'Salvar imagem') => `<button class="retro-guardar" data-retro="poster" data-v="${tipo}">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m-4-4 4 4 4-4M5 20h14"/></svg>${texto}</button>`;

/* ---------- contagem ---------- */
const FORMATOS_DE_CONTA = {
  num: v => numero(v),
  tempo: v => { const min = Math.floor(v / 60), h = Math.floor(min / 60); return h ? `${numero(h)}<small>h</small>${min % 60 ? ` ${min % 60}<small>min</small>` : ''}` : `${min}<small>min</small>`; },
};
const conta = (valor, como = 'num', extra = '') => `<b class="retro-conta ${extra}" data-ate="${valor}" data-como="${como}">${FORMATOS_DE_CONTA[como](valor)}</b>`;
function contar(el, duracao = 1600) {
  const ate = +el.dataset.ate, formato = FORMATOS_DE_CONTA[el.dataset.como], inicio = performance.now();
  el.innerHTML = formato(0);
  let antes = inicio, corrido = 0;
  const passo = agora => {
    if (!el.isConnected) return;
    if (!retro.parada) corrido += agora - antes;
    antes = agora;
    const p = Math.min(1, Math.max(0, corrido / duracao)), suave = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    el.innerHTML = formato(p < 1 ? Math.floor(ate * suave) : ate);
    if (p < 1) requestAnimationFrame(passo); else el.classList.add('chegou');
  };
  requestAnimationFrame(passo);
}

/* ---------- cenas ---------- */
function cenaAbertura(r) {
  const nome = nomePublico(), parou = retro.memoria[r.ano];
  return { id: 'abertura', arte: 'abertura', html: `
    ${nome ? `<p class="ab-nome">${esc(nome)}</p>` : ''}
    <p class="ab-frase">Um ano entre páginas</p>
    <b class="ab-ano" data-ano="${r.ano}">${r.ano}</b>
    <p class="ab-sub">${r.parcial ? 'Prévia: o ano ainda está sendo escrito.' : 'Sua Retrospectiva de Leitura'}</p>
    <button class="dourado ab-ir" data-retro="avancar">Iniciar viagem</button>
    ${parou ? `<button class="retro-ligacao" data-retro="retomar">Continuar de onde parei</button>` : ''}
    <p class="ab-desliza" aria-hidden="true">toque à direita para avançar, à esquerda para voltar</p>` };
}

function cenaComeco(r) {
  const p = r.primeira;
  if (!p) return null;
  const l = p.livro, s = p.sessao, d = new Date(s.inicio);
  const quando = d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) + (s.semHora ? '' : ` às ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
  return { id: 'comeco', arte: 'comeco', borrao: l.capa, html: `
    <p class="rotulo sobe">Seu ano começou com…</p>
    <div class="co-capa">${capaR(l)}</div>
    <h2 class="sobe" ${atraso(900)}>${esc(l.titulo)}</h2>
    ${l.autor ? `<p class="retro-legenda sobe" ${atraso(1050)}>${esc(l.autor)}</p>` : ''}
    <p class="co-data sobe" ${atraso(1300)}>Primeira leitura registrada em <b>${quando}</b></p>` };
}

function cenaDias(r) {
  if (!r.dias) return null;
  const lidos = new Set(r.datas), passo = Math.min(30, 1400 / r.dias);
  let n = 0, desenho;
  if (r.dias < 15) desenho = `<div class="di-poucos">${r.datas.map((d, i) => `<span ${atraso(300 + i * 130)}><i></i>${new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}</span>`).join('')}</div>`;
  else {
    const todos = Atividade.diasDoAno(r.ano);
    desenho = `<div class="retro-pontos">${todos.map((d, i) => `<i class="${lidos.has(d) ? 'on' : i >= r.decorridos ? 'depois' : ''}" ${d.endsWith('-01') ? 'data-mes' : ''} ${lidos.has(d) ? atraso(200 + n++ * passo) : ''}></i>`).join('')}</div>`;
  }
  return { id: 'dias', arte: 'dias', html: `
    <p class="retro-antes sobe">Você abriu um livro em</p>
    ${conta(r.dias)}
    <p class="retro-unidade sobe" ${atraso(400)}>${plural2(r.dias, 'dia deste ano.', 'dias deste ano.')}</p>
    <div role="img" aria-label="${r.dias} dias com leitura em ${r.totalDias}">${desenho}</div>
    <p class="retro-nota sobe" ${atraso(1500)}>${Math.round(r.dias / r.decorridos * 100)}% dos ${r.decorridos} dias ${r.decorridos < r.totalDias ? 'que já passaram' : 'do ano'}.</p>` };
}

const cenaSuspense = (id, frase, depois) => ({ id, arte: id, html: `
  <div class="su-orbita" aria-hidden="true"><i></i><i></i><i></i></div>
  <p class="su-frase">${frase.split(' ').map((p, i) => `<span ${atraso(i * 90)}>${p}</span>`).join(' ')}</p>
  <p class="retro-legenda sobe" ${atraso(1100)}>${depois}</p>` });

function cenaTempo(r) {
  if (!(r.segundos > 0)) return null;
  const equivale = RetroContas.equivale(r.segundos);
  return { id: 'tempo', arte: 'tempo', html: `
    <p class="retro-antes sobe">Seu tempo entre páginas</p>
    <div class="te-orbita">
      <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="trilho" cx="100" cy="100" r="88"/><circle class="luz" cx="100" cy="100" r="88" pathLength="100"/>
        <g class="planeta"><circle cx="100" cy="12" r="5"/></g></svg>
      ${conta(r.segundos, 'tempo', 'no-aro')}
    </div>
    <p class="retro-unidade sobe" ${atraso(700)}>dedicados à leitura.</p>
    ${equivale ? `<p class="retro-nota sobe" ${atraso(1700)}>É como ler sem parar por ${equivale}.</p>` : ''}` };
}

function cenaPaginas(r) {
  if (!(r.paginas > 0)) return null;
  const sem = dados.sessoes.filter(s => new Date(s.inicio).getFullYear() === r.ano && !Metricas.temPaginas(s)).length;
  const folhas = Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 61) % 100}%;--a:${i * 170}ms;--g:${(i % 5) * 14 - 28}deg;--e:${.6 + (i % 4) * .2}"></i>`).join('');
  return { id: 'paginas', arte: 'paginas', html: `
    <div class="pa-folhas" aria-hidden="true">${folhas}</div>
    <p class="retro-antes sobe">Você percorreu</p>
    ${conta(r.paginas)}
    <p class="retro-unidade sobe" ${atraso(500)}>${plural2(r.paginas, 'página.', 'páginas.')}</p>
    ${sem ? `<p class="retro-nota sobe" ${atraso(1700)}>${sem} ${plural2(sem, 'sessão ficou sem páginas anotadas e conta', 'sessões ficaram sem páginas anotadas e contam')} só no tempo.</p>` : ''}` };
}

function cenaOfensiva(r) {
  const s = r.sequencia;
  if (!s || s.dias < 2) return null;
  // no máximo 45 pontos no arco; sequências maiores aparecem proporcionalmente
  const n = Math.min(45, s.dias), passo = 1600 / n;
  const pontos = Array.from({ length: n }, (_, i) => {
    const ang = Math.PI * (1.15 - (n === 1 ? .5 : i / (n - 1)) * 1.3);
    return [150 + 128 * Math.cos(ang), 150 - 128 * Math.sin(ang)];
  });
  const medalha = Jornada.CONQUISTAS.filter(c => c.medida === 'recorde' && c.alvo <= s.dias && dados.conquistas?.[c.id]).at(-1);
  return { id: 'ofensiva', arte: 'ofensiva', html: `
    <p class="retro-antes sobe">Você manteve uma sequência de</p>
    <div class="of-arco">
      <svg viewBox="0 0 300 240" aria-hidden="true">${pontos.slice(1).map(([x, y], i) => `<line x1="${pontos[i][0]}" y1="${pontos[i][1]}" x2="${x}" y2="${y}" pathLength="1" ${atraso(250 + (i + 1) * passo)}/>`).join('')}
        ${pontos.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${n > 30 ? 3 : 4.5}" ${atraso(250 + i * passo)}/>`).join('')}</svg>
      <div>${conta(s.dias)}<span>dias</span></div>
    </div>
    <p class="retro-legenda sobe" ${atraso(900)}>Foi sua maior ofensiva do ano.</p>
    <p class="retro-nota sobe" ${atraso(1200)}>De ${dataCurta(s.de)} a ${dataCurta(s.ate)}${s.de.slice(0, 4) !== s.ate.slice(0, 4) ? `. Começou em ${s.de.slice(0, 4)} e conta inteira em ${r.ano}` : ''}.</p>
    ${medalha ? `<div class="of-medalha">${medalhaArte(medalha, true)}<span>${medalha.nome}</span></div>` : ''}
    ${salvarCena('ofensiva')}` };
}

const detalheDoMes = m => `<b>${maiuscula(MESES[m.mes])}</b> · ${tempo(m.segundos)} · ${m.dias} ${plural2(m.dias, 'dia', 'dias')} · ${numero(m.paginas)} pág.`;
function cenaMes(r) {
  if (r.mesesComLeitura < 2) return null;
  const vence = new Set(r.mesesDestaque.map(m => m.mes)), max = Math.max(...r.meses.map(m => m.segundos));
  const um = r.mesesDestaque.length === 1, melhor = r.mesesDestaque[0];
  return { id: 'mes', arte: 'mes', html: `
    <h2 class="sobe">${um ? `${maiuscula(MESES[melhor.mes])} foi seu mês mais intenso.` : `${maiuscula(listar(r.mesesDestaque.map(m => MESES[m.mes])))} empataram.`}</h2>
    <p class="retro-legenda sobe" ${atraso(200)}>Você leu durante <b>${tempo(melhor.segundos)}</b>${um ? '' : ' em cada'}.</p>
    <div class="me-colunas">${r.meses.map((m, i) => `<button class="${vence.has(i) ? 'vence' : ''}" data-retro="mes" data-v="${i}" aria-label="${MESES[i]}: ${tempo(m.segundos)}">
      <i style="--h:${m.segundos ? Math.max(5, m.segundos / max * 100) : 2}%;--a:${400 + i * 110}ms"></i><small>${MESES_CURTOS[i][0].toUpperCase()}</small></button>`).join('')}</div>
    <p class="retro-nota" id="me-detalhe">${detalheDoMes(melhor)}</p>
    <p class="retro-dica">Toque num mês para comparar.</p>` };
}

function paginaDoCapitulo(r, c) {
  const escrito = i => i.valor === 'tempo' ? tempo(i.numero) : i.valor === 'dias' ? `${i.numero} dias seguidos` : i.valor === 'paginas' ? `${numero(i.numero)} páginas` : `${i.numero} livros terminados`;
  const doMes = r.meses[c.mes];
  return `<p class="ca-mes">${maiuscula(MESES[c.mes])}</p>
    ${c.itens.map(i => `<div class="ca-item">${i.livro ? capaR(i.livro, 'p') : '<span class="ca-marca" aria-hidden="true">✦</span>'}
      <div><small>${i.rotulo}</small><b>${escrito(i)}</b>${i.livro ? `<em>${esc(i.livro.titulo)}</em>` : ''}</div></div>`).join('')}
    <p class="ca-rodape">${tempo(doMes.segundos)} lidos neste mês</p>`;
}
function cenaCapitulos(r) {
  if (r.capitulos.length < 2) return null;
  return { id: 'capitulos', arte: 'capitulos', html: `
    <h2 class="sobe">Seu ano em capítulos</h2>
    <p class="retro-dica">Toque numa divisória para virar a página.</p>
    <div class="ca-livro">
      <div class="ca-pagina" id="ca-pagina" aria-live="polite">${paginaDoCapitulo(r, r.capitulos[0])}</div>
      <div class="ca-abas">${r.capitulos.map((c, i) => `<button data-retro="capitulo" data-v="${i}" aria-pressed="${!i}" ${atraso(300 + i * 120)}>${MESES_CURTOS[c.mes]}</button>`).join('')}</div>
    </div>` };
}

/* ---------- quiz ---------- */
function miolodoQuiz() {
  const r = retro.r, q = retro.quiz;
  if (q.i < 0) return `<div class="qz-leque" aria-hidden="true"><i></i><i></i><i></i></div>
    <h2>Será que você lembra do seu próprio ano?</h2>
    <p class="retro-nota">${r.quiz.length} ${plural2(r.quiz.length, 'pergunta rápida', 'perguntas rápidas')}, sem nota.</p>
    <button class="dourado" data-retro="quiz-comecar">Quero tentar</button>
    <button class="retro-ligacao" data-retro="avancar">Pular</button>`;
  if (q.i >= r.quiz.length) return `<span class="retro-estrela" aria-hidden="true">✦</span>
    <h2>${q.acertos === r.quiz.length ? 'Você lembra de tudo.' : q.acertos ? `Você acertou ${q.acertos} de ${r.quiz.length}.` : 'Seu ano ainda guarda surpresas.'}</h2>
    <p class="retro-legenda">${q.acertos === r.quiz.length ? 'Essas histórias ficaram com você.' : 'Por isso vale rever.'}</p>
    <button class="dourado" data-retro="avancar">Continuar</button>`;
  const p = r.quiz[q.i], respondeu = q.escolha !== null;
  return `<p class="rotulo">Pergunta ${q.i + 1} de ${r.quiz.length}</p><h2>${p.pergunta}</h2>
    <div class="qz-cartas">${p.opcoes.map((o, i) => `<button class="qz-carta ${respondeu && (i === q.escolha || i === p.certa) ? 'virada' : ''} ${respondeu && i === p.certa ? 'certa' : ''}" data-retro="quiz-escolher" data-v="${i}" ${respondeu ? 'aria-disabled="true"' : ''} ${atraso(i * 130)}>
      <span class="qz-giro"><span class="qz-verso" aria-hidden="true">✦</span><span class="qz-frente">${o.livro ? capaR(o.livro) : `<strong>${esc(o.texto)}</strong>`}</span></span>
      <em>${esc(o.texto)}</em></button>`).join('')}</div>
    <p class="qz-explica" role="status">${respondeu ? `${q.escolha === p.certa ? 'Isso mesmo!' : 'Quase!'} ${esc(p.explica)}` : ''}</p>
    ${respondeu ? `<button class="dourado" data-retro="quiz-seguir">${q.i + 1 < r.quiz.length ? 'Próxima' : 'Ver resultado'}</button>` : '<button class="retro-ligacao" data-retro="avancar">Pular o quiz</button>'}`;
}
function cenaQuiz(r) {
  if (!r.quiz.length) return null;
  return { id: 'quiz', arte: 'quiz', html: `<div class="qz" id="qz">${miolodoQuiz()}</div>` };
}

/* ---------- gêneros e horário ---------- */
function cenaGeneros(r) {
  if (!r.generos.length) return null;
  const pouco = r.comGenero < RetroContas.MINIMOS.generoLivros;
  const doGenero = g => r.concluidos.filter(l => l.genero === g.nome);
  const [primeiro, ...resto] = r.generos;
  return { id: 'genero', arte: 'generos', html: `
    <h2 class="sobe">Seu ano passou por diferentes mundos.</h2>
    <div class="ge-pilha" style="--cor:${Estante.corGenero(primeiro.nome)}">${doGenero(primeiro).slice(0, 4).map((l, i, v) => `<div style="--i:${i - (v.length - 1) / 2};--a:${400 + i * 220}ms;z-index:${i}">${capaR(l)}</div>`).join('')}</div>
    <p class="ge-primeiro sobe" ${atraso(1200)} style="--cor:${Estante.corGenero(primeiro.nome)}"><small>${pouco ? 'Apareceu no seu ano' : r.generosDestaque.length > 1 ? 'Empate no topo' : '1º lugar'}</small>${esc(primeiro.nome)}<em>${primeiro.quantos} ${plural2(primeiro.quantos, 'livro concluído', 'livros concluídos')}</em></p>
    ${resto.length ? `<div class="ge-outros" data-sem-gesto>${resto.map((g, i) => `<div style="--cor:${Estante.corGenero(g.nome)};--a:${1400 + i * 150}ms">
      <span class="ge-capas">${doGenero(g).slice(0, 3).map(l => capaR(l, 'p')).join('')}</span><b>${i + 2}. ${esc(g.nome)}</b><small>${g.quantos} ${plural2(g.quantos, 'livro', 'livros')}</small></div>`).join('')}</div>` : ''}
    <p class="retro-dica">Ranking pela quantidade de livros concluídos.</p>
    ${salvarCena('generos')}` };
}

const FRASE_DO_PERIODO = { madrugada: 'na madrugada', manha: 'de manhã', tarde: 'à tarde', noite: 'à noite' };
const detalheDoPeriodo = p => `<b>${Math.round(p.parte * 100)}%</b> do seu tempo de leitura aconteceu entre ${p.de} e ${p.ate} (${tempo(p.segundos)}).`;
function cenaHorario(r) {
  const h = r.horario;
  if (!h.favoritos.length) return null;
  const f = h.favoritos[0], um = h.favoritos.length === 1;
  return { id: 'horario', arte: 'horario', ceu: f.id, html: `
    <div class="ho-astro ${f.id}" aria-hidden="true"></div>
    <h2 class="sobe" ${atraso(700)}>${um ? `Você costuma ler ${FRASE_DO_PERIODO[f.id]}.` : `Você se divide: ${listar(h.favoritos.map(p => FRASE_DO_PERIODO[p.id]))}.`}</h2>
    <p class="retro-legenda" id="ho-detalhe" aria-live="polite">${detalheDoPeriodo(f)}</p>
    <div class="ho-faixas">${h.lista.map((p, i) => `<button class="${p.id} ${h.favoritos.some(x => x.id === p.id) ? 'vence' : ''}" data-retro="periodo" data-v="${p.id}" ${atraso(900 + i * 130)}>
      <span>${p.nome}</span><em><i style="--w:${p.parte * 100}%"></i></em><b>${Math.round(p.parte * 100)}%</b></button>`).join('')}</div>
    <p class="retro-dica">Toque num período para ver. Conta só as sessões com horário.</p>` };
}

/* ---------- o envelope dos livros ---------- */
function cartaDoRanking(x, posicao) {
  return `<div class="en-carta ${posicao === 1 ? 'primeiro' : ''}"><span class="en-posicao">${posicao}º</span><div class="en-capa">${capaR(x.livro)}</div>
    <b>${esc(x.livro.titulo)}</b>${x.livro.autor ? `<small>${esc(x.livro.autor)}</small>` : ''}
    <p>${tempo(x.segundos)} de leitura · ${x.sessoes} ${plural2(x.sessoes, 'sessão', 'sessões')}${x.paginas ? ` · ${numero(x.paginas)} pág.` : ''}</p></div>`;
}
function miolodoEnvelope() {
  const top = retro.r.top, e = retro.env, n = top.length;
  if (e.fase === 'todos') return `<p class="rotulo">Seu top ${n}</p>
    <ol class="en-todos">${top.map((x, i) => `<li ${atraso(i * 140)} class="${i ? '' : 'primeiro'}"><b>${i + 1}</b><button data-retro="livro" data-v="${x.livro.id}" aria-label="Ver ${esc(x.livro.titulo)}">${capaR(x.livro, 'p')}</button>
      <span><strong>${esc(x.livro.titulo)}</strong><small>${tempo(x.segundos)}</small></span></li>`).join('')}</ol>
    <p class="retro-dica">Livros que mais receberam seu tempo de leitura.</p>${salvarCena('top5', `Salvar meu top ${n}`)}`;
  const aberto = e.fase !== 'fechado';
  return `${aberto ? '' : `<h2>Seu top ${n} está pronto.</h2><p class="retro-legenda">Abra o envelope para descobrir.</p>`}
    <div class="en ${aberto ? 'aberto' : ''} ${e.pos ? 'lendo' : ''}">
      <div class="en-fundo"></div>
      <div class="en-saindo">${aberto ? (e.pos ? cartaDoRanking(top[e.pos - 1], e.pos) : top.map((_, i) => `<i style="--i:${i - (n - 1) / 2}"></i>`).join('')) : ''}</div>
      <div class="en-frente"><span>Seu ano em livros<br><b>${retro.ano}</b></span></div>
      <button class="en-aba" data-retro="abrir-envelope" data-sem-gesto aria-label="Abrir o envelope" ${aberto ? 'tabindex="-1" aria-hidden="true"' : ''}><span class="en-lacre">✦</span></button>
    </div>
    ${aberto ? `<button class="dourado" data-retro="proximo-livro">${!e.pos ? `Revelar o ${n}º lugar` : e.pos > 1 ? `Revelar o ${e.pos - 1}º lugar` : `Ver os ${n} juntos`}</button>`
      : '<p class="retro-dica">Toque no lacre ou puxe a aba para cima.</p>'}
    <p class="retro-nota">Critério: tempo de leitura registrado no ano.</p>`;
}
function cenaTop(r) {
  if (r.top.length < 2) return null;
  return { id: 'top5', arte: 'top5', html: `<div class="en-cena" id="en">${miolodoEnvelope()}</div>` };
}

/* ---------- o livro do ano ---------- */
/* O que guarda a surpresa: um planeta dourado, com anel passando por trás e pela frente. */
const PLANETA_DO_ANO = `<svg viewBox="-110 -90 220 180" aria-hidden="true">
  <defs>
    <radialGradient id="pl-halo"><stop offset=".35" stop-color="#f5bd32" stop-opacity=".45"/><stop offset=".65" stop-color="#8a5cf0" stop-opacity=".18"/><stop offset="1" stop-color="#8a5cf0" stop-opacity="0"/></radialGradient>
    <radialGradient id="pl-corpo" cx=".34" cy=".28" r=".85"><stop offset="0" stop-color="#fff3c4"/><stop offset=".28" stop-color="#f5bd32"/><stop offset=".62" stop-color="#a85f12"/><stop offset=".86" stop-color="#3d1c4a"/><stop offset="1" stop-color="#160b30"/></radialGradient>
    <radialGradient id="pl-borda" cx=".42" cy=".4" r=".62"><stop offset=".78" stop-color="#9fb6ff" stop-opacity="0"/><stop offset="1" stop-color="#b79bff" stop-opacity=".85"/></radialGradient>
    <linearGradient id="pl-anel" x1="0" x2="1"><stop offset="0" stop-color="#7f8dff" stop-opacity=".25"/><stop offset=".3" stop-color="#ffe29a"/><stop offset=".55" stop-color="#fff7da"/><stop offset=".8" stop-color="#d99a2b"/><stop offset="1" stop-color="#8a5cf0" stop-opacity=".3"/></linearGradient>
    <clipPath id="pl-disco"><circle r="46"/></clipPath>
  </defs>
  <circle class="pl-halo" r="88" fill="url(#pl-halo)"/>
  <g transform="rotate(-16)" fill="none" stroke="url(#pl-anel)">
    <path d="M-92 0A92 26 0 0 1 92 0" stroke-width="7" opacity=".55"/><path d="M-76 0A76 20 0 0 1 76 0" stroke-width="2.5" opacity=".45"/>
  </g>
  <circle r="46" fill="url(#pl-corpo)"/>
  <g clip-path="url(#pl-disco)" transform="rotate(-16)" fill="none" stroke-linecap="round">
    <path d="M-52-20Q0-6 52-24" stroke="#fff0b8" stroke-width="5" opacity=".22"/><path d="M-52-2Q0 16 52-4" stroke="#6b2f0c" stroke-width="8" opacity=".3"/>
    <path d="M-50 20Q0 36 50 16" stroke="#ffd066" stroke-width="3" opacity=".2"/>
  </g>
  <circle r="46" fill="url(#pl-borda)"/>
  <g transform="rotate(-16)" fill="none" stroke="url(#pl-anel)">
    <path d="M92 0A92 26 0 0 1-92 0" stroke-width="7"/><path d="M76 0A76 20 0 0 1-76 0" stroke-width="2.5" opacity=".75"/>
  </g>
  <g fill="#fff6d8"><path class="pl-brilho" d="M62-58q2 10 12 12q-10 2-12 12q-2-10-12-12q10-2 12-12z"/><path class="pl-brilho b" d="M-70 38q1 6 7 7q-6 1-7 7q-1-6-7-7q6-1 7-7z"/><circle class="pl-brilho c" cx="-58" cy="-50" r="2.2"/></g>
</svg>`;
const CHAVE_DO_ANO = ano => `leituras-retro-doano-${ano}`;
function livroDoAno(r) {
  if (r.doAno.length) return { livro: r.doAno.find(l => l.id === localStorage.getItem(CHAVE_DO_ANO(r.ano))) || r.doAno[0], porNota: true };
  // sem nota não há favorito; com um livro só (sem envelope), mostra o que mais teve tempo, com o nome certo
  return r.top.length === 1 ? { livro: r.top[0].livro, porNota: false } : null;
}
function cenaDoAno(r) {
  const e = livroDoAno(r);
  if (!e) return null;
  const l = e.livro, x = r.lidos.find(y => y.livro.id === l.id), titulo = e.porNota ? 'Seu livro do ano' : 'O livro que mais recebeu seu tempo';
  return { id: 'destaque', arte: 'livro-do-ano', capaCor: l, borrao: l.capa, html: `
    <div class="da ${retro.selo ? 'aberto' : ''}" id="da">
      <div class="da-antes"><p class="su-frase">${e.porNota ? 'E o seu livro do ano é…' : 'Um livro ficou com você.'}</p>
        <button class="da-selo" data-retro="selo" aria-label="Revelar o livro">${PLANETA_DO_ANO}</button>
        <p class="retro-dica">Toque no planeta para revelar.</p></div>
      <div class="da-depois" ${retro.selo ? '' : 'inert'}>
        <p class="rotulo">${titulo}</p>
        <div class="da-capa">${capaR(l)}</div>
        <h2>${esc(l.titulo)}</h2>${l.autor ? `<p class="retro-legenda">${esc(l.autor)}</p>` : ''}
        ${e.porNota ? `<p class="retro-estrelas" aria-label="Nota ${l.nota} de 5">${'★'.repeat(l.nota)}</p>` : ''}
        <p class="retro-nota">${x ? `${tempo(x.segundos)} de leitura · ${x.sessoes} ${plural2(x.sessoes, 'sessão', 'sessões')}` : 'Concluído neste ano'}${!e.porNota && l.status === 'lendo' ? ' · ainda em andamento' : ''}</p>
        ${r.doAno.length > 1 ? `<div class="retro-opcoes" role="group" aria-label="Deram a mesma nota. Escolha o livro do ano">${r.doAno.slice(0, 5).map(o => `<button aria-pressed="${o.id === l.id}" data-retro="do-ano" data-v="${o.id}">${esc(o.titulo)}</button>`).join('')}</div><p class="retro-dica">Empate na nota: você escolhe.</p>` : ''}
        ${salvarCena('livro')}
      </div>
    </div>` };
}

/* ---------- galeria, memórias, medalhas, perfil ---------- */
function cenaGaleria(r) {
  const n = r.concluidos.length;
  if (!n) return null;
  const paginas = [];
  for (let i = 0; i < n; i += 9) paginas.push(r.concluidos.slice(i, i + 9));
  return { id: 'galeria', arte: 'galeria', html: `
    <h2 class="sobe">${n} ${plural2(n, 'história chegou ao fim.', 'histórias chegaram ao fim.')}</h2>
    <div class="ga" data-sem-gesto>${paginas.map((p, k) => `<div class="ga-pagina ${n < 3 ? 'poucos' : ''}">${p.map((l, i) => `<button class="retro-livro" data-retro="livro" data-v="${l.id}" aria-label="Ver ${esc(l.titulo)}"
      style="--dx:${((i % 3) - 1) * 130 + (i % 2 ? 40 : -40)}px;--dy:${(Math.floor(i / 3) - 1) * 90 - 120}px;--g:${(i * 47) % 40 - 20}deg;--a:${k ? 0 : 300 + i * 170}ms">${capaR(l)}</button>`).join('')}</div>`).join('')}</div>
    ${paginas.length > 1 ? `<p class="retro-dica">${paginas.length} páginas: deslize para o lado.</p>` : '<p class="retro-dica">Toque numa capa para ver o livro.</p>'}
    ${r.releituras ? `<p class="retro-nota">${r.conclusoes} conclusões: ${r.releituras} ${plural2(r.releituras, 'foi releitura', 'foram releituras')}.</p>` : ''}
    ${salvarCena('galeria', 'Salvar a galeria')}` };
}

const TIPOS_DE_MEMORIA = { citacao: 'Frase que você guardou', anotacao: 'Anotação sua', reflexao: 'Reflexão sua' };
const memoriaEscolhida = () => retro.r.memorias.find(m => m.id === localStorage.getItem(CHAVE_CITACAO_ANO(retro.ano)));
function miolodaMemoria() {
  const r = retro.r, m = memoriaEscolhida(), l = m && livro(m.livro);
  if (!m) return `<h2>Uma lembrança das suas leituras</h2><p class="retro-nota">Escolha um registro do seu diário, ou siga em frente. Nada sai daqui sem você mandar.</p>
    <div class="retro-frases" data-sem-gesto>${r.memorias.slice(0, 30).map(x => `<button data-retro="citacao" data-v="${x.id}"><small>${TIPOS_DE_MEMORIA[x.tipo]}</small>${esc(x.texto.length > 140 ? x.texto.slice(0, 140) + '…' : x.texto)}</button>`).join('')}</div>`;
  return `<p class="rotulo">${TIPOS_DE_MEMORIA[m.tipo]}</p>
    <article class="mm-pagina"><blockquote>${m.tipo === 'citacao' ? '“' : ''}${esc(m.texto)}${m.tipo === 'citacao' ? '”' : ''}</blockquote>
      <p>${esc([l?.titulo, l?.autor || m.autor].filter(Boolean).join(' · '))}${m.pagina ? ` · p. ${esc(m.pagina)}` : ''}</p></article>
    <button class="retro-ligacao" data-retro="citacao" data-v="">Escolher outra</button>${salvarCena('memoria')}`;
}
/* As palavras descobertas no ano. Com menos de três não há o que contar. */
function cenaPalavras(r) {
  const v = Vocab.doAno(dados, r.ano), n = v.descobertas.length;
  if (n < 3) return null;
  const livros = v.porLivro.map(x => ({ ...x, l: livro(x.livro) })).filter(x => x.l).slice(0, 3);
  return { id: 'palavras', arte: 'memoria', html: `
    <p class="rotulo">Vocabulário</p>
    <h2 class="sobe" ${atraso(100)}><b class="retro-conta" data-ate="${n}" data-como="num">${numero(n)}</b> palavras novas</h2>
    ${v.aprendidas.length ? `<p class="retro-legenda sobe" ${atraso(350)}><b>${v.aprendidas.length}</b> ${plural2(v.aprendidas.length, 'já marcada como aprendida', 'já marcadas como aprendidas')}.</p>` : ''}
    <ul class="pa-nuvem">${v.descobertas.slice(-8).map((p, i) => `<li class="sobe" ${atraso(500 + i * 90)}>${esc(p.palavra)}</li>`).join('')}</ul>
    ${livros.length ? `<p class="retro-nota sobe" ${atraso(1200)}>Quem mais trouxe palavras: ${livros.map(x => `<b>${esc(x.l.titulo)}</b> (${x.quantas})`).join(', ')}.</p>` : ''}` };
}

function cenaMemoria(r) {
  if (!r.memorias.length) return null;
  return { id: 'memoria', arte: 'memoria', html: `<div class="mm" id="mm">${miolodaMemoria()}</div>` };
}

function cenaMedalhas(r) {
  const m = r.medalhas;
  if (!m.length) return null;
  const [principal, ...resto] = m;
  return { id: 'medalhas', arte: 'medalhas', som: principal.medalha, html: `
    <h2 class="sobe">${m.length} ${plural2(m.length, 'medalha acesa', 'medalhas acesas')} este ano</h2>
    <div class="md-principal">${medalhaArte(principal, true)}</div>
    <p class="md-nome sobe" ${atraso(150)}>${principal.nome}<small>${principal.descricao}</small></p>
    ${resto.length ? `<div class="md-resto">${resto.slice(0, 8).map((c, i) => `<span ${atraso(250 + i * 70)} title="${c.nome}">${medalhaArte(c, true)}<small>${c.nome}</small></span>`).join('')}${resto.length > 8 ? `<b>+${resto.length - 8}</b>` : ''}</div>` : ''}` };
}

const SIMBOLOS_DE_PERFIL = {
  noite: 'M62 62a24 24 0 1 1-20-34 19 19 0 0 0 20 34zM68 26v8M64 30h8', madrugada: 'M60 60a22 22 0 1 1-16-32 17 17 0 0 0 16 32zM66 24l3 6 6 3-6 3-3 6-3-6-6-3 6-3z',
  manha: 'M20 62h60M32 62a18 18 0 0 1 36 0M50 26v10M27 39l7 7M73 39l-7 7', tarde: 'M50 34a16 16 0 1 0 0 32 16 16 0 0 0 0-32M50 18v8M50 74v8M18 50h8M74 50h8M28 28l6 6M66 66l6 6M72 28l-6 6M34 66l-6 6',
  genero: 'M50 24l7 19 19 7-19 7-7 19-7-19-19-7 19-7z', volumes: 'M26 68V30h14v38M40 68V22h16v46M56 68l8-40 13 3-8 40M20 74h62',
  rotina: 'M50 22a28 28 0 1 1-27 20M22 26l1 17 16-3M50 36v15l11 7', sequencia: 'M20 68 36 52l12 8 14-24 18-12M20 68h.1M36 52h.1M48 60h.1M62 36h.1M80 24h.1',
  variedade: 'M50 50m-28 0a28 12 0 1 0 56 0a28 12 0 1 0-56 0M50 50m-12 0a12 28 0 1 0 24 0a12 28 0 1 0-24 0M50 50h.1',
};
const tituloDaCena = r => tituloEscolhido(r);
function miolodoPerfil() {
  const r = retro.r, t = tituloDaCena(r);
  return `<p class="rotulo">Seu perfil de leitura</p>
    <svg class="pe-simbolo" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="1"/><path d="${SIMBOLOS_DE_PERFIL[t.simbolo]}" pathLength="1"/></svg>
    <h2 class="retro-titulo">${esc(t.nome)}</h2><p class="retro-legenda">${esc(t.porque)}</p>
    ${r.titulos.length > 1 ? `<div class="retro-opcoes" role="group" aria-label="Outros perfis que combinam">${r.titulos.map(x => `<button aria-pressed="${x.id === t.id}" data-retro="titulo" data-v="${x.id}">${esc(x.nome)}</button>`).join('')}</div>` : ''}`;
}
function cenaPerfil(r) {
  if (!r.titulos.length) return null;
  return { id: 'perfil', arte: 'perfil', html: `<div class="pe" id="pe">${miolodoPerfil()}</div>` };
}

/* ---------- constelação dos dias ---------- */
/* Cada dia lido é uma estrela num anel de 12 meses; dias seguidos se ligam. */
function pontosDaConstelacao(r) {
  const sorte = RetroContas.sorteio(r.ano), inicio = new Date(r.ano, 0, 1, 12);
  // a distância ondula devagar, para os dias seguidos formarem traços suaves
  const fase = sorte() * 7, afasta = Array.from({ length: r.totalDias }, (_, n) => .5 + .36 * Math.sin(n * .31 + fase) + .14 * Math.sin(n * .83));
  return r.estrelas.map(e => {
    const n = Math.round((new Date(e.data + 'T12:00') - inicio) / 864e5), ang = n / r.totalDias * Math.PI * 2 - Math.PI / 2;
    const raio = 26 + afasta[n] * 15;
    return { ...e, n, x: 50 + raio * Math.cos(ang), y: 50 + raio * Math.sin(ang), t: Math.min(1, .35 + e.segundos / 5400) };
  });
}
function cenaConstelacao(r) {
  if (r.estrelas.length < 2) return null;
  const p = pontosDaConstelacao(r), passo = Math.min(60, 2200 / p.length);
  const linhas = p.slice(1).map((b, i) => b.n - p[i].n === 1 ? `<line x1="${p[i].x}" y1="${p[i].y}" x2="${b.x}" y2="${b.y}" pathLength="1" ${atraso(200 + (i + 1) * passo)}/>` : '').join('');
  return { id: 'constelacao', arte: 'constelacao', html: `
    <h2 class="sobe">Sua constelação de ${r.ano}</h2>
    <div class="cs"><svg viewBox="0 0 100 100" role="img" aria-label="${p.length} estrelas, uma para cada dia de leitura">
      <circle class="anel" cx="50" cy="50" r="34"/>
      ${MESES_CURTOS.map((m, i) => { const a = (i + .5) / 12 * Math.PI * 2 - Math.PI / 2; return `<text x="${50 + 47 * Math.cos(a)}" y="${50 + 47 * Math.sin(a)}">${m}</text>`; }).join('')}
      ${linhas}
      ${p.map((e, i) => `<circle class="estrela" cx="${e.x}" cy="${e.y}" r="${.45 + e.t * .65}" ${atraso(200 + i * passo)} data-retro="estrela" data-v="${e.data}"/>`).join('')}
    </svg></div>
    <p class="retro-legenda" id="cs-detalhe" aria-live="polite">${p.length} estrelas, uma por dia lido.</p>
    <p class="retro-dica">Toque numa estrela. Dias seguidos se ligam.</p>
    ${salvarCena('constelacao', 'Salvar minha constelação')}` };
}

function cenaFim(r) {
  const numeros = [r.segundos > 0 && [r.segundos >= 3600 ? `${Math.floor(r.segundos / 3600)} h` : `${Math.floor(r.segundos / 60)} min`, 'lendo'],
    r.dias > 0 && [r.dias, plural2(r.dias, 'dia', 'dias')], r.concluidos.length && [r.concluidos.length, plural2(r.concluidos.length, 'livro', 'livros')],
    r.paginas > 0 && [numero(r.paginas), 'páginas'], r.sequencia?.dias > 1 && [r.sequencia.dias, 'em sequência']].filter(Boolean);
  return { id: 'fim', arte: 'encerramento', html: `
    <h2 class="sobe" ${atraso(700)}>${r.parcial ? 'Que ano está sendo.' : 'Que ano de leitura.'}</h2>
    <p class="retro-legenda sobe" ${atraso(900)}>${r.parcial ? 'Ainda há capítulos pela frente.' : 'Seu próximo capítulo começa em breve.'}</p>
    <ul class="fi-numeros">${numeros.map(([n, t], i) => `<li ${atraso(1100 + i * 120)}><b>${n}</b>${t}</li>`).join('')}</ul>
    <div class="fi-botoes"><button class="dourado" data-retro="poster" data-v="resumo">Salvar retrospectiva</button>
    <button class="retro-botao" data-retro="poster" data-v="resumo">Compartilhar</button></div>
    <div class="fi-baixo"><button class="retro-ligacao" data-retro="rever">Rever</button><button class="retro-ligacao" data-retro="fechar">Voltar ao aplicativo</button></div>` };
}

function montarTelas(r) {
  if (!r.temDados) return [{ id: 'vazio', html: `<span class="retro-estrela" aria-hidden="true">✦</span><p class="rotulo">Retrospectiva ${r.ano}</p>
    <h2>Sua retrospectiva começa com a primeira leitura.</h2><button class="dourado" data-retro="iniciar">Iniciar leitura</button>` }];
  const rica = r.sessoes >= 5;
  return [
    cenaAbertura(r), cenaComeco(r), cenaDias(r),
    rica && r.segundos > 0 && cenaSuspense('suspense', 'Agora, o tempo que você passou dentro das histórias.', 'Respire. Lá vem.'),
    cenaTempo(r), cenaPaginas(r), cenaOfensiva(r), cenaMes(r), cenaCapitulos(r), cenaQuiz(r), cenaGeneros(r), cenaHorario(r),
    r.top.length >= 2 && cenaSuspense('suspense-livros', `${r.lidos.length} livros passaram pelas suas mãos.`, 'Alguns ficaram muito mais tempo.'),
    cenaTop(r), cenaDoAno(r), cenaGaleria(r), cenaPalavras(r), cenaMemoria(r), cenaMedalhas(r), cenaPerfil(r), cenaConstelacao(r), cenaFim(r),
  ].filter(Boolean);
}

/* O que começa a se mexer quando a cena aparece. */
function animarCena(el, cena, calmo) {
  if (!calmo) el.querySelectorAll('.retro-conta').forEach(c => contar(c));
  if (cena.som && !retro.medalhaSoou) { retro.medalhaSoou = true; Som.efeitoNaCena(cena.som); }
}

/* A cor predominante da capa, para iluminar o fundo do livro do ano. */
async function corDaCapa(l) {
  const img = await carregar(l.capa);
  if (!img) return null;
  try {
    const cv = document.createElement('canvas'); cv.width = 16; cv.height = 24;
    const g = cv.getContext('2d'); g.drawImage(img, 0, 0, 16, 24);
    const d = g.getImageData(0, 0, 16, 24).data;
    let melhor = null, peso = -1;
    for (let i = 0; i < d.length; i += 4) {
      const [a, b, c] = [d[i], d[i + 1], d[i + 2]], max = Math.max(a, b, c), viva = (max - Math.min(a, b, c)) * max;
      if (viva > peso) { peso = viva; melhor = `rgb(${a},${b},${c})`; }
    }
    return melhor;
  } catch { return null; }
}

/* ---------- interações dentro das cenas ---------- */
const ACOES_DA_CENA = {
  mes(v, b, caixa) { caixa.querySelectorAll('.me-colunas button').forEach(x => x.classList.toggle('olhando', x === b)); caixa.querySelector('#me-detalhe').innerHTML = detalheDoMes(retro.r.meses[+v]); },
  periodo(v, b, caixa) { caixa.querySelectorAll('.ho-faixas button').forEach(x => x.classList.toggle('olhando', x === b)); caixa.querySelector('#ho-detalhe').innerHTML = detalheDoPeriodo(retro.r.horario.lista.find(p => p.id === v)); },
  capitulo(v, b, caixa) {
    caixa.querySelectorAll('.ca-abas button').forEach(x => x.setAttribute('aria-pressed', x === b));
    const p = caixa.querySelector('#ca-pagina');
    p.innerHTML = paginaDoCapitulo(retro.r, retro.r.capitulos[+v]);
    p.classList.remove('vira'); void p.offsetWidth; p.classList.add('vira');
  },
  'quiz-comecar'() { retro.quiz = { i: 0, acertos: 0, escolha: null }; trocarMiolo('qz', miolodoQuiz()); },
  'quiz-escolher'(v) {
    const q = retro.quiz;
    if (q.escolha !== null) return;
    q.escolha = +v;
    const p = retro.r.quiz[q.i];
    if (q.escolha === p.certa) q.acertos++;
    // vira as cartas sem redesenhar, para a volta ser vista
    document.querySelectorAll('#retro .qz-carta').forEach((c, i) => {
      c.classList.toggle('virada', i === q.escolha || i === p.certa); c.classList.toggle('certa', i === p.certa); c.setAttribute('aria-disabled', 'true');
    });
    document.querySelector('#retro .qz-explica').textContent = `${q.escolha === p.certa ? 'Isso mesmo!' : 'Quase!'} ${p.explica}`;
    const pular = document.querySelector('#retro #qz .retro-ligacao');
    if (pular) pular.outerHTML = `<button class="dourado" data-retro="quiz-seguir">${q.i + 1 < retro.r.quiz.length ? 'Próxima' : 'Ver resultado'}</button>`;
  },
  'quiz-seguir'() { retro.quiz.i++; retro.quiz.escolha = null; trocarMiolo('qz', miolodoQuiz()); },
  'abrir-envelope'() { abrirEnvelope(); },
  'proximo-livro'() {
    const e = retro.env, n = retro.r.top.length;
    if (!e.pos) e.pos = n; else if (e.pos > 1) e.pos--; else e.fase = 'todos';
    trocarMiolo('en', miolodoEnvelope());
    if (e.fase !== 'todos' && e.pos === 1) { Som.revelar(); document.querySelector('#retro .retro-luz')?.classList.add('aceso'); }
  },
  selo(v, b, caixa) {
    retro.selo = true;
    caixa.querySelector('#da').classList.add('aberto');
    caixa.querySelector('.da-depois').removeAttribute('inert');
    Som.revelar();
    navigator.vibrate?.(40);
  },
  'do-ano'(v) { localStorage.setItem(CHAVE_DO_ANO(retro.ano), v); refazerTela(); },
  estrela(v, b, caixa) {
    const e = retro.r.estrelas.find(x => x.data === v);
    caixa.querySelectorAll('.cs .estrela').forEach(x => x.classList.toggle('olhando', x === b));
    const nomes = e.livros.map(id => livro(id)?.titulo).filter(Boolean);
    caixa.querySelector('#cs-detalhe').textContent = `${dataCurta(e.data)} · ${tempo(e.segundos)}${nomes.length ? ' · ' + listar(nomes) : ''}`;
  },
  citacao(v) { v ? localStorage.setItem(CHAVE_CITACAO_ANO(retro.ano), v) : localStorage.removeItem(CHAVE_CITACAO_ANO(retro.ano)); trocarMiolo('mm', miolodaMemoria()); },
  titulo(v) { guardarPoster({ titulo: v }); trocarMiolo('pe', miolodoPerfil()); },
};

function trocarMiolo(id, html) {
  const el = document.querySelector('#retro #' + id);
  if (el) el.innerHTML = html;
}

function abrirEnvelope() {
  if (retro.env.fase !== 'fechado') return;
  const en = document.querySelector('#retro .en');
  retro.env.fase = 'aberto';
  navigator.vibrate?.(30);
  if (!en || retro.calmo) return trocarMiolo('en', miolodoEnvelope());
  en.classList.add('abrindo');
  setTimeout(() => { if (en.isConnected) trocarMiolo('en', miolodoEnvelope()); }, 850);
}
