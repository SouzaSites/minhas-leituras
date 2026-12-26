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

function nivel() {
  const min = Math.floor(somaSeg(dados.sessoes) / 60);
  const i = NIVEIS.findLastIndex(([m]) => min >= m);
  const prox = NIVEIS[i + 1];
  const parte = prox ? (min - NIVEIS[i][0]) / (prox[0] - NIVEIS[i][0]) * 100 : 100;
  const paginas = dados.sessoes.reduce((a, s) => a + s.paginas, 0);
  return `<section class="nivel">
    <div class="anel-nivel" style="--p:${parte}"><b>${i + 1}</b><small>nível</small></div>
    <div class="quem"><p>Seu nível de leitor</p><h2>${NIVEIS[i][1]}</h2>
      <div class="barra"><i style="width:${parte}%"></i></div>
      <p>${prox ? `Faltam ${duracao((prox[0] - min) * 60)} para virar <strong>${prox[1]}</strong>` : 'Você chegou ao topo!'}</p></div>
    <div class="totais">
      <div><b>${sequencia()}</b>dias seguidos</div>
      <div><b>${duracao(min * 60)}</b>no total</div>
      <div><b>${paginas.toLocaleString('pt-BR')}</b>páginas</div>
      <div><b>${dados.livros.filter(l => l.status === 'lido').length}</b>livros lidos</div>
    </div></section>`;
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
  const seguidos = sequencia();
  // [ícone, nome, como ganhar, quanto você tem, quanto precisa]
  const grupos = [
    ['Constância', [['🌱', 'Primeira leitura', 'Registre uma sessão', ss.length, 1], ['🔥', 'Pegando o ritmo', 'Leia 3 dias seguidos', seguidos, 3], ['⚡', 'Semana perfeita', 'Leia 7 dias seguidos', seguidos, 7], ['👑', 'Imparável', 'Leia 30 dias seguidos', seguidos, 30]]],
    ['Livros e páginas', [['📕', 'Primeiro livro', 'Termine um livro', lidos, 1], ['📚', 'Estante cheia', 'Termine 10 livros', lidos, 10], ['📄', 'Mil páginas', 'Leia 1.000 páginas', paginas, 1000], ['🗻', 'Montanha', 'Leia 5.000 páginas', paginas, 5000]]],
    ['Tempo e estilo', [['⏱️', 'Maratona', 'Uma sessão de 60 minutos', maior, 60], ['🌙', 'Coruja', 'Leia 5 vezes depois das 22h', noite, 5], ['⏳', 'Dez horas', 'Some 10 horas lidas', horasTotais, 10], ['💎', 'Cinquenta horas', 'Some 50 horas lidas', horasTotais, 50]]],
  ];
  const todas = grupos.flatMap(g => g[1]);
  return `<div class="cabecalho medalhas-topo"><h2>Medalhas</h2><p class="fraco">${todas.filter(m => m[3] >= m[4]).length} de ${todas.length} conquistadas</p></div>
    ${grupos.map(([grupo, itens]) => `<h3 class="grupo">${grupo}</h3><div class="medalhas">${itens.map(([e, n, como, tem, meta]) => `
      <div class="medalha ${tem >= meta ? 'ganha' : ''}"><i>${e}</i><b>${n}</b><p>${como}</p>
        <div class="barra"><i style="width:${Math.min(100, tem / meta * 100)}%"></i></div>
        <small>${tem >= meta ? '✓ Conquistada' : `${tem.toLocaleString('pt-BR')} de ${meta.toLocaleString('pt-BR')}`}</small></div>`).join('')}</div>`).join('')}`;
}

function telaRetro() {
  const r = resumo(anoRetro);
  const anos = [...new Set([new Date().getFullYear(), ...dados.sessoes.map(s => new Date(s.inicio).getFullYear())])].sort((a, b) => b - a);
  tela.innerHTML = `<h1>Conquistas</h1>
    <div class="chips">${anos.map(a => `<button class="${a === anoRetro ? 'ativo' : ''}" data-acao="ano" data-v="${a}">${a}</button>`).join('')}</div>
    ${!r.segundos ? `<section class="convite">
      <header><b>${anoRetro}</b><span>Retrospectiva<br>ainda em branco</span></header>
      <dl>${['Horas lidas', 'Livro do ano', 'Mês em que mais leu', 'Seu horário de leitura'].map(t => `<div><dt>${t}</dt><dd></dd></div>`).join('')}</dl>
      <button data-aba="minha">Escolher o primeiro livro →</button>
    </section>` : `
    <section class="manchete"><p>Em ${anoRetro} você leu por</p><b>${horas(r.segundos)}</b><p>horas · ${r.perfil}</p></section>
    <div class="grade">
      <div class="numero"><b>${r.paginas.toLocaleString('pt-BR')}</b>páginas</div>
      <div class="numero"><b>${r.lidos.length}</b>livros lidos</div>
      <div class="numero"><b>${r.dias}</b>dias de leitura</div>
      <div class="numero"><b>${duracao(r.maior)}</b>maior sessão</div>
    </div>
    <section class="painel"><div class="linha"><b>Horas por mês</b><span class="fraco">auge em ${r.mes}</span></div>
      ${graficoBarras(r.meses, 'JFMAMJJASOND', r.iMes)}</section>
    <h2>Seus livros do ano</h2>${r.ranking.slice(0, 3).map(l => cartao(l)).join('')}
    <p class="centro">Autor do ano: <b>${esc(r.autor)}</b></p>
    <button class="botao" data-acao="imagem">Gerar imagem para compartilhar</button>
    <div id="imagem"></div>`}
    ${nivel()}
    ${calendario(anoRetro)}
    ${conquistas()}`;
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
