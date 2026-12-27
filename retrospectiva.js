// A retrospectiva do ano: uma revelação por tela, em tela cheia. As contas ficam em retro-contas.js
// e o pôster em retro-poster.js. As Estatísticas continuam sendo a consulta do dia a dia.
const retro = { ano: null, r: null, telas: [], passo: 0, toque: null };
const CHAVE_CITACAO_ANO = ano => `leituras-retro-citacao-${ano}`;

const nomePublico = () => { const n = (dados.perfil?.nome || '').trim(); return n.includes('@') ? '' : n; };
const numero = n => Math.round(n).toLocaleString('pt-BR');
const plural2 = (n, um, varios) => n === 1 ? um : varios;
const listar = nomes => nomes.length < 2 ? nomes[0] || '' : nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1);
const dataCurta = d => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
const citacaoEscolhida = () => retro.r.citacoes.find(c => c.id === localStorage.getItem(CHAVE_CITACAO_ANO(retro.ano)));

/* O acesso, na aba Conquistas. */
function cartaoRetro() {
  const atual = new Date().getFullYear();
  const anos = [...new Set([atual, ...RetroContas.anos(dados)])].sort((a, b) => b - a);
  if (!anos.includes(anoRetro)) anoRetro = atual;
  const previa = anoRetro === atual && new Date().getMonth() < 11;
  return `<section class="retro-acesso">
    <p class="rotulo">${previa ? 'Prévia do ano' : 'Seu universo literário'}</p>
    <h2>Retrospectiva ${anoRetro}</h2>
    <p>${previa ? 'O ano ainda está sendo escrito. Espie como ele está ficando.' : 'Relembre seu ano de leitura.'}</p>
    <button class="dourado" data-retro="abrir">✦ Abrir retrospectiva</button>
    ${anos.length > 1 ? `<div class="chips" aria-label="Escolher o ano">${anos.map(a => `<button class="${a === anoRetro ? 'ativo' : ''}" aria-pressed="${a === anoRetro}" data-acao="ano" data-v="${a}">${a}</button>`).join('')}</div>` : ''}
  </section>`;
}

/* ---------- as telas: só entra a que tem o que contar ---------- */
const retroCapa = (l, extra = '') => `<button class="retro-livro ${extra}" data-retro="livro" data-v="${l.id}" aria-label="Ver ${esc(l.titulo)}">${capa(l)}<span>${esc(l.titulo)}</span></button>`;
const gigante = (valor, legenda) => `<b class="retro-gigante ${String(valor).length > 7 ? 'longo' : ''}">${valor}</b><p class="retro-legenda">${legenda}</p>`;

/* Um mês por linha, um ponto por dia. */
function pontosDoAno(r) {
  const lidos = new Set(r.datas);
  const linhas = Atividade.diasDoAno(r.ano).map(d => {
    const classe = lidos.has(d) ? 'on' : Math.round((new Date(d + 'T12:00') - new Date(r.ano, 0, 1, 12)) / 864e5) >= r.decorridos ? 'depois' : '';
    return `<i class="${classe}" ${d.endsWith('-01') ? 'data-mes' : ''}></i>`;
  });
  return `<div class="retro-pontos" role="img" aria-label="${r.dias} dias com leitura entre ${r.totalDias}">${linhas.join('')}</div>`;
}

function barrasDosMeses(r) {
  const max = Math.max(...r.meses.map(m => m.segundos), 1), vencem = new Set(r.mesesDestaque.map(m => m.mes));
  return `<div class="retro-barras" aria-hidden="true">${r.meses.map(m => `<div class="${vencem.has(m.mes) ? 'vence' : ''}">
      <i style="height:${Math.max(3, m.segundos / max * 120)}px"></i><small>${'JFMAMJJASOND'[m.mes]}</small></div>`).join('')}</div>
    <table class="so-leitor"><caption>Tempo de leitura por mês</caption>${r.meses.map(m => `<tr><th>${MESES[m.mes]}</th><td>${tempo(m.segundos)}</td></tr>`).join('')}</table>`;
}

function ceuDoAnoHtml(r) {
  const nomes = [...new Set(r.ceu.map(p => p.genero))];
  return `<div class="retro-ceu-caixa"><div class="retro-ceu">${r.ceu.map(p =>
    `<button style="left:${p.x}%;top:${p.y}%;--cor:${p.cor}" data-retro="livro" data-v="${p.livro.id}" aria-label="${esc(p.livro.titulo)}">✦</button>`).join('')}</div></div>
    <p class="retro-chaves">${nomes.map(g => `<span><i style="color:${Estante.corGenero(g)}">✦</i> ${g === 'Outro' ? 'Sem gênero ou outro' : esc(g)}</span>`).join('')}</p>
    ${r.ceu.length > 25 ? '<button class="retro-ligacao" data-retro="ampliar">Ampliar o céu</button>' : ''}
    <p class="retro-dica">Toque numa estrela para ver o livro.</p>`;
}

