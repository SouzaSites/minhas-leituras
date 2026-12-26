// Telas do app. A lógica (dados, busca, cronômetro) fica em app.js.
const pct = l => l.paginas ? Math.min(100, Math.round((l.pagina || 0) / l.paginas * 100)) : 0;
const somaSeg = ss => ss.reduce((a, s) => a + s.segundos, 0);
const doLivro = l => dados.sessoes.filter(s => s.livro === l.id);
const doAno = ano => dados.sessoes.filter(s => new Date(s.inicio).getFullYear() === ano);
const lidosNoAno = ano => dados.livros.filter(l => l.status === 'lido' && l.terminado && new Date(l.terminado).getFullYear() === ano);
const horas = s => (s / 3600).toFixed(1).replace('.', ',');

function desenhar() {
  clearInterval(tique);
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('ativo', b.dataset.aba === aba));
  if (precisaEntrar() || carregando) {
    document.body.classList.remove('inicio');
    document.body.classList.add('foco');
    window.cenaUniverso?.('entrada');
    return telaConta();
  }
  if (!dados.perfil || dados.refazendo) {
    document.body.classList.remove('inicio');
    document.body.classList.add('foco');
    window.cenaUniverso?.('perguntas');
    return telaQuestionario();
  }
  const l = livroAberto && livro(livroAberto);
  document.body.classList.toggle('inicio', !l && (aba === 'estante' || aba === 'buscar' || aba === 'retro'));
  document.body.classList.toggle('foco', !!l && dados.cronometro?.livro === l.id);
  // cada aba é uma parada no universo
  window.cenaUniverso?.(l ? (dados.cronometro?.livro === l.id ? 'buraco' : 'galaxia')
    : { estante: 'magnetar', buscar: 'buraco', minha: 'terra', retro: 'galaxia', ajustes: 'telescopio' }[aba]);
  if (l) return telaLivro(l);
  ({ estante: telaEstante, buscar: telaBuscar, minha: telaColecao, retro: telaRetro, ajustes: telaAjustes })[aba]();
}

function cartao(l, acao = 'abrir', valor = l.id) {
  return `<button class="livro" data-acao="${acao}" data-v="${esc(valor)}">${capa(l)}<div>
    <b>${esc(l.titulo)}</b><p class="fraco">${esc(l.autor || 'Autor não informado')}</p>
    ${l.status === 'lendo' && l.paginas ? `<div class="barra"><i style="width:${pct(l)}%"></i></div><p class="fraco">${pct(l)}%</p>` : ''}
    ${l.nota ? `<p class="estrelas">${'★'.repeat(l.nota)}</p>` : ''}
  </div></button>`;
}

function graficoBarras(valores, rotulos, destaque) {
  const max = Math.max(...valores, 1);
  return `<div class="grafico">${valores.map((v, i) => `<div class="${i === destaque ? 'hoje' : ''}">
    <span>${v ? Math.round(v) : ''}</span><i style="height:${Math.round(v / max * 80)}px"></i><small>${rotulos[i]}</small></div>`).join('')}</div>`;
}

function semana() {
  const dias = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
  const min = dias.map(d => somaSeg(dados.sessoes.filter(s => dia(s.inicio) === dia(d))) / 60);
  return { min, rotulos: dias.map(d => 'DSTQQSS'[d.getDay()]), total: min.reduce((a, b) => a + b, 0) };
}

/* Continua o livro em andamento, ou o último que você leu. */
function destaque() {
  const lendo = dados.livros.filter(l => l.status === 'lendo');
  const ultimo = id => Math.max(0, ...dados.sessoes.filter(s => s.livro === id).map(s => s.inicio));
  return livro(dados.cronometro?.livro) || lendo.sort((a, b) => ultimo(b.id) - ultimo(a.id))[0];
}

