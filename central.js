// Central de Estatísticas: o acompanhamento do dia a dia. As revelações do ano ficam na retrospectiva.
// As contas ficam em metricas.js e atividade.js; aqui é só a tela.
const CHAVE_ESTIMATIVA = 'leituras-sem-estimativa';
const MAXIMO_DIAS = 92; // o ano inteiro fica para a retrospectiva
const est = { tipo: 'mes', ref: dia24(), de: null, ate: null, livro: '', metrica: 'tempo', barra: null, animar: true };
function dia24() { return Tempo.dia(Date.now()); }

const GRAFICO = 'M5 20V11M12 20V4M19 20v-6';
const iconeGrafico = () => `<svg class="ic-grafico" viewBox="0 0 24 24" aria-hidden="true"><path d="${GRAFICO}"/></svg>`;
const curta = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
const media1 = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const rotuloPaginas = n => plural(n, 'página', 'páginas');

function abrirCentral() {
  Object.assign(est, { tipo: 'mes', ref: dia24(), livro: '', metrica: 'tempo', barra: null, animar: true });
  vista = 'estatisticas'; livroAberto = null;
  desenhar(); scrollTo(0, 0);
}

function periodoAtual() {
  if (est.tipo !== 'personalizado') return Metricas.intervalo(est.tipo, est.ref);
  const [de, ate] = [est.de, est.ate].sort();
  return { de, ate };
}

function textoPeriodo({ de, ate }) {
  if (est.tipo === 'ano') return de.slice(0, 4);
  if (est.tipo === 'mes') return `${maiuscula(MESES[+de.slice(5, 7) - 1])} ${de.slice(0, 4)}`;
  return `${curta(de)} – ${curta(ate)}`;
}
const intervaloPorExtenso = ({ de, ate }) => de.slice(0, 7) === ate.slice(0, 7)
  ? `${+de.slice(8)} a ${dataLonga(ate)}` : `${dataLonga(de)} a ${dataLonga(ate)}`;

/* "no mês anterior", "na semana anterior" */
const anteriorEm = () => ({ semana: 'na semana anterior', mes: 'no mês anterior', ano: 'no ano anterior', personalizado: 'no período anterior' })[est.tipo];

function seloVariacao(v) {
  if (v.pct === null) return '';
  if (!v.pct) return '<small class="est-var">igual ao anterior</small>';
  return `<small class="est-var ${v.pct > 0 ? 'sobe' : ''}">${v.pct > 0 ? '↑' : '↓'} ${Math.abs(v.pct)}% ${v.pct > 0 ? 'a mais' : 'a menos'}</small>`;
}

/* ---------- blocos ---------- */
function cabecalho(p) {
  const hoje = dia24();
  const primeiro = dados.sessoes.length ? Tempo.dia(Math.min(...dados.sessoes.map(s => s.inicio))) : hoje;
  return `<header class="cal-topo"><div class="selo-cal">${iconeGrafico()}${ESTRELINHA}</div>
      <div><h1>Estatísticas de leitura</h1><p>Seu progresso ao longo do tempo.</p></div></header>
    <section class="cartao-ceu est-periodo">
      <div class="cal-abas" role="group" aria-label="Período">${[['semana', 'Semana'], ['mes', 'Mês'], ['personalizado', 'Datas']]
        .map(([k, n]) => `<button data-e="tipo" data-v="${k}" aria-pressed="${est.tipo === k}" ${k === 'personalizado' ? 'aria-label="Período personalizado"' : ''}>${n}</button>`).join('')}</div>
      ${est.tipo === 'personalizado'
        ? `<div class="est-datas"><label>De<input type="date" id="e-de" value="${est.de}" max="${hoje}"></label><label>Até<input type="date" id="e-ate" value="${est.ate}" max="${hoje}"></label></div>
          <p class="est-intervalo">Até 3 meses de cada vez.</p>`
        : navegador('periodo', textoPeriodo(p), p.de <= primeiro, p.ate >= hoje, ['Período anterior', 'Próximo período'])}
      <p class="est-intervalo" aria-live="polite">${intervaloPorExtenso(p)}</p>
      <div class="est-filtro">${est.livro ? `<button class="cal-filtrado" data-e="limpar" aria-label="Limpar o filtro de livro">Só ${esc(livro(est.livro)?.titulo || 'este livro')} · Limpar filtro ×</button>` : ''}
        <button class="cal-filtrar" data-e="filtros">${desenho('ajustes')}${est.livro ? 'Trocar livro' : 'Todos os livros'}</button></div>
    </section>`;
}