function montarTelas(r) {
  const n = r.ano, nome = nomePublico();
  if (!r.temDados) return [{ id: 'vazio', html: `<span class="retro-estrela" aria-hidden="true">✦</span><p class="rotulo">Retrospectiva ${n}</p>
    <h2>Sua retrospectiva começa com a primeira leitura.</h2>
    <button class="dourado" data-retro="iniciar">Iniciar leitura</button>` }];
  const t = [];
  const tela_ = (id, rotulo, html) => t.push({ id, rotulo, html: `<p class="rotulo">${rotulo}</p>${html}` });

  t.push({ id: 'abertura', html: `${nome ? `<p class="retro-nome">${esc(nome)}</p>` : ''}<p class="rotulo">Seu universo literário</p>
    <b class="retro-ano">${n}</b><h2>Sua Retrospectiva de Leitura</h2>
    <p class="retro-legenda">${r.parcial ? 'Prévia: o ano ainda está sendo escrito.' : 'Um ano de histórias, páginas e descobertas.'}</p>
    <button class="dourado" data-retro="avancar">Começar retrospectiva</button>` });

  if (r.segundos > 0) {
    const equivale = RetroContas.equivale(r.segundos);
    tela_('tempo', 'Tempo de leitura', `<p class="retro-antes">Você passou</p>${gigante(tempo(r.segundos), 'lendo.')}
      ${equivale ? `<p class="retro-nota">Isso equivale a ${equivale} de leitura.</p>` : ''}`);
  }
  if (r.dias > 0) tela_('dias', 'Dias de leitura', `<p class="retro-antes">Você abriu um livro em</p>
    ${gigante(r.dias, plural2(r.dias, 'dia deste ano.', 'dias deste ano.'))}${pontosDoAno(r)}
    <p class="retro-nota">${Math.round(r.dias / r.decorridos * 100)}% dos ${r.decorridos} dias ${r.decorridos < r.totalDias ? `que já passaram, de ${r.totalDias} no ano` : 'do ano'}.</p>`);

  const nl = r.concluidos.length;
  if (nl) tela_('livros', 'Histórias concluídas', `${gigante(nl, plural2(nl, 'história chegou ao fim.', 'histórias chegaram ao fim.'))}
    <div class="retro-grade ${nl > 8 ? 'muitos' : ''}">${r.concluidos.map(l => retroCapa(l)).join('')}</div>
    ${r.releituras ? `<p class="retro-nota">${r.conclusoes} conclusões: ${r.releituras} ${plural2(r.releituras, 'foi releitura', 'foram releituras')}.</p>` : ''}`);

  if (r.paginas > 0) tela_('paginas', 'Páginas', `<p class="retro-antes">Você percorreu</p>${gigante(numero(r.paginas), plural2(r.paginas, 'página.', 'páginas.'))}
    <div class="retro-folhas" aria-hidden="true">${'<i></i>'.repeat(5)}</div>`);

  const s = r.sequencia;
  if (s && s.dias > 1) tela_('ofensiva', 'Sua maior ofensiva', `<div class="retro-aro">${gigante(s.dias, 'dias seguidos')}</div>
    <p class="retro-nota">De ${dataCurta(s.de)} a ${dataCurta(s.ate)}${s.de.slice(0, 4) !== s.ate.slice(0, 4) ? `. Começou em ${s.de.slice(0, 4)} e conta inteira em ${n}` : ''}.</p>`);

  if (r.mesesComLeitura > 1) {
    const m = r.mesesDestaque, um = m.length === 1;
    tela_('mes', 'Mês de destaque', `<b class="retro-titulo">${maiuscula(listar(m.map(x => MESES[x.mes])))}</b>
      <p class="retro-legenda">${um ? 'foi seu mês com mais tempo de leitura.' : 'empataram em tempo de leitura.'}</p>${barrasDosMeses(r)}
      <p class="retro-nota">${tempo(m[0].segundos)} · ${m[0].dias} ${plural2(m[0].dias, 'dia lido', 'dias lidos')}${um ? ` · ${numero(m[0].paginas)} ${plural2(m[0].paginas, 'página', 'páginas')}` : ' em cada'}</p>`);
  }

  const h = r.horario;
  if (h.favoritos.length) tela_('horario', 'Seu horário', `<b class="retro-titulo">${h.favoritos.length === 1 ? `Você é um ${h.favoritos[0].titulo.toLowerCase()}.` : `${listar(h.favoritos.map(p => p.nome))} dividem o seu tempo.`}</b>
    <ul class="retro-periodos">${h.lista.map(p => `<li class="${h.favoritos.some(f => f.id === p.id) ? 'vence' : ''}"><span>${p.nome}<small>${p.de} às ${p.ate}</small></span>
      <em><i style="width:${p.parte * 100}%"></i></em><b>${Math.round(p.parte * 100)}%</b></li>`).join('')}</ul>`);

  const g = r.generosDestaque;
  if (g.length) {
    const pouco = r.comGenero < RetroContas.MINIMOS.generoLivros;
    tela_('genero', 'Gênero', `<b class="retro-titulo">${esc(listar(g.map(x => x.nome)))}</b>
      <p class="retro-legenda">${pouco ? 'apareceu nas suas leituras deste ano.' : g.length === 1 ? 'foi seu gênero favorito do ano.' : 'empataram como favoritos.'}</p>
      <ul class="retro-generos">${r.generos.slice(0, 5).map(x => `<li style="--cor:${Estante.corGenero(x.nome)}"><i>✦</i> ${esc(x.nome)}<b>${x.quantos} ${plural2(x.quantos, 'livro', 'livros')}</b></li>`).join('')}</ul>
      ${pouco ? '<p class="retro-nota">Ainda são poucos livros para falar em preferência.</p>' : ''}`);
  }

  const d = r.destaque;
  if (d) tela_('destaque', 'Seu livro de destaque', `${retroCapa(d.livro, 'grande sem-nome')}
    <b class="retro-titulo ${d.livro.titulo.length > 34 ? 'comprido' : ''}">${esc(d.livro.titulo)}</b><p class="retro-legenda">${esc(d.livro.autor || '')}</p>
    <p class="retro-nota">Você dedicou <b>${tempo(d.segundos)}</b> a esta leitura${d.livro.status === 'lido' ? '' : d.livro.status === 'lendo' ? ', que ainda está em andamento' : ` (${STATUS[d.livro.status].toLowerCase()})`}.</p>
    <p class="retro-nota">${numero(d.paginas)} ${plural2(d.paginas, 'página', 'páginas')} · ${d.sessoes} ${plural2(d.sessoes, 'sessão', 'sessões')}</p>`);

  if (r.maisLongo.length) tela_('longo', 'O mais longo', `<div class="retro-grade poucos">${r.maisLongo.slice(0, 4).map(l => retroCapa(l, 'grande')).join('')}</div>
    <p class="retro-legenda">${r.maisLongo.length === 1 ? 'Seu livro mais longo teve' : 'Seus livros mais longos tiveram'} <b>${numero(r.maisLongo[0].paginas)} páginas</b>.</p>`);

  if (r.melhores.length) tela_('avaliacao', 'Suas leituras de destaque', `<div class="retro-grade ${r.melhores.length > 6 ? 'muitos' : 'poucos'}">${r.melhores.map(l => retroCapa(l)).join('')}</div>
    <p class="retro-estrelas" aria-label="Nota ${r.melhores[0].nota} de 5">${'★'.repeat(r.melhores[0].nota)}</p><p class="retro-nota">A maior nota que você deu este ano.</p>`);

  if (r.citacoes.length) {
    const c = citacaoEscolhida(), de = c && livro(c.livro);
    tela_('citacao', 'Citação do ano', c ? `<blockquote class="retro-citacao">“${esc(c.texto)}”</blockquote>
        <p class="retro-legenda">${esc([de?.titulo, de?.autor || c.autor].filter(Boolean).join(' · '))}${c.pagina ? ` · p. ${esc(c.pagina)}` : ''}</p>
        <button class="retro-ligacao" data-retro="citacao" data-v="">Escolher outra</button>`
      : `<p class="retro-legenda">Escolha uma frase que você salvou, ou avance para pular.</p>
        <div class="retro-frases">${r.citacoes.slice(0, 30).map(x => `<button data-retro="citacao" data-v="${x.id}">“${esc(x.texto.length > 140 ? x.texto.slice(0, 140) + '…' : x.texto)}”</button>`).join('')}</div>`);
  }

  if (r.titulos.length) tela_('titulo', 'Seu título de leitor', `<span class="retro-estrela" aria-hidden="true">✧</span>
    <b class="retro-titulo">${esc(tituloEscolhido(r)?.nome || '')}</b><p class="retro-legenda">${esc(tituloEscolhido(r)?.porque || '')}</p>
    ${r.titulos.length > 1 ? `<div class="retro-opcoes" role="group" aria-label="Escolher título">${r.titulos.map(x => `<button aria-pressed="${x.id === tituloEscolhido(r).id}" data-retro="titulo" data-v="${x.id}">${esc(x.nome)}</button>`).join('')}</div>` : ''}`);

  if (r.ceu.length) tela_('constelacao', `Sua constelação de ${n}`, `${ceuDoAnoHtml(r)}`);

  t.push({ id: 'fim', html: `<span class="retro-estrela" aria-hidden="true">✦</span><p class="rotulo">Fim${r.parcial ? ' da prévia' : ''}</p>
    <h2>${r.parcial ? 'Ainda dá tempo de acender mais estrelas.' : `Um universo de histórias. Que venha ${n + 1}.`}</h2>
    <button class="dourado" data-retro="poster">Criar meu pôster</button>
    <button class="retro-ligacao" data-retro="rever">Rever desde o começo</button>` });
  return t;
}

