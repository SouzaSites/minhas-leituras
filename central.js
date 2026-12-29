// Central de Estatísticas: o acompanhamento do dia a dia. As revelações do ano ficam na retrospectiva.
// As contas ficam em metricas.js e atividade.js; aqui é só a tela.
const CHAVE_ESTIMATIVA = 'leituras-sem-estimativa';
const est = { tipo: 'mes', ref: dia24(), de: null, ate: null, livro: '', metrica: 'tempo', barra: null, diaSemana: null, formulas: false, animar: true };
function dia24() { return Tempo.dia(Date.now()); }

const GRAFICO = 'M5 20V11M12 20V4M19 20v-6';
const iconeGrafico = () => `<svg class="ic-grafico" viewBox="0 0 24 24" aria-hidden="true"><path d="${GRAFICO}"/></svg>`;
const curta = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
const media1 = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const rotuloPaginas = n => plural(n, 'página', 'páginas');

function abrirCentral() {
  Object.assign(est, { tipo: 'mes', ref: dia24(), livro: '', metrica: 'tempo', barra: null, diaSemana: null, formulas: false, animar: true });
  vista = 'estatisticas'; livroAberto = null;
  desenhar(); scrollTo(0, 0);
}

/* O período pedido, por inteiro (para comparar), e o que dele cabe na janela (para mostrar). */
function periodoPedido() {
  if (est.tipo !== 'personalizado') return Metricas.intervalo(est.tipo, est.ref);
  const [de, ate] = [est.de, est.ate].sort();
  return { de, ate };
}
function periodoAtual() {
  const p = periodoPedido(), de = Metricas.limite(dia24());
  return { de: p.de < de ? de : p.de, ate: p.ate };
}
const naJanela = () => Metricas.naJanela(dados.sessoes, dia24());

function textoPeriodo({ de, ate }) {
  if (est.tipo === 'mes') return `${maiuscula(MESES[+de.slice(5, 7) - 1])} ${de.slice(0, 4)}`;
  return `${curta(de)} – ${curta(ate)}`;
}
const intervaloPorExtenso = ({ de, ate }) => de.slice(0, 7) === ate.slice(0, 7)
  ? `${+de.slice(8)} a ${dataLonga(ate)}` : `${dataLonga(de)} a ${dataLonga(ate)}`;

const anteriorEm = () => ({ semana: 'na semana anterior', mes: 'no mês anterior', personalizado: 'no período anterior' })[est.tipo];
const SEMANA_CURTA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const diaDaSemana = d => SEMANA_CURTA[new Date(d + 'T12:00').getDay()];
const PONTOS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01"/></svg>';

/* ---------- blocos ---------- */
function cabecalho(p) {
  const hoje = dia24(), lim = Metricas.limite(hoje), filtrado = est.livro && livro(est.livro);
  return `<header class="est-topo"><h1>Estatísticas de leitura</h1>
      <div class="est-atalhos" role="group" aria-label="Relacionado"><button data-cal>${desenho('calendario')}Calendário</button><button data-aba="retro">${icone('trofeu')}Conquistas</button></div></header>
    <section class="est-periodo">
      <div class="est-controles">
        <div class="cal-abas" role="group" aria-label="Período">${[['semana', 'Semana'], ['mes', 'Mês'], ['personalizado', 'Datas']]
          .map(([k, n]) => `<button data-e="tipo" data-v="${k}" aria-pressed="${est.tipo === k}" ${k === 'personalizado' ? 'aria-label="Período personalizado"' : ''}>${n}</button>`).join('')}</div>
        <button class="cal-filtrar" data-e="filtros">${desenho('ajustes')}${filtrado ? 'Trocar' : 'Livros'}</button>
      </div>
      ${est.tipo === 'personalizado'
        ? `<div class="est-datas"><label>De<input type="date" id="e-de" value="${est.de}" min="${lim}" max="${hoje}"></label><label>Até<input type="date" id="e-ate" value="${est.ate}" min="${lim}" max="${hoje}"></label></div>`
        : navegador('periodo', textoPeriodo(p), p.de <= lim, p.ate >= hoje, ['Período anterior', 'Próximo período'])}
      <p class="est-intervalo" aria-live="polite">${intervaloPorExtenso(p)}</p>
      ${p.de === lim ? '<p class="est-intervalo est-janela">Aqui ficam os últimos 3 meses. O que é mais antigo está guardado para a retrospectiva.</p>' : ''}
      ${filtrado ? `<button class="cal-filtrado" data-e="limpar" aria-label="Limpar o filtro de livro">Só ${esc(filtrado.titulo)} · Limpar filtro ×</button>` : ''}
    </section>`;
}