function telaLivro(l) {
  const c = dados.cronometro;
  if (c?.livro === l.id) return telaFoco(l, c);
  const sessoes = doLivro(l).sort((a, b) => b.inicio - a.inicio);
  const total = somaSeg(sessoes);
  const paginas = sessoes.reduce((a, s) => a + s.paginas, 0);
  const ritmo = total > 60 && paginas ? paginas / (total / 3600) : 0;
  const falta = ritmo && l.paginas > (l.pagina || 0) ? (l.paginas - (l.pagina || 0)) / ritmo * 3600 : 0;

  tela.innerHTML = `<button class="voltar" data-acao="voltar">‹ Voltar</button>
    <div class="topo">${l.capa ? `<div class="fundo" style="background-image:url(&quot;${esc(l.capa)}&quot;)"></div>` : ''}${capa(l, 'grande')}</div>
    <h2 class="centro titulo">${esc(l.titulo)}</h2>
    <p class="centro fraco">${esc(l.autor)}</p>
    <div class="trio">
      <div><b>${l.paginas ? pct(l) + '%' : l.pagina || 0}</b>${l.paginas ? 'lido' : 'página atual'}</div>
      <div><b>${duracao(total)}</b>de leitura</div>
      <div><b>${ritmo ? Math.round(ritmo) : '—'}</b>pág. por hora</div>
    </div>
    ${falta ? `<p class="centro fraco">Nesse ritmo, faltam cerca de ${duracao(falta)} para terminar.</p>` : ''}
    ${c ? '<p class="centro fraco">Há uma leitura em andamento em outro livro. Encerre-a primeiro.</p>'
      : '<button class="botao" data-acao="iniciar">▶ Iniciar cronômetro</button>'}
    <button class="botao sec" data-acao="registrar">+ Registrar leitura manualmente</button>

    <h2>Frases marcantes</h2>
    ${(l.frases || []).map((f, i) => `<blockquote>“${esc(f.texto)}”<div class="linha fraco"><span>${f.pagina ? 'página ' + esc(f.pagina) : ''}</span><button data-acao="apagarFrase" data-v="${i}">apagar</button></div></blockquote>`).join('')}
    <form id="frase"><textarea name="texto" rows="2" placeholder="Copie aqui um trecho que você gostou" required></textarea>
      <div class="linha"><input type="number" name="pagina" inputmode="numeric" min="0" placeholder="Página"><button class="botao sec">Guardar</button></div></form>

    <h2>Sobre o seu exemplar</h2>
    <label>Situação<select data-muda="status">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === l.status ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label>Total de páginas<input type="number" inputmode="numeric" min="0" data-muda="paginas" value="${l.paginas || ''}"></label>
    <label>Sua nota<select data-muda="nota"><option value="0">Sem nota</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${l.nota === n ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select></label>
    <label>Anotações<textarea rows="3" data-muda="anotacoes">${esc(l.anotacoes)}</textarea></label>
    ${l.descricao ? `<h2>Sinopse</h2><p class="sinopse">${esc(limpar(l.descricao))}</p>` : ''}
    <h2>Histórico</h2>
    ${sessoes.map(s => `<div class="sessao"><span>${new Date(s.inicio).toLocaleDateString('pt-BR')} · ${duracao(s.segundos)} · ${s.paginas} pág.</span><button data-acao="apagarSessao" data-v="${s.id}">🗑</button></div>`).join('') || '<p class="fraco">Nenhuma leitura registrada ainda.</p>'}
    <button class="botao perigo" data-acao="remover">Remover livro</button>`;
}

/* Modo foco: só o cronômetro enquanto você lê o livro físico. */
function telaFoco(l, c) {
  const antes = somaSeg(dados.sessoes.filter(s => dia(s.inicio) === dia(Date.now())));
  tela.innerHTML = `<button class="voltar" data-acao="voltar">‹ Minimizar</button>
    <div class="foco-tela">
      <p class="rotulo">${c.desde ? 'Lendo agora' : 'Pausado'}</p>
      <h2>${esc(l.titulo)}</h2>
      <div class="anel gigante"><div id="relogio"></div><small id="meta"></small></div>
      ${capa(l, 'media')}
      <button class="botao" data-acao="encerrar">■ Encerrar leitura</button>
      <button class="botao sec" data-acao="pausar">${c.desde ? '⏸ Pausar' : '▶ Continuar'}</button>
      <button class="botao perigo" data-acao="descartar">Descartar</button>
    </div>`;
  const atualizar = () => {
    const s = decorrido(), total = antes + s, falta = dados.meta * 60 - total;
    document.getElementById('relogio').textContent = relogio(s);
    document.querySelector('.gigante').style.setProperty('--p', Math.min(100, total / (dados.meta * 60) * 100));
    document.getElementById('meta').textContent = falta > 0 ? `faltam ${Math.ceil(falta / 60)} min para a meta` : 'meta de hoje batida 🎉';
  };
  atualizar();
  tique = setInterval(atualizar, 500);
}

