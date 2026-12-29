// A aba Conquistas, as medalhas desenhadas e a cena de quando uma é revelada.
const jor = { filtro: 'todas', abertas: false, antes: null, espera: 0 };

/* ---------- arte das medalhas: tudo desenhado aqui, num quadro de 48 x 48 ---------- */
const estrela = (x, y, r) => `<path d="M${x} ${y - r}Q${x + r * .18} ${y - r * .18} ${x + r} ${y}Q${x + r * .18} ${y + r * .18} ${x} ${y + r}Q${x - r * .18} ${y + r * .18} ${x - r} ${y}Q${x - r * .18} ${y - r * .18} ${x} ${y - r}Z" class="cheio"/>`;
const ponto = (x, y, r = 1.6) => `<circle cx="${x}" cy="${y}" r="${r}" class="cheio"/>`;
const tracado = d => `<path d="${d}"/>`;
const livroAbertoArte = tracado('M6 31c6-3 12-3 18 2 6-5 12-5 18-2v9c-6-3-12-3-18 2-6-5-12-5-18-2zM24 33v9');
const SIMBOLOS = {
  estrelaLivro: 'book-open',
  pagina: 'file-text',
  livro: 'book',
  chama: 'flame',
  orbita: 'planet',
  cometa: 'shooting-star',
  planeta: 'planet',
  bussola: 'compass',
  constelacao: 'sparkle',
  horizonte: 'sun-horizon',
  coroa: 'crown',
  lampejo: 'lightning',
  ampulheta: 'hourglass',
  nebulosa: 'drop-half',
  radiante: 'sun',
  caminho: 'path',
  monte: 'mountains',
  pilha: 'books',
  universo: 'infinity',
  aspas: 'quotes',
  pena: 'feather',
  pensamento: 'brain',
  lua: 'moon',
  sol: 'sun',
  relogio: 'clock',
  mapa: 'map-trifold',
  ciclo: 'arrows-clockwise',
};
const METAIS = {
  bronze: ['#f0c29a', '#b9703f', '#6d3b1f', '#101a3a', '#ffd9b8'],
  prata: ['#f6fbff', '#a9bdd4', '#5d7391', '#122449', '#dbeeff'],
  ouro: ['#fff2c2', '#e8b440', '#8a5a0c', '#0b0b12', '#ffe39a'],
  cosmica: ['#fff0bd', '#b48cff', '#5b3fa8', '#140b33', '#ffe7a8'],
};

let serie = 0;
function medalhaArte(c, obtida, oculta) {
  const [claro, meio, escuro, fundo, traco] = METAIS[c.medalha], g = 'md' + ++serie;
  const forma = c.medalha === 'ouro' || c.medalha === 'cosmica'
    ? r => `M50 ${50 - r}L${50 + r * .866} ${50 - r / 2}V${50 + r / 2}L50 ${50 + r}L${50 - r * .866} ${50 + r / 2}V${50 - r / 2}Z`
    : r => `M50 ${50 - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}Z`;
  return `<svg class="medalha-arte ${c.medalha} ${obtida ? 'obtida' : 'apagada'}" viewBox="0 0 100 100" aria-hidden="true">
    <defs><linearGradient id="${g}a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${claro}"/><stop offset=".45" stop-color="${meio}"/><stop offset=".72" stop-color="${escuro}"/><stop offset="1" stop-color="${claro}"/></linearGradient>
      <radialGradient id="${g}f" cx=".35" cy=".3"><stop stop-color="${c.medalha === 'cosmica' ? '#35206e' : '#22345f'}"/><stop offset="1" stop-color="${fundo}"/></radialGradient></defs>
    <path d="${forma(48)}" fill="url(#${g}a)"/><path d="${forma(42)}" fill="url(#${g}f)"/>
    <path d="${forma(37)}" fill="none" stroke="${meio}" stroke-opacity=".55" stroke-width=".8" stroke-dasharray="1.5 3"/>
    ${c.medalha === 'cosmica' ? [[30, 28], [72, 33], [27, 66], [70, 70], [50, 19]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="#fff0bd"/>`).join('') : ''}
    ${oculta ? `<text x="50" y="63" text-anchor="middle" class="interrogacao" fill="${traco}">?</text>`
      : `<svg x="23" y="23" width="54" height="54" viewBox="0 0 256 256" class="simbolo ph" style="color:${traco}">${PH[SIMBOLOS[c.simbolo]][0]}</svg>`}
    ${obtida ? '' : '<g class="trava"><circle cx="79" cy="80" r="13" fill="#0a1124" stroke="#8b95b5"/><path d="M75 80v-3a4 4 0 0 1 8 0v3M73.500 80h11v7h-11z" fill="none" stroke="#c6cde0" stroke-width="1.6"/></g>'}
  </svg>`;
}

/* ---------- números ---------- */
const numeros = () => Jornada.medidas(dados, Date.now());
const ofensivaAgora = () => Jornada.ofensiva(dados.sessoes, dados.protecoes, Date.now());
const minutosLidos = () => Math.floor(somaSeg(dados.sessoes) / 60);
const dataDaMedalha = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const diaDaMarca = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');

function andamento(c, m) {
  const tem = Math.min(m[c.medida], c.alvo);
  const p = Math.min(100, Math.floor(tem / c.alvo * 100));
  const fmt = c.medida === 'horas' ? `${tempo(Math.min(m.segundos, c.alvo * 3600))} de ${c.alvo} h`
    : c.medida === 'maiorSessao' ? `${tem} de ${c.alvo} min`
    : `${tem.toLocaleString('pt-BR')} de ${c.alvo.toLocaleString('pt-BR')}`;
  return { p, fmt };
}
const barraProgresso = (p, rotulo) => `<div class="barra" role="progressbar" aria-label="${rotulo}" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%"></i></div>`;