/* ---------- a janela ---------- */
function janelaRetro() {
  let d = document.getElementById('retro');
  if (d) return d;
  d = document.createElement('dialog');
  d.id = 'retro';
  d.innerHTML = `<div class="retro-topo"><div class="retro-passos" role="img"></div>
      <button class="retro-som" data-retro="som"></button>
      <button class="retro-x" data-retro="fechar" aria-label="Fechar retrospectiva">×</button></div>
    <div class="retro-palco" aria-live="polite"></div>
    <div class="retro-nav"><button data-retro="voltar">‹ Voltar</button><button data-retro="avancar">Avançar ›</button></div>`;
  d.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'ArrowRight') andarRetro(1);
    else if (e.key === 'ArrowLeft') andarRetro(-1);
  });
  // arrastar para o lado passa de tela; rolar para cima e para baixo continua normal
  d.addEventListener('touchstart', e => {
    retro.toque = e.touches.length === 1 && !e.target.closest('.retro-ceu-caixa.ampliado, input, select') ? [e.touches[0].clientX, e.touches[0].clientY] : null;
  }, { passive: true });
  d.addEventListener('touchend', e => {
    if (!retro.toque) return;
    const dx = e.changedTouches[0].clientX - retro.toque[0], dy = e.changedTouches[0].clientY - retro.toque[1];
    retro.toque = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) andarRetro(dx < 0 ? 1 : -1);
  }, { passive: true });
  d.addEventListener('close', () => { Som.parar(); d.querySelector('.retro-palco').replaceChildren(); });
  document.body.append(d);
  return d;
}