function resumoPrincipal(t, feitos) {
  const menores = [
    ['Páginas lidas', t.paginas.toLocaleString('pt-BR')],
    ['Dias de leitura', t.dias],
    ['Livros concluídos', feitos],
  ];
  return `<section class="est-resumo" aria-label="Resumo do período">
    <p class="est-total"><span>Tempo de leitura</span><b>${t.segundos ? tempoCurto(t.segundos) : '0 min'}</b></p>
    <div class="est-trio">${menores.map(([nome, valor]) => `<p><b>${valor}</b><span>${nome}</span></p>`).join('')}</div>
    ${t.semPaginas ? `<p class="est-nota">${plural(t.semPaginas, 'sessão não informou', 'sessões não informaram')} páginas.</p>` : ''}
  </section>`;
}

const porBarra = p => est.tipo !== 'personalizado' || Metricas.tamanho(p.de, p.ate) <= 31 ? 'dia' : 'semana';

function rotuloBarra(b, por) {
  if (por === 'semana') return `${+b.de.slice(8)}/${+b.de.slice(5, 7)}`;
  return est.tipo === 'semana' ? diaDaSemana(b.de) : `${+b.de.slice(8)}`;
}
const nomeBarra = b => b.de === b.ate ? dataLonga(b.de) : `${curta(b.de)} a ${curta(b.ate)}`;
const detalheBarra = b => `${tempoCurto(b.segundos)} · ${rotuloPaginas(b.paginas)} · ${plural(b.sessoes, 'sessão', 'sessões')}`;

function grafico(mapa, p) {
  const por = porBarra(p), lista = Metricas.barras(mapa, p.de, p.ate, por), hoje = dia24();
  const tempo = est.metrica === 'tempo';
  const valor = b => tempo ? b.segundos / 60 : b.paginas;
  const topo = Metricas.teto(Math.max(...lista.map(valor)), est.metrica);
  const eixo = v => !tempo ? Math.round(v).toLocaleString('pt-BR') : v >= 60 ? `${media1(v / 60)} h` : `${Math.round(v)} min`;
  const sel = est.barra !== null && lista[est.barra] ? lista[est.barra] : null;
  const muitas = lista.length > 10, passo = lista.length > 16 ? 5 : lista.length > 10 ? 2 : 1;
  const melhor = lista.reduce((a, b) => valor(b) > valor(a) ? b : a, lista[0]);
  return `<section class="cartao-ceu est-grafico">
    <div class="est-linha"><h2>Atividade de leitura</h2>
      <div class="cal-abas" role="group" aria-label="Mostrar no gráfico">${[['tempo', 'Tempo'], ['paginas', 'Páginas']].map(([k, n]) => `<button data-e="metrica" data-v="${k}" aria-pressed="${est.metrica === k}">${n}</button>`).join('')}</div></div>
    <p class="est-unidade">${tempo ? 'Tempo lido' : 'Páginas registradas'} por ${por === 'semana' ? 'trecho de 7 dias' : 'dia'}</p>
    <div class="est-quadro">
      <div class="est-eixo" aria-hidden="true"><span>${eixo(topo)}</span><span>${eixo(topo / 2)}</span><span>0</span></div>
      <div class="est-barras ${est.animar ? 'crescer' : ''} ${muitas ? 'muitas' : ''}">${lista.map((b, i) => `<button data-e="barra" data-v="${i}" class="${b.de <= hoje && hoje <= b.ate ? 'agora' : ''}" aria-pressed="${est.barra === i}" aria-label="${nomeBarra(b)}: ${detalheBarra(b)}">
        <i style="height:${valor(b) ? Math.max(3, valor(b) / topo * 100) : 0}%;--i:${i}"></i><span>${i % passo ? '' : rotuloBarra(b, por)}</span></button>`).join('')}</div>
    </div>
    <p class="est-dica" aria-live="polite">${sel ? `<b>${nomeBarra(sel)}</b>${detalheBarra(sel)}`
      : valor(melhor) ? `<b>Melhor ${por === 'dia' ? 'dia' : 'trecho'}: ${nomeBarra(melhor)}</b>Toque em uma barra para ver o valor exato.` : 'Toque em uma barra para ver os detalhes.'}</p>
    <details class="est-tabela"><summary>Ver em números</summary><table><thead><tr><th>Quando</th><th>Tempo</th><th>Páginas</th></tr></thead>
      <tbody>${lista.filter(b => b.sessoes).map(b => `<tr><td>${nomeBarra(b)}</td><td>${tempoCurto(b.segundos)}</td><td>${b.paginas}</td></tr>`).join('')}</tbody></table></details>
  </section>`;
}