function resumoPrincipal(t, antes, feitos, feitosAntes, temAntes) {
  const itens = [
    ['relogio', 'Tempo de leitura', t.segundos ? tempoCurto(t.segundos) : '0 min', Metricas.variacao(t.segundos, antes.segundos), 'destaque'],
    ['pagina', 'Páginas lidas', t.paginas.toLocaleString('pt-BR'), Metricas.variacao(t.paginas, antes.paginas)],
    ['calendario', 'Dias de leitura', t.dias, Metricas.variacao(t.dias, antes.dias)],
    ['livro', 'Livros concluídos', feitos, Metricas.variacao(feitos, feitosAntes)],
  ];
  return `<section class="est-resumo" aria-label="Resumo do período">
    ${itens.map(([i, nome, valor, v, classe = '']) => `<div class="cartao-ceu ${classe}">${icone(i)}<p><span>${nome}</span><b>${valor}</b></p>${temAntes ? seloVariacao(v) : ''}</div>`).join('')}
    <p class="est-nota">${temAntes ? `Comparado com o que você leu ${anteriorEm()}.` : 'Sem período anterior para comparação.'}${t.semPaginas ? ` ${plural(t.semPaginas, 'sessão não informou', 'sessões não informaram')} páginas.` : ''}</p>
  </section>`;
}

function porBarra(p) {
  if (est.tipo === 'semana') return 'dia';
  if (est.tipo === 'ano') return 'mes';
  const n = Metricas.tamanho(p.de, p.ate);
  if (est.tipo === 'mes') return innerWidth >= 700 ? 'dia' : 'semana';
  return n <= 14 ? 'dia' : n <= 92 ? 'semana' : 'mes';
}

function rotuloBarra(b, por) {
  if (por === 'mes') return MESES[+b.de.slice(5, 7) - 1].slice(0, est.tipo === 'ano' && innerWidth < 500 ? 1 : 3);
  if (por === 'semana') return b.de === b.ate ? `${+b.de.slice(8)}` : `${+b.de.slice(8)}–${+b.ate.slice(8)}`;
  return est.tipo === 'semana' ? ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][new Date(b.de + 'T12:00').getDay()] : `${+b.de.slice(8)}`;
}
const nomeBarra = (b, por) => por === 'mes' ? `${maiuscula(MESES[+b.de.slice(5, 7) - 1])} de ${b.de.slice(0, 4)}` : b.de === b.ate ? dataLonga(b.de) : `${curta(b.de)} a ${curta(b.ate)}`;
const detalheBarra = b => `${tempoCurto(b.segundos)} · ${rotuloPaginas(b.paginas)} · ${plural(b.sessoes, 'sessão', 'sessões')}`;

