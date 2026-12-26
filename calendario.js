// Calendário de leitura: o ano em um mapa de estrelas, o mês em grade e os detalhes de cada dia.
// As contas ficam em atividade.js; aqui é só a tela.
const cal = { ano: new Date().getFullYear(), mes: new Date().getMonth(), dia: null, visao: 'ano', metrica: 'tempo', livro: '', sequencias: false, rolagem: null, entrou: false };

const MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const METRICAS = { tempo: 'Tempo', paginas: 'Páginas', sessoes: 'Sessões' };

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
  Object.assign(cal, { ano: hoje.getFullYear(), mes: hoje.getMonth(), dia: null, rolagem: null, entrou: false });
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
  return partes.join(', ');
}

function classesDia(data, d, emSequencia) {
  return ['dia', 'f' + Atividade.nivel(d, cal.metrica), d && 'lido', Atividade.metaBatida(d, dados.meta) && 'meta',
    data === dia(Date.now()) && 'agora', data === cal.dia && 'escolhido', cal.sequencias && emSequencia.has(data) && 'seq'].filter(Boolean).join(' ');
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
  const p = Atividade.periodo(mapa, dias[0].slice(0, 7));
  const terminados = dados.livros.filter(l => l.status === 'lido' && l.terminado && dia(l.terminado).startsWith(dias[0].slice(0, 7)) && (!cal.livro || l.id === cal.livro)).length;
  const noMes = cal.ano === hoje.getFullYear() && cal.mes === hoje.getMonth();
  return `<div class="mes-topo">
      <button data-c="mes" data-v="-1" aria-label="Mês anterior" ${primeiro ? 'disabled' : ''}>‹</button>
      <h3 aria-live="polite">${maiuscula(MESES[cal.mes])} ${cal.ano}</h3>
      <button data-c="mes" data-v="1" aria-label="Próximo mês" ${ultimo ? 'disabled' : ''}>›</button>
    </div>
    ${noMes ? '' : '<button class="l-link mes-atual" data-c="hoje">Voltar para o mês atual</button>'}
    <div class="mes-semana" aria-hidden="true">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div>
    <div class="mes-dias">${'<i></i>'.repeat(vazios)}${dias.map(data => {
      const d = mapa.get(data);
      const marca = !d ? '' : cal.metrica === 'paginas' ? `${d.paginas}p` : cal.metrica === 'sessoes' ? `${d.sessoes.length}×`
        : d.segundos < 3600 ? `${Math.max(1, Math.round(d.segundos / 60))}m` : `${(d.segundos / 3600).toFixed(1).replace('.', ',').replace(',0', '')}h`;
      return `<button class="${classesDia(data, d, emSequencia)}" data-c="dia" data-v="${data}" aria-label="${rotuloDia(data, d)}" aria-pressed="${data === cal.dia}">
        <b>${+data.slice(8)}</b><small>${marca}</small>${Atividade.metaBatida(d, dados.meta) ? '<em aria-hidden="true">✓</em>' : ''}</button>`;
    }).join('')}</div>
    <div class="mes-totais"><div><b>${tempoCurto(p.segundos)}</b>de leitura</div><div><b>${p.paginas.toLocaleString('pt-BR')}</b>páginas</div>
      <div><b>${p.dias}</b>${p.dias === 1 ? 'dia ativo' : 'dias ativos'}</div><div><b>${terminados}</b>${terminados === 1 ? 'concluído' : 'concluídos'}</div></div>`;
}