function ultimosDias(mapa) {
  const hoje = dia24(), dias = Metricas.diasEntre(Atividade.somarDia(hoje, -6), hoje);
  const escolhido = dias.includes(est.diaSemana) ? est.diaSemana : hoje, d0 = mapa.get(escolhido);
  return `<section class="est-semana"><div class="est-linha"><h2>Últimos 7 dias</h2><button class="l-link" data-e="calendario">Abrir calendário</button></div>
    <div class="est-dias">${dias.map(d => {
      const seg = mapa.get(d)?.segundos || 0;
      return `<button data-e="dia" data-v="${d}" class="${[seg && 'lido', d === hoje && 'agora'].filter(Boolean).join(' ')}" aria-pressed="${d === escolhido}" aria-label="${rotuloDia(d, mapa.get(d))}">
        <small>${d === hoje ? 'Hoje' : diaDaSemana(d)}</small><b>${+d.slice(8)}</b></button>`;
    }).join('')}</div>
    <p class="est-do-dia" aria-live="polite">${escolhido === hoje ? 'Hoje' : dataLonga(escolhido)}: <b>${d0?.segundos ? `${tempoCurto(d0.segundos)} de leitura` : 'sem leitura registrada'}</b></p></section>`;
}

function ofensivaEMetas() {
  const hoje = dia24(), o = Jornada.ofensiva(dados.sessoes, dados.protecoes, Date.now());
  const seg = mapaDe('').get(hoje)?.segundos || 0, ano = new Date().getFullYear();
  const lidos = lidosNoAno(ano).length, meta = dados.metaLivros || 12;
  const linha = (nome, tem, alvo, unidade, ok) => {
    const p = Math.min(100, Math.round(tem / alvo * 100));
    return `<div class="est-meta"><p><span>${nome}</span><b>${tem} de ${alvo} ${unidade}</b></p>
      <div class="barra" role="progressbar" aria-label="${nome}" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>
      <small>${p}%${p >= 100 ? ` · <em>✓ ${ok}</em>` : ''}</small></div>`;
  };
  const frase = o.estado === 'nova' ? 'Leia hoje para começar sua primeira sequência.'
    : o.estado === 'recomeco' ? 'Uma leitura hoje começa uma nova sequência.'
    : o.estado === 'aberta' ? 'Leia hoje para manter a sequência.' : 'Hoje já está contado.';
  return `<section class="cartao-ceu est-ofensiva"><h2>Ofensiva de leitura</h2>
    <div class="est-fogo"><p>${icone('chama')}<b>${o.atual}</b><span>${o.atual === 1 ? 'dia seguido' : 'dias seguidos'}</span></p>
      <p class="est-recorde"><span>Recorde</span><b>${plural(o.recorde.dias, 'dia', 'dias')}</b></p></div>
    ${o.proximo ? `<div class="barra" role="progressbar" aria-label="Próximo marco" aria-valuenow="${o.atual}" aria-valuemin="0" aria-valuemax="${o.proximo}"><i style="width:${Math.min(100, o.atual / o.proximo * 100)}%"></i></div>
      <p class="est-marco">Próximo marco: <b>${o.proximo} dias</b> · faltam ${o.proximo - o.atual}</p>` : ''}
    <p class="est-nota">${frase}</p>
    <div class="est-metas"><div class="est-linha"><h3>Metas</h3><button class="l-link" data-aba="ajustes">Editar metas</button></div>
    ${linha('Leitura diária (hoje)', Math.floor(seg / 60), dados.meta, 'min', 'Meta atingida')}
    ${linha(`Livros em ${ano}`, lidos, meta, 'livros', 'Meta atingida')}</div></section>`;
}