function mostrarRetro(mover = true) {
  const d = janelaRetro(), t = retro.telas[retro.passo], poster = retro.poster;
  d.setAttribute('aria-label', `Retrospectiva ${retro.ano}`);
  d.classList.toggle('no-poster', !!poster);
  const passos = d.querySelector('.retro-passos');
  passos.innerHTML = retro.telas.map((_, i) => `<i class="${i <= retro.passo ? 'on' : ''}"></i>`).join('');
  passos.setAttribute('aria-label', `Tela ${retro.passo + 1} de ${retro.telas.length}`);
  const palco = d.querySelector('.retro-palco');
  palco.innerHTML = poster ? htmlDoPoster() : `<section class="retro-tela ${mover ? 'entra' : ''}" data-tela="${t.id}">${t.html}</section>`;
  d.querySelector('[data-retro=voltar]:not(.retro-ligacao)').disabled = !retro.passo;
  d.querySelector('.retro-nav [data-retro=avancar]').disabled = retro.passo === retro.telas.length - 1;
  if (mover) { palco.scrollTop = 0; d.focus({ preventScroll: true }); }
  if (poster) { Som.encerrar(); desenharPoster(); }
  else if (Som.tocando()) { Som.tocarMusica(Som.nivelDaTela(t.id)); if (mover && t.id === 'destaque') Som.revelar(); }
  botaoDoSom();
}

function botaoDoSom(ligado = Som.tocando()) {
  const b = document.querySelector('#retro .retro-som');
  if (!b) return;
  b.setAttribute('aria-label', ligado ? 'Desligar música' : 'Ligar música');
  b.setAttribute('aria-pressed', ligado);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z${ligado ? 'M16.500 8.500a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12' : 'M16 9l6 6M22 9l-6 6'}"/></svg>`;
}