function grafico(mapa, p) {
  const por = porBarra(p), lista = Metricas.barras(mapa, p.de, p.ate, por);
  const valor = b => est.metrica === 'tempo' ? b.segundos / 60 : b.paginas;
  const topo = Metricas.teto(Math.max(...lista.map(valor)), est.metrica);
  const eixo = v => est.metrica === 'paginas' ? Math.round(v).toLocaleString('pt-BR') : v >= 60 ? `${media1(v / 60)} h` : `${Math.round(v)} min`;
  const sel = est.barra !== null && lista[est.barra] ? lista[est.barra] : null;
  const muitas = lista.length > 16;
  return `<section class="cartao-ceu est-grafico">
    <div class="est-linha"><h2>Atividade de leitura</h2>
      <div class="cal-abas" role="group" aria-label="Mostrar no gráfico">${[['tempo', 'Tempo'], ['paginas', 'Páginas']].map(([k, n]) => `<button data-e="metrica" data-v="${k}" aria-pressed="${est.metrica === k}">${n}</button>`).join('')}</div></div>
    <p class="est-unidade">${est.metrica === 'tempo' ? 'Tempo lido' : 'Páginas registradas'} por ${por === 'mes' ? 'mês' : por === 'semana' ? 'trecho de 7 dias' : 'dia'}</p>
    <div class="est-quadro">
      <div class="est-eixo" aria-hidden="true"><span>${eixo(topo)}</span><span>${eixo(topo / 2)}</span><span>0</span></div>
      <div class="est-barras ${est.animar ? 'crescer' : ''} ${muitas ? 'muitas' : ''}">${lista.map((b, i) => `<button data-e="barra" data-v="${i}" aria-pressed="${est.barra === i}" aria-label="${nomeBarra(b, por)}: ${detalheBarra(b)}">
        <i style="height:${valor(b) ? Math.max(3, valor(b) / topo * 100) : 0}%"></i><span>${muitas && i % 5 ? '' : rotuloBarra(b, por)}</span></button>`).join('')}</div>
    </div>
    <p class="est-dica" aria-live="polite">${sel ? `<b>${nomeBarra(sel, por)}</b>${detalheBarra(sel)}` : 'Toque em uma barra para ver os detalhes.'}</p>
    <details class="est-tabela"><summary>Ver em números</summary><table><thead><tr><th>Quando</th><th>Tempo</th><th>Páginas</th></tr></thead>
      <tbody>${lista.filter(b => b.sessoes).map(b => `<tr><td>${nomeBarra(b, por)}</td><td>${tempoCurto(b.segundos)}</td><td>${b.paginas}</td></tr>`).join('')}</tbody></table></details>
  </section>`;
}

function ultimosDias(mapa) {
  const hoje = dia24(), dias = Metricas.diasEntre(Atividade.somarDia(hoje, -6), hoje);
  const maior = Math.max(1, ...dias.map(d => mapa.get(d)?.segundos || 0));
  return `<section class="cartao-ceu est-semana"><div class="est-linha"><h2>Últimos 7 dias</h2><button class="l-link" data-e="calendario">Abrir calendário</button></div>
    <div class="est-dias">${dias.map(d => {
      const seg = mapa.get(d)?.segundos || 0;
      return `<button data-e="dia" data-v="${d}" class="${d === hoje ? 'agora' : ''}" aria-label="${rotuloDia(d, mapa.get(d))}">
        <span class="col"><i style="height:${seg ? Math.max(12, seg / maior * 100) : 0}%"></i></span><b class="${seg ? 'lido' : ''}"></b>
        <small>${d === hoje ? 'Hoje' : ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][new Date(d + 'T12:00').getDay()]}</small></button>`;
    }).join('')}</div></section>`;
}

function metas() {
  const hoje = dia24(), seg = mapaDe('').get(hoje)?.segundos || 0, ano = new Date().getFullYear();
  const lidos = lidosNoAno(ano).length, meta = dados.metaLivros || 12;
  const linha = (nome, tem, alvo, unidade, ok) => {
    const p = Math.min(100, Math.round(tem / alvo * 100));
    return `<div class="est-meta"><p><span>${nome}</span><b>${tem} de ${alvo} ${unidade}</b></p>
      <div class="barra" role="progressbar" aria-label="${nome}" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>
      <small>${p}%${p >= 100 ? ` · <em>✓ ${ok}</em>` : ''}</small></div>`;
  };
  return `<section class="cartao-ceu"><div class="est-linha"><h2>Suas metas</h2><button class="l-link" data-aba="ajustes">Editar metas</button></div>
    ${linha('Leitura diária (hoje)', Math.floor(seg / 60), dados.meta, 'min', 'Meta atingida')}
    ${linha(`Livros em ${ano}`, lidos, meta, 'livros', 'Meta atingida')}</section>`;
}