function evolucao(c, atual, antes, temBase) {
  const bloco = (nome, a, b, mostrar) => {
    const v = Metricas.variacao(a, b);
    const texto = v.pct === null ? (a ? 'novo' : '—') : !v.pct ? 'igual' : `${v.pct > 0 ? '+' : '−'}${Math.abs(v.pct)}%`;
    return `<li class="${v.dif > 0 ? 'sobe' : v.dif < 0 ? 'desce' : ''}"><span>${nome}</span><b>${texto}</b><small>${mostrar(a)} agora · ${mostrar(b)} antes</small></li>`;
  };
  return `<section class="est-evolucao"><h2>Evolução recente</h2>
    ${temBase ? `<ul class="est-comparar">${bloco('Tempo de leitura', atual.segundos, antes.segundos, tempoCurto)}
        ${bloco('Páginas lidas', atual.paginas, antes.paginas, n => n.toLocaleString('pt-BR'))}
        ${bloco('Dias de leitura', atual.dias, antes.dias, n => n)}</ul>
      <p class="est-nota">Comparado com o que você leu ${anteriorEm()}${c.parcial ? ', com a mesma quantidade de dias' : ''}: ${intervaloPorExtenso(c.antes)}.</p>`
      : '<p class="est-nota est-sem-base">Sem período anterior para comparação.</p>'}</section>`;
}

function lendoAgora() {
  const janela = naJanela();
  const ultima = l => Math.max(0, ...dados.sessoes.filter(s => s.livro === l.id).map(s => s.inicio));
  const lista = dados.livros.filter(l => l.status === 'lendo' && (!est.livro || l.id === est.livro)).sort((a, b) => ultima(b) - ultima(a));
  if (!lista.length) return '';
  const oculta = localStorage.getItem(CHAVE_ESTIMATIVA) === '1';
  const item = (l, destaque) => {
    const ss = janela.filter(s => s.livro === l.id), seg = ss.reduce((a, s) => a + s.segundos, 0);
    const pct = l.paginas ? Math.min(100, Math.round((l.pagina || 0) / l.paginas * 100)) : null;
    const e = oculta || !destaque ? null : Metricas.estimativa(l, ss);
    const tempo = seg ? `${tempoCurto(seg)} em 3 meses` : 'sem tempo recente';
    const avanco = pct === null ? (l.pagina ? `página ${l.pagina}` : '') : `${pct}%`;
    const informar = l.paginas ? '' : `<button class="est-informar" data-b="editar" data-v="${l.id}">Informar total de páginas</button>`;
    return `<article class="est-livro ${destaque ? 'destaque' : ''}">
      <button class="est-capa" data-e="livro" data-v="${l.id}" aria-label="Detalhes de ${esc(l.titulo)}">${capa(l)}</button>
      <div><b>${esc(l.titulo)}</b><small>${esc(l.autor || 'Autor não informado')}</small>
        ${pct === null ? '' : `<div class="barra" role="progressbar" aria-label="Progresso" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>`}
        <small class="est-avanco">${[avanco, tempo].filter(Boolean).join(' · ')}</small>
        ${e ? `<p class="est-estima">Faltam aproximadamente ${tempoCurto(e.segundos)}, cerca de ${plural(e.dias, 'dia', 'dias')} no seu ritmo recente.</p>` : ''}
        ${informar}</div>
      <button class="est-continuar" data-l="preparar" data-v="${l.id}" aria-label="Continuar ${esc(l.titulo)}">${traco('play')}${destaque ? '<span>Continuar</span>' : ''}</button></article>`;
  };
  return `<section class="est-lendo"><div class="est-linha"><h2>Lendo agora</h2><button class="l-link" data-e="estimativa" aria-pressed="${!oculta}">${oculta ? 'Mostrar estimativa' : 'Ocultar estimativa'}</button></div>
    ${item(lista[0], true)}${lista.slice(1).map(l => item(l, false)).join('')}</section>`;
}