function legenda() {
  const nomes = Atividade.ESCALAS[cal.metrica].nomes;
  return `<ul class="cal-legenda" aria-label="Legenda">
    <li><i class="dia f0"></i>Sem registro</li>${nomes.map((n, i) => `<li><i class="dia f${i + 1}"></i>${n}</li>`).join('')}
    <li><i class="dia f2 meta"></i>Meta de ${dados.meta} min</li><li><i class="dia f0 agora"></i>Hoje</li></ul>`;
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
    <header><div><h2>${dataLonga(data)}</h2><p class="fraco">${maiuscula(SEMANA[new Date(data + 'T12:00').getDay()])}</p></div>
      <button data-c="fechar-dia" aria-label="Fechar os detalhes">×</button></header>
    ${!d ? `<p class="cal-nada">${futuro ? 'Esse dia ainda não chegou.' : 'Nenhuma leitura registrada neste dia.'}</p>` : `
      <dl class="cal-numeros"><div><dt>Tempo</dt><dd>${tempoCurto(seg)}</dd></div><div><dt>Páginas</dt><dd>${d.paginas}</dd></div><div><dt>Sessões</dt><dd>${d.sessoes.length}</dd></div></dl>
      ${[...grupos].map(([livroId, itens]) => {
        const l = livro(livroId), t = itens.reduce((a, x) => a + x.segundos, 0), p = itens.reduce((a, x) => a + x.paginas, 0);
        return `<details class="cal-livro" data-k="${data}|${livroId}" ${cal.aberto === `${data}|${livroId}` ? 'open' : ''}>
          <summary>${capa(l || {})}<span><b>${esc(l?.titulo || 'Livro removido')}</b><small>${tempoCurto(t)} · ${plural(p, 'página', 'páginas')} · ${plural(itens.length, 'sessão', 'sessões')}</small></span></summary>
          ${itens.map(x => itemSessao(x.s, false) + (Math.round(x.segundos) !== Math.round(x.s.segundos) ? `<p class="fraco cal-parte">Essa leitura passou da meia-noite: ${tempoCurto(x.segundos)} contam neste dia.</p>` : '')).join('')}
        </details>`;
      }).join('')}`}
    ${!futuro && !cal.livro ? `<p class="cal-meta">${seg >= meta ? '✓ Meta atingida: ' : 'Meta: '}<b>${Math.floor(seg / 60)} de ${dados.meta} min</b></p>
      <div class="barra" role="progressbar" aria-valuenow="${Math.min(100, Math.round(seg / meta * 100))}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, seg / meta * 100)}%"></i></div>` : ''}
    ${futuro || !dados.livros.length ? '' : `<button class="botao sec" data-c="registrar" data-v="${data}">+ Adicionar leitura neste dia</button>`}
  </section>`;
}

/* ---------- hoje, ofensiva e hábitos ---------- */
function hojeEOfensiva(geral) {
  const agora = Date.now(), atual = Tempo.sequencia(dados.sessoes, agora), recordeGeral = Tempo.recorde(dados.sessoes);
  const seg = geral.get(dia(agora))?.segundos || 0, meta = dados.meta * 60, p = Math.min(100, Math.round(seg / meta * 100));
  const marco = Atividade.proximoMarco(atual);
  return `<section class="cartao-ceu cal-hoje">
    <div class="linha"><b>Hoje</b><span>${Math.floor(seg / 60)} de ${dados.meta} min · ${p}%</span></div>
    <div class="barra" role="progressbar" aria-label="Meta de hoje" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>
    ${seg >= meta ? '<p class="cal-ok">✓ Meta de hoje atingida</p>' : ''}
    <div class="cal-ofensiva">${icone('chama')}<div><b>${!dados.sessoes.length ? 'Registre sua primeira leitura para começar sua ofensiva.'
      : atual > 1 ? `Você leu por ${atual} dias consecutivos.` : atual === 1 ? 'Sua ofensiva está em 1 dia.' : 'Uma leitura hoje começa uma nova ofensiva.'}</b>
      <small>Recorde: ${plural(recordeGeral, 'dia', 'dias')}${marco && atual ? ` · faltam ${marco - atual} para o marco de ${marco}` : ''}</small></div></div>
    ${marco && atual ? `<div class="barra fina" aria-hidden="true"><i style="width:${atual / marco * 100}%"></i></div>` : ''}
    <label class="cal-marcar"><input type="checkbox" id="c-seq" ${cal.sequencias ? 'checked' : ''}> Contornar no mapa os dias seguidos</label>
    <p class="cal-nota">A meta do calendário é a atual (${dados.meta} min), também nos dias antigos. Qualquer leitura registrada vale para a ofensiva.</p>
  </section>`;
}

function habitos(mapa, r) {
  const frases = [];
  const metas = r.datas.filter(d => Atividade.metaBatida(mapa.get(d), dados.meta)).length;
  const metasNoMes = cal.ano === new Date().getFullYear() ? r.datas.filter(d => d.startsWith(dia(Date.now()).slice(0, 7)) && Atividade.metaBatida(mapa.get(d), dados.meta)).length : 0;
  if (r.dias >= 7 && r.diaFavorito !== null) frases.push(['calendario', `${maiuscula(SEMANA[r.diaFavorito])} é o dia em que você mais lê.`]);
  if (r.dias >= 7 && r.meses.filter(m => m.segundos > 0).length >= 2) frases.push(['lua', `${maiuscula(MESES[r.melhorMes])} foi seu mês com mais tempo de leitura.`]);
  if (r.dias) {
    frases.push(['relogio', `Em um dia com leitura, você lê em média ${tempoCurto(r.segundos / r.dias)}${r.paginas ? ` e ${plural(Math.round(r.paginas / r.dias), 'página', 'páginas')}` : ''}.`]);
    if (metas) frases.push(['trofeu', `Você atingiu sua meta em ${plural(metas, 'dia', 'dias')} de ${cal.ano}${metasNoMes ? `, ${metasNoMes} neste mês` : ''}.`]);
    frases.push(['pagina', `Sua maior sessão durou ${tempoCurto(r.maiorSessao)}.`]);
    frases.push(['chama', `Sua maior sequência em ${cal.ano} foi de ${plural(r.maiorSequencia, 'dia', 'dias')}.`]);
  }
  return `<section class="cartao-ceu cal-habitos"><h2>Seus hábitos de leitura</h2>
    ${frases.map(([i, t]) => `<p>${icone(i)}<span>${t}</span></p>`).join('')}
    ${r.dias < 7 ? `<p class="cal-nota">${r.dias ? `Com pelo menos 7 dias de leitura aparecem seus dias e meses favoritos. Faltam ${7 - r.dias}.` : 'Seus hábitos aparecem aqui conforme você lê.'}</p>` : ''}
  </section>`;
}

/* ---------- a tela ---------- */
function telaCalendario() {
  const geral = mapaDe(''), mapa = mapaDe(cal.livro);
  const r = Atividade.ano(geral, cal.ano), anos = anosComDados(), i = anos.indexOf(cal.ano);
  const emSequencia = new Set(Atividade.sequencias(Atividade.ativos(mapa)).filter(s => s.length > 1).flat());
  const filtrado = cal.livro ? Atividade.ano(mapa, cal.ano) : null;
  const comSessao = dados.livros.filter(l => dados.sessoes.some(s => s.livro === l.id));
  const lista = Atividade.ano(mapa, cal.ano).datas;
  const antes = tela.querySelector('.mapa-rolo');
  if (antes) cal.rolagem = antes.scrollLeft;

  tela.innerHTML = `<div class="leitura calendario">
    <button class="voltar" data-l="voltar">${traco('voltar')}Voltar</button>
    <header class="cal-topo"><h1>Calendário de leitura</h1>
      <div class="cal-ano"><button data-c="ano" data-v="-1" aria-label="Ano anterior" ${i <= 0 ? 'disabled' : ''}>‹</button><b aria-live="polite">${cal.ano}</b>
        <button data-c="ano" data-v="1" aria-label="Próximo ano" ${i >= anos.length - 1 ? 'disabled' : ''}>›</button></div></header>

    ${!dados.sessoes.length ? `<div class="cartao-ceu l-vazio"><h2>Seu calendário de leitura começa aqui.</h2>
      <p>Registre sua primeira sessão para começar a preencher seu ano.</p><button class="dourado" data-l="preparar">Iniciar leitura</button></div>` : ''}

    <section class="cartao-ceu cal-resumo" aria-label="Seu ano de leitura em ${cal.ano}">
      <p class="rotulo">Seu ano de leitura</p>
      <div>${[['calendario', r.dias, r.dias === 1 ? 'dia com leitura' : 'dias com leitura'], ['relogio', r.segundos >= 36000 ? `${Math.floor(r.segundos / 3600)} h` : r.segundos ? tempoCurto(r.segundos) : '0', 'de leitura'],
        ['pagina', r.paginas.toLocaleString('pt-BR'), 'páginas'], ['livro', lidosNoAno(cal.ano).length, 'livros concluídos'], ['chama', r.maiorSequencia, 'maior ofensiva']]
        .map(([ic, v, n]) => `<p>${icone(ic)}<b>${v}</b><span>${n}</span></p>`).join('')}</div>
      ${!r.dias && dados.sessoes.length ? `<p class="cal-nota">Nenhuma leitura registrada em ${cal.ano}.</p>` : ''}
    </section>

    <div class="cal-colunas">
      <section class="cartao-ceu cal-mapa ${cal.entrou ? '' : 'entrando'}">
        <div class="cal-abas" role="group" aria-label="Ver por">${['ano', 'mes'].map(v => `<button data-c="visao" data-v="${v}" aria-pressed="${cal.visao === v}">${v === 'ano' ? 'Ano' : 'Mês'}</button>`).join('')}</div>
        <div class="cal-filtros">
          <label>Mostrar<select id="c-metrica">${Object.entries(METRICAS).map(([k, n]) => `<option value="${k}" ${k === cal.metrica ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label>Livro<select id="c-livro"><option value="">Todos os livros</option>${comSessao.map(l => `<option value="${l.id}" ${l.id === cal.livro ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}</select></label>
        </div>
        ${filtrado ? `<p class="cal-filtrado">Só <b>${esc(livro(cal.livro)?.titulo || '')}</b> em ${cal.ano}: ${plural(filtrado.dias, 'dia', 'dias')} · ${tempoCurto(filtrado.segundos)} · ${plural(filtrado.paginas, 'página', 'páginas')}</p>` : ''}
        ${cal.visao === 'ano' ? mapaAnual(mapa, emSequencia) : mapaMensal(mapa, emSequencia)}
        ${legenda()}
        ${lista.length ? `<details class="cal-texto" ${cal.lista ? 'open' : ''}><summary>Ver os dias de ${cal.ano} em lista</summary>
          <ul>${[...lista].reverse().map(data => `<li><button data-c="dia" data-v="${data}">${dataLonga(data)}<span>${tempoCurto(mapa.get(data).segundos)} · ${mapa.get(data).paginas} pág.</span></button></li>`).join('')}</ul></details>` : ''}
      </section>
      <div class="cal-lado">${detalheDia(mapa)}${hojeEOfensiva(geral)}${habitos(geral, r)}</div>
    </div>
  </div>`;
  cal.entrou = true;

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
  if (acao === 'visao') cal.visao = v;
  if (acao === 'ano') {
    const anos = anosComDados();
    cal.ano = anos[anos.indexOf(cal.ano) + +v] ?? cal.ano;
    Object.assign(cal, { dia: null, rolagem: null });
    tela.querySelector('.mapa-rolo')?.remove(); // o outro ano começa do começo
  }
  if (acao === 'mes') { Object.assign(cal, Atividade.outroMes(cal.ano, cal.mes, +v), { dia: null, rolagem: null }); }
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