/* ---------- retrospectiva ---------- */
function resumo(ano) {
  const ss = doAno(ano);
  const somar = chave => ss.reduce((m, s) => m.set(chave(s), (m.get(chave(s)) || 0) + s.segundos), new Map());
  const ordenar = m => [...m].sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const perfil = ordenar(somar(s => { const h = new Date(s.inicio).getHours(); return h < 5 || h >= 18 ? 'Leitor da noite' : h < 12 ? 'Leitor da manhã' : 'Leitor da tarde'; }))[0];
  const meses = [...Array(12)].map((_, m) => somaSeg(ss.filter(s => new Date(s.inicio).getMonth() === m)) / 3600);
  const mes = meses.indexOf(Math.max(...meses));
  const ranking = ordenar(somar(s => s.livro)).map(livro).filter(Boolean);
  return {
    segundos: somaSeg(ss),
    paginas: ss.reduce((a, s) => a + s.paginas, 0),
    dias: new Set(ss.map(s => dia(s.inicio))).size,
    maior: Math.max(0, ...ss.map(s => s.segundos)),
    lidos: lidosNoAno(ano),
    ranking, top: ranking[0],
    autor: ordenar(somar(s => livro(s.livro)?.autor || 'Não informado'))[0],
    meses, mes: new Date(2000, mes).toLocaleDateString('pt-BR', { month: 'long' }), iMes: mes,
    perfil,
  };
}

const NIVEIS = [[0, 'Iniciante'], [60, 'Curioso'], [300, 'Leitor'], [1000, 'Devorador de livros'], [3000, 'Mestre'], [6000, 'Lenda']];

/* Ícones de linha usados nas Conquistas. */
const DESENHOS = {
  relogio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  livro: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  calendario: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  lua: 'M19 14.500A8 8 0 0 1 9.500 5a8 8 0 1 0 9.500 9.500z',
  chama: 'M12 3c1 4 6 5.500 6 11a6 6 0 0 1-12 0c0-2.500 1.500-4 2.500-5 0 2 1 3 2 3 0-3 0-6 1.500-9z',
  pagina: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  trofeu: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1.500 4 3 4M16 6h3c0 3-1.500 4-3 4M12 13v4M8 20h8M10 17h4',
  broto: 'M12 21v-8M12 13c0-4-3-6-7-6 0 4 3 6 7 6M12 11c0-4 3-7 7-7 0 4-3 7-7 7',
  raio: 'M13 3 5 14h6l-1 7 8-11h-6z',
  coroa: 'M4 8l4 4 4-7 4 7 4-4-2 11H6z',
  pilha: 'M5 4h4v16H5zM10 7h4v13h-4zM15.500 5.500l3.800-1 3.200 14.500-3.800 1z',
  monte: 'M3 19l6-11 4 6 2-3 6 8z',
  alvo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  ampulheta: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
  gema: 'M7 4h10l4 5-9 11L3 9zM3 9h18',
  cadeado: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
};
const icone = nome => `<svg class="traco" viewBox="0 0 24 24" aria-hidden="true"><path d="${DESENHOS[nome]}"/></svg>`;
/* Tempo do jeito que se fala: "0 min", "45 min", "2 h", "2 h 10 min". */
const tempo = seg => {
  const min = Math.floor(seg / 60), h = Math.floor(min / 60);
  return !h ? `${min} min` : min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
};

/* Maior sequência de dias já feita: medalha conquistada não se perde quando a sequência quebra. */
function recorde() {
  const dias = [...new Set(dados.sessoes.map(s => dia(s.inicio)))].sort();
  let maior = 0, n = 0, anterior = '';
  for (const d of dias) {
    const vespera = new Date(d + 'T12:00');
    vespera.setDate(vespera.getDate() - 1);
    n = dia(vespera) === anterior ? n + 1 : 1;
    maior = Math.max(maior, n);
    anterior = d;
  }
  return maior;
}

