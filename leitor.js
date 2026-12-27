// A tela de leitura: barras, painéis, progresso, cronômetro, marcadores, destaques e diário.
const Leitor = (() => {
  const CHAVE = 'leituras-leitor';
  const PADRAO = { tema: 'escuro', fonte: 110, familia: 'livro', linha: 1.6, margem: 18, alinhar: 'livro', zoom: 1, ajuste: 'largura', fundo: 'escuro', inverter: false, semCron: false };
  const prefs = () => ({ ...PADRAO, ...lerGuardado(CHAVE, {}) });
  const guardar = p => localStorage.setItem(CHAVE, JSON.stringify({ ...prefs(), ...p }));

  let aberto = null; // { id, hash, formato, motor, el, pos, ultima, sel, tique, espera }

  const svg = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = {
    voltar: 'M15 5l-7 7 7 7', frente: 'M9 5l7 7-7 7', sumario: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', menu: 'M5 12h.01M12 12h.01M19 12h.01',
    marca: 'M6 3h12v18l-6-4-6 4z', play: 'M8 5v14l11-7z', pausa: 'M9 5v14M15 5v14', fim: 'M5 12l5 5 9-10', relogio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
    cheia: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', sair: 'M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5',
  };
  const botao = (acao, rotulo, conteudo, extra = '') => `<button data-lt="${acao}" aria-label="${rotulo}" title="${rotulo}" ${extra}>${conteudo}</button>`;

  const atual = () => aberto && livro(aberto.id);
  const minhasMarcas = () => (dados.marcas || []).filter(m => m.livro === aberto.id && m.hash === aberto.hash);

  /* ---------- abrir e fechar ---------- */
  /* O PDF é lido do próprio Blob; o EPUB precisa dos bytes. Os livros antigos já estão em bytes. */
  const conteudoDe = async (a, formato) => !a.blob ? a.buffer : formato === 'pdf' ? a.blob : a.blob.arrayBuffer();

  async function abrir(id, pos) {
    const l = livro(id);
    if (!l?.digital) return;
    if (!Arquivos.tem(id)) {
      const guardado = await Cofre.ler('arquivos', id).catch(() => null);
      if (!guardado) return Arquivos.escolher(id);
    }
    if (aberto) fechar();
    const d = l.digital;
    const el = document.createElement('div');
    el.id = 'leitor';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Leitor: ' + l.titulo);
    el.innerHTML = `<header class="lt-topo">${botao('fechar', 'Voltar ao aplicativo', svg(I.voltar))}<h1>${esc(l.titulo)}</h1>
        ${botao('cheia', 'Tela cheia', svg(I.cheia))}${botao('sumario', 'Sumário', svg(I.sumario))}${botao('aparencia', 'Aparência', '<b aria-hidden="true">Aa</b>')}${botao('menu', 'Marcadores e opções', svg(I.menu))}</header>
      <div class="lt-palco"><p class="lt-carregando" role="status">Abrindo o livro…</p></div>
      ${botao('cheia', 'Sair da tela cheia', svg(I.sair), 'class="lt-sair"')}
      <div class="lt-aviso" role="status" hidden></div>
      <div class="lt-selecao" role="toolbar" aria-label="Trecho selecionado" hidden></div>
      <footer class="lt-base">
        <div class="lt-linha">${botao('voltar', 'Página anterior', svg(I.voltar))}<button class="lt-pos" data-lt="ir" aria-label="Posição. Ir para outro ponto">—</button>${botao('avancar', 'Próxima página', svg(I.frente))}</div>
        <div class="lt-progresso" role="progressbar" aria-label="Progresso do livro" aria-valuemin="0" aria-valuemax="100"><i></i></div>
        <div class="lt-linha"><div class="lt-cron"></div>${botao('marcar', 'Marcar esta posição', svg(I.marca))}</div>
      </footer>`;
    document.body.append(el);
    document.body.classList.add('lendo');
    aberto = { id, hash: d.hash, formato: d.formato, motor: null, el, pos: null, sel: null, ultima: '', tique: 0, espera: 0, assinatura: '' };
    const este = aberto;
    el.querySelector('[data-lt=fechar]').focus({ preventScroll: true });
    pintarCron();
    este.tique = setInterval(pintarCron, 500);
    pulsarRelogio();

    try {
      const arquivo = await Cofre.ler('arquivos', id);
      if (!arquivo) throw new Error('sumiu');
      if (aberto !== este) return;
      const inicio = pos || d.pos || null;
      if (d.pos) el.querySelector('.lt-pos').textContent = Digital.texto(d);
      const op = {
        livroId: id, hash: d.hash, posInicial: inicio, marcas: minhasMarcas(),
        prefs: prefs(), onZoom: z => guardar({ zoom: z }), onPinca: pincarLetra, onPos: aoMover, onToque: mostrarSaida, onSelecao: aoSelecionar, onAbrirMarca: folhaMarca, onTecla: aoTeclar, onAviso: avisar,
        onConversa: abrirConversa,
      };
      const motor = await (d.formato === 'pdf' ? MotorPdf : MotorEpub)(el.querySelector('.lt-palco'), await conteudoDe(arquivo, d.formato), op);
      if (aberto !== este) return motor.destruir();
      este.motor = motor;
      Conversas.ligarLeitor(id);
      if (l.status === 'quero') { mudarStatus(livro(id), 'lendo'); salvar(); }
      // voltou páginas da última vez: oferece o ponto mais adiante
      const longe = livro(id).digital.max;
      if (!pos && longe && d.pos && longe.pct > d.pos.pct + .01)
        avisar(`Você já chegou a ${Digital.texto({ ...d, pos: longe })}.`, 'Ir para lá', () => este.motor.ir(longe));
    } catch (e) {
      if (aberto !== este) return;
      const palco = el.querySelector('.lt-palco');
      palco.innerHTML = `<div class="lt-erro" role="alert"><p>${e?.message === 'sumiu' ? 'O arquivo não está mais neste aparelho.' : Arquivos.erroDe(e, Digital.FORMATOS[d.formato])}</p>
        <button class="dourado" data-lt="denovo">Tentar de novo</button><button class="botao sec" data-lt="trocar">Escolher o arquivo</button></div>`;
    }
  }

  function fechar() {
    if (!aberto) return;
    gravarPosicao();
    clearInterval(aberto.tique); clearTimeout(aberto.espera);
    aberto.motor?.destruir();
    aberto.el.remove();
    aberto = null;
    Conversas.desligarLeitor();
    document.body.classList.remove('lendo');
    desenhar();
  }

  /* ---------- posição ---------- */
  function aoMover(pos, fim) {
    if (!aberto) return;
    aberto.pos = pos;
    const d = atual().digital, p = Math.round(pos.pct * 100);
    aberto.el.querySelector('.lt-pos').textContent = Digital.texto({ ...d, pos });
    const barra = aberto.el.querySelector('.lt-progresso');
    barra.setAttribute('aria-valuenow', p);
    barra.firstChild.style.width = p + '%';
    clearTimeout(aberto.espera);
    aberto.espera = setTimeout(gravarPosicao, 1500);
    if (aberto.motor) Conversas.pintar();
    if (fim && atual().status !== 'lido' && !aberto.ofereceuFim) {
      aberto.ofereceuFim = true;
      avisar('Você chegou ao fim do arquivo.', 'Marcar como concluído', () => {
        gravarPosicao();
        mudarStatus(atual(), 'lido'); salvar();
        folhaAvaliar(aberto.id, true);
      });
    }
  }

  /* Grava só quando mudou, para não criar alteração à toa. */
  function gravarPosicao() {
    const l = atual(), pos = aberto?.pos;
    if (!l?.digital || !pos || l.digital.hash !== aberto.hash) return;
    const chave = `${pos.cfi || pos.pagina}|${Math.round(pos.pct * 1000)}`;
    const c = dados.cronometro, contando = c?.livro === l.id && c.digital;
    if (contando) {
      c.posFinal = { pct: pos.pct, capitulo: pos.capitulo, cfi: pos.cfi, pagina: pos.pagina };
      if (pos.pagina) c.ate = Math.max(c.ate || 0, pos.pagina);
    }
    // parado no mesmo ponto: o que chegou de outro aparelho não é sobrescrito
    if (chave === aberto.ultima) return;
    const anterior = l.digital.pos;
    if (anterior && `${anterior.cfi || anterior.pagina}|${Math.round(anterior.pct * 1000)}` === chave) { aberto.ultima = chave; return; }
    Digital.mover(l.digital, pos, Date.now());
    if (l.digital.so && l.digital.formato === 'pdf') l.pagina = pos.pagina;
    aberto.ultima = chave;
    salvar();
    Conversas.pintar(); // chegar a um ponto libera as conversas dele
  }

  /* ---------- barras, avisos e teclado ---------- */
  const alternarBarras = () => {
    if (folha.open || (aberto?.sel && !aberto.el.classList.contains('limpo'))) return;
    aberto.el.classList.toggle('limpo');
    aberto.motor?.ajustar();
  };
  /* Um toque na página só traz de volta o botão de sair; entrar e sair da tela cheia é pelos botões. */
  function mostrarSaida() {
    const b = aberto?.el.querySelector('.lt-sair');
    if (!b) return;
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
  }
  /* No EPUB, a pinça muda o tamanho da letra. */
  function pincarLetra(fator) {
    if (!aberto?.motor || Math.abs(fator - 1) < .08) return;
    guardar({ fonte: Math.min(220, Math.max(80, Math.round(prefs().fonte * fator / 5) * 5)) });
    aberto.motor.aparencia(prefs());
  }
  function avisar(texto, acao, fn) {
    if (!aberto) return;
    const el = aberto.el.querySelector('.lt-aviso');
    el.innerHTML = `<span>${esc(texto)}</span>${acao ? `<button data-lt="aceitar">${acao}</button>` : ''}<button data-lt="dispensar" aria-label="Fechar aviso">×</button>`;
    el.hidden = false;
    aberto.aoAceitar = fn;
  }
  function aoTeclar(e) {
    if (!aberto?.motor || folha.open) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') aberto.motor.avancar();
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') aberto.motor.voltar();
    else if (e.key === 'Escape') aberto.el.classList.contains('limpo') ? alternarBarras() : fechar();
  }

  /* ---------- cronômetro ---------- */
  function pintarCron() {
    if (!aberto) return;
    const c = dados.cronometro && cron(), caixa = aberto.el.querySelector('.lt-cron');
    const meu = c?.livro === aberto.id, escondido = prefs().semCron;
    const assinatura = `${c?.sid}|${meu && Tempo.rodando(c)}|${escondido}`;
    if (aberto.assinatura !== assinatura) {
      aberto.assinatura = assinatura;
      caixa.innerHTML = !c ? `<button class="lt-iniciar" data-lt="iniciar">${svg(I.play)}Iniciar leitura</button>`
        : !meu ? `<span class="lt-outra">Há uma leitura ativa em “${esc(livro(c.livro)?.titulo || 'outro livro')}”.</span>`
        : escondido ? botao('cron', 'Mostrar o cronômetro', svg(I.relogio))
        : `${botao('cron', 'Esconder o cronômetro', '<time></time>', 'class="lt-tempo"')}
          ${botao(Tempo.rodando(c) ? 'pausar' : 'continuar', Tempo.rodando(c) ? 'Pausar' : 'Continuar', svg(Tempo.rodando(c) ? I.pausa : I.play))}
          ${botao('finalizar', 'Finalizar e salvar a sessão', svg(I.fim) + '<span>Finalizar</span>', 'class="lt-fim"')}`;
    }
    const t = caixa.querySelector('time');
    if (t && meu) t.textContent = relogio(Tempo.segundos(c, Date.now()));
  }

  function iniciar() {
    if (dados.cronometro) return;
    const l = atual(), pos = aberto.pos || l.digital.pos || { pct: 0 };
    const pdf = l.digital.formato === 'pdf';
    dados.cronometro = Object.assign(Tempo.novo({ sid: id(), livro: l.id, paginaInicial: pdf ? pos.pagina || 1 : null, agora: Date.now() }),
      { digital: l.digital.formato, posInicial: { pct: pos.pct || 0, capitulo: pos.capitulo || '' }, posFinal: { ...pos } });
    if (pdf) dados.cronometro.ate = pos.pagina || 1;
    if (l.status !== 'lido') mudarStatus(l, 'lendo');
    bater(); salvar(); pintarCron();
  }

  /* ---------- painéis ---------- */
  const painel = (titulo, corpo) => abrirFolha(`<div class="d-form lt-painel"><h2>${titulo}</h2>${corpo}<button class="botao sec" data-acao="fechar">Fechar</button></div>`);

  async function folhaSumario() {
    if (!aberto?.motor) return;
    const itens = await aberto.motor.sumario();
    aberto.itens = itens;
    painel('Sumário', itens.length
      ? `<div class="lt-lista">${itens.map((x, i) => `<button data-lt="item" data-v="${i}" style="padding-left:${8 + x.nivel * 16}px">${esc(x.nome)}</button>`).join('')}</div>`
      : '<p class="fraco">Este arquivo não traz sumário.</p>');
  }

  const escolhas = (chave, rotulo, lista) => `<fieldset class="lt-escolhas"><legend>${rotulo}</legend>${lista.map(([v, t]) =>
    `<button data-lt="pref" data-chave="${chave}" data-v="${v}" aria-pressed="${String(prefs()[chave]) === String(v)}">${t}</button>`).join('')}</fieldset>`;
  const passos = (chave, rotulo, valor, menos, mais) => `<fieldset class="lt-escolhas"><legend>${rotulo}</legend>
    <button data-lt="passo" data-chave="${chave}" data-v="${menos}" aria-label="Diminuir ${rotulo.toLowerCase()}">−</button><output>${valor}</output>
    <button data-lt="passo" data-chave="${chave}" data-v="${mais}" aria-label="Aumentar ${rotulo.toLowerCase()}">+</button></fieldset>`;
  const LIMITES = { fonte: [80, 220], linha: [1.2, 2.4], margem: [4, 56], zoom: ZOOM_PDF };
  const temas = [['claro', 'Claro'], ['sepia', 'Sépia'], ['escuro', 'Escuro']];

  function folhaAparencia() {
    if (!aberto) return;
    const p = prefs();
    painel('Aparência', aberto.formato === 'epub'
      ? escolhas('tema', 'Tema', temas) + passos('fonte', 'Tamanho da letra', p.fonte + '%', -10, 10)
        + escolhas('familia', 'Letra', [['livro', 'Do livro'], ['serifa', 'Com serifa'], ['semserifa', 'Sem serifa']])
        + passos('linha', 'Espaço entre linhas', p.linha.toFixed(1).replace('.', ','), -.2, .2)
        + passos('margem', 'Margens', p.margem, -8, 8)
        + escolhas('alinhar', 'Alinhamento', [['livro', 'Do livro'], ['left', 'À esquerda'], ['justify', 'Justificado']])
      : '<p class="fraco">Dica: afaste dois dedos sobre a página, ou toque duas vezes, para dar zoom.</p>' + passos('zoom', 'Zoom', Math.round(p.zoom * 100) + '%', -.25, .25)
        + escolhas('ajuste', 'Ajuste', [['largura', 'À largura'], ['tela', 'Página inteira']])
        + escolhas('fundo', 'Fundo ao redor', temas)
        + escolhas('inverter', 'Cores da página', [[false, 'Originais'], [true, 'Invertidas']]));
  }

  function mudarPref(chave, valor) {
    guardar({ [chave]: valor });
    aberto.motor?.aparencia(prefs());
    folhaAparencia();
  }

  const ondeFica = m => m.pos.pagina ? `Página ${m.pos.pagina}` : [m.capitulo, Math.round((m.pct || 0) * 100) + '%'].filter(Boolean).join(' · ');

  function folhaMenu() {
    const lista = minhasMarcas().sort((a, b) => (a.pct || 0) - (b.pct || 0));
    const de = tipo => lista.filter(m => m.tipo === tipo).map(m => `<div class="lt-marca">
      <button data-lt="abrir-marca" data-v="${m.id}">${m.tipo === 'destaque' ? `<i style="background:${CORES_DESTAQUE[m.cor]}"></i>` : ''}
        <span><b>${esc(m.nome || m.texto || ondeFica(m))}</b><small>${esc(ondeFica(m))}${m.nota ? ' · com nota' : ''}</small></span></button>
      ${m.tipo === 'destaque' ? `<button data-lt="ver-marca" data-v="${m.id}" aria-label="Editar destaque">${svg(I.menu)}</button>` : ''}
      <button data-lt="apagar-marca" data-v="${m.id}" aria-label="Remover">×</button></div>`).join('');
    painel('Marcadores', `<div class="lt-lista">${de('marcador') || '<p class="fraco">Nenhum marcador ainda.</p>'}</div>
      <h3>Destaques</h3><div class="lt-lista">${de('destaque') || '<p class="fraco">Selecione um trecho para destacar.</p>'}</div>
      <button class="botao sec" data-voc="nova">Adicionar palavra</button>
      <button class="botao sec" data-lt="anotar-pagina">Anotar sobre este ponto</button>
      <button class="botao sec" data-mg="menu-leitor">Comentários do clube</button>
      <button class="botao sec" data-lt="livro">Ver o livro e o diário</button>`);
  }

  function folhaIr() {
    if (!aberto?.motor) return;
    const pdf = aberto.formato === 'pdf';
    painel(pdf ? 'Ir para a página' : 'Ir para um ponto', `<form id="lt-ir" novalidate>
      <label>${pdf ? `Página (1 a ${aberto.motor.paginas})` : 'Percentual do livro (0 a 100)'}<input id="lt-alvo" inputmode="numeric" pattern="[0-9]*" maxlength="5"></label>
      <p class="erro" id="lt-erro" role="alert" hidden></p><button class="dourado">Ir</button></form>`);
  }

  function folhaNovoMarcador() {
    if (!aberto?.pos) return;
    painel('Novo marcador', `<p class="fraco">${esc(Digital.texto({ ...atual().digital, pos: aberto.pos }))}</p>
      <form id="lt-marcador"><label>Nome (opcional)<input id="lt-nome" maxlength="80"></label><button class="dourado">Salvar marcador</button></form>`);
  }

  const posDe = x => x.cfi ? { cfi: x.cfi } : { pagina: x.pagina, rects: x.rects };
  function novaMarca(m) {
    (dados.marcas ||= []).push({ id: id(), livro: aberto.id, hash: aberto.hash, edicao: edicao(), criado: Date.now(), modificado: Date.now(), ...m });
    salvar(); aberto.motor.marcas(minhasMarcas());
  }
  /* Qual edição é: serve para ligar comentários ao arquivo certo, mesmo que o livro troque de arquivo depois. */
  const edicao = () => { const l = atual(); return { formato: aberto.formato, identificador: l.digital.identificador || '', isbn: l.isbn || '' }; };
  const marca = mid => (dados.marcas || []).find(m => m.id === mid);
  function apagarMarca(mid) {
    dados.marcas = (dados.marcas || []).filter(m => m.id !== mid);
    salvar(); aberto?.motor?.marcas(minhasMarcas());
  }

  function folhaMarca(mid) {
    const m = marca(mid);
    if (!m) return;
    painel('Destaque', `<blockquote>${esc(m.texto)}</blockquote><p class="fraco">${esc(ondeFica(m))}</p>
      <div class="lt-cores" role="group" aria-label="Cor">${Object.entries(CORES_DESTAQUE).map(([k, c]) => `<button data-lt="cor" data-v="${mid}" data-chave="${k}" style="--c:${c}" aria-label="${k}" aria-pressed="${m.cor === k}"></button>`).join('')}</div>
      <form id="lt-nota" data-id="${mid}"><label>Nota<textarea id="lt-nota-texto" rows="3" maxlength="1000">${esc(m.nota)}</textarea></label><button class="dourado">Salvar nota</button></form>
      <button class="botao sec" data-lt="diario-marca" data-v="${mid}">Adicionar ao diário</button>
      <button class="botao sec" data-mg="do-destaque" data-v="${mid}">Compartilhar destaque</button>
      <button class="botao perigo" data-lt="apagar-destaque" data-v="${mid}">Excluir destaque</button>`);
  }

  /* Um balão do PDF ou um sublinhado do EPUB; sem id, são várias conversas juntas. */
  function abrirConversa(rid) {
    const k = rid && Conversas.clubesDoLivro(atual()).find(x => x.comentarios.some(c => c.id === rid));
    const b = document.createElement('button');
    Object.assign(b.dataset, k ? { mg: 'conversa', c: k.id, v: rid, balao: '1' } : { mg: 'aqui' });
    b.hidden = true; document.body.append(b); b.click(); b.remove();
  }
  const contexto = () => aberto && { id: aberto.id, hash: aberto.hash, formato: aberto.formato, motor: aberto.motor, el: aberto.el, pos: aberto.pos };

  /* ---------- seleção e diário ---------- */
  function aoSelecionar(sel) {
    if (!aberto) return;
    aberto.sel = sel;
    const el = aberto.el.querySelector('.lt-selecao');
    el.hidden = !sel;
    el.classList.toggle('acima', !!sel?.embaixo);
    if (!sel) return;
    // fica embaixo, longe do trecho selecionado
    // palavra ou expressão curta: dá para consultar e guardar
    const curta = sel.texto.trim().split(/\s+/).length <= 4 && !!Vocab.limpar(sel.texto);
    el.innerHTML = `${curta ? `<div class="lt-voc">${botao('significado', 'Consultar significado', 'Significado')}${botao('palavra', 'Salvar no vocabulário', 'Guardar palavra')}</div>` : ''}<div class="lt-cores">${Object.entries(CORES_DESTAQUE).map(([k, c]) => `<button data-lt="destacar" data-v="${k}" style="--c:${c}" aria-label="Destacar em ${k}"></button>`).join('')}</div>
      <div>${botao('anotar', 'Anotar', 'Anotar')}${botao('diario', 'Adicionar ao diário', 'Diário')}${botao('copiar', 'Copiar', 'Copiar')}${Conversas.clubesDoLivro(atual()).length ? botao('comentar', 'Comentar no clube', 'Comentar') : ''}</div>`;
  }
  const soltarSelecao = () => { aberto.motor?.limparSelecao(); aoSelecionar(null); };

  /* A anotação é privada e guarda o ponto do livro, para voltar a ele pelo diário. */
  function paraDiario(tipo, trecho, p) {
    const capitulo = (p.capitulo || '').slice(0, 40);
    folhaEscrever(tipo, null, aberto.id, {
      texto: tipo === 'citacao' ? trecho.slice(0, 600) : '', comentario: '', pagina: p.pagina ? String(p.pagina) : '', capitulo,
      pos: { hash: aberto.hash, edicao: edicao(), ...(p.cfi ? { cfi: p.cfi } : { pagina: p.pagina }), pct: p.pct || 0 },
    });
  }

  function abrirNoRegistro(rid) {
    const r = (dados.diario || []).find(x => x.id === rid), l = r && livro(r.livro);
    if (!r?.pos || !l?.digital) return;
    if (r.pos.hash !== l.digital.hash) return alert('Esta anotação foi feita em outra edição do arquivo, e a posição não corresponde à atual.');
    abrir(l.id, r.pos);
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-lt]');
    if (!b || !aberto) return;
    const { lt: a, v, chave: k } = b.dataset;
    const fecharFolha = () => { if (folha.open) folha.close(); };
    if (a === 'fechar') return fechar();
    if (a === 'cheia') return alternarBarras();
    if (a === 'voltar') return aberto.motor?.voltar();
    if (a === 'avancar') return aberto.motor?.avancar();
    if (a === 'sumario') return folhaSumario();
    if (a === 'aparencia') return folhaAparencia();
    if (a === 'menu') return folhaMenu();
    if (a === 'ir') return folhaIr();
    if (a === 'marcar') return folhaNovoMarcador();
    if (a === 'denovo') { const i = aberto.id; fechar(); return abrir(i); }
    if (a === 'trocar') { const i = aberto.id; fechar(); return Arquivos.escolher(i); }
    if (a === 'aceitar') { aberto.el.querySelector('.lt-aviso').hidden = true; return aberto.aoAceitar?.(); }
    if (a === 'dispensar') return void (aberto.el.querySelector('.lt-aviso').hidden = true);
    if (a === 'iniciar') return iniciar();
    if (a === 'cron') { guardar({ semCron: !prefs().semCron }); return pintarCron(); }
    if (a === 'pausar' || a === 'continuar') {
      const c = cron();
      if (c.ausencia) return folhaAusencia();
      Tempo[a](c, Date.now()); bater(); salvar(); return pintarCron();
    }
    if (a === 'finalizar') { gravarPosicao(); return finalizar(); }
    if (a === 'item') { fecharFolha(); return aberto.motor.irDestino(aberto.itens[+v].destino); }
    if (a === 'pref') return mudarPref(k, k === 'inverter' ? v === 'true' : v);
    if (a === 'passo') { const [min, max] = LIMITES[k]; return mudarPref(k, Math.min(max, Math.max(min, +(prefs()[k] + +v).toFixed(2)))); }
    if (a === 'abrir-marca') { fecharFolha(); return aberto.motor.ir(marca(v).pos); }
    if (a === 'ver-marca') return folhaMarca(v);
    if (a === 'apagar-marca') { apagarMarca(v); return folhaMenu(); }
    if (a === 'apagar-destaque') { if (confirm('Excluir este destaque?')) { apagarMarca(v); fecharFolha(); } return; }
    if (a === 'cor') { Object.assign(marca(v), { cor: k, modificado: Date.now() }); salvar(); aberto.motor.marcas(minhasMarcas()); return folhaMarca(v); }
    if (a === 'diario-marca') { const m = marca(v); return paraDiario('citacao', m.texto, { ...m.pos, capitulo: m.capitulo, pct: m.pct }); }
    if (a === 'anotar-pagina') return paraDiario('anotacao', '', aberto.pos || {});
    if (a === 'livro') { const i = aberto.id; fecharFolha(); fechar(); aba = 'minha'; vista = null; livroAberto = i; desenhar(); return scrollTo(0, 0); }

    const s = aberto.sel;
    if (!s) return;
    if (a === 'destacar') { novaMarca({ tipo: 'destaque', cor: v, texto: s.texto.slice(0, 600), pos: posDe(s), capitulo: s.capitulo || '', pct: s.pct, nota: '' }); return soltarSelecao(); }
    if (a === 'anotar') { novaMarca({ tipo: 'destaque', cor: 'dourado', texto: s.texto.slice(0, 600), pos: posDe(s), capitulo: s.capitulo || '', pct: s.pct, nota: '' }); soltarSelecao(); return folhaMarca(dados.marcas.at(-1).id); }
    if (a === 'diario') { paraDiario('citacao', s.texto, s); return soltarSelecao(); }
    if (a === 'comentar') { soltarSelecao(); return Conversas.comentarSelecao(s); }
    if (a === 'significado') {
      const pos = aberto.formato === 'epub' ? { cfi: s.cfi, pct: s.pct, capitulo: s.capitulo } : { pagina: s.pagina, pct: s.pct };
      soltarSelecao();
      return folhaPalavra({ palavra: s.texto, livroId: aberto.id, pagina: s.pagina ? String(s.pagina) : '', pos, frase: s.frase || '' });
    }
    if (a === 'palavra') { const c = contexto(); soltarSelecao(); return guardarDoLeitor(s, c); }
    if (a === 'copiar') { navigator.clipboard?.writeText(s.texto.slice(0, 600)).then(() => avisarSalvo('Trecho copiado'), () => avisarSalvo('Não consegui copiar')); return soltarSelecao(); }
  });

  // tocar nos botões não pode desfazer a seleção antes da hora
  document.addEventListener('pointerdown', e => { if (e.target.closest('.lt-selecao')) e.preventDefault(); });

  document.addEventListener('submit', e => {
    if (!aberto || !['lt-ir', 'lt-marcador', 'lt-nota'].includes(e.target.id)) return;
    e.preventDefault();
    const valor = i => document.getElementById(i).value.trim();
    if (e.target.id === 'lt-ir') {
      const pdf = aberto.formato === 'pdf', n = valor('lt-alvo') === '' ? NaN : +valor('lt-alvo');
      const ok = pdf ? n >= 1 && n <= aberto.motor.paginas : n >= 0 && n <= 100;
      if (!ok) return mostrarErro('lt-erro', pdf ? 'Informe uma página válida.' : 'Informe um número de 0 a 100.');
      folha.close();
      return pdf ? aberto.motor.ir({ pagina: n }) : aberto.motor.irPct(n / 100);
    }
    if (e.target.id === 'lt-marcador') {
      const p = aberto.pos;
      novaMarca({ tipo: 'marcador', nome: valor('lt-nome'), pos: p.cfi ? { cfi: p.cfi } : { pagina: p.pagina }, capitulo: p.capitulo || '', pct: p.pct });
      folha.close();
      return avisarSalvo('✓ Marcador salvo');
    }
    const m = marca(e.target.dataset.id);
    Object.assign(m, { nota: valor('lt-nota-texto'), modificado: Date.now() }); salvar(); folha.close(); avisarSalvo('✓ Nota salva');
  });

  document.addEventListener('keyup', e => { if (aberto && !e.target.matches('input, textarea, select')) aoTeclar(e); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && aberto) gravarPosicao(); });
  addEventListener('pagehide', () => { if (aberto) gravarPosicao(); });

  return { contexto, abrir, fechar, abrirNoRegistro, aberto: () => aberto?.id || null, motor: () => aberto?.motor };
})();