/* ---------- nível ---------- */
function cartaoNivel() {
  const n = Jornada.nivel(minutosLidos());
  return `<section class="cartao-ceu nivel-leitor j-nivel">
    <p class="rotulo">${Ph('sparkle')} Nível de leitor</p>
    <div class="aro">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs><linearGradient id="ouro" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0bd"/><stop offset=".5" stop-color="#ffbe0b"/><stop offset="1" stop-color="#b7791f"/></linearGradient></defs>
        <circle class="trilho" cx="60" cy="60" r="52"/>
        <circle class="arco" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - n.parte}" ${n.parte ? '' : 'visibility="hidden"'}/>
      </svg>
      <div><small>nível</small><b>${n.numero}</b></div>
    </div>
    <h2>${n.nome}</h2>
    <p class="falta">${n.prox ? `Faltam <strong>${tempo((n.prox.minutos - n.minutos) * 60)}</strong> para <strong>${n.prox.nome}</strong>` : 'Você chegou ao nível mais alto.'}</p>
    <small class="fraco">${tempo(n.minutos * 60)} de leitura acumulados</small>
    <ol class="trilha" aria-label="Nível ${n.numero} de ${Jornada.NIVEIS.length}">${Jornada.NIVEIS.map(([, nome], i) => `<li class="${i <= n.i ? 'feito' : ''}" title="${nome}"></li>`).join('')}</ol>
  </section>`;
}