const progressoNivel = () => {
  const min = Math.floor(somaSeg(dados.sessoes) / 60);
  const i = NIVEIS.findLastIndex(([m]) => min >= m);
  const prox = NIVEIS[i + 1];
  return { min, i, prox, parte: prox ? (min - NIVEIS[i][0]) / (prox[0] - NIVEIS[i][0]) * 100 : 100 };
};

function nivel() {
  const { min, i, prox, parte } = progressoNivel();
  return `<section class="cartao-ceu nivel-leitor">
    <div class="aro">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs><linearGradient id="ouro" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0bd"/><stop offset=".5" stop-color="#ffbe0b"/><stop offset="1" stop-color="#b7791f"/></linearGradient></defs>
        <circle class="trilho" cx="60" cy="60" r="52"/>
        <circle class="arco" cx="60" cy="60" r="52" pathLength="100" stroke-dasharray="100" stroke-dashoffset="${100 - parte}" ${parte ? '' : 'visibility="hidden"'}/>
      </svg>
      <div><small>nível</small><b>${i + 1}</b></div>
    </div>
    <p class="rotulo">Seu nível de leitor</p>
    <h2>${NIVEIS[i][1]}</h2>
    <p class="falta">${prox ? `<strong>${tempo((prox[0] - min) * 60)}</strong> de leitura para virar <strong>${prox[1]}</strong>` : 'Você chegou ao nível mais alto.'}</p>
    <ol class="trilha">${NIVEIS.map(([, nome], n) => `<li class="${n <= i ? 'feito' : ''}" title="${nome}"></li>`).join('')}</ol>
  </section>`;
}

function estatisticas() {
  const paginas = dados.sessoes.reduce((a, s) => a + s.paginas, 0);
  const lidos = dados.livros.filter(l => l.status === 'lido').length;
  const dias = sequencia();
  return `<div class="metricas">${[
    ['chama', dias, dias === 1 ? 'dia seguido' : 'dias seguidos'],
    ['relogio', tempo(somaSeg(dados.sessoes)), 'de leitura no total'],
    ['pagina', paginas.toLocaleString('pt-BR'), paginas === 1 ? 'página lida' : 'páginas lidas'],
    ['livro', lidos, lidos === 1 ? 'livro terminado' : 'livros terminados'],
  ].map(([i, valor, nome]) => `<div class="cartao-ceu">${icone(i)}<b>${valor}</b><span>${nome}</span></div>`).join('')}</div>`;
}

/* A retrospectiva do ano: os mesmos quatro indicadores, com ou sem leituras. */
function retrospectiva(r, ano) {
  const vazio = !r.segundos;
  const itens = [
    ['relogio', 'Horas lidas', vazio ? '' : tempo(r.segundos)],
    ['livro', 'Livro do ano', vazio ? '' : esc(r.top?.titulo || '—')],
    ['calendario', 'Mês favorito', vazio ? '' : r.mes.charAt(0).toUpperCase() + r.mes.slice(1)],
    ['lua', 'Horário de leitura', vazio ? '' : r.perfil.replace('Leitor da ', '').replace(/^./, c => c.toUpperCase())],
  ];
  return `<section class="cartao-ceu retrospecto ${vazio ? 'vazia' : ''}">
    <header><p class="rotulo">Retrospectiva</p><b>${ano}</b></header>
    <div class="indicadores">${itens.map(([i, nome, valor]) => `<div>${icone(i)}<small>${nome}</small><strong>${valor || '<i>—</i>'}</strong></div>`).join('')}</div>
    ${vazio ? `<p class="chamada">Sua história de ${ano} começa na primeira página. Cronometre uma leitura e veja este céu se acender.</p>
      <button class="dourado" data-aba="${dados.livros.length ? 'minha' : 'buscar'}">Escolher primeiro livro</button>` : ''}
  </section>`;
}

