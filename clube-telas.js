// Telas dos clubes: lista, clube, conversa, escrever comentário e os indicadores dentro do leitor.
// As regras de spoiler estão em spoiler.js; a conversa com o banco, em clubes.js.
const Conversas = (() => {
  const BALAO = 'M4 5h16v11H10l-5 4v-4H4z';
  const REACOES = [['gostei', 'Gostei', '♥'], ['concordo', 'Concordo', '✓'], ['interessante', 'Interessante', '✦']];
  const ORDENS = [['capitulo', 'Capítulo'], ['pagina', 'Página'], ['recentes', 'Mais recentes'], ['minhas', 'Minhas']];
  let aberto = '', ordem = 'capitulo', falha = null, carregandoClubes = false;
  let painelAtual = null; // { clube, raiz, para }

  const ico = `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${BALAO}"/></svg>`;
  const prefs = () => ({ modo: 'liberados', ocultar: true, revelar: true, revelados: [], vistos: {}, livros: {}, mudos: [], fisico: {}, ...dados.margens });
  const guardarPrefs = p => { dados.margens = { ...prefs(), ...p }; salvar(); };
  const uid = () => crypto.randomUUID();
  const quandoFoi = t => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
  const plural1 = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  const meuLivro = k => Margens.livroDoClube(k, dados.livros, prefs().livros[k.id]);
  const estadoDe = (k, c, raiz) => {
    const est = Margens.estado(c, Margens.leitorDe(meuLivro(k), dados.sessoes), { eu: Clubes.eu(), revelados: prefs().revelados, ocultar: prefs().ocultar, raiz });
    // quem está com a própria passagem na tela chegou a ela, mesmo com a letra num tamanho diferente
    const r = est === 'adiante' && !raiz && !c.spoiler && contexto();
    return r && r.motor && Margens.mesmoArquivo(c, r.hash) && r.motor.naTela(c.pos) ? 'livre' : est;
  };
  const clubesDoLivro = l => Clubes.lista().filter(k => meuLivro(k)?.id === l.id);
  const raizes = k => k.comentarios.filter(c => !c.pai && (!c.apagado || k.comentarios.some(r => r.pai === c.id)));
  const respostas = (k, raiz) => k.comentarios.filter(c => c.pai === raiz.id);
  const novas = (k, raiz) => [raiz, ...respostas(k, raiz)].filter(c => c.autor !== Clubes.eu() && !c.apagado && Date.parse(c.criado) > (prefs().vistos[raiz.id] || 0)).length;

  function avatarDe(k, c) {
    const m = k.membros.find(x => x.usuario === c.autor);
    return m?.avatar ? `<img class="mg-avatar" src="${esc(m.avatar)}" alt="">` : `<span class="mg-avatar" aria-hidden="true">${esc((c.autor_nome || '?').charAt(0).toUpperCase())}</span>`;
  }
  async function meuCartao() {
    const nome = String(dados.perfil?.nome || 'Leitor').slice(0, 40);
    let foto = '';
    try {
      if (dados.perfil?.foto) {
        const img = await createImageBitmap(await (await fetch(dados.perfil.foto)).blob()), cv = document.createElement('canvas');
        cv.width = cv.height = 64;
        const lado = Math.min(img.width, img.height);
        cv.getContext('2d').drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 64, 64);
        foto = cv.toDataURL('image/jpeg', .7);
      }
    } catch { /* fica a inicial */ }
    return { nome, foto };
  }

  const explicar = e => e?.semBanco ? 'Os clubes ainda não foram ativados no banco da sua conta.'
    : e?.message?.includes('convite') ? 'Convite não encontrado. Confira o código.'
      : /sem conexão|fetch|network|load failed/i.test(e?.message) || !navigator.onLine ? 'Sem conexão no momento.' : 'Não deu certo. Tente de novo.';

  /* ---------- telas ---------- */
  function abrirClubes() {
    vista = 'clubes'; livroAberto = null; aberto = '';
    desenhar(); scrollTo(0, 0);
    atualizar();
  }
  function abrirClube(cid) {
    if (Leitor.aberto()) Leitor.fechar();
    if (folha.open) folha.close();
    vista = 'clubes'; livroAberto = null; aberto = cid;
    desenhar(); scrollTo(0, 0);
    atualizar([cid]);
  }
  async function atualizar(ids) {
    if (!Clubes.ligado()) return;
    carregandoClubes = true;
    try { await Clubes.carregar(ids); falha = null; }
    catch (e) { falha = e; }
    carregandoClubes = false;
    redesenhar();
    Perfil.agendar();
  }
  const redesenhar = () => { if (vista === 'clubes' && !Leitor.aberto() && !document.activeElement?.matches('#tela input, #tela textarea, #tela select')) desenhar(); };

  const topo = (titulo, sub, volta) => `<button class="voltar" data-mg="${volta}">${traco('voltar')}Voltar</button>
    <header class="mg-topo"><h1>${esc(titulo)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</header>`;

  function cartaoRascunho(r) {
    const k = Clubes.clube(r.clube_id);
    return `<article class="mg-cartao mg-rascunho"><small>Ainda não publicado · ${esc(k?.nome || 'clube')}</small><p>${esc(r.texto || 'Destaque sem comentário')}</p>
      <div class="mg-acoes"><button data-mg="enviar" data-v="${r.id}">Publicar agora</button><button data-mg="descartar" data-v="${r.id}">Descartar</button></div></article>`;
  }

  function telaClubes() {
    if (aberto && Clubes.clube(aberto)) return telaUm(Clubes.clube(aberto));
    const todos = Clubes.lista(), pendentes = Clubes.rascunhos();
    tela.innerHTML = `<div class="leitura mg">${topo('Clubes de leitura', 'Conversas nas margens, só entre quem foi convidado.', 'sair-tela')}
      ${!Clubes.ligado() ? '<p class="fraco">Entre na sua conta para usar os clubes.</p>' : `
      ${falha ? `<p class="erro" role="alert">${explicar(falha)}</p>` : ''}
      <button class="dourado" data-mg="novo-clube">Criar clube</button>
      <button class="botao sec" data-mg="convite">Entrar com um convite</button>
      ${todos.map(k => {
        const n = prefs().mudos.includes(k.id) ? 0 : raizes(k).reduce((a, r) => a + novas(k, r), 0);
        return `<button class="mg-cartao mg-clube" data-mg="clube" data-v="${k.id}"><b>${esc(k.nome)}</b><small>${esc(k.livro_titulo)} · ${plural1(k.membros.length, 'pessoa', 'pessoas')}</small>${n ? `<em>${plural1(n, 'novidade', 'novidades')}</em>` : ''}</button>`;
      }).join('') || `<p class="fraco">${carregandoClubes ? 'Carregando…' : 'Você ainda não está em nenhum clube.'}</p>`}
      ${pendentes.map(cartaoRascunho).join('')}`}
    </div>`;
  }

  function cartaoConversa(k, raiz) {
    const est = estadoDe(k, raiz), n = respostas(k, raiz).length, frescas = prefs().mudos.includes(k.id) ? 0 : novas(k, raiz);
    const rodape = `${n ? plural1(n, 'resposta', 'respostas') : 'Sem respostas'}${frescas ? ` · <em>${plural1(frescas, 'nova', 'novas')}</em>` : ''}`;
    if (!Margens.visivel(est)) return `<button class="mg-cartao mg-oculto" data-mg="conversa" data-c="${k.id}" data-v="${raiz.id}">
      <small>${esc(Margens.onde(raiz, true))}</small><p>${Margens.MOTIVOS[est]}</p><small>${rodape}</small></button>`;
    return `<button class="mg-cartao" data-mg="conversa" data-c="${k.id}" data-v="${raiz.id}" ${raiz.cor ? `style="--marca:${CORES_DESTAQUE[raiz.cor]}"` : ''}>
      <small>${esc(Margens.onde(raiz))}</small><span class="mg-quem">${avatarDe(k, raiz)}<b>${esc(raiz.autor_nome)}</b></span>
      <p>${esc(raiz.apagado ? 'Comentário removido.' : raiz.texto || 'Destacou este trecho.')}</p><small>${rodape}</small></button>`;
  }

  /* Sem texto de ninguém: o aviso nunca pode contar a história. */
  function novidades(k) {
    if (prefs().mudos.includes(k.id)) return [];
    return raizes(k).flatMap(r => {
      const depois = [r, ...respostas(k, r)].filter(c => c.autor !== Clubes.eu() && !c.apagado && Date.parse(c.criado) > (prefs().vistos[r.id] || 0));
      if (!depois.length) return [];
      const ultima = depois[depois.length - 1];
      const texto = r.autor === Clubes.eu() ? `${ultima.autor_nome} respondeu ao seu comentário.`
        : ultima.pai ? `${ultima.autor_nome} escreveu em uma conversa.`
          : `Há uma nova discussão${r.capitulo_num != null ? ` no capítulo ${r.capitulo_num}` : ''}.`;
      return [{ raiz: r.id, texto }];
    }).slice(-4);
  }

  /* Obras de domínio público ou licenciadas: quando houver um catálogo autorizado, ele responde aqui
     com { rotulo, abrir() }. Hoje não há nenhum, e o app não distribui arquivos. */
  const acessoDoCatalogo = () => null;

  /* O caminho até a leitura: o arquivo de cada pessoa é só dela; o clube guarda apenas a obra. */
  function cartaoLeitura(k, l) {
    const d = l?.digital, temArquivo = d && Arquivos.tem(l.id), fisico = l && !d && (prefs().fisico[k.id] || l.pagina > 0 || dados.sessoes.some(s => s.livro === l.id));
    const botao = (classe, mg, texto) => `<button class="${classe}" data-mg="${mg}" data-c="${k.id}">${texto}</button>`;
    const catalogo = acessoDoCatalogo(k);
    let corpo;
    if (temArquivo) corpo = `${d.pos ? `<p class="fraco">${esc(Digital.texto(d))}</p>` : ''}${botao('dourado', 'ler', d.pos ? 'Continuar leitura' : 'Abrir livro')}`;
    else if (d) corpo = `<p class="fraco">O seu arquivo não está neste aparelho.</p>${botao('dourado', 'arquivo', 'Adicionar PDF ou EPUB')}`;
    else if (fisico) corpo = `${botao('dourado', 'cronometro', 'Abrir cronômetro')}
      <button class="botao sec" data-l="registrar" data-v="${l.id}">Registrar progresso</button>
      ${botao('l-link', 'arquivo', 'Associar meu PDF ou EPUB')}`;
    else corpo = `<p class="fraco">Ainda não associou um arquivo?</p>${botao('dourado', 'arquivo', 'Adicionar PDF ou EPUB')}${botao('botao sec', 'fisico', 'Estou lendo o livro físico')}`;
    return `<section class="mg-leitura" aria-label="Sua leitura">
      ${l && l.titulo !== k.livro_titulo ? `<p class="fraco">Seu exemplar: ${esc(l.titulo)}</p>` : ''}${corpo}
      ${catalogo ? botao('botao sec', 'catalogo', esc(catalogo.rotulo)) : ''}
      ${l ? `<div class="mg-ponto"><label>Estou no capítulo<input type="number" min="0" max="999" inputmode="numeric" data-mg-muda="capitulo" data-v="${l.id}" value="${l.capituloAtual || ''}"></label></div>`
      : dados.livros.length ? `<div class="mg-ponto"><label>Ou use um livro da sua estante<select data-mg-muda="exemplar" data-v="${k.id}"><option value="">Escolher…</option>${dados.livros.map(x => `<option value="${x.id}">${esc(x.titulo)}</option>`).join('')}</select></label></div>` : ''}
    </section>`;
  }

  /* Cria na estante da pessoa a obra do clube, sem arquivo, para quem lê no papel. */
  function guardarObra(k) {
    const novo = { id: id(), titulo: k.livro_titulo, autor: k.livro_autor || '', isbn: k.livro_isbn || '', descricao: '', capa: '', paginas: 0,
      pagina: 0, nota: 0, anotacoes: '', status: 'lendo', adicionado: Date.now() };
    dados.livros.unshift(novo);
    return novo;
  }

  const usarExemplar = (cid, livroId) => guardarPrefs({ livros: { ...prefs().livros, [cid]: livroId } });

  function telaUm(k) {
    const l = meuLivro(k), p = prefs(), dono = k.dono === Clubes.eu();
    let conversas = raizes(k).sort(Margens.porPosicao);
    if (ordem === 'pagina') conversas.sort((a, b) => (a.pagina ?? 1e6) - (b.pagina ?? 1e6));
    if (ordem === 'recentes') { const ult = r => [r, ...respostas(k, r)].at(-1).criado; conversas.sort((a, b) => String(ult(b)).localeCompare(String(ult(a)))); }
    if (ordem === 'minhas') conversas = conversas.filter(r => [r, ...respostas(k, r)].some(c => c.autor === Clubes.eu()));
    const revisar = dono ? k.comentarios.filter(c => c.sinalizado) : [];
    tela.innerHTML = `<div class="leitura mg">${topo(k.nome, `${k.livro_titulo}${k.livro_autor ? ' · ' + k.livro_autor : ''}`, 'lista')}
      ${falha ? `<p class="erro" role="alert">${explicar(falha)}</p>` : ''}
      ${cartaoLeitura(k, l)}
      <div class="mg-gente">${k.membros.map(m => `<button data-pf="${m.usuario}" aria-label="Ver perfil de ${esc(m.nome)}">${avatarDe(k, { autor: m.usuario, autor_nome: m.nome })}${esc(m.nome)}</button>`).join('')}</div>
      <p class="mg-convite">Convite: <b>${esc(k.codigo)}</b> <button data-mg="copiar" data-v="${esc(k.codigo)}">Copiar</button></p>
      ${novidades(k).map(n => `<button class="mg-aviso" data-mg="conversa" data-c="${k.id}" data-v="${n.raiz}">${esc(n.texto)}</button>`).join('')}
      ${revisar.length ? `<p class="mg-aviso">${plural1(revisar.length, 'aviso de spoiler', 'avisos de spoiler')} para você revisar.</p>
        ${revisar.map(c => `<button class="mg-cartao mg-oculto" data-mg="conversa" data-c="${k.id}" data-v="${c.pai || c.id}"><small>${esc(Margens.onde(c, true))}</small><p>Abrir para revisar</p></button>`).join('')}` : ''}

      <button class="botao sec" data-mg="escrever" data-c="${k.id}">Adicionar comentário</button>
      ${Clubes.rascunhos().filter(r => r.clube_id === k.id).map(cartaoRascunho).join('')}

      <h2>Comentários da leitura</h2>
      <div class="mg-filtros" role="group" aria-label="Organizar">${ORDENS.map(([v, t]) => `<button data-mg="ordem" data-v="${v}" aria-pressed="${ordem === v}">${t}</button>`).join('')}</div>
      ${conversas.map(r => cartaoConversa(k, r)).join('') || '<p class="fraco">Ainda não há comentários.</p>'}

      <details class="mg-ajustes"><summary>Ajustes do clube</summary>
        ${opcoesDeLeitura(p)}
        <label class="marcar"><input type="checkbox" data-mg-muda="mudo" data-v="${k.id}" ${p.mudos.includes(k.id) ? 'checked' : ''}> Silenciar novidades deste clube</label>
        ${dono && k.membros.length > 1 ? `<h3>Participantes</h3>${k.membros.filter(m => m.usuario !== k.dono).map(m => `<div class="mg-membro">${avatarDe(k, { autor: m.usuario, autor_nome: m.nome })}<span>${esc(m.nome)}</span><button data-mg="remover-membro" data-c="${k.id}" data-v="${m.usuario}">Remover</button></div>`).join('')}` : ''}
        ${dono ? `<button class="botao sec" data-mg="novo-codigo" data-v="${k.id}">Gerar novo código de convite</button>` : ''}
        ${dono ? `<button class="botao perigo" data-mg="apagar-clube" data-v="${k.id}">Apagar o clube</button>`
        : `<button class="botao perigo" data-mg="sair-clube" data-v="${k.id}">Sair do clube</button>`}
      </details>
    </div>`;
  }

  const opcoesDeLeitura = p => `<label>Mostrar comentários dos amigos no leitor<select data-mg-muda="modo">
      ${[['nao', 'Desativado'], ['liberados', 'Só os que já posso ler'], ['novas', 'Os que já posso ler e avisar novidades']].map(([v, t]) => `<option value="${v}" ${p.modo === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label class="marcar"><input type="checkbox" data-mg-muda="ocultar" ${p.ocultar ? 'checked' : ''}> Ocultar spoilers automaticamente</label>
    <label class="marcar"><input type="checkbox" data-mg-muda="revelar" ${p.revelar ? 'checked' : ''}> Permitir revelar comentários manualmente</label>`;

  /* ---------- criar e entrar ---------- */
  function folhaClube(novo) {
    const livros = dados.livros;
    abrirFolha(`<form class="d-form mg-folha" data-mg-form="${novo ? 'criar' : 'entrar'}" novalidate><h2>${novo ? 'Criar clube' : 'Entrar com um convite'}</h2>
      ${novo ? `<label>Nome do clube<input name="nome" maxlength="60" required></label>
        ${livros.length ? `<label>Livro<select name="livro" data-mg-muda="obra">${livros.map(l => `<option value="${l.id}">${esc(l.titulo)}</option>`).join('')}<option value="">Outro livro (digitar os dados)</option></select></label>` : ''}
        <div class="mg-obra" ${livros.length ? 'hidden' : ''}><label>Título do livro<input name="titulo" maxlength="200"></label>
          <label>Autor<input name="autor" maxlength="200"></label><label>ISBN (opcional)<input name="isbn" maxlength="20" inputmode="numeric"></label></div>`
      : '<label>Código do convite<input name="codigo" maxlength="12" autocapitalize="characters" autocomplete="off" required></label>'}
      <p class="fraco">Os participantes veem seu nome (“${esc(dados.perfil?.nome || 'Leitor')}”), sua foto e o que você publicar. Estante, tempos, notas e arquivos continuam só seus.</p>
      <p class="erro" role="alert" hidden></p><button class="dourado">${novo ? 'Criar' : 'Entrar'}</button>
      <button type="button" class="botao sec" data-acao="fechar">Cancelar</button></form>`);
  }

  /* ---------- escrever ---------- */
  /* ref = { livroId, pos, capitulo, pct, pagina, texto, cor, destaque } */
  function folhaEscrever(clubeId, ref = {}, rascunho = null) {
    const l = ref.livroId ? livro(ref.livroId) : null;
    const opcoes = rascunho ? [Clubes.clube(rascunho.clube_id)].filter(Boolean) : clubeId ? [Clubes.clube(clubeId)].filter(Boolean) : l ? clubesDoLivro(l) : Clubes.lista();
    if (!opcoes.length) return abrirFolha(`<div class="d-form"><p>Entre em um clube para compartilhar comentários sobre esta leitura.</p>
      <button class="dourado" data-mg="clubes">Ver clubes</button><button class="botao sec" data-acao="fechar">Fechar</button></div>`);
    const k = opcoes[0];
    const c = rascunho || {
      id: uid(), capitulo: (ref.capitulo || '').slice(0, 80), capitulo_num: Margens.capituloNum(ref.capitulo), pagina: ref.pagina || null,
      pct: ref.pct ?? null, pos: ref.pos || null, texto: ref.texto || '', cor: ref.destaque ? ref.cor || 'dourado' : '',
    };
    const livroDe = l || meuLivro(k), fisico = !c.pos || c.pos.formato === 'fisico';
    painelAtual = { base: c, livroId: livroDe?.id || '' };
    abrirFolha(`<form class="d-form mg-folha" data-mg-form="publicar" novalidate><h2>${ref.destaque ? 'Compartilhar destaque' : 'Comentar no clube'}</h2>
      <p class="mg-ref"><b>${esc(livroDe?.titulo || k.livro_titulo)}</b><span>${esc(Margens.onde(c))}</span></p>
      <label>Clube<select name="clube">${opcoes.map(x => `<option value="${x.id}">${esc(x.nome)}</option>`).join('')}</select></label>
      <label>${ref.destaque ? 'Comentário (opcional)' : 'Sua observação'}<textarea name="texto" rows="4" maxlength="2000" placeholder="Escreva seu comentário...">${esc(c.texto)}</textarea></label>
      <p class="fraco">Vão para os participantes do clube: seu nome, sua foto, este texto e o ponto do livro. O trecho, o arquivo e suas outras notas não vão.</p>
      <div class="l-dupla"><label>Capítulo<input name="capitulo_num" type="number" min="0" max="999" inputmode="numeric" value="${c.capitulo_num ?? ''}"></label>
        ${fisico ? `<label>Página (opcional)<input name="pagina" type="number" min="1" inputmode="numeric" value="${c.pagina ?? ''}"></label>` : ''}</div>
      ${fisico ? '<p class="fraco">A página vale para a sua edição física.</p>' : ''}
      ${ref.destaque || c.cor ? `<fieldset class="mg-cores"><legend>Cor do destaque</legend>${Object.entries(CORES_DESTAQUE).map(([n, cor]) => `<label><input type="radio" name="cor" value="${n}" ${n === c.cor ? 'checked' : ''}><i style="background:${cor}"></i><span>${n}</span></label>`).join('')}</fieldset>` : ''}
      ${camposSpoiler(c)}
      <p class="erro" role="alert" hidden></p><button class="dourado">Publicar comentário</button>
      <button type="button" class="botao sec" data-acao="fechar">Cancelar</button></form>`);
  }

  const camposSpoiler = c => `<label class="marcar"><input type="checkbox" name="spoiler" ${c.spoiler ? 'checked' : ''}> Contém spoiler</label>
    <div class="mg-spoiler"><div class="l-dupla"><label>Até o capítulo<input name="sp_cap" type="number" min="0" max="999" inputmode="numeric" value="${c.spoiler_ref?.capitulo_num ?? ''}"></label>
      <label>ou página<input name="sp_pag" type="number" min="1" inputmode="numeric" value="${c.spoiler_ref?.pagina ?? ''}"></label></div>
      <label>Contexto (opcional)<input name="sp_obs" maxlength="100" value="${esc(c.spoiler_ref?.obs || '')}"></label>
      <p class="fraco">Sem capítulo nem página, fica escondido até a pessoa escolher revelar.</p></div>`;

  const numero = v => String(v ?? '').trim() === '' ? null : Math.max(0, Math.round(+v));
  function lerSpoiler(f, pos) {
    const d = new FormData(f);
    if (!d.get('spoiler')) return { spoiler: false, spoiler_ref: null };
    const capitulo_num = numero(d.get('sp_cap')), pagina = numero(d.get('sp_pag')) || null;
    return { spoiler: true, spoiler_ref: { capitulo_num, pagina, obs: String(d.get('sp_obs') || '').trim(), ...(pagina && pos ? { pos: { formato: pos.formato, hash: pos.hash, isbn: pos.isbn } } : {}) } };
  }
  function doFormulario(f) {
    const d = new FormData(f), base = painelAtual.base, k = Clubes.clube(d.get('clube'));
    const pagina = d.has('pagina') ? numero(d.get('pagina')) || null : base.pagina;
    const l = painelAtual.livroId && livro(painelAtual.livroId);
    const pos = base.pos || (pagina || numero(d.get('capitulo_num')) != null ? { formato: 'fisico', isbn: l?.isbn || '' } : null);
    return { ...base, clube_id: k.id, texto: String(d.get('texto') || '').trim(), capitulo_num: numero(d.get('capitulo_num')), pagina, pos,
      cor: d.get('cor') || base.cor || '', ...lerSpoiler(f, pos) };
  }

  /* ---------- conversa ---------- */
  function mensagem(k, c, raiz) {
    const est = estadoDe(k, c, raiz), meu = c.autor === Clubes.eu(), dono = k.dono === Clubes.eu(), p = prefs();
    if (!Margens.visivel(est)) return `<article class="mg-msg mg-oculto ${raiz ? 'resposta' : ''}"><p>${Margens.MOTIVOS[est]}</p>
      ${p.revelar ? `<button data-mg="revelar" data-v="${c.id}">Revelar mesmo assim</button>` : ''}${revisao(c, dono)}</article>`;
    const reacoes = k.reacoes.filter(r => r.comentario_id === c.id);
    return `<article class="mg-msg ${raiz ? 'resposta' : ''}" ${c.cor ? `style="--marca:${CORES_DESTAQUE[c.cor]}"` : ''}>
      <header>${Leitor.aberto() || !k.membros.some(m => m.usuario === c.autor) ? `${avatarDe(k, c)}<b>${esc(c.autor_nome)}</b>` : `<button class="mg-autor" data-pf="${c.autor}" aria-label="Ver perfil de ${esc(c.autor_nome)}">${avatarDe(k, c)}<b>${esc(c.autor_nome)}</b></button>`}<small>${quandoFoi(c.criado)}${c.editado ? ' · editado' : ''}</small></header>
      ${c.apagado ? '<p class="fraco">Comentário removido pelo autor.</p>' : `
      ${c.spoiler && c.spoiler_ref?.obs ? `<small class="mg-obs">Spoiler: ${esc(c.spoiler_ref.obs)}</small>` : ''}
      <p>${c.para ? `<em>@${esc(c.para)}</em> ` : ''}${esc(c.texto || 'Destacou este trecho.')}</p>
      <div class="mg-reacoes">${REACOES.map(([t, nome, sinal]) => {
        const n = reacoes.filter(r => r.tipo === t).length;
        return `<button data-mg="reagir" data-v="${c.id}" data-t="${t}" aria-label="${nome}${n ? ', ' + n : ''}" title="${nome}" aria-pressed="${reacoes.some(r => r.tipo === t && r.usuario === Clubes.eu())}">${sinal}${n ? ` ${n}` : ''}</button>`;
      }).join('')}
      <button data-mg="responder" data-v="${c.id}">Responder</button>
      ${meu ? `<button data-mg="editar" data-v="${c.id}">Editar</button><button data-mg="excluir" data-v="${c.id}">Excluir</button>`
        : c.sinalizado ? '' : `<button data-mg="sinalizar" data-v="${c.id}">Avisar spoiler</button>`}</div>`}
      ${revisao(c, dono)}</article>`;
  }
  const revisao = (c, dono) => dono && c.sinalizado ? `<div class="mg-acoes"><button data-mg="revisar" data-v="${c.id}" data-t="sim">É spoiler</button><button data-mg="revisar" data-v="${c.id}" data-t="nao">Não é spoiler</button></div>` : '';

  function folhaConversa(cid, rid) {
    const k = Clubes.clube(cid), raiz = k?.comentarios.find(c => c.id === rid);
    if (!raiz) { if (folha.open) folha.close(); return; }
    const antes = folha.open && painelAtual?.raiz === rid ? folha.querySelector('textarea')?.value : '';
    painelAtual = { clube: cid, raiz: rid, para: painelAtual?.raiz === rid ? painelAtual.para : null };
    const est = estadoDe(k, raiz), l = meuLivro(k), visivel = Margens.visivel(est);
    const pendente = Clubes.rascunhos().find(r => r.pai === rid);
    const aqui = l && Margens.mesmoArquivo(raiz, l.digital?.hash);
    if (visivel && novas(k, raiz)) guardarPrefs({ vistos: { ...prefs().vistos, [rid]: Date.now() } });
    const para = painelAtual.para && k.comentarios.find(c => c.id === painelAtual.para);
    abrirFolha(`<div class="d-form mg-folha"><h2>Discussão do trecho</h2>
      <p class="mg-ref"><b>${esc(k.nome)}</b><span>${esc(Margens.onde(raiz, !visivel))}</span></p>
      ${mensagem(k, raiz)}
      ${visivel ? respostas(k, raiz).map(c => mensagem(k, c, raiz)).join('') : ''}
      ${visivel ? `<form data-mg-form="responder" novalidate>
        ${para ? `<p class="mg-para">Respondendo a ${esc(para.autor_nome)}: “${esc(para.texto.slice(0, 80))}” <button type="button" data-mg="sem-para">×</button></p>` : ''}
        <label>Sua resposta<textarea name="texto" rows="2" maxlength="2000" placeholder="Escrever uma resposta...">${esc(antes || pendente?.texto || '')}</textarea></label>
        ${camposSpoiler(pendente || {})}
        <p class="erro" role="alert" hidden>${pendente ? 'Sua resposta ainda não foi publicada. Toque em Enviar para tentar de novo.' : ''}</p>
        <button class="dourado">Enviar</button></form>` : ''}
      ${aqui ? `<button class="botao sec" data-mg="trecho" data-v="${rid}">Voltar ao trecho</button>` : raiz.pos?.hash ? '<p class="fraco">Não foi possível localizar esta passagem na sua edição. Você pode consultar a conversa por aqui.</p>' : ''}
      <button class="botao sec" data-mg="clube" data-v="${cid}">Abrir no clube</button>
      <button class="botao sec" data-acao="fechar">${Leitor.aberto() ? 'Voltar ao livro' : 'Fechar'}</button></div>`);
  }

  function folhaEditar(k, c) {
    painelAtual = { ...painelAtual, editando: c };
    abrirFolha(`<form class="d-form mg-folha" data-mg-form="editar" novalidate><h2>Editar comentário</h2>
      <p class="fraco">A alteração aparece para os participantes do clube.</p>
      <label>Texto<textarea name="texto" rows="4" maxlength="2000">${esc(c.texto)}</textarea></label>
      ${camposSpoiler(c)}<p class="erro" role="alert" hidden></p><button class="dourado">Salvar</button>
      <button type="button" class="botao sec" data-mg="conversa" data-c="${k.id}" data-v="${c.pai || c.id}">Cancelar</button></form>`);
  }

  /* ---------- no leitor ---------- */
  let leitura = null; // { livroId, tique }
  const contexto = () => Leitor.contexto?.();

  /* Conversas do livro aberto que a pessoa já pode ler. O que está escondido não ganha indicador. */
  function doLivro(l) {
    return clubesDoLivro(l).flatMap(k => raizes(k).filter(r => Margens.visivel(estadoDe(k, r))).map(r => ({ k, r })));
  }
  function aquiNaTela(c) {
    return doLivro(livro(c.id)).filter(({ r }) => {
      if (Margens.mesmoArquivo(r, c.hash)) return c.motor?.naTela(r.pos) || false;
      // outra edição ou livro físico: só pela referência do capítulo, nunca por um ponto exato
      return r.capitulo_num != null && r.capitulo_num === Margens.capituloNum(c.pos?.capitulo);
    });
  }
  function pintar() {
    const c = contexto();
    if (!c?.motor) return;
    let chip = c.el.querySelector('.mg-chip');
    const ligado = prefs().modo !== 'nao', l = livro(c.id);
    const todas = ligado ? doLivro(l) : [];
    c.motor.conversas(todas.filter(({ r }) => Margens.mesmoArquivo(r, c.hash)).map(({ k, r }) => ({
      id: r.id, pos: r.pos, n: 1 + respostas(k, r).length, nova: prefs().modo === 'novas' && !prefs().mudos.includes(k.id) && novas(k, r) > 0, onde: Margens.onde(r),
      cor: r.cor && !r.apagado && r.autor !== Clubes.eu() ? r.cor : '', // o meu destaque o leitor já pinta
    })));
    // no PDF, o que tem página já ganhou balão na margem: o botão flutuante fica para o resto
    const aqui = ligado ? aquiNaTela(c).filter(({ r }) => !(c.formato === 'pdf' && Margens.mesmoArquivo(r, c.hash))) : [];
    if (!aqui.length) return chip?.remove();
    if (!chip) {
      chip = document.createElement('button');
      chip.className = 'mg-chip';
      chip.dataset.mg = 'aqui';
      c.el.append(chip);
    }
    const fresca = prefs().modo === 'novas' && aqui.some(({ k, r }) => !prefs().mudos.includes(k.id) && novas(k, r));
    chip.classList.toggle('nova', fresca);
    chip.setAttribute('aria-label', `${plural1(aqui.length, 'discussão disponível', 'discussões disponíveis')} aqui${fresca ? ', com novidades' : ''}`);
    chip.innerHTML = `${ico}<span>${aqui.length}</span>`;
  }

  function folhaLista(itens, titulo) {
    abrirFolha(`<div class="d-form mg-folha"><h2>${titulo}</h2>
      ${itens.map(({ k, r }) => cartaoConversa(k, r)).join('') || '<p class="fraco">Ainda não há comentários nesta passagem.</p>'}
      <button class="dourado" data-mg="ponto">Adicionar comentário</button>
      <button class="botao sec" data-acao="fechar">Voltar ao livro</button></div>`);
  }
  function folhaDoLeitor() {
    const c = contexto(), l = livro(c.id), ks = clubesDoLivro(l);
    abrirFolha(`<div class="d-form mg-folha"><h2>Comentários do clube</h2>
      ${ks.length ? `${opcoesDeLeitura(prefs())}
        ${doLivro(l).sort((a, b) => Margens.porPosicao(a.r, b.r)).map(({ k, r }) => cartaoConversa(k, r)).join('') || '<p class="fraco">Ainda não há comentários que você já possa ler.</p>'}
        <button class="dourado" data-mg="ponto">${c.formato === 'pdf' ? 'Comentar esta página' : 'Comentar este ponto'}</button>
        ${ks.map(k => `<button class="botao sec" data-mg="clube" data-v="${k.id}">Abrir ${esc(k.nome)}</button>`).join('')}`
      : '<p class="fraco">Entre em um clube para compartilhar comentários sobre esta leitura.</p><button class="botao sec" data-mg="clubes">Ver clubes</button>'}
      <button class="botao sec" data-acao="fechar">Voltar ao livro</button></div>`);
  }

  /* A posição de um trecho ou da página aberta, sem nenhum texto do livro. */
  function referencia(c, sel) {
    const p = sel || c.pos || {};
    const pos = c.formato === 'pdf' ? { formato: 'pdf', hash: c.hash, pagina: p.pagina, ...(sel?.rects ? { rects: sel.rects.slice(0, 12) } : {}) } : { formato: 'epub', hash: c.hash, cfi: p.cfi };
    return { livroId: c.id, pos, capitulo: p.capitulo || '', pct: p.pct ?? null, pagina: p.pagina || null };
  }
  const comentarSelecao = sel => folhaEscrever('', referencia(contexto(), sel));

  async function ligarLeitor(livroId) {
    clearInterval(leitura?.tique);
    leitura = { livroId, tique: setInterval(() => { if (!document.hidden) recarregarLeitor(); }, 60000) };
    pintar();
    await recarregarLeitor(true);
  }
  async function recarregarLeitor(primeira) {
    const l = leitura && livro(leitura.livroId);
    if (!l || !Clubes.ligado()) return;
    // só os clubes deste livro; na primeira vez, a lista também
    const ids = clubesDoLivro(l).map(k => k.id);
    if (!ids.length && !primeira) return;
    try { await Clubes.carregar(ids); } catch { return; } // ler não para por causa dos comentários
    pintar();
  }
  function desligarLeitor() { clearInterval(leitura?.tique); leitura = null; }

  /* ---------- eventos ---------- */
  const mostrarFalha = (f, texto) => { const el = f.querySelector('.erro'); if (el) { el.textContent = texto; el.hidden = false; } };
  const atual = () => { const k = Clubes.clube(painelAtual?.clube); return k && { k, raiz: k.comentarios.find(c => c.id === painelAtual.raiz) }; };
  const depois = () => { redesenhar(); pintar(); };
  const reabrir = () => { if (folha.open && painelAtual?.raiz) folhaConversa(painelAtual.clube, painelAtual.raiz); depois(); };

  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-mg]');
    if (!b) return;
    const { mg: acao, v, c: cid, t } = b.dataset;
    const fechar = () => { if (folha.open) folha.close(); };
    const acharC = () => Clubes.lista().flatMap(k => k.comentarios).find(x => x.id === v);
    try {
      if (acao === 'clubes') { fechar(); if (Leitor.aberto()) Leitor.fechar(); aba = 'minha'; return abrirClubes(); }
      if (acao === 'sair-tela') { vista = null; desenhar(); return scrollTo(0, 0); }
      if (acao === 'lista') { aberto = ''; desenhar(); return scrollTo(0, 0); }
      if (acao === 'clube') return abrirClube(v);
      if (acao === 'novo-clube') return folhaClube(true);
      if (acao === 'convite') return folhaClube(false);
      if (acao === 'ler') return Leitor.abrir(meuLivro(Clubes.clube(cid)).id); // ao fechar, a pessoa volta para o clube
      if (acao === 'arquivo') {
        const k = Clubes.clube(cid);
        return Arquivos.escolherPara(meuLivro(k)?.id || '', { titulo: k.livro_titulo, autor: k.livro_autor, isbn: k.livro_isbn },
          livroId => { usarExemplar(cid, livroId); desenhar(); });
      }
      if (acao === 'fisico' || acao === 'cronometro') {
        const k = Clubes.clube(cid), l = meuLivro(k) || guardarObra(k);
        guardarPrefs({ livros: { ...prefs().livros, [cid]: l.id }, fisico: { ...prefs().fisico, [cid]: true } });
        if (l.status === 'quero') { mudarStatus(l, 'lendo'); salvar(); }
        irParaCronometro(l.id, 'clubes');
        if (dados.cronometro && dados.cronometro.livro !== l.id) avisarSalvo('Você já tem outra leitura em andamento.');
        return;
      }
      if (acao === 'catalogo') return acessoDoCatalogo(Clubes.clube(cid))?.abrir();
      if (acao === 'ordem') { ordem = v; return desenhar(); }
      if (acao === 'copiar') return void navigator.clipboard?.writeText(v).then(() => avisarSalvo('Convite copiado'), () => avisarSalvo('Não consegui copiar'));
      if (acao === 'escrever') return folhaEscrever(cid, { livroId: meuLivro(Clubes.clube(cid))?.id });
      if (acao === 'conversa') { painelAtual = { raiz: v }; return folhaConversa(cid, v); }
      if (acao === 'menu-leitor') return folhaDoLeitor();
      if (acao === 'aqui') { const lista = aquiNaTela(contexto()); if (lista.length === 1) { painelAtual = {}; return folhaConversa(lista[0].k.id, lista[0].r.id); } return folhaLista(lista, 'Comentários do trecho'); }
      if (acao === 'ponto') return folhaEscrever('', referencia(contexto()));
      if (acao === 'revelar') { guardarPrefs({ revelados: [...new Set([...prefs().revelados, v])] }); return reabrir(); }
      if (acao === 'responder') { painelAtual.para = v; reabrir(); return folha.querySelector('textarea')?.focus(); }
      if (acao === 'sem-para') { painelAtual.para = null; return reabrir(); }
      if (acao === 'editar') return folhaEditar(atual().k, acharC());
      if (acao === 'excluir') {
        const c = acharC(), tem = Clubes.clube(c.clube_id).comentarios.some(x => x.pai === c.id);
        if (!confirm(tem ? 'Excluir seu comentário? As respostas dos outros continuam, com o aviso de que o original foi removido.' : 'Excluir seu comentário?')) return;
        await Clubes.excluir(c); return reabrir();
      }
      if (acao === 'reagir') { b.disabled = true; await Clubes.reagir(acharC(), t); return reabrir(); }
      if (acao === 'sinalizar') { if (!confirm('Avisar o responsável pelo clube de que este comentário tem spoiler?')) return; await Clubes.sinalizar(acharC()); return reabrir(); }
      if (acao === 'revisar') { await Clubes.revisar(acharC(), t === 'sim'); return reabrir(); }
      if (acao === 'trecho') {
        const { k, raiz } = atual(), l = meuLivro(k);
        fechar();
        if (Leitor.aberto() === l.id) return void contexto().motor?.ir(raiz.pos);
        return Leitor.abrir(l.id, raiz.pos);
      }
      if (acao === 'enviar') { b.disabled = true; await Clubes.publicar(Clubes.rascunhos().find(r => r.id === v)); avisarSalvo('✓ Publicado'); return depois(); }
      if (acao === 'descartar') { if (confirm('Descartar este rascunho?')) { Clubes.descartar(v); depois(); } return; }
      if (acao === 'sair-clube') { if (!confirm('Sair do clube? Você deixa de ver as conversas. O que você já publicou continua lá para os outros; apague antes o que não quiser deixar.')) return; await Clubes.sairDo(v); aberto = ''; return desenhar(); }
      if (acao === 'remover-membro') {
        const m = Clubes.clube(cid).membros.find(x => x.usuario === v);
        if (!confirm(`Remover ${m.nome} do clube? A pessoa deixa de ver as conversas; o que já escreveu continua. Quem tem o código do convite consegue entrar de novo.`)) return;
        await Clubes.remover(cid, v); avisarSalvo('Participante removido'); return desenhar();
      }
      if (acao === 'novo-codigo') {
        if (!confirm('Gerar um novo código? O código atual deixa de funcionar. Quem já está no clube continua.')) return;
        try { await Clubes.trocarCodigo(v); }
        catch (erro) { return avisarSalvo(erro.semBanco ? 'Falta colar o trecho novo no Supabase.' : explicar(erro)); }
        desenhar(); return avisarSalvo('✓ Código novo');
      }
      if (acao === 'apagar-clube') { if (!confirm('Apagar o clube e todas as conversas dele, de todos os participantes? Isso não pode ser desfeito.')) return; await Clubes.apagarClube(v); aberto = ''; return desenhar(); }
      if (acao === 'do-livro') { const l = livro(v); if (l) { aba = 'minha'; abrirClubes(); } return; }
      if (acao === 'do-diario') {
        const r = registro(v); if (!r) return;
        // só o texto escrito pela pessoa; o trecho citado do livro fica no diário
        const texto = r.tipo === 'citacao' ? r.comentario || '' : r.texto;
        return folhaEscrever('', { livroId: r.livro, pos: r.pos ? { formato: r.pos.edicao?.formato, hash: r.pos.hash, ...(r.pos.cfi ? { cfi: r.pos.cfi } : { pagina: r.pos.pagina }) } : null,
          capitulo: r.capitulo, pagina: +r.pagina || r.pos?.pagina || null, pct: r.pos?.pct ?? null, texto });
      }
      if (acao === 'do-destaque') {
        const m = (dados.marcas || []).find(x => x.id === v); if (!m) return;
        return folhaEscrever('', { livroId: m.livro, destaque: true, cor: m.cor, capitulo: m.capitulo, pct: m.pct ?? null, pagina: m.pos.pagina || null,
          pos: { formato: m.edicao?.formato, hash: m.hash, ...(m.pos.cfi ? { cfi: m.pos.cfi } : { pagina: m.pos.pagina, rects: m.pos.rects?.slice(0, 12) }) } });
      }
    } catch (erro) { b.disabled = false; avisarSalvo(explicar(erro)); }
  });

  document.addEventListener('change', e => {
    const campo = e.target.dataset.mgMuda;
    if (!campo) return;
    if (campo === 'obra') return void (e.target.closest('form').querySelector('.mg-obra').hidden = !!e.target.value);
    const { value: v, checked } = e.target, alvo = e.target.dataset.v;
    if (campo === 'capitulo') { const l = livro(alvo); l.capituloAtual = numero(v) || 0; salvar(); }
    else if (campo === 'exemplar') guardarPrefs({ livros: { ...prefs().livros, [alvo]: v } });
    else if (campo === 'modo') guardarPrefs({ modo: v });
    else if (campo === 'mudo') guardarPrefs({ mudos: checked ? [...new Set([...prefs().mudos, alvo])] : prefs().mudos.filter(x => x !== alvo) });
    else guardarPrefs({ [campo]: checked });
    e.target.blur();
    if (!folha.open) desenhar();
    pintar();
  });

  // o que a pessoa escreve fica guardado enquanto digita
  document.addEventListener('input', e => {
    const f = e.target.closest('[data-mg-form]');
    if (!f) return;
    if (f.dataset.mgForm === 'publicar') { const c = doFormulario(f); if (c.texto) Clubes.guardarRascunho(c); }
  });

  document.addEventListener('submit', async e => {
    const f = e.target.closest('[data-mg-form]');
    if (!f) return;
    e.preventDefault();
    const tipo = f.dataset.mgForm, d = new FormData(f), botao = f.querySelector('.dourado');
    if (botao.disabled) return;
    const texto = String(d.get('texto') || '').trim();
    let c;
    if (tipo === 'publicar') { c = doFormulario(f); if (!c.texto && !c.cor) return mostrarFalha(f, 'Escreva o comentário.'); }
    else if (tipo === 'responder') {
      if (!texto) return mostrarFalha(f, 'Escreva a resposta.');
      const { k, raiz } = atual(), para = k.comentarios.find(x => x.id === painelAtual.para);
      const antigo = Clubes.rascunhos().find(r => r.pai === raiz.id);
      c = { id: antigo?.id || uid(), clube_id: k.id, pai: raiz.id, para: para?.autor_nome || '', texto, ...lerSpoiler(f, raiz.pos) };
    } else if (tipo === 'criar' && !String(d.get('nome')).trim()) return mostrarFalha(f, 'Dê um nome ao clube.');
    else if (tipo === 'criar' && !livro(d.get('livro')) && !String(d.get('titulo')).trim()) return mostrarFalha(f, 'Escreva o título do livro.');
    else if (tipo === 'entrar' && !String(d.get('codigo')).trim()) return mostrarFalha(f, 'Escreva o código.');
    botao.disabled = true;
    try {
      if (tipo === 'criar' || tipo === 'entrar') {
        const eu = await meuCartao();
        if (tipo === 'criar') {
          const escolhido = livro(d.get('livro'));
          const l = escolhido || { titulo: String(d.get('titulo')).trim(), autor: String(d.get('autor')).trim(), isbn: String(d.get('isbn')).trim() };
          const k = await Clubes.criar({ p_nome: String(d.get('nome')).trim(), p_titulo: l.titulo.slice(0, 200), p_autor: (l.autor || '').slice(0, 200), p_isbn: (l.isbn || '').slice(0, 20), p_meu_nome: eu.nome, p_avatar: eu.foto });
          if (escolhido) usarExemplar(k.id, escolhido.id);
          return abrirClube(k.id);
        }
        const k = await Clubes.entrar({ p_codigo: String(d.get('codigo')).trim(), p_nome: eu.nome, p_avatar: eu.foto });
        return abrirClube(k.id);
      }
      if (tipo === 'editar') {
        const c0 = painelAtual.editando;
        if (!texto && !c0.cor) { botao.disabled = false; return mostrarFalha(f, 'Escreva o comentário.'); }
        await Clubes.editar(c0, { texto, ...lerSpoiler(f, c0.pos) });
        return reabrir();
      }
      await Clubes.publicar(c);
      avisarSalvo('✓ Publicado');
      if (tipo === 'responder') { f.querySelector('textarea').value = ''; painelAtual.para = null; return reabrir(); }
      folha.close();
      depois();
    } catch (erro) {
      botao.disabled = false;
      mostrarFalha(f, tipo === 'publicar' || tipo === 'responder' ? `Seu comentário não foi publicado. O texto foi preservado para você tentar novamente. ${explicar(erro)}` : explicar(erro));
    }
  });

  return { abrirClubes, telaClubes, ligarLeitor, desligarLeitor, pintar, comentarSelecao, clubesDoLivro, atualizar, prefs, meuCartao };
})();