/* ---------- ofensiva ---------- */
const FRASES = {
  nova: 'Sua ofensiva começa com a primeira leitura.',
  feito: Ph('check') + ' Hoje já conta para sua ofensiva.',
  aberta: 'Sua sequência continua disponível hoje.',
  recomeco: 'Que bom ter você de volta. Sua próxima leitura pode começar agora.',
};
function cartaoOfensiva() {
  const o = ofensivaAgora(), hoje = dia(Date.now());
  const lidos = Tempo.dias(dados.sessoes), guardados = new Set(dados.protecoes || []);
  const semana = [6, 5, 4, 3, 2, 1, 0].map(n => Atividade.somarDia(hoje, -n));
  const anterior = o.proximo ? [0, ...Jornada.MARCOS].filter(m => m <= o.atual).pop() : 0;
  const marco = o.proximo && Jornada.CONQUISTAS.find(c => c.medida === 'recorde' && c.alvo === o.proximo);
  const prot = dados.usarProtecao ? Jornada.podeProteger(dados.sessoes, dados.protecoes, Date.now()) : null;
  const r = o.recorde;
  return `<section class="cartao-ceu j-ofensiva ${o.estado}">
    <p class="rotulo">${icone('chama')} Ofensiva de leitura</p>
    <div class="j-dois"><div><b>${o.atual}</b><small>${o.atual === 1 ? 'dia' : 'dias'} · atual</small></div>
      <div><b>${r.dias}</b><small>${r.dias === 1 ? 'dia' : 'dias'} · recorde</small>${r.dias > 1 ? `<small class="fraco">${diaDaMarca(r.de)} a ${diaDaMarca(r.ate)}</small>` : ''}</div></div>
    <p class="j-frase">${FRASES[o.estado]}</p>
    <ol class="j-semana">${semana.map(d => {
      const tipo = lidos.has(d) ? 'lido' : guardados.has(d) ? 'protegido' : 'vazio';
      return `<li><button class="${tipo} ${d === hoje ? 'hoje' : ''}" data-j="dia" data-v="${d}" aria-label="${diaDaMarca(d)}: ${{ lido: 'dia lido', protegido: 'dia protegido', vazio: 'sem leitura' }[tipo]}${d === hoje ? ', hoje' : ''}">
        <small>${'DSTQQSS'[new Date(d + 'T12:00').getDay()]}</small><i>${tipo === 'lido' ? Ph('star', 'ph-nota') : tipo === 'protegido' ? Ph('shield-check') : ''}</i></button></li>`;
    }).join('')}</ol>
    ${o.proximo ? `<div class="j-marco"><span>Próximo marco · <b>${o.proximo} dias</b></span><small>${marco.nome}</small></div>
      ${barraProgresso(Math.round((o.atual - anterior) / (o.proximo - anterior) * 100), 'Próximo marco da ofensiva')}
      <small class="fraco">Faltam ${o.proximo - o.atual} ${o.proximo - o.atual === 1 ? 'dia' : 'dias'}.</small>`
      : '<p class="fraco">Você completou todos os marcos. A contagem segue em frente.</p>'}
    ${o.estado !== 'feito' ? '<button class="botao sec" data-l="preparar">Iniciar leitura</button>' : ''}
    ${prot?.pode ? `<button class="limpar" data-j="proteger">${Ph('shield-check')} Proteger ontem (${prot.restam} de ${Jornada.PROTECOES_POR_MES} neste mês)</button>` : ''}
  </section>`;
}

/* ---------- metas ---------- */
function cartaoMetas() {
  return `<section class="cartao-ceu j-metas">
    <div class="j-topo"><p class="rotulo">${Ph('target')} Suas metas</p><button class="limpar" data-aba="ajustes">Editar</button></div>
    ${Jornada.metas(dados, Date.now()).map(m => {
      const p = Math.min(100, Math.floor(m.atual / m.alvo * 100)), feita = m.atual >= m.alvo;
      return `<div class="j-meta ${feita ? 'feita' : ''}"><div><span>${m.nome}</span><b>${m.atual.toLocaleString('pt-BR')} / ${m.alvo.toLocaleString('pt-BR')} ${m.unidade}</b></div>
        ${barraProgresso(p, `${m.nome}: ${m.atual} de ${m.alvo} ${m.unidade}`)}
        <small>${feita ? Ph('check') + ' Meta concluída' : p + '%'}${m.id === 'metaLivros' ? ' · releituras também contam' : ''}</small></div>`;
    }).join('')}
  </section>`;
}

/* ---------- coleção ---------- */
function itemMedalha(c, m) {
  const ganha = dados.conquistas?.[c.id], oculta = c.secreta && !ganha, a = andamento(c, m);
  const estado = ganha ? 'Obtida' : oculta ? 'Secreta' : a.p ? a.p + '%' : 'Bloqueada';
  return `<button class="j-medalha ${ganha ? 'ganha' : ''}" data-j="medalha" data-v="${c.id}" aria-label="${oculta ? 'Conquista secreta' : c.nome}: ${ganha ? 'obtida' : a.p && !oculta ? a.p + ' por cento' : 'bloqueada'}">
    ${medalhaArte(c, !!ganha, oculta)}<b>${oculta ? 'Secreta' : c.nome}</b><small>${estado}</small></button>`;
}

