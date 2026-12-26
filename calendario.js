// Calendário de leitura: o ano em um mapa de estrelas, o mês em grade e os detalhes de cada dia.
// As contas ficam em atividade.js; aqui é só a tela.
const cal = { ano: new Date().getFullYear(), mes: new Date().getMonth(), dia: null, visao: 'mes', metrica: 'tempo', livro: '', sequencias: false, rolagem: null, entrou: false };

const MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const METRICAS = { tempo: 'Tempo', paginas: 'Páginas', sessoes: 'Sessões' };
const ICONES = {
  calendario: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  ajustes: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  antes: 'M14.500 6l-6 6 6 6', depois: 'M9.500 6l6 6-6 6', fechar: 'M7 7l10 10M17 7L7 17',
};
const desenho = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONES[n]}"/></svg>`;
const ESTRELINHA = '<svg class="estrela" viewBox="0 0 12 12" aria-hidden="true"><path d="M6 0l1.500 4.500L12 6 7.500 7.500 6 12 4.500 7.500 0 6l4.500-1.500z"/></svg>';

const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
const plural = (n, um, muitos) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : muitos}`;
const tempoCurto = s => s < 60 ? (s > 0 ? 'menos de 1 min' : '0 min') : s < 3600 ? `${Math.round(s / 60)} min`
  : `${Math.floor(s / 3600)} h${Math.floor(s % 3600 / 60) ? ` ${Math.floor(s % 3600 / 60)} min` : ''}`;
const dataLonga = data => new Date(data + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });

// Agrupar as sessões só de novo quando os dados mudarem.
const memoria = new Map();
function mapaDe(livroId) {
  const chave = `${dados.atualizado}|${dados.sessoes.length}|${livroId}`;
  if (!memoria.has(chave)) {
    if (memoria.size > 8) memoria.clear();
    memoria.set(chave, Atividade.indice(dados.sessoes, livroId));
  }
  return memoria.get(chave);
}

const anosComDados = () => [...new Set([new Date().getFullYear(), ...[...mapaDe('').keys()].map(d => +d.slice(0, 4))])].sort((a, b) => a - b);

function abrirCalendario() {
  const hoje = new Date();
  Object.assign(cal, { ano: hoje.getFullYear(), mes: hoje.getMonth(), dia: dia(hoje), visao: 'mes', rolagem: null, entrou: false, giro: '' });
  vista = 'calendario'; livroAberto = null;
  desenhar(); scrollTo(0, 0);
}

/* O que um leitor de tela ouve em cada dia. */
function rotuloDia(data, d) {
  const partes = [dataLonga(data)];
  if (!d) partes.push('sem leitura');
  else {
    partes.push(`${tempoCurto(d.segundos)} de leitura`, plural(d.paginas, 'página', 'páginas'), plural(d.sessoes.length, 'sessão', 'sessões'));
    if (Atividade.metaBatida(d, dados.meta)) partes.push('meta atingida');
  }
  if (data === dia(Date.now())) partes.push('hoje');
  if (dados.protecoes?.includes(data)) partes.push('dia protegido');
  return partes.join(', ');
}

function classesDia(data, d, emSequencia) {
  return ['dia', 'f' + Atividade.nivel(d, cal.metrica), d && 'lido', Atividade.metaBatida(d, dados.meta) && 'meta',
    data === dia(Date.now()) && 'agora', data === cal.dia && 'escolhido', dados.protecoes?.includes(data) && 'protegido', cal.sequencias && emSequencia.has(data) && 'seq'].filter(Boolean).join(' ');
}

/* ---------- mapa do ano ---------- */
function mapaAnual(mapa, emSequencia) {
  const dias = Atividade.diasDoAno(cal.ano), vazios = new Date(cal.ano, 0, 1).getDay();
  const semanas = Math.ceil((vazios + dias.length) / 7);
  const hoje = dia(Date.now());
  const foco = cal.dia?.startsWith(cal.ano + '-') ? cal.dia : hoje.startsWith(cal.ano + '-') ? hoje : dias[0];
  const nomes = MESES.map((m, i) => `<span style="grid-column:${Math.floor((vazios + dias.indexOf(Atividade.diasDoMes(cal.ano, i)[0])) / 7) + 1}">${m.slice(0, 3)}</span>`).join('');
  return `<div class="mapa">
    <div class="mapa-semana" aria-hidden="true"><span>seg</span><span>qua</span><span>sex</span></div>
    <div class="mapa-rolo" tabindex="-1">
      <div class="mapa-meses" style="--semanas:${semanas}" aria-hidden="true">${nomes}</div>
      <div class="mapa-dias" style="--semanas:${semanas}" role="group" aria-label="Dias de ${cal.ano}. Use as setas para andar entre eles.">
        ${'<i></i>'.repeat(vazios)}${dias.map(data => {
          const d = mapa.get(data);
          return `<button class="${classesDia(data, d, emSequencia)}" data-c="dia" data-v="${data}" tabindex="${data === foco ? 0 : -1}" aria-label="${rotuloDia(data, d)}" aria-pressed="${data === cal.dia}" title="${new Date(data + 'T12:00').toLocaleDateString('pt-BR')}${d ? ' · ' + tempoCurto(d.segundos) : ''}"></button>`;
        }).join('')}
      </div>
    </div>
  </div>
  <div class="mapa-rodape"><span>Deslize para ver os outros meses →</span>${cal.ano === new Date().getFullYear() ? '<button data-c="semana">Ir para esta semana</button>' : ''}</div>`;
}

/* ---------- grade do mês ---------- */
function mapaMensal(mapa, emSequencia) {
  const dias = Atividade.diasDoMes(cal.ano, cal.mes), vazios = new Date(cal.ano, cal.mes, 1).getDay();
  const anos = anosComDados(), hoje = new Date();
  const primeiro = cal.ano === anos[0] && cal.mes === 0, ultimo = cal.ano === anos.at(-1) && (cal.mes === 11 || (cal.ano === hoje.getFullYear() && cal.mes >= hoje.getMonth()));
  const noMes = cal.ano === hoje.getFullYear() && cal.mes === hoje.getMonth();
  return `${navegador('mes', `${maiuscula(MESES[cal.mes])} ${cal.ano}`, primeiro, ultimo, ['Mês anterior', 'Próximo mês'])}
    ${noMes ? '' : '<div class="volta-hoje"><button data-c="hoje">Hoje</button></div>'}
    <div class="mes-semana" aria-hidden="true">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(x => `<span>${x}</span>`).join('')}</div>
    <div class="mes-dias ${cal.giro}">${'<i></i>'.repeat(vazios)}${dias.map(data => {
      const d = mapa.get(data);
      return `<button class="${classesDia(data, d, emSequencia)}" data-c="dia" data-v="${data}" aria-label="${rotuloDia(data, d)}" aria-pressed="${data === cal.dia}">
        <span><b>${+data.slice(8)}</b>${!d ? '' : Atividade.metaBatida(d, dados.meta) ? ESTRELINHA : '<i class="ponto"></i>'}</span></button>`;
    }).join('')}</div>`;
}

/* ‹ título › — o mesmo para o mês e para o ano */
const navegador = (acao, titulo, primeiro, ultimo, nomes) => `<div class="cal-nav">
  <button data-c="${acao}" data-v="-1" aria-label="${nomes[0]}" ${primeiro ? 'disabled' : ''}>${desenho('antes')}</button>
  <h2 aria-live="polite">${titulo}</h2>
  <button data-c="${acao}" data-v="1" aria-label="${nomes[1]}" ${ultimo ? 'disabled' : ''}>${desenho('depois')}</button></div>`;

function legenda() {
  const nomes = Atividade.ESCALAS[cal.metrica].nomes;
  return `<ul class="cal-legenda" aria-label="Legenda">
      <li><i class="l-vazia"></i>Sem leitura</li><li><i class="l-cheia"></i>Com leitura</li><li><i class="l-hoje"></i>Hoje</li></ul>
    <details class="cal-cores" ${cal.cores ? 'open' : ''}><summary>Entender cores</summary>
      <div class="escala" aria-hidden="true">Menos ${[1, 2, 3, 4].map(n => `<i class="f${n}"></i>`).join('')} Mais</div>
      <p>Do mais fraco ao mais forte: ${nomes.join(' · ')}.</p>
      <p>${ESTRELINHA} no mês (ou o ponto escuro no ano) marca a meta atual de ${dados.meta} min, também nos dias antigos.</p>
    </details>`;
}

/* ---------- filtros ---------- */
const filtrosAtivos = () => (cal.livro ? 1 : 0) + (cal.metrica !== 'tempo' ? 1 : 0) + (cal.sequencias ? 1 : 0);
function folhaFiltros() {
  const comSessao = dados.livros.filter(l => dados.sessoes.some(s => s.livro === l.id));
  abrirFolha(`<div class="filtros-cal"><h2>Filtros</h2>
    <label>Livro<select id="c-livro"><option value="">Todos os livros</option>${comSessao.map(l => `<option value="${l.id}" ${l.id === cal.livro ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}</select></label>
    <label>Intensidade das cores por<select id="c-metrica">${Object.entries(METRICAS).map(([k, n]) => `<option value="${k}" ${k === cal.metrica ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="marcar"><input type="checkbox" id="c-seq" ${cal.sequencias ? 'checked' : ''}> Destacar dias seguidos</label>
    <button class="botao" data-acao="fechar">Pronto</button>
    <button class="botao sec" data-c="limpar">Limpar filtros</button></div>`);
}

/* ---------- detalhes do dia ---------- */
function detalheDia(mapa) {
  if (!cal.dia) return '<p class="cal-dica">Toque em um dia para ver o que você leu.</p>';
  const data = cal.dia, d = mapa.get(data), futuro = data > dia(Date.now());
  const grupos = new Map();
  for (const x of d?.sessoes || []) {
    if (!grupos.has(x.s.livro)) grupos.set(x.s.livro, []);
    grupos.get(x.s.livro).push(x);
  }
  const meta = dados.meta * 60, seg = d?.segundos || 0;
  return `<section class="cartao-ceu cal-detalhe" tabindex="-1" aria-label="Leitura de ${dataLonga(data)}">
    <header><div><h2>${ESTRELINHA}${new Date(data + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}</h2>
      <p>${maiuscula(SEMANA[new Date(data + 'T12:00').getDay()])}${data.startsWith(new Date().getFullYear() + '-') ? '' : ' · ' + data.slice(0, 4)}</p></div>
      <button data-c="fechar-dia" aria-label="Fechar os detalhes">${desenho('fechar')}</button></header>
    ${!d ? `<p class="cal-nada">${futuro ? 'Esse dia ainda não chegou.' : 'Nenhuma leitura registrada neste dia.'}</p>` : `
      <dl class="cal-numeros"><div><dt>Tempo de leitura</dt><dd>${tempoCurto(seg)}</dd></div><div><dt>Páginas lidas</dt><dd>${d.paginas}</dd></div></dl>
      ${!cal.livro && seg >= meta ? '<p class="cal-ok">✓ Meta do dia atingida</p>' : ''}
      ${[...grupos].map(([livroId, itens]) => {
        const l = livro(livroId), t = itens.reduce((a, x) => a + x.segundos, 0), p = itens.reduce((a, x) => a + x.paginas, 0);
        return `<details class="cal-livro" data-k="${data}|${livroId}" ${cal.aberto === `${data}|${livroId}` ? 'open' : ''}>
          <summary>${capa(l || {})}<span><b>${esc(l?.titulo || 'Livro removido')}</b><small>${tempoCurto(t)} · ${plural(p, 'página', 'páginas')}</small><em>${plural(itens.length, 'sessão', 'sessões')}</em></span></summary>
          ${itens.map(x => itemSessao(x.s, false) + (Math.round(x.segundos) !== Math.round(x.s.segundos) ? `<p class="cal-parte">Essa leitura passou da meia-noite: ${tempoCurto(x.segundos)} contam neste dia.</p>` : '')).join('')}
        </details>`;
      }).join('')}`}
    ${futuro || !dados.livros.length ? '' : `<button class="cal-registrar" data-c="registrar" data-v="${data}">+ Registrar leitura neste dia</button>`}
  </section>`;
}

/* ---------- situação de agora: meta de hoje e ofensiva ---------- */
function agoraMesmo(geral) {
  if (!dados.sessoes.length) return `<div class="cal-agora vazio"><p>Seu calendário está esperando pela primeira leitura.</p><button data-l="preparar">Iniciar leitura</button></div>`;
  const agora = Date.now(), o = Jornada.ofensiva(dados.sessoes, dados.protecoes, agora), atual = o.atual;
  const seg = geral.get(dia(agora))?.segundos || 0, p = Math.min(100, Math.round(seg / (dados.meta * 60) * 100));
  const marco = o.proximo;
  return `<div class="cal-agora">${icone('chama')}
    <div><b>${atual ? `${plural(atual, 'dia seguido', 'dias seguidos')}` : 'Uma leitura hoje começa uma ofensiva'}</b>
      <small>Hoje: ${Math.floor(seg / 60)} de ${dados.meta} min${p >= 100 ? ' · meta atingida' : marco && atual ? ` · faltam ${marco - atual} para ${marco} dias` : ''}</small>
      <div class="barra" role="progressbar" aria-label="Meta de hoje" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div></div></div>`;
}

/* ---------- a tela ---------- */
function telaCalendario() {
  const geral = mapaDe(''), mapa = mapaDe(cal.livro);
  const anos = anosComDados(), i = anos.indexOf(cal.ano);
  const emSequencia = new Set(Atividade.sequencias(Atividade.ativos(mapa)).filter(s => s.length > 1).flat());
  const lista = Atividade.ano(mapa, cal.ano).datas;
  const antes = tela.querySelector('.mapa-rolo');
  if (antes) cal.rolagem = antes.scrollLeft;

  const ativos = filtrosAtivos();
  tela.innerHTML = `<div class="leitura calendario">
    <button class="voltar" data-l="voltar">${traco('voltar')}Voltar</button>
    <header class="cal-topo"><div class="selo-cal">${desenho('calendario')}${ESTRELINHA}</div>
      <div><h1>Calendário de leitura</h1><p>Acompanhe seus dias de leitura.</p></div></header>
    ${agoraMesmo(geral)}

    <div class="cal-colunas">
      <section class="cartao-ceu cal-mapa ${cal.entrou ? '' : 'entrando'}">
        <div class="cal-barra">
          <div class="cal-abas" role="group" aria-label="Ver por">${['mes', 'ano'].map(v => `<button data-c="visao" data-v="${v}" aria-pressed="${cal.visao === v}">${v === 'ano' ? 'Ano' : 'Mês'}</button>`).join('')}</div>
          <button class="cal-filtrar" data-c="filtros" aria-label="Filtros${ativos ? `, ${ativos} ativo${ativos > 1 ? 's' : ''}` : ''}">${desenho('ajustes')}Filtros${ativos ? '<i></i>' : ''}</button>
        </div>
        ${cal.livro ? `<button class="cal-filtrado" data-c="limpar" aria-label="Tirar o filtro de livro">Só ${esc(livro(cal.livro)?.titulo || 'este livro')} ×</button>` : ''}
        ${cal.visao === 'ano' ? navegador('ano', cal.ano, i <= 0, i >= anos.length - 1, ['Ano anterior', 'Próximo ano']) + mapaAnual(mapa, emSequencia) : mapaMensal(mapa, emSequencia)}
        ${legenda()}
        ${cal.visao === 'ano' && lista.length ? `<details class="cal-texto" ${cal.lista ? 'open' : ''}><summary>Ver os dias de ${cal.ano} em lista</summary>
          <ul>${[...lista].reverse().map(data => `<li><button data-c="dia" data-v="${data}">${dataLonga(data)}<span>${tempoCurto(mapa.get(data).segundos)} · ${mapa.get(data).paginas} pág.</span></button></li>`).join('')}</ul></details>` : ''}
      </section>
      <div class="cal-lado">${detalheDia(mapa)}</div>
    </div>
  </div>`;
  cal.entrou = true;
  cal.giro = '';

  // no celular o ano não cabe inteiro: abre na semana de hoje, ou volta para onde estava
  const rolo = tela.querySelector('.mapa-rolo');
  if (rolo) {
    if (cal.rolagem === null) irParaSemana(false);
    else rolo.scrollLeft = cal.rolagem;
  }
}

function irParaSemana(suave) {
  const rolo = tela.querySelector('.mapa-rolo'), alvo = rolo?.querySelector('.agora');
  if (!alvo) return;
  const x = rolo.scrollLeft + alvo.getBoundingClientRect().left - rolo.getBoundingClientRect().left - rolo.clientWidth + 90;
  rolo.scrollTo({ left: x, behavior: suave && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' });
}

function escolherDia(data) {
  cal.dia = data;
  cal.ano = +data.slice(0, 4);
  cal.mes = +data.slice(5, 7) - 1;
  desenhar();
  const painel = tela.querySelector('.cal-detalhe');
  painel.focus({ preventScroll: true });
  painel.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

function fecharDia() {
  const antes = cal.dia;
  cal.dia = null;
  desenhar();
  tela.querySelector(`.mapa-dias [data-v="${antes}"], .mes-dias [data-v="${antes}"]`)?.focus({ preventScroll: false });
}

document.addEventListener('click', e => {
  if (e.target.closest('[data-cal]')) return abrirCalendario();
  const b = e.target.closest('[data-c]');
  if (!b) return;
  const { c: acao, v } = b.dataset;
  if (acao === 'dia') return escolherDia(v);
  if (acao === 'fechar-dia') return fecharDia();
  if (acao === 'registrar') return folhaRegistro(cal.livro, null, v);
  if (acao === 'semana') return irParaSemana(true);
  if (acao === 'filtros') return folhaFiltros();
  if (acao === 'limpar') {
    Object.assign(cal, { livro: '', metrica: 'tempo', sequencias: false });
    if (folha.open) folha.close();
    return desenhar();
  }
  if (acao === 'visao') cal.visao = v;
  if (acao === 'ano') {
    const anos = anosComDados();
    cal.ano = anos[anos.indexOf(cal.ano) + +v] ?? cal.ano;
    Object.assign(cal, { dia: null, rolagem: null });
    tela.querySelector('.mapa-rolo')?.remove(); // o outro ano começa do começo
  }
  if (acao === 'mes') { Object.assign(cal, Atividade.outroMes(cal.ano, cal.mes, +v), { dia: null, rolagem: null, giro: +v > 0 ? 'vai' : 'volta' }); }
  if (acao === 'hoje') Object.assign(cal, { ano: new Date().getFullYear(), mes: new Date().getMonth(), dia: null });
  desenhar();
  tela.querySelector(`[data-c="${acao}"][data-v="${v}"]:not(:disabled)`)?.focus({ preventScroll: true });
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'c-metrica') cal.metrica = t.value;
  else if (t.id === 'c-livro') cal.livro = t.value;
  else if (t.id === 'c-seq') cal.sequencias = t.checked;
  else return;
  desenhar();
});

// lembra o que ficou aberto quando a tela é redesenhada
document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches?.('.cal-livro')) cal.aberto = d.open ? d.dataset.k : null;
  if (d.matches?.('.cal-texto')) cal.lista = d.open;
  if (d.matches?.('.cal-cores')) cal.cores = d.open;
}, true);

document.addEventListener('keydown', e => {
  if (vista !== 'calendario' || folha.open) return;
  if (e.key === 'Escape' && cal.dia) return fecharDia();
  const b = e.target.closest?.('.mapa-dias button');
  const passo = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 }[e.key];
  if (!b || !passo) return;
  e.preventDefault();
  const alvo = tela.querySelector(`.mapa-dias [data-v="${Atividade.somarDia(b.dataset.v, passo)}"]`);
  if (!alvo) return;
  b.tabIndex = -1; alvo.tabIndex = 0; alvo.focus();
});