/* A música só começa a partir de um toque. Se o navegador barrar, o botão fica ali para tentar de novo. */
async function musicaDaRetro() {
  if (!Som.prefs().musica || retro.pausada || retro.poster) return botaoDoSom();
  botaoDoSom(await Som.tocarMusica(Som.nivelDaTela(retro.telas[retro.passo].id)));
}
window.retroSemSom = () => { retro.pausada = true; botaoDoSom(false); };

function andarRetro(passo) {
  if (retro.poster) return;
  const n = Math.min(retro.telas.length - 1, Math.max(0, retro.passo + passo));
  if (n === retro.passo) return;
  retro.passo = n;
  mostrarRetro();
}

/* As contas são refeitas a cada abertura: sessões editadas ou apagadas já entram. */
function abrirRetro(ano = anoRetro) {
  const r = RetroContas.ano(dados, ano, Date.now());
  Object.assign(retro, { ano, r, passo: 0, poster: false, pausada: false });
  retro.telas = montarTelas(r);
  const d = janelaRetro();
  d.tabIndex = -1;
  if (!d.open) d.showModal();
  mostrarRetro();
  Som.parar(.1);
  musicaDaRetro();
}

function refazerTela() {
  retro.telas = montarTelas(retro.r);
  mostrarRetro(false);
}

/* Os dados do exemplar, sem sair da apresentação. */
function livroNaRetro(lid) {
  const l = livro(lid);
  if (!l) return;
  const x = retro.r.lidos.find(y => y.livro.id === lid);
  const info = [['Situação', STATUS[l.status]], ['Gênero', l.genero], ['Páginas', l.paginas], ['Tempo no ano', x && tempo(x.segundos)],
    ['Sessões no ano', x?.sessoes], ['Sua nota', l.nota && '★'.repeat(l.nota)]].filter(i => i[1]);
  const painel = document.createElement('div');
  painel.className = 'retro-exemplar';
  painel.setAttribute('role', 'group');
  painel.setAttribute('aria-label', l.titulo);
  painel.innerHTML = `<div>${capa(l)}<b>${esc(l.titulo)}</b><p>${esc(l.autor || '')}</p>
    <dl>${info.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    <button class="dourado" data-retro="voltar-do-livro">Voltar à retrospectiva</button>
    <button class="retro-ligacao" data-retro="estante" data-v="${l.id}">Abrir na estante</button></div>`;
  janelaRetro().append(painel);
  painel.querySelector('button').focus({ preventScroll: true });
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-retro]');
  if (!b) return;
  const acao = b.dataset.retro, v = b.dataset.v, d = () => janelaRetro();
  const sairDoLivro = () => d().querySelector('.retro-exemplar')?.remove();
  if (acao === 'abrir') return abrirRetro();
  if (acao === 'avancar') return andarRetro(1);
  if (acao === 'voltar') return andarRetro(-1);
  if (acao === 'rever') { retro.passo = 0; mostrarRetro(); return musicaDaRetro(); }
  if (acao === 'som') {
    if (Som.tocando()) { Som.mudar({ musica: false }); Som.parar(.5); return botaoDoSom(false); }
    Som.mudar({ musica: true }); retro.pausada = false;
    return musicaDaRetro();
  }
  if (acao === 'fechar') { sairDoLivro(); return d().close(); }
  if (acao === 'iniciar') { d().close(); if (dados.livros.length) return irParaCronometro(); aba = 'buscar'; vista = null; livroAberto = null; desenhar(); return scrollTo(0, 0); }
  if (acao === 'livro') return livroNaRetro(v);
  if (acao === 'voltar-do-livro') return sairDoLivro();
  if (acao === 'estante') { sairDoLivro(); d().close(); aba = 'minha'; vista = null; livroAberto = v; desenhar(); return scrollTo(0, 0); }
  if (acao === 'ampliar') { const c = d().querySelector('.retro-ceu-caixa'); b.textContent = c.classList.toggle('ampliado') ? 'Ver o céu inteiro' : 'Ampliar o céu'; return; }
  if (acao === 'citacao') { v ? localStorage.setItem(CHAVE_CITACAO_ANO(retro.ano), v) : localStorage.removeItem(CHAVE_CITACAO_ANO(retro.ano)); return refazerTela(); }
  if (acao === 'titulo') { guardarPoster({ titulo: v }); return refazerTela(); }
  if (acao === 'poster') { retro.poster = true; return mostrarRetro(); }
  if (acao === 'sair-poster') { retro.poster = false; mostrarRetro(); Som.parar(.3); return musicaDaRetro(); }
  if (acao === 'salvar') return salvarPoster();
  if (acao === 'compartilhar') return compartilharPoster();
});