function colecaoMedalhas() {
  const m = numeros(), ganhas = dados.conquistas || {}, todas = Jornada.CONQUISTAS;
  const parte = c => m[c.medida] / c.alvo;
  const n = todas.filter(c => ganhas[c.id]).length;
  const perto = todas.filter(c => !c.secreta && !ganhas[c.id] && parte(c) > 0).sort((a, b) => parte(b) - parte(a));
  const grade = lista => `<div class="j-grade">${lista.map(c => itemMedalha(c, m)).join('')}</div>`;
  let corpo;
  if (jor.filtro === 'todas') {
    corpo = Object.entries(Jornada.CATEGORIAS_MEDALHA).map(([cat, nome]) => {
      let itens = todas.filter(c => c.categoria === cat);
      // recolhida: o que já é seu e só o próximo passo de cada categoria
      if (!jor.abertas) {
        const prox = itens.filter(c => !ganhas[c.id]).slice(0, cat === 'secretas' ? 3 : 1);
        itens = itens.filter(c => ganhas[c.id] || prox.includes(c));
      }
      return `<h3 class="grupo">${nome}</h3>${grade(itens)}`;
    }).join('') + `<button class="botao sec" data-j="abrir-todas" aria-expanded="${jor.abertas}">${jor.abertas ? 'Mostrar menos' : `Ver todas as ${todas.length} medalhas`}</button>`;
  } else {
    const lista = jor.filtro === 'obtidas' ? todas.filter(c => ganhas[c.id]).sort((a, b) => (ganhas[b.id].em || 0) - (ganhas[a.id].em || 0))
      : jor.filtro === 'andamento' ? perto : todas.filter(c => !ganhas[c.id] && (c.secreta || !parte(c)));
    corpo = lista.length ? grade(lista) : `<p class="fraco centro">${jor.filtro === 'obtidas' ? 'Sua primeira medalha está a uma leitura de distância.' : 'Nada por aqui agora.'}</p>`;
  }
  return `<section class="j-colecao">
    <div class="colecao-topo"><h2>${Ph('sparkle')} Coleção de conquistas</h2><span>${n} de ${todas.length}</span></div>
    <div class="chips" role="group" aria-label="Filtrar medalhas">${[['todas', 'Todas'], ['obtidas', 'Obtidas'], ['andamento', 'Em andamento'], ['bloqueadas', 'Bloqueadas']]
      .map(([k, v]) => `<button class="${jor.filtro === k ? 'ativo' : ''}" aria-pressed="${jor.filtro === k}" data-j="filtro" data-v="${k}">${v}</button>`).join('')}</div>
    ${jor.filtro === 'todas' && perto.length ? `<h3 class="grupo">Quase lá</h3><div class="j-quase">${perto.slice(0, 2).map(c => {
      const a = andamento(c, m);
      return `<button data-j="medalha" data-v="${c.id}">${medalhaArte(c, false)}<span><b>${c.nome}</b><small>${a.fmt}</small>${barraProgresso(a.p, c.nome)}</span></button>`;
    }).join('')}</div>` : ''}
    ${corpo}
  </section>`;
}

function folhaMedalha(cid) {
  const c = Jornada.CONQUISTAS.find(x => x.id === cid), ganha = dados.conquistas?.[cid], oculta = c.secreta && !ganha;
  const a = andamento(c, numeros());
  abrirFolha(`<div class="j-detalhe">
    ${medalhaArte(c, !!ganha, oculta)}
    <p class="rotulo">${oculta ? 'Conquista secreta' : `Medalha ${Jornada.NOMES_MEDALHA[c.medalha].toLowerCase()} · ${Jornada.CATEGORIAS_MEDALHA[c.categoria]}`}</p>
    <h2>${oculta ? '?' : c.nome}</h2>
    <p>${oculta ? 'Continue sua jornada de leitura para descobri-la.' : c.descricao}</p>
    ${oculta ? '' : `<p class="fraco">${c.criterio}</p>
      ${ganha ? `<p class="j-data">${Ph('check')} ${ganha.em ? 'Conquistada em ' + dataDaMedalha(ganha.em) : 'Reconhecida pelo seu histórico'}</p>`
        : `<p><b>${a.fmt}</b> · ${a.p}%</p>${barraProgresso(a.p, c.nome)}`}`}
    <form method="dialog"><button class="botao sec">Fechar</button></form></div>`);
}