function ritmo(t) {
  const m = Metricas.medias(t);
  const itens = [
    ['Tempo por sessão', m.tempoPorSessao === null ? null : tempoCurto(m.tempoPorSessao), 'tempo total ÷ sessões'],
    ['Páginas por sessão', m.paginasPorSessao === null ? null : media1(m.paginasPorSessao), 'páginas ÷ sessões com páginas'],
    ['Tempo por dia lido', m.tempoPorDia === null ? null : tempoCurto(m.tempoPorDia), 'tempo total ÷ dias com leitura'],
    ['Páginas por dia lido', m.paginasPorDia === null ? null : media1(m.paginasPorDia), 'páginas ÷ dias com leitura'],
    ['Páginas por hora', m.paginasPorHora === null ? null : media1(m.paginasPorHora), 'só sessões com tempo e páginas'],
  ].filter(x => x[1] !== null);
  return `<section class="cartao-ceu"><div class="est-linha"><h2>Seu ritmo de leitura</h2>
      <button class="est-info" data-e="formulas" aria-expanded="${est.formulas}" aria-label="Como essas médias são calculadas"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500h.01"/></svg></button></div>
    <dl class="est-ritmo">${itens.map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${est.formulas ? `<ul class="est-formulas">${itens.map(([n, , como]) => `<li><b>${n}:</b> ${como}</li>`).join('')}</ul>` : ''}
    ${m.sessoes < 5 ? '<p class="est-nota">Com poucas sessões, essas médias ainda podem variar bastante.</p>' : ''}</section>`;
}

function recentes(t) {
  const lista = [...t.sessoes].sort((a, b) => b.inicio - a.inicio).slice(0, 5);
  let anterior = '';
  return `<section class="est-recentes"><h2>Sessões recentes</h2>
    ${lista.map(s => {
      const l = livro(s.livro), d = Tempo.dia(s.inicio), titulo = d === anterior ? '' : `<h3 class="est-data">${dataLonga(d)}</h3>`;
      anterior = d;
      return `${titulo}<article class="est-sessao">${capa(l || {})}<div><b>${esc(l?.titulo || 'Livro removido')}</b>
          <small>${tempoCurto(s.segundos)} · ${Metricas.temPaginas(s) ? rotuloPaginas(s.paginas) : 'sem páginas'}</small></div>
        <details class="est-mais"><summary aria-label="Editar ou excluir sessão">${PONTOS}</summary>
          <div><button data-l="editar" data-v="${s.id}">Editar sessão</button><button data-l="excluir" data-v="${s.id}">Excluir sessão</button></div></details></article>`;
    }).join('')}
    <button class="cal-registrar" data-l="historico" data-v="${est.livro}">Ver histórico completo</button></section>`;
}

function palavrasDoPeriodo(p) {
  const no = t => !!t && Tempo.dia(t) >= p.de && Tempo.dia(t) <= p.ate;
  const todas = (dados.vocabulario || []).filter(x => !est.livro || (x.ocorrencias || []).some(o => o.livro === est.livro));
  const novas = todas.filter(x => no(x.criado)).length, aprendidas = todas.filter(x => x.status === 'sei' && no(x.aprendidaEm)).length;
  if (!novas && !aprendidas) return '';
  return `<section class="est-palavras"><h2>Palavras do período</h2>
    <p><span><b>${novas}</b>${novas === 1 ? 'descoberta' : 'descobertas'}</span><span><b>${aprendidas}</b>${aprendidas === 1 ? 'aprendida' : 'aprendidas'}</span></p>
    <button class="cal-registrar" data-voc="abrir">Abrir vocabulário</button></section>`;
}

/* ---------- a tela ---------- */
function telaCentral() {
  if (est.livro && !livro(est.livro)) est.livro = '';
  const hoje = dia24(), lim = Metricas.limite(hoje);
  const mapa = mapaDe(est.livro), p = periodoAtual(), c = Metricas.comparacao(est.tipo, periodoPedido(), hoje);
  const t = Metricas.totais(mapa, p.de, p.ate);
  const atual = Metricas.totais(mapa, c.atual.de, c.atual.ate), antes = Metricas.totais(mapa, c.antes.de, c.antes.ate);
  const feitos = Metricas.concluidos(dados.livros, p.de, p.ate, est.livro).length;
  // um trecho anterior que começa antes da janela ficaria pela metade: não serve de base
  const temBase = c.antes.de >= lim && c.atual.de >= lim && antes.sessoes.length > 0, vazio = !t.sessoes.length;

  tela.innerHTML = `<div class="leitura calendario est">
    <button class="voltar" data-l="voltar">${traco('voltar')}Voltar</button>
    ${cabecalho(p)}
    ${vazio ? `<section class="cartao-ceu est-vazio"><h2>Ainda não há leituras registradas neste período.</h2>
        <button class="dourado" data-l="preparar">Iniciar leitura</button>
        ${dados.livros.length ? '<button class="cal-registrar" data-l="registrar">Registrar manualmente</button>' : ''}
        <button class="l-link" data-e="outro">Escolher outro período</button></section>`
      : resumoPrincipal(t, feitos) + grafico(mapa, p)}
    ${ultimosDias(mapa)}
    ${ofensivaEMetas()}
    ${vazio ? '' : evolucao(c, atual, antes, temBase)}
    ${lendoAgora()}
    ${vazio ? '' : ritmo(t) + recentes(t)}
    ${palavrasDoPeriodo(p)}
  </div>`;
  est.animar = false;
}