/* Um quadradinho por dia do ano: quanto mais dourado, mais você leu. */
function calendario(ano) {
  const porDia = new Map();
  doAno(ano).forEach(s => porDia.set(dia(s.inicio), (porDia.get(dia(s.inicio)) || 0) + s.segundos / 60));
  const d = new Date(ano, 0, 1);
  let celulas = '<i class="fora"></i>'.repeat(d.getDay());
  for (; d.getFullYear() === ano; d.setDate(d.getDate() + 1)) {
    const min = porDia.get(dia(d)) || 0;
    const forca = !min ? 0 : min < 15 ? 1 : min < 30 ? 2 : min < 60 ? 3 : 4;
    celulas += `<i class="f${forca}${dia(d) === dia(Date.now()) ? ' agora' : ''}" title="${d.toLocaleDateString('pt-BR')}: ${Math.round(min)} min"></i>`;
  }
  return `<section class="painel"><div class="linha"><b>Seu ano dia a dia</b><span class="fraco">${porDia.size} ${porDia.size === 1 ? 'dia' : 'dias'} com leitura</span></div>
    <div class="ano-rolo"><div class="ano-meses">${'jan fev mar abr mai jun jul ago set out nov dez'.split(' ').map(m => `<span>${m}</span>`).join('')}</div>
    <div class="ano-dias">${celulas}</div></div>
    <div class="legenda">menos <i class="f0"></i><i class="f1"></i><i class="f2"></i><i class="f3"></i><i class="f4"></i> mais</div></section>`;
}

function conquistas() {
  const ss = dados.sessoes;
  const paginas = ss.reduce((a, s) => a + s.paginas, 0);
  const lidos = dados.livros.filter(l => l.status === 'lido').length;
  const horasTotais = Math.floor(somaSeg(ss) / 3600);
  const maior = Math.floor(Math.max(0, ...ss.map(s => s.segundos)) / 60);
  const noite = ss.filter(s => { const h = new Date(s.inicio).getHours(); return h >= 22 || h < 5; }).length;
  const seguidos = recorde();
  // [ícone, nome, descrição, critério, quanto você tem, quanto precisa]
  const grupos = [
    ['Constância', [['broto', 'Primeira leitura', 'Toda galáxia começa num ponto.', 'Registre uma sessão', ss.length, 1], ['chama', 'Pegando o ritmo', 'O hábito começou a acender.', 'Leia 3 dias seguidos', seguidos, 3], ['raio', 'Semana perfeita', 'Sete noites sem apagar.', 'Leia 7 dias seguidos', seguidos, 7], ['coroa', 'Imparável', 'Um mês inteiro em órbita.', 'Leia 30 dias seguidos', seguidos, 30]]],
    ['Livros e páginas', [['livro', 'Primeiro livro', 'O primeiro mundo explorado.', 'Termine um livro', lidos, 1], ['pilha', 'Estante cheia', 'Sua própria constelação.', 'Termine 10 livros', lidos, 10], ['pagina', 'Mil páginas', 'Uma travessia e tanto.', 'Leia 1.000 páginas', paginas, 1000], ['monte', 'Montanha', 'Poucos chegam tão alto.', 'Leia 5.000 páginas', paginas, 5000]]],
    ['Tempo e estilo', [['alvo', 'Maratona', 'Fôlego de viajante.', 'Uma sessão de 60 minutos', maior, 60], ['lua', 'Coruja', 'A noite é sua.', 'Leia 5 vezes depois das 22h', noite, 5], ['ampulheta', 'Dez horas', 'O tempo bem guardado.', 'Some 10 horas lidas', horasTotais, 10], ['gema', 'Cinquenta horas', 'Uma joia rara.', 'Some 50 horas lidas', horasTotais, 50]]],
  ];
  const todas = grupos.flatMap(g => g[1]);
  const ganhas = todas.filter(m => m[4] >= m[5]).length;
  const medalha = ([i, nome, desc, como, tem, meta]) => {
    const estado = tem >= meta ? 'ganha' : tem > 0 ? 'andando' : 'trancada';
    return `<article class="cartao-ceu medalha ${estado}">
      <div class="selo">${icone(i)}${estado === 'trancada' ? `<em>${icone('cadeado')}</em>` : ''}</div>
      <b>${nome}</b><p>${desc}</p><small class="criterio">${como}</small>
      ${estado === 'ganha' ? '<span class="status">✓ Conquistada</span>'
        : estado === 'andando' ? `<div class="barra"><i style="width:${tem / meta * 100}%"></i></div><span class="status">${tem.toLocaleString('pt-BR')} de ${meta.toLocaleString('pt-BR')}</span>`
        : '<span class="status">Bloqueada</span>'}
    </article>`;
  };
  return `<div class="colecao-topo"><h2>Sua coleção</h2><span>${ganhas} de ${todas.length}</span></div>
    ${grupos.map(([grupo, itens]) => `<h3 class="grupo">${grupo}</h3><div class="medalhas">${itens.map(medalha).join('')}</div>`).join('')}`;
}