/* ---------- a cena da revelação ---------- */
function cena(itens, resumo, sons) {
  let el = document.getElementById('gloria');
  if (!el) {
    el = document.createElement('dialog');
    el.id = 'gloria';
    document.body.append(el);
  }
  const [principal, ...resto] = itens;
  const grande = principal.medalha === 'cosmica' || principal.medalha === 'ouro';
  const pontos = Array.from({ length: grande ? 36 : 18 }, (_, i) => {
    const ang = i * 2.39996, raio = 110 + (i * 37) % 150;
    return `<i style="--x:${Math.round(Math.cos(ang) * raio)}px;--y:${Math.round(Math.sin(ang) * raio)}px;--d:${(1.25 + (i % 7) * .07).toFixed(2)}s;--t:${2 + i % 3}px"></i>`;
  }).join('');
  el.className = `${grande ? 'grande' : ''} ${principal.medalha}`;
  el.setAttribute('aria-labelledby', 'g-nome');
  el.innerHTML = `<div class="g-palco">
      <div class="g-centro" aria-hidden="true"><div class="g-raios"></div><div class="g-anel"></div><div class="g-anel dois"></div><div class="g-semente">${Ph('sparkle-cheio')}</div>
        <div class="g-poeira">${pontos}</div><div class="g-medalha">${medalhaArte(principal, true)}</div></div>
      <p class="rotulo g-1">${resumo || principal.rotulo || 'Conquista desbloqueada'}</p>
      <h2 class="g-2" id="g-nome">${principal.nome}</h2>
      <p class="g-3">${principal.descricao}</p>
      ${resto.length ? `<div class="g-resto g-3">${resto.slice(0, 5).map(c => `<span title="${c.nome}">${medalhaArte(c, true)}</span>`).join('')}${resto.length > 5 ? `<b>+${resto.length - 5}</b>` : ''}</div>
        <p class="fraco g-3">e mais ${resto.length}: ${resto.slice(0, 3).map(c => c.nome).join(', ')}${resto.length > 3 ? '…' : ''}</p>` : ''}
      <div class="g-botoes g-4"><button class="dourado" data-j="ver" data-v="${principal.ver || ''}" autofocus>Ver ${itens.length > 1 || !principal.ver ? 'coleção' : 'conquista'}</button>
        <button class="limpar" data-j="fechar">Continuar</button></div></div>`;
  el.showModal();
  // som só no desbloqueio de verdade, junto com a abertura (o que veio do histórico é silencioso)
  if (sons) Som.conquista(sons.medalha, sons.chaves);
  if (grande && !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.([30, 60, 90]);
}

/* ---------- o que mudou desde a última vez ---------- */
const prefCelebrar = k => dados.celebrar?.[k] !== false;

function gravarJornada() {
  try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch { /* grava na próxima mudança */ }
  agendarEnvio();
}

function conferirJornada() {
  if (precisaEntrar() || carregando || !dados.perfil) return;
  const antes = JSON.stringify([dados.conquistas, dados.nivelVisto, dados.recordeFestejado, dados.metasFestejadas]);
  const r = Jornada.avaliar(dados, Date.now());
  const fila = dados.aCelebrar ||= { ids: [], recuperadas: 0, nivel: null, recorde: null };
  if (r.recuperando) fila.recuperadas = r.novas.length;
  else fila.ids.push(...r.novas);
  if (r.nivel !== null) fila.nivel = r.nivel;
  if (r.recorde) fila.recorde = r.recorde;

  // metas do dia e do ano: um aviso curto, uma vez
  const hoje = dia(Date.now()), feitas = dados.metasFestejadas ||= {};
  for (const m of Jornada.metas(dados, Date.now())) {
    const chave = m.id === 'metaLivros' ? hoje.slice(0, 4) : m.id === 'metaSemana' ? Metricas.intervalo('semana', hoje).de : m.id === 'metaPaginasMes' ? hoje.slice(0, 7) : hoje;
    if (m.atual < m.alvo || feitas[m.id] === chave) continue;
    feitas[m.id] = chave;
    if (!r.recuperando && prefCelebrar('metas'))
      avisarSalvo({ meta: '✓ Meta de hoje concluída', metaLivros: '✓ Meta anual concluída', metaPaginas: '✓ Meta de páginas concluída', metaSemana: '✓ Meta da semana concluída', metaPaginasMes: '✓ Meta do mês concluída' }[m.id]);
  }
  const mudou = antes !== JSON.stringify([dados.conquistas, dados.nivelVisto, dados.recordeFestejado, dados.metasFestejadas]);
  if (mudou) gravarJornada();
  if (mudou && aba === 'retro' && !vista && !livroAberto) desenhar();
  celebrar();
}

/* Nunca interrompe: espera o cronômetro parar e as janelas fecharem. */
function celebrar() {
  const f = dados.aCelebrar;
  if (!f || dados.cronometro || folha.open || document.getElementById('gloria')?.open || document.getElementById('retro')?.open) return;
  if (!f.recuperadas && !f.ids.length && f.nivel === null && !f.recorde) return;
  const porPeso = (a, b) => Jornada.PESO[b.medalha] - Jornada.PESO[a.medalha];
  let itens = [], resumo = '';
  if (f.recuperadas) {
    const todas = Jornada.CONQUISTAS.filter(c => dados.conquistas?.[c.id]).sort(porPeso);
    if (todas.length && prefCelebrar('conquistas')) {
      itens = todas;
      resumo = `Encontramos ${todas.length} ${todas.length === 1 ? 'conquista' : 'conquistas'} na sua jornada`;
    }
  } else {
    if (f.recorde) itens.push({ nome: `${f.recorde} dias`, descricao: 'Um novo recorde pessoal de leitura seguida.', medalha: 'ouro', simbolo: 'chama', rotulo: 'Novo recorde' });
    if (f.nivel !== null && prefCelebrar('niveis')) itens.push({ nome: Jornada.NIVEIS[f.nivel][1], descricao: `Você chegou ao nível ${f.nivel + 1} de leitor.`, medalha: f.nivel > 2 ? 'cosmica' : 'ouro', simbolo: 'radiante', rotulo: 'Novo nível' });
    if (prefCelebrar('conquistas'))
      itens.push(...Jornada.CONQUISTAS.filter(c => f.ids.includes(c.id)).map(c => ({ ...c, ver: c.id })).sort(porPeso));
  }
  delete dados.aCelebrar;
  gravarJornada();
  // várias de uma vez viram uma só cena e um só som, o da mais rara
  const sons = !resumo && itens.length && { medalha: itens.map(i => i.medalha).sort((a, b) => Jornada.PESO[b] - Jornada.PESO[a])[0],
    chaves: itens.map(i => `${usuario?.id || ''}:${i.id || i.rotulo + ' ' + i.nome}`) };
  if (itens.length) cena(itens, resumo, sons);
}

function vigiarJornada() {
  clearTimeout(jor.espera);
  jor.espera = setTimeout(conferirJornada, 700);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-j]');
  if (!b) return;
  const { j: acao, v } = b.dataset;
  if (acao === 'filtro') { jor.filtro = v; return desenhar(); }
  if (acao === 'abrir-todas') { jor.abertas = !jor.abertas; return desenhar(); }
  if (acao === 'medalha') return folhaMedalha(v);
  if (acao === 'fechar') return document.getElementById('gloria').close();
  if (acao === 'ver') {
    document.getElementById('gloria').close();
    aba = 'retro'; vista = null; livroAberto = null;
    Object.assign(jor, { filtro: 'obtidas' });
    desenhar();
    if (v) return folhaMedalha(v);
    return tela.querySelector('.j-colecao')?.scrollIntoView();
  }
  if (acao === 'dia') {
    const d = new Date(v + 'T12:00');
    Object.assign(cal, { ano: d.getFullYear(), mes: d.getMonth(), dia: v, entrou: false, giro: '' });
    vista = 'calendario'; livroAberto = null;
    desenhar(); return scrollTo(0, 0);
  }
  if (acao === 'proteger') {
    const p = Jornada.podeProteger(dados.sessoes, dados.protecoes, Date.now());
    if (!p.pode || !confirm(`Proteger ${diaDaMarca(p.dia)}? A sequência continua, mas o dia não conta como lido e nenhum minuto é registrado.`)) return;
    (dados.protecoes ||= []).push(p.dia);
    salvar(); desenhar(); avisarSalvo('◈ Dia protegido');
  }
});
folha.addEventListener('close', () => vigiarJornada());