function evolucao(p, c, atual, antes, feitos, feitosAntes) {
  const frases = [];
  const dif = (v, unidade, igual) => !v ? igual : `${unidade(Math.abs(v))} ${v > 0 ? 'a mais' : 'a menos'}`;
  const tempo = Metricas.variacao(atual.segundos, antes.segundos), pag = Metricas.variacao(atual.paginas, antes.paginas);
  const pct = v => v.pct ? ` (${v.pct > 0 ? '+' : ''}${v.pct}%)` : '';
  frases.push(`Tempo: ${dif(Math.round(tempo.dif), s => tempoCurto(s), 'o mesmo')}${pct(tempo)}.`);
  frases.push(`Páginas: ${dif(pag.dif, rotuloPaginas, 'a mesma quantidade')}${pct(pag)}.`);
  frases.push(atual.dias === antes.dias ? `Dias de leitura: ${atual.dias}, como antes.` : `Seus dias de leitura passaram de ${antes.dias} para ${atual.dias}.`);
  if (feitos || feitosAntes) frases.push(`Livros concluídos: ${feitosAntes} antes, ${feitos} agora.`);
  return `<section class="cartao-ceu"><h2>Evolução recente</h2>
    <p class="est-nota">${intervaloPorExtenso(c.atual)}<br>comparado com ${intervaloPorExtenso(c.antes)}${c.parcial ? '. Mesma quantidade de dias dos dois lados.' : '.'}</p>
    ${antes.sessoes.length ? `<ul class="est-frases">${frases.map(f => `<li>${f}</li>`).join('')}</ul>
      ${tempo.dif < 0 ? '<p class="est-nota">Cada fase tem seu ritmo. O que você leu continua contando.</p>' : ''}`
      : '<p>Sem período anterior para comparação.</p>'}</section>`;
}

function lendoAgora() {
  const lista = dados.livros.filter(l => l.status === 'lendo' && (!est.livro || l.id === est.livro));
  if (!lista.length) return '';
  const oculta = localStorage.getItem(CHAVE_ESTIMATIVA) === '1';
  return `<section class="cartao-ceu"><div class="est-linha"><h2>Lendo agora</h2><button class="l-link" data-e="estimativa" aria-pressed="${!oculta}">${oculta ? 'Mostrar estimativas' : 'Ocultar estimativas'}</button></div>
    ${lista.map(l => {
      const ss = dados.sessoes.filter(s => s.livro === l.id), seg = ss.reduce((a, s) => a + s.segundos, 0);
      const e = oculta ? null : Metricas.estimativa(l, ss);
      const falta = l.paginas && (l.pagina || 0) >= l.paginas;
      return `<article class="est-livro">
        <button data-e="livro" data-v="${l.id}" aria-label="Detalhes de ${esc(l.titulo)}">${capa(l)}</button>
        <div><b>${esc(l.titulo)}</b><small>${esc(l.autor || 'Autor não informado')}</small>
          ${barraLivro(l, l.pagina || 0)}
          <small>${seg ? `${tempoCurto(seg)} de leitura` : 'Ainda sem tempo registrado'}${l.paginas ? '' : ' · total de páginas não informado'}</small>
          ${oculta || falta ? '' : `<p class="est-estima">${e ? `Faltam aproximadamente ${tempoCurto(e.segundos)} de leitura, cerca de ${plural(e.dias, 'dia', 'dias')} no seu ritmo recente.`
            : l.paginas ? 'Continue registrando suas sessões para calcular uma estimativa.' : ''}</p>`}
          <button class="dourado est-continuar" data-l="preparar" data-v="${l.id}">Continuar leitura</button></div></article>`;
    }).join('')}</section>`;
}

function ritmo(t) {
  const m = Metricas.medias(t);
  const itens = [
    ['Tempo por sessão', m.tempoPorSessao === null ? null : tempoCurto(m.tempoPorSessao), 'tempo total ÷ sessões'],
    ['Páginas por sessão', m.paginasPorSessao === null ? null : media1(m.paginasPorSessao), 'páginas ÷ sessões com páginas'],
    ['Tempo por dia ativo', m.tempoPorDia === null ? null : tempoCurto(m.tempoPorDia), 'tempo total ÷ dias com leitura'],
    ['Páginas por dia ativo', m.paginasPorDia === null ? null : media1(m.paginasPorDia), 'páginas ÷ dias com leitura'],
    ['Páginas por hora', m.paginasPorHora === null ? null : media1(m.paginasPorHora), 'só sessões com tempo e páginas'],
  ].filter(x => x[1] !== null);
  return `<section class="cartao-ceu"><h2>Seu ritmo de leitura</h2>
    <dl class="est-ritmo">${itens.map(([n, v, como]) => `<div><dt>${n}<small>${como}</small></dt><dd>${v}</dd></div>`).join('')}</dl>
    ${m.sessoes < 5 ? '<p class="est-nota">Com poucas sessões, essas médias ainda podem variar bastante.</p>' : ''}</section>`;
}

