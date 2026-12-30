// Contexto da Comunidade: a janela de perguntas e explicações, na página do livro, no leitor e no clube.
// As regras ficam em contexto-regras.js. Não mexe no diário nem no vocabulário.
const Comunidade = (() => {
  const R = ContextoRegras;
  const ASSUNTOS = { situacao: 'Situação', personagem: 'Personagem', palavra: 'Palavra', acontecimento: 'Acontecimento', outro: 'Outro' };
  const MOTIVOS = { spoiler: 'Tem spoiler', copia: 'Copia trechos do livro', ofensivo: 'É ofensivo', outro: 'Outro motivo' };
  const RASCUNHO = 'leituras-contexto-rascunho';
  let tela_ = null; // a conversa em andamento: { livro, obra, posts, filtro, capitulo, carregando, falha, aberta }
  let respostas = [];

  const eu = () => Clubes.eu();
  const meus = () => ({ vistos: {}, revelados: [], ...dados.comunidade });
  const guardar = m => { dados.comunidade = { ...meus(), ...m }; salvar(); };
  const quando = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
  const explicar = e => e?.semBanco ? 'O Contexto da Comunidade ainda não foi ativado no banco da sua conta.'
    : /limite do dia/.test(e?.message) ? 'Você chegou ao limite de textos de hoje. Volte amanhã.'
      : /sem conexão|fetch|network|load failed/i.test(e?.message) || !navigator.onLine ? 'Sem conexão no momento.' : 'Não deu certo. Tente de novo.';
  const exigir = ({ data, error }) => {
    if (!error) return data;
    const e = new Error(error.message || 'falha');
    e.code = error.code;
    e.semBanco = ['42P01', '42883', 'PGRST202', 'PGRST205'].includes(error.code);
    throw e;
  };

  const leitorDe = l => ({ ...Margens.leitorDe(l, dados.sessoes), ...R.edicoes(l) });
  const chaveDe = l => R.obraDe(l.titulo);
  const clubesDe = l => Conversas.clubesDoLivro(l);
  const estadoDe = (p, raiz) => R.estado(p, leitorDe(tela_.livro), { eu: eu(), revelados: meus().revelados, raiz });
  const raizes = () => tela_.posts.filter(p => !p.pai && (!p.apagado || respostasDe(p).length) && (!p.denunciei || p.autor === eu()));
  const respostasDe = p => tela_.posts.filter(r => r.pai === p.id && !r.apagado && (!r.denunciei || r.autor === eu()));

  /* ---------- avisos de resposta ---------- */
  const novas = l => respostas.filter(r => (!l || r.obra === chaveDe(l)) && Date.parse(r.criado) > (meus().vistos[r.pai] || 0));
  async function avisos(comToast) {
    if (!Clubes.ligado() || !navigator.onLine) return;
    try { respostas = exigir(await nuvem.rpc('contexto_respostas', {})) || []; } catch { return; } // sem o banco, fica sem aviso
    marcarBotoes();
    const n = novas().length;
    if (comToast && n) avisarSalvo(n === 1 ? 'Responderam uma pergunta sua' : `${n} respostas novas para você`);
  }
  function marcarBotoes() {
    document.querySelectorAll('[data-cx=abrir]').forEach(b => {
      const l = livro(b.dataset.v), n = l ? novas(l).length : 0, el = b.querySelector('small');
      if (el) el.textContent = n ? `${n === 1 ? '1 resposta nova' : n + ' respostas novas'}` : 'Dúvidas e explicações de quem está lendo';
      b.classList.toggle('chama', !!n);
    });
  }
  const atalho = l => `<button class="cx-atalho${novas(l).length ? ' chama' : ''}" data-cx="abrir" data-v="${l.id}">${Ph('chat-circle')}<span><b>Contexto da comunidade</b><small>${novas(l).length ? novas(l).length === 1 ? '1 resposta nova' : novas(l).length + ' respostas novas' : 'Dúvidas e explicações de quem está lendo'}</small></span>${Ph('caret-right')}</button>`;

  /* ---------- a janela ---------- */
  async function abrir(livroId) {
    const l = livro(livroId);
    if (!l) return;
    if (!tela_ || tela_.livro.id !== l.id) tela_ = { livro: l, posts: [], filtro: 'meu-ponto', capitulo: '', aberta: null };
    tela_.livro = l;
    tela_.aberta = null;
    await carregar();
  }
  async function carregar() {
    tela_.carregando = !tela_.posts.length;
    tela_.falha = null;
    mostrar();
    if (!Clubes.ligado()) { tela_.carregando = false; return mostrar(); }
    const de = tela_;
    try {
      const todos = exigir(await nuvem.rpc('contexto_do_livro', { p_obra: chaveDe(de.livro) })) || [];
      const autor = R.autorDe(de.livro.autor);
      de.posts = todos.filter(p => R.mesmoAutor(autor, p.obra_autor));
    } catch (e) { de.falha = e; }
    de.carregando = false;
    if (tela_ === de && folha.open && folha.querySelector('.cx')) mostrar();
    avisos();
  }

  const corpo = html => abrirFolha(`<div class="d-form cx">${html}</div>`);
  const fechar = () => `<button class="botao sec" data-acao="fechar">${Leitor.aberto() ? 'Voltar ao livro' : 'Fechar'}</button>`;
  const mostrar = () => tela_.aberta ? mostrarConversa() : mostrarLista();

  function cabecalho(p) {
    return `<header class="cx-quem">${p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : `<i aria-hidden="true">${esc(p.autor_nome.charAt(0).toUpperCase())}</i>`}
      <span><b>${esc(p.autor === eu() ? 'Você' : p.autor_nome)}</b><small>${quando(p.criado)}${p.editado ? ' · editado' : ''}${p.clube_id ? ' · só o clube' : ''}</small></span></header>`;
  }
  const etiqueta = p => `<p class="cx-onde"><span>${ASSUNTOS[p.assunto] || 'Outro'}</span>${esc(p.autor === eu() ? [p.capitulo_num != null && `Capítulo ${p.capitulo_num}`, p.pagina && `pág. ${p.pagina}`].filter(Boolean).join(' · ') || 'Sobre o livro' : R.onde(p, leitorDe(tela_.livro)))}</p>`;
  const escondido = p => `<article class="cx-cartao cx-oculto"><p class="cx-onde">${Ph('lock-simple')}Escondido para não dar spoiler</p>
    <p>${R.motivo(p)}</p><button data-cx="revelar" data-v="${p.id}">Mostrar mesmo assim</button></article>`;

  function cartao(p) {
    if (!R.visivel(estadoDe(p))) return escondido(p);
    const n = respostasDe(p).length, novo = novas(tela_.livro).some(r => r.pai === p.id);
    return `<button class="cx-cartao" data-cx="conversa" data-v="${p.id}">${cabecalho(p)}${etiqueta(p)}
      <p class="cx-texto">${p.apagado ? '<em>Texto apagado por quem escreveu.</em>' : esc(p.texto)}</p>
      <p class="cx-pe">${p.votos ? `${Ph('heart')} ${p.votos} ${p.votos === 1 ? 'achou útil' : 'acharam útil'} · ` : ''}${n ? `${n} ${n === 1 ? 'resposta' : 'respostas'}` : p.pergunta ? 'Ainda sem resposta' : 'Comentar'}${novo ? ' <em>nova</em>' : ''}</p></button>`;
  }

  function mostrarLista() {
    const { livro: l, filtro, capitulo, carregando, falha } = tela_, leitor = leitorDe(l);
    const todas = raizes(), capitulos = [...new Set(todas.map(p => p.capitulo_num).filter(n => n != null))].sort((a, b) => a - b);
    let lista = todas;
    if (capitulo !== '') lista = lista.filter(p => String(p.capitulo_num) === capitulo);
    if (filtro === 'minhas') lista = lista.filter(p => p.autor === eu() || respostasDe(p).some(r => r.autor === eu()));
    lista = R.ordenar(lista, leitor);
    let adiante = 0;
    if (filtro === 'meu-ponto') { const v = lista.filter(p => R.visivel(estadoDe(p))); adiante = lista.length - v.length; lista = v; }
    const chip = (v, t) => `<button data-cx="filtro" data-v="${v}" aria-pressed="${filtro === v}">${t}</button>`;
    corpo(`<h2>Contexto da comunidade</h2>
      <p class="fraco">${esc(l.titulo)}</p>
      ${!Clubes.ligado() ? '<p class="fraco">Entre na sua conta para ver e escrever explicações.</p>' : `
      ${leitor.lido ? '<p class="cx-ponto">Você concluiu este livro: nada fica escondido.</p>' : `<label class="cx-ponto">Estou no capítulo
        <input id="cx-capitulo" type="number" min="0" max="999" inputmode="numeric" value="${leitor.capitulo ?? ''}" placeholder="?"></label>`}
      <button class="dourado" data-cx="novo" data-v="1">Fazer uma pergunta</button>
      <button class="botao sec" data-cx="novo" data-v="">Explicar algo do livro</button>
      ${todas.length ? `<div class="cx-filtros" role="group" aria-label="Quais mostrar">${chip('meu-ponto', 'Até onde li')}${chip('todas', 'Todas')}${chip('minhas', 'Minhas')}</div>
        ${capitulos.length ? `<label>Capítulo<select id="cx-filtro-capitulo"><option value="">Todos os capítulos</option>${capitulos.map(n => `<option value="${n}" ${capitulo === String(n) ? 'selected' : ''}>Capítulo ${n}</option>`).join('')}</select></label>` : ''}` : ''}
      ${falha ? `<p class="erro" role="alert">${explicar(falha)}</p><button class="botao sec" data-cx="denovo">Tentar de novo</button>`
        : carregando ? '<p class="fraco cx-centro">Carregando…</p>'
          : !todas.length ? `<div class="cx-vazio">${Ph('sparkle')}<b>Ainda não há explicações deste livro</b><p>Se algo ficou confuso, pergunte. Quem já passou por essa parte pode te ajudar.</p></div>`
            : lista.map(cartao).join('') || `<p class="fraco cx-centro">${filtro === 'minhas' ? 'Você ainda não escreveu aqui.' : 'Nada liberado para este ponto.'}</p>`}
      ${adiante ? `<p class="fraco cx-centro">${adiante === 1 ? '1 conversa escondida' : adiante + ' conversas escondidas'} de partes que você talvez não tenha lido. Toque em “Todas” para ver quais.</p>` : ''}`}
      ${fechar()}`);
  }

  function acoesDe(p) {
    if (p.autor === eu()) return p.apagado ? '' : `<div class="cx-acoes"><span>${p.votos ? `${Ph('heart')} ${p.votos}` : ''}</span><button data-cx="editar" data-v="${p.id}">Editar</button><button data-cx="apagar" data-v="${p.id}">Apagar</button></div>`;
    return `<div class="cx-acoes"><button data-cx="votar" data-v="${p.id}" aria-pressed="${!!p.votei}">${Ph('heart')} Útil${p.votos ? ' · ' + p.votos : ''}</button><button data-cx="denunciar" data-v="${p.id}">Denunciar</button></div>`;
  }
  const bloco = (p, raiz) => !R.visivel(estadoDe(p, raiz)) ? escondido(p) : `<article class="cx-cartao">${cabecalho(p)}${raiz ? '' : etiqueta(p)}
    <p class="cx-texto">${p.apagado ? '<em>Texto apagado por quem escreveu.</em>' : esc(p.texto)}</p>${acoesDe(p)}</article>`;

  function mostrarConversa() {
    const p = tela_.posts.find(x => x.id === tela_.aberta);
    if (!p) { tela_.aberta = null; return mostrarLista(); }
    const rs = respostasDe(p).sort((a, b) => b.votos - a.votos || String(a.criado).localeCompare(String(b.criado)));
    const visto = respostas.filter(r => r.pai === p.id).map(r => Date.parse(r.criado));
    if (visto.length && Math.max(...visto) > (meus().vistos[p.id] || 0)) { guardar({ vistos: { ...meus().vistos, [p.id]: Math.max(...visto) } }); marcarBotoes(); }
    corpo(`<button class="cx-voltar" data-cx="lista">${Ph('caret-left')} Voltar</button>
      ${bloco(p)}
      <h3>${rs.length ? (rs.length === 1 ? '1 resposta' : rs.length + ' respostas') : 'Ainda sem resposta'}</h3>
      ${rs.map(r => bloco(r, p)).join('')}
      ${R.visivel(estadoDe(p)) ? formulario({ pai: p }) : ''}
      ${fechar()}`);
  }

  /* ---------- escrever ---------- */
  const chaveRascunho = (pai, pergunta) => `${eu()}|${chaveDe(tela_.livro)}|${pai?.id || (pergunta ? 'p' : 'e')}`;
  const rascunhos = () => { try { return JSON.parse(localStorage.getItem(RASCUNHO)) || {}; } catch { return {}; } };
  const rascunhar = (k, texto) => {
    const t = rascunhos();
    if (texto) t[k] = texto; else delete t[k];
    try { localStorage.setItem(RASCUNHO, JSON.stringify(t)); } catch { /* sem espaço */ }
  };

  function formulario({ pai = null, pergunta = false, editando = null }) {
    const l = tela_.livro, leitor = leitorDe(l), leitorAberto = Leitor.aberto() === l.id ? Leitor.contexto() : null;
    const x = editando || {};
    const cap = editando ? x.capitulo_num : pai ? pai.capitulo_num : leitor.capitulo;
    const min = editando ? x.cap_min : pai ? pai.cap_min ?? pai.capitulo_num : leitor.capitulo;
    const pagina = editando ? x.pagina : pai ? null : leitorAberto?.formato === 'pdf' ? leitorAberto.pos?.pagina || leitor.paginaPdf : leitor.paginaFisica;
    const sem = editando ? x.sem_spoiler : !!pai?.sem_spoiler;
    const clubes = clubesDe(l), k = chaveRascunho(pai, pergunta);
    const numero = (nome, rotulo, v) => `<label>${rotulo}<input name="${nome}" type="number" min="0" max="${nome === 'pagina' ? 100000 : 999}" inputmode="numeric" value="${v ?? ''}"></label>`;
    return `<form id="cx-form" data-pai="${pai?.id || ''}" data-pergunta="${pergunta ? 1 : ''}" data-editando="${editando?.id || ''}" data-rascunho="${esc(k)}" novalidate>
      <label>${pergunta ? 'Sua pergunta' : pai ? 'Sua resposta' : 'Sua explicação'}
        <textarea name="texto" rows="${pergunta ? 3 : 5}" maxlength="${pergunta ? 400 : 1200}" placeholder="${pergunta ? 'O que não ficou claro?' : 'Com as suas palavras'}">${esc(editando ? x.texto : rascunhos()[k] || '')}</textarea></label>
      ${pai || editando ? '' : `<label>Assunto<select name="assunto">${Object.entries(ASSUNTOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`}
      ${pai || editando ? '' : `<div class="l-dupla">${numero('capitulo', 'Capítulo', cap)}${numero('pagina', 'Página', pagina || '')}</div>`}
      ${numero('cap_min', 'Precisa ter lido até o capítulo', min)}
      <label class="marcar"><input type="checkbox" name="sem_spoiler" ${sem ? 'checked' : ''}> Não tem spoiler nenhum</label>
      ${pai || editando || !clubes.length ? '' : `<label>Quem vê<select name="clube"><option value="">Todos os leitores do app</option>${clubes.map(c => `<option value="${c.id}">Só o clube ${esc(c.nome)}</option>`).join('')}</select></label>`}
      <p class="fraco">${pai || editando ? 'Aparece com o seu nome e a sua foto de leitor.' : `Aparece com o seu nome e a sua foto de leitor${clubes.length ? '' : ', para todos os leitores do app'}.`} Não copie trechos longos do livro.</p>
      <p class="erro" role="alert" hidden></p>
      <button class="dourado">${editando ? 'Salvar' : pergunta ? 'Publicar pergunta' : pai ? 'Responder' : 'Publicar explicação'}</button></form>`;
  }

  function mostrarNovo(pergunta) {
    corpo(`<button class="cx-voltar" data-cx="lista">${Ph('caret-left')} Voltar</button>
      <h2>${pergunta ? 'Fazer uma pergunta' : 'Explicar algo'}</h2><p class="fraco">${esc(tela_.livro.titulo)}</p>${formulario({ pergunta })}`);
  }

  async function enviar(f) {
    const d = new FormData(f), erro = f.querySelector('.erro'), botao = f.querySelector('.dourado');
    const pai = tela_.posts.find(p => p.id === f.dataset.pai), editando = tela_.posts.find(p => p.id === f.dataset.editando);
    const pergunta = f.dataset.pergunta === '1' || !!(editando?.pergunta);
    const texto = String(d.get('texto')).trim(), num = n => { const v = String(d.get(n) ?? '').replace(/\D/g, ''); return v === '' ? null : +v; };
    const sem = !!d.get('sem_spoiler'), min = sem ? null : num('cap_min'), pagina = pai || editando ? editando?.pagina ?? null : num('pagina') || null;
    const dizer = m => { erro.textContent = m; erro.hidden = false; erro.scrollIntoView({ block: 'nearest' }); };
    const nao = R.recusa(texto, pergunta);
    if (nao) return dizer(nao);
    if (!sem && min == null && !pagina && !pai) return dizer('Diga até que capítulo é preciso ter lido, ou marque que não tem spoiler.');
    if (!navigator.onLine) return dizer('Sem conexão. O seu texto fica guardado aqui.');
    botao.disabled = true;
    try {
      if (editando) exigir(await nuvem.from('contexto').update({ texto, cap_min: min, sem_spoiler: sem }).eq('id', editando.id));
      else {
        const l = tela_.livro, ed = R.edicoes(l), noArquivo = !ed.fisica || (Leitor.aberto() === l.id && !!ed.arquivo);
        const eu_ = await Conversas.meuCartao();
        f.dataset.id ||= crypto.randomUUID(); // tentar de novo não publica duas vezes
        const { error } = await nuvem.from('contexto').insert({
          id: f.dataset.id, autor: eu(), autor_nome: eu_.nome, avatar: eu_.foto.length <= 8000 ? eu_.foto : '', pai: pai?.id || null,
          clube_id: pai ? pai.clube_id : d.get('clube') || null, obra: chaveDe(l), obra_autor: R.autorDe(l.autor),
          edicao: noArquivo ? ed.arquivo : ed.fisica, edicao_nome: R.nomeDaEdicao(l, noArquivo && !!ed.arquivo),
          assunto: pai?.assunto || String(d.get('assunto') || 'outro'), pergunta, texto,
          capitulo_num: pai ? pai.capitulo_num : num('capitulo'), pagina, cap_min: min, sem_spoiler: sem });
        if (error && error.code !== '23505') exigir({ error });
        rascunhar(f.dataset.rascunho, '');
        if (!pai) tela_.aberta = f.dataset.id;
      }
      await carregar();
    } catch (e) { botao.disabled = false; dizer(explicar(e)); }
  }

  async function agir(b) {
    const { cx: acao, v } = b.dataset;
    if (acao === 'abrir') return abrir(v);
    if (!tela_) return;
    const p = tela_.posts.find(x => x.id === v);
    if (acao === 'lista') { tela_.aberta = null; return mostrar(); }
    if (acao === 'conversa') { tela_.aberta = v; return mostrar(); }
    if (acao === 'filtro') { tela_.filtro = v; return mostrar(); }
    if (acao === 'denovo') return carregar();
    if (acao === 'novo') return mostrarNovo(v === '1');
    if (acao === 'revelar') {
      if (!confirm('Mostrar mesmo podendo ter spoiler?')) return;
      guardar({ revelados: [...new Set([...meus().revelados, v])] });
      return mostrar();
    }
    if (acao === 'editar') return corpo(`<button class="cx-voltar" data-cx="conversa" data-v="${p.pai || p.id}">${Ph('caret-left')} Voltar</button><h2>Editar</h2>${formulario({ editando: p, pergunta: p.pergunta })}`);
    if (acao === 'denunciar') return corpo(`<button class="cx-voltar" data-cx="conversa" data-v="${p.pai || p.id}">${Ph('caret-left')} Voltar</button><h2>Denunciar</h2>
      <p class="fraco">O texto some para você. Com três denúncias, some para todos até ser revisado.</p>
      ${Object.entries(MOTIVOS).map(([m, t]) => `<button class="botao sec" data-cx="motivo" data-v="${v}" data-m="${m}">${t}</button>`).join('')}`);
    try {
      b.disabled = true;
      if (acao === 'votar') {
        if (p.votei) exigir(await nuvem.from('contexto_votos').delete().eq('post_id', v).eq('usuario', eu()));
        else { const { error } = await nuvem.from('contexto_votos').insert({ post_id: v, usuario: eu() }); if (error && error.code !== '23505') exigir({ error }); }
      }
      if (acao === 'motivo') {
        exigir(await nuvem.rpc('contexto_denunciar', { p_post: v, p_motivo: b.dataset.m }));
        if (tela_.aberta === v) tela_.aberta = null;
        avisarSalvo('Denúncia enviada');
      }
      if (acao === 'apagar') {
        if (!confirm('Apagar o seu texto?')) { b.disabled = false; return; }
        const { error } = await nuvem.from('contexto').delete().eq('id', v);
        // com respostas de outras pessoas, o texto sai e a conversa fica
        if (error?.code === '23503') exigir(await nuvem.from('contexto').update({ apagado: true, texto: '' }).eq('id', v));
        else exigir({ error });
        if (tela_.aberta === v && !error) tela_.aberta = null;
      }
      await carregar();
    } catch (e) { b.disabled = false; avisarSalvo(explicar(e)); }
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-cx]');
    if (b) agir(b);
  });
  document.addEventListener('submit', e => {
    if (e.target.id !== 'cx-form') return;
    e.preventDefault();
    enviar(e.target);
  });
  document.addEventListener('input', e => {
    const f = e.target.closest?.('#cx-form');
    if (f && e.target.name === 'texto' && !f.dataset.editando) rascunhar(f.dataset.rascunho, e.target.value);
  });
  // colar um pedaço grande do livro não é explicar
  document.addEventListener('paste', e => {
    if (!e.target.closest?.('#cx-form') || (e.clipboardData?.getData('text') || '').length <= 300) return;
    e.preventDefault();
    const erro = e.target.closest('form').querySelector('.erro');
    erro.textContent = R.COPIA; erro.hidden = false;
  });
  document.addEventListener('change', e => {
    if (!tela_) return;
    if (e.target.id === 'cx-filtro-capitulo') { tela_.capitulo = e.target.value; return mostrarLista(); }
    if (e.target.id !== 'cx-capitulo') return;
    const l = livro(tela_.livro.id);
    if (!l) return;
    // o mesmo "capítulo atual" que os clubes usam
    l.capituloAtual = Math.min(999, +e.target.value.replace(/\D/g, '') || 0);
    salvar(); tela_.livro = l; mostrarLista();
  });

  return { atalho, abrir, avisos };
})();