let aneisAntes = 0; // o anel parte de onde estava da última vez
function telaRetro() {
  const r = resumo(anoRetro);
  const anos = [...new Set([new Date().getFullYear(), ...dados.sessoes.map(s => new Date(s.inicio).getFullYear())])].sort((a, b) => b - a);
  tela.innerHTML = `<div class="conquistas">
    <h1>Conquistas</h1>
    ${anos.length > 1 ? `<div class="chips">${anos.map(a => `<button class="${a === anoRetro ? 'ativo' : ''}" data-acao="ano" data-v="${a}">${a}</button>`).join('')}</div>` : ''}
    ${retrospectiva(r, anoRetro)}
    ${nivel()}
    ${estatisticas()}
    ${r.segundos ? `
    <section class="painel"><div class="linha"><b>Horas por mês</b><span class="fraco">${tempo(r.maior)} na maior sessão</span></div>
      ${graficoBarras(r.meses, 'JFMAMJJASOND', r.iMes)}</section>
    <h2>Seus livros do ano</h2>${r.ranking.slice(0, 3).map(l => cartao(l)).join('')}
    <p class="centro">${r.lidos.length} ${r.lidos.length === 1 ? 'terminado' : 'terminados'} em ${anoRetro} · autor do ano: <b>${esc(r.autor)}</b></p>
    <button class="botao" data-acao="imagem">Gerar imagem para compartilhar</button>
    <div id="imagem"></div>` : ''}
    ${calendario(anoRetro)}
    ${conquistas()}
  </div>`;

  const { parte } = progressoNivel(), arco = tela.querySelector('.arco');
  if (parte !== aneisAntes && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    arco.animate([{ strokeDashoffset: 100 - aneisAntes }, { strokeDashoffset: 100 - parte }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
  aneisAntes = parte;

  // No celular o ano não cabe inteiro: o calendário já abre no dia de hoje.
  const rolo = tela.querySelector('.ano-rolo'), hoje = rolo.querySelector('.agora');
  if (hoje) rolo.scrollLeft = hoje.getBoundingClientRect().right - rolo.getBoundingClientRect().right + 24;
}

/* Capas de outros sites só entram na imagem se o servidor permitir; senão, fica de fora. */
const carregar = src => new Promise(ok => {
  if (!src) return ok(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => ok(img);
  img.onerror = () => ok(null);
  img.src = src + (src.startsWith('data:') ? '' : (src.includes('?') ? '&' : '?') + 'cors=1');
});

async function gerarImagem() {
  const r = resumo(anoRetro);
  const capas = await Promise.all(r.ranking.slice(0, 4).map(l => carregar(l.capa)));
  const cv = document.createElement('canvas');
  cv.width = 900; cv.height = 1600;
  const g = cv.getContext('2d');
  const texto = (t, x, y, tam, cor = '#f6f0e4', larg = 820, alinhar = 'center') => {
    g.fillStyle = cor; g.textAlign = alinhar;
    g.font = `800 ${tam}px Fraunces, Georgia, serif`;
    g.fillText(t, x, y, larg);
  };
  const caixa = (x, y, w, h, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x, y, w, h, 28); g.fill(); };
  const fundo = g.createLinearGradient(0, 0, 0, 1600);
  fundo.addColorStop(0, '#3b1d4f'); fundo.addColorStop(1, '#120f1c');
  g.fillStyle = fundo; g.fillRect(0, 0, 900, 1600);
  texto('Retrospectiva', 450, 130, 64, '#ffbe0b');
  texto(anoRetro, 450, 300, 180);

  caixa(50, 360, 800, 330, '#1d1928');
  if (capas[0]) g.drawImage(capas[0], 80, 390, 180, 270);
  const x = capas[0] ? 290 : 90;
  texto('Livro do ano', x, 450, 34, '#ffbe0b', 530, 'left');
  texto(r.top?.titulo || '—', x, 520, 48, '#f6f0e4', 530, 'left');
  texto(r.top?.autor || '', x, 575, 30, '#a9a2b8', 530, 'left');

  [[r.paginas.toLocaleString('pt-BR'), 'páginas'], [r.lidos.length, 'livros lidos'],
   [horas(r.segundos), 'horas lendo'], [r.dias, 'dias de leitura']]
    .forEach(([n, nome], i) => {
      const cx = 50 + (i % 2) * 410, cy = 720 + Math.floor(i / 2) * 210;
      const amarelo = i === 0 || i === 3;
      caixa(cx, cy, 390, 190, amarelo ? '#ffbe0b' : '#f6f0e4');
      texto(n, cx + 195, cy + 105, 86, '#1a1420', 350);
      texto(nome, cx + 195, cy + 155, 28, '#1a1420');
    });
  texto(r.perfil, 450, 1205, 56, '#ffbe0b');
  texto(`Autor do ano: ${r.autor}`, 450, 1265, 32);
  const restantes = capas.slice(1).filter(Boolean);
  restantes.forEach((img, i) => g.drawImage(img, 450 - restantes.length * 95 + i * 190 + 10, 1300, 170, 250));
  texto('Minhas Leituras', 450, 1585, 26, '#a9a2b8');

  document.getElementById('imagem').replaceChildren(cv);
  const botao = document.createElement('button');
  botao.className = 'botao sec'; botao.textContent = 'Compartilhar ou salvar';
  const blob = await new Promise(ok => cv.toBlob(ok));
  botao.onclick = () => enviar(new File([blob], `retrospectiva-${anoRetro}.png`, { type: 'image/png' }));
  document.getElementById('imagem').append(botao);
  cv.scrollIntoView({ behavior: 'smooth' });
}

/* ---------- aba Estante ---------- */
const COLECAO = {
  quero: ['Sua lista de desejos', 'Os livros que você quer ler um dia.', 'Sua lista está vazia. Procure um livro e toque em “Quero ler”.'],
  lendo: ['Lendo agora', 'Continue de onde parou.', 'Nenhum livro em andamento.'],
  lido: ['Já lidos', 'Tudo o que você terminou.', 'Os livros que você terminar aparecem aqui.'],
  abandonado: ['Abandonados', 'Deixados de lado, por enquanto.', 'Nenhum livro abandonado.'],
};

function telaColecao() {
  const [titulo, sub, vazio] = COLECAO[filtroColecao];
  const lista = dados.livros.filter(l => l.status === filtroColecao);
  tela.innerHTML = `<h1>Minha estante</h1>
    <div class="chips">${['quero', 'lendo', 'lido', 'abandonado'].map(k => `<button class="${k === filtroColecao ? 'ativo' : ''}" data-acao="colecao" data-v="${k}">${STATUS[k]} ${dados.livros.filter(l => l.status === k).length}</button>`).join('')}</div>
    <div class="cabecalho"><div><h2>${titulo}</h2><p class="fraco">${sub}</p></div></div>
    ${lista.length ? `<div class="colecao">${lista.map(l => `<article>
        <button class="item" data-acao="abrir" data-v="${l.id}">${capa(l)}<div><b>${esc(l.titulo)}</b><p class="fraco">${esc(l.autor || 'Autor não informado')}</p>
          ${l.status === 'lendo' && l.paginas ? `<div class="barra"><i style="width:${pct(l)}%"></i></div><p class="fraco">${pct(l)}%</p>` : ''}
          ${l.nota ? `<p class="estrelas">${'★'.repeat(l.nota)}</p>` : ''}</div></button>
        ${l.status === 'quero' ? `<button class="comecar" data-acao="comecar" data-v="${l.id}">▶ Cronometrar leitura</button>` : ''}
      </article>`).join('')}</div>` : `<p class="vazio fraco">${vazio}</p>`}
    <button class="botao sec" data-aba="buscar">＋ Adicionar livro</button>`;
}