function recentes(t) {
  const lista = [...t.sessoes].sort((a, b) => b.inicio - a.inicio).slice(0, 5);
  let anterior = '';
  return `<section class="cartao-ceu"><h2>Sessões recentes</h2>
    ${lista.map(s => {
      const l = livro(s.livro), d = Tempo.dia(s.inicio), titulo = d === anterior ? '' : `<h3 class="est-data">${dataLonga(d)}</h3>`;
      anterior = d;
      return `${titulo}<article class="est-sessao">${capa(l || {})}<div><b>${esc(l?.titulo || 'Livro removido')}</b>
          <small>${tempoCurto(s.segundos)} · ${Metricas.temPaginas(s) ? rotuloPaginas(s.paginas) : 'sem páginas'}</small></div>
        <button data-l="editar" data-v="${s.id}" aria-label="Editar sessão">${traco('editar')}</button>
        <button data-l="excluir" data-v="${s.id}" aria-label="Excluir sessão">${traco('apagar')}</button></article>`;
    }).join('')}
    <button class="cal-registrar" data-l="historico" data-v="${est.livro}">Ver histórico completo</button></section>`;
}

function palavrasDoAno(ano) {
  const v = Vocab.doAno(dados, ano), n = v.descobertas.length;
  if (!n && !v.aprendidas.length) return '';
  const livros = v.porLivro.map(x => ({ ...x, l: livro(x.livro) })).filter(x => x.l && (!est.livro || x.livro === est.livro)).slice(0, 3);
  return `<section class="est-palavras"><h2>Palavras em ${ano}</h2>
    <p><span><b>${n}</b>${n === 1 ? 'descoberta' : 'descobertas'}</span><span><b>${v.aprendidas.length}</b>${v.aprendidas.length === 1 ? 'aprendida' : 'aprendidas'}</span></p>
    ${livros.length ? `<ul>${livros.map(x => `<li><span>${esc(x.l.titulo)}</span><b>${x.quantas}</b></li>`).join('')}</ul>` : ''}
    <button class="cal-registrar" data-voc="abrir">Abrir vocabulário</button></section>`;
}

/* ---------- a tela ---------- */
function telaCentral() {
  if (est.livro && !livro(est.livro)) est.livro = '';
  const mapa = mapaDe(est.livro), p = periodoAtual(), c = Metricas.comparacao(est.tipo, p, dia24());
  const t = Metricas.totais(mapa, p.de, p.ate);
  const atual = Metricas.totais(mapa, c.atual.de, c.atual.ate), antes = Metricas.totais(mapa, c.antes.de, c.antes.ate);
  const feitos = Metricas.concluidos(dados.livros, p.de, p.ate, est.livro).length;
  const feitosAtual = Metricas.concluidos(dados.livros, c.atual.de, c.atual.ate, est.livro).length;
  const feitosAntes = Metricas.concluidos(dados.livros, c.antes.de, c.antes.ate, est.livro).length;
  const temAntes = antes.sessoes.length > 0, vazio = !t.sessoes.length;

  tela.innerHTML = `<div class="leitura calendario est">
    <button class="voltar" data-l="voltar">${traco('voltar')}Voltar</button>
    ${cabecalho(p)}
    <nav class="est-atalhos" aria-label="Relacionado"><button data-cal>${desenho('calendario')}Calendário</button><button data-aba="retro">${icone('trofeu')}Conquistas</button></nav>
    ${vazio ? `<section class="cartao-ceu est-vazio"><h2>Ainda não há leituras registradas neste período.</h2>
        <button class="dourado" data-l="preparar">Iniciar leitura</button>
        ${dados.livros.length ? '<button class="cal-registrar" data-l="registrar">Registrar manualmente</button>' : ''}
        <button class="l-link" data-e="outro">Escolher outro período</button></section>`
      : resumoPrincipal(c.parcial ? atual : t, antes, c.parcial ? feitosAtual : feitos, feitosAntes, temAntes) + grafico(mapa, p)}
    ${est.tipo === 'semana' && !vazio ? '' : ultimosDias(mapa)}
    ${metas()}
    ${vazio ? '' : evolucao(p, c, atual, antes, feitosAtual, feitosAntes)}
    ${lendoAgora()}
    ${vazio ? '' : ritmo(t) + recentes(t)}
    ${palavrasDoAno(+p.de.slice(0, 4))}
  </div>`;
  est.animar = false;
}