function folhaFiltroCentral() {
  const janela = naJanela(), com = dados.livros.filter(l => l.status === 'lendo' || janela.some(s => s.livro === l.id));
  abrirFolha(`<div class="filtros-cal"><h2>Filtros</h2>
    <label>Livro<select id="e-livro"><option value="">Todos os livros</option>${com.map(l => `<option value="${l.id}" ${l.id === est.livro ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}</select></label>
    <button class="botao" data-acao="fechar">Pronto</button></div>`);
}

const redesenharCentral = () => { est.animar = true; est.barra = null; desenhar(); };

document.addEventListener('click', e => {
  // um menu de sessão por vez, e tocar fora fecha
  document.querySelectorAll('.est-mais[open]').forEach(x => { if (!x.contains(e.target)) x.open = false; });
  if (e.target.closest('[data-est]')) return abrirCentral();
  if (vista !== 'estatisticas') return;
  const periodo = e.target.closest('[data-c="periodo"]');
  if (periodo) {
    est.ref = Metricas.deslocar(est.tipo, periodoPedido().de, +periodo.dataset.v);
    return redesenharCentral();
  }
  const b = e.target.closest('[data-e]');
  if (!b) return;
  const { e: acao, v } = b.dataset;
  if (acao === 'filtros') return folhaFiltroCentral();
  if (acao === 'calendario') return abrirCalendario();
  if (acao === 'dia') { est.diaSemana = v; desenhar(); return tela.querySelector(`[data-e="dia"][data-v="${v}"]`)?.focus({ preventScroll: true }); }
  if (acao === 'livro') { vista = null; livroAberto = v; desenhar(); return scrollTo(0, 0); }
  if (acao === 'outro') { scrollTo(0, 0); return tela.querySelector('.est-periodo button:not(:disabled)[data-v="-1"], .est-periodo button').focus(); }
  if (acao === 'tipo') {
    if (v === 'personalizado') { const p = periodoAtual(), hoje = dia24(); Object.assign(est, { de: p.de, ate: p.ate > hoje ? hoje : p.ate }); }
    else if (est.tipo === 'personalizado') est.ref = est.ate;
    est.tipo = v;
    redesenharCentral();
  } else if (acao === 'metrica') { est.metrica = v; est.animar = true; desenhar(); }
  else if (acao === 'barra') { est.barra = est.barra === +v ? null : +v; desenhar(); }
  else if (acao === 'formulas') { est.formulas = !est.formulas; desenhar(); }
  else if (acao === 'limpar') { est.livro = ''; redesenharCentral(); }
  else if (acao === 'estimativa') { localStorage.setItem(CHAVE_ESTIMATIVA, localStorage.getItem(CHAVE_ESTIMATIVA) === '1' ? '0' : '1'); desenhar(); }
  tela.querySelector(`[data-e="${acao}"]${v === undefined ? '' : `[data-v="${v}"]`}`)?.focus({ preventScroll: true });
});

document.addEventListener('change', e => {
  const t = e.target;
  if (vista !== 'estatisticas') return;
  if (t.id === 'e-livro') { est.livro = t.value; redesenharCentral(); }
  else if ((t.id === 'e-de' || t.id === 'e-ate') && t.value) {
    const hoje = dia24(), lim = Metricas.limite(hoje);
    est[t.id === 'e-de' ? 'de' : 'ate'] = t.value < lim ? lim : t.value > hoje ? hoje : t.value;
    redesenharCentral();
  }
});