function folhaFiltroCentral() {
  const com = dados.livros.filter(l => l.status === 'lendo' || dados.sessoes.some(s => s.livro === l.id));
  abrirFolha(`<div class="filtros-cal"><h2>Filtros</h2>
    <label>Livro<select id="e-livro"><option value="">Todos os livros</option>${com.map(l => `<option value="${l.id}" ${l.id === est.livro ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}</select></label>
    <button class="botao" data-acao="fechar">Pronto</button></div>`);
}

const redesenharCentral = () => { est.animar = true; est.barra = null; desenhar(); };

document.addEventListener('click', e => {
  if (e.target.closest('[data-est]')) return abrirCentral();
  if (vista !== 'estatisticas') return;
  const periodo = e.target.closest('[data-c="periodo"]');
  if (periodo) {
    est.ref = Metricas.deslocar(est.tipo, periodoAtual().de, +periodo.dataset.v);
    return redesenharCentral();
  }
  const b = e.target.closest('[data-e]');
  if (!b) return;
  const { e: acao, v } = b.dataset;
  if (acao === 'filtros') return folhaFiltroCentral();
  if (acao === 'calendario') return abrirCalendario();
  if (acao === 'dia') { abrirCalendario(); return escolherDia(v); }
  if (acao === 'livro') { vista = null; livroAberto = v; desenhar(); return scrollTo(0, 0); }
  if (acao === 'outro') { scrollTo(0, 0); return tela.querySelector('.est-periodo button:not(:disabled)[data-v="-1"], .est-periodo button').focus(); }
  if (acao === 'tipo') {
    if (v === 'personalizado') { const p = periodoAtual(), hoje = dia24(); Object.assign(est, { de: p.de, ate: p.ate > hoje ? hoje : p.ate }); }
    else if (est.tipo === 'personalizado') est.ref = est.ate;
    est.tipo = v;
    redesenharCentral();
  } else if (acao === 'metrica') { est.metrica = v; est.animar = true; desenhar(); }
  else if (acao === 'barra') { est.barra = est.barra === +v ? null : +v; desenhar(); }
  else if (acao === 'limpar') { est.livro = ''; redesenharCentral(); }
  else if (acao === 'estimativa') { localStorage.setItem(CHAVE_ESTIMATIVA, localStorage.getItem(CHAVE_ESTIMATIVA) === '1' ? '0' : '1'); desenhar(); }
  tela.querySelector(`[data-e="${acao}"]${v === undefined ? '' : `[data-v="${v}"]`}`)?.focus({ preventScroll: true });
});

document.addEventListener('change', e => {
  const t = e.target;
  if (vista !== 'estatisticas') return;
  if (t.id === 'e-livro') { est.livro = t.value; redesenharCentral(); }
  else if ((t.id === 'e-de' || t.id === 'e-ate') && t.value) {
    const campo = t.id === 'e-de' ? 'de' : 'ate';
    est[campo] = t.value;
    // passou de 3 meses: a outra ponta acompanha a que a pessoa acabou de escolher
    if (Math.abs(Metricas.tamanho(est.de, est.ate)) > MAXIMO_DIAS)
      est[campo === 'de' ? 'ate' : 'de'] = Atividade.somarDia(t.value, (campo === 'de' ? 1 : -1) * (MAXIMO_DIAS - 1));
    redesenharCentral();
  }
});
