// Página do Perfil de Leitor: a minha, a de quem divide um clube comigo, e a prévia do que os outros veem.
const Perfil = (() => {
  const ENVIADO = 'leituras-perfil-enviado';
  let ver = { quem: '', como: false, volta: null, periodo: 'mes' };
  let outros = {}; // uid -> linha do banco, ou { erro }
  let semBanco = false, espera = 0;
  const CENTRO = .4; // altura do centro do túnel no cabeçalho

  const eu = () => Clubes.eu();
  const inicial = nome => esc(String(nome || '?').charAt(0).toUpperCase());
  const foto = (url, nome) => url ? `<img class="pf-foto" src="${esc(url)}" alt="Foto de ${esc(nome)}">` : `<span class="pf-foto" aria-hidden="true">${inicial(nome)}</span>`;
  const meusDados = () => ({ nome: String(dados.perfil?.nome || 'Leitor').slice(0, 40), avatar: /^data:image\//.test(dados.perfil?.foto || '') && dados.perfil.foto.length <= 60000 ? dados.perfil.foto : '' });
  const mesPorExtenso = chave => new Date(chave + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const horas = s => s >= 3600 ? `${Math.floor(s / 3600)} h` : `${Math.floor(s / 60)} min`;

  /* ---------- levar para a conta ---------- */
  function agendar() {
    if (!Clubes.ligado() || semBanco) return;
    clearTimeout(espera);
    espera = setTimeout(() => publicar().catch(() => { /* sem internet: vai na próxima mudança */ }), 2500);
  }
  async function publicar() {
    const antes = lerGuardado(ENVIADO, null);
    // só há o que mostrar para quem divide um clube
    if (!Clubes.ligado() || (!Clubes.lista().length && antes?.uid !== eu())) return;
    const linha = { ...meusDados(), publico: PerfilRegras.montar(dados, Date.now(), dados.perfil?.mostrar || {}, usuario.created_at || '') };
    const marca = JSON.stringify(linha);
    if (antes?.uid === eu() && antes.marca === marca) return;
    let { error } = await nuvem.from('perfis').insert({ usuario: eu(), ...linha });
    if (error?.code === '23505') ({ error } = await nuvem.from('perfis').update({ ...linha, atualizado: new Date().toISOString() }).eq('usuario', eu()));
    if (error) { if (['42P01', 'PGRST205'].includes(error.code)) semBanco = true; return; }
    localStorage.setItem(ENVIADO, JSON.stringify({ uid: eu(), marca }));
    // nome e foto que aparecem dentro dos clubes acompanham o perfil
    const cartao = await Conversas.meuCartao();
    for (const k of Clubes.lista()) {
      const m = k.membros.find(x => x.usuario === eu());
      if (!m || (m.nome === cartao.nome && (m.avatar || '') === cartao.foto)) continue;
      const r = await nuvem.from('membros').update({ nome: cartao.nome, avatar: cartao.foto }).eq('clube_id', k.id).eq('usuario', eu());
      if (!r.error) Object.assign(m, { nome: cartao.nome, avatar: cartao.foto });
    }
  }

  async function carregar(uid) {
    const { data, error } = await nuvem.from('perfis').select('*').eq('usuario', uid);
    if (error) outros[uid] = { erro: ['42P01', 'PGRST205'].includes(error.code) ? 'Os perfis compartilhados ainda não foram ativados no banco.' : 'Não consegui carregar este perfil agora.' };
    else outros[uid] = data?.[0] || {};
    if (vista === 'perfil' && ver.quem === uid) desenhar();
  }

  function abrir(quem) {
    if (Leitor.aberto()) return;
    if (folha.open) folha.close();
    const proprio = !quem || quem === 'eu' || quem === eu();
    ver = { quem: proprio ? '' : quem, como: false, volta: vista === 'perfil' ? ver.volta : vista, periodo: 'mes' };
    vista = 'perfil'; livroAberto = null;
    desenhar(); scrollTo(0, 0);
    if (!proprio) carregar(quem); else agendar();
  }

  /* ---------- o túnel do cabeçalho: a imagem fica parada e as estrelas vêm do centro ---------- */
  const Tunel = (() => {
    const calmo = matchMedia('(prefers-reduced-motion: reduce)');
    const tela2d = document.createElement('canvas');
    tela2d.className = 'pf-estrelas'; tela2d.setAttribute('aria-hidden', 'true');
    const nova = z => ({ a: Math.random() * 6.2832, r: .06 + Math.random() * .3, z: z ?? 1, v: .06 + Math.random() * .08, t: .5 + Math.random() * .7 });
    const estrelas = Array.from({ length: 70 }, () => nova(.15 + Math.random() * .85));
    let quadro = 0, antes = 0;
    function desenharEstrelas(agora) {
      quadro = 0;
      if (!tela2d.isConnected || document.hidden || calmo.matches) return;
      const passo = Math.min(.05, (agora - (antes || agora)) / 1000); antes = agora;
      const w = tela2d.clientWidth, h = tela2d.clientHeight, dpr = Math.min(2, devicePixelRatio || 1);
      if (tela2d.width !== Math.round(w * dpr)) tela2d.width = Math.round(w * dpr);
      if (tela2d.height !== Math.round(h * dpr)) tela2d.height = Math.round(h * dpr);
      const g = tela2d.getContext('2d'), cx = w / 2, cy = h * CENTRO, alcance = Math.max(w, h) * .2;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = 'round';
      for (const e of estrelas) {
        e.z -= e.v * passo;
        const d = e.r * alcance / e.z, x = cx + Math.cos(e.a) * d, y = cy + Math.sin(e.a) * d;
        if (e.z < .08 || x < 0 || x > w || y < 0 || y > h) { Object.assign(e, nova()); continue; }
        // aparece devagar no fundo e some perto da borda
        const borda = Math.min(1, Math.min(x, w - x, y, h - y) / 40), luz = Math.min(1, (1 - e.z) * 3) * borda;
        const rastro = d * .965;
        g.strokeStyle = `rgba(226,235,255,${(.85 * luz).toFixed(3)})`; g.lineWidth = e.t * (.6 + (1 - e.z) * 1.4);
        g.beginPath(); g.moveTo(cx + Math.cos(e.a) * rastro, cy + Math.sin(e.a) * rastro); g.lineTo(x, y); g.stroke();
      }
      quadro = requestAnimationFrame(desenharEstrelas);
    }
    const ligar = () => { if (!quadro) { antes = 0; quadro = requestAnimationFrame(desenharEstrelas); } };
    document.addEventListener('visibilitychange', () => { if (!document.hidden) ligar(); });
    calmo.addEventListener('change', () => { tela2d.width = 0; ligar(); });
    /* A tela é redesenhada, mas o mesmo canvas (e as mesmas estrelas) volta para o cabeçalho. */
    return { encaixar() { const capa = tela.querySelector('.pf-capa'); if (capa) { capa.append(tela2d); ligar(); } } };
  })();

  /* ---------- peças ---------- */
  const secao = (titulo, corpo, extra = '') => `<section class="pf-secao"><div class="cabecalho"><h2>${titulo}</h2>${extra}</div>${corpo}</section>`;

  function atividadeHtml(v) {
    if (!v.mes && !v.ofensiva) return '';
    const numeros = v.mes && (ver.periodo === 'mes' ? v.mes : v.total);
    const deOutroMes = v.mes && v.mes.chave !== dia(Date.now()).slice(0, 7);
    // a ofensiva de outra pessoa envelhece: só vale se foi contada hoje ou ontem
    const vale = v.ofensiva && v.ofensiva.em >= Atividade.somarDia(dia(Date.now()), -1);
    return secao('Atividade de leitura', `
      ${v.mes ? `<div class="pf-periodo" role="group" aria-label="Período">${[['mes', deOutroMes ? mesPorExtenso(v.mes.chave) : 'Este mês'], ['total', 'Total']]
        .map(([k, t]) => `<button data-pf-periodo="${k}" aria-pressed="${ver.periodo === k}">${t}</button>`).join('')}</div>
      <dl class="pf-numeros">${[[horas(numeros.segundos), 'de leitura'], [numeros.paginas, numeros.paginas === 1 ? 'página' : 'páginas'], [numeros.livros, numeros.livros === 1 ? 'livro concluído' : 'livros concluídos'], [numeros.dias, numeros.dias === 1 ? 'dia de leitura' : 'dias de leitura']]
        .map(([n, t]) => `<div><dt>${t}</dt><dd>${n}</dd></div>`).join('')}</dl>` : ''}
      ${v.ofensiva ? `<p class="pf-ofensiva">${vale ? `Ofensiva atual: <b>${plural(v.ofensiva.atual, 'dia', 'dias')}</b> · ` : ''}Maior: <b>${plural(v.ofensiva.recorde, 'dia', 'dias')}</b></p>` : ''}`);
  }

  function medalhasHtml(ids, proprio) {
    const lista = (ids || []).map(x => Jornada.CONQUISTAS.find(c => c.id === x)).filter(Boolean);
    if (!lista.length && !proprio) return '';
    return secao('Conquistas em destaque', `
      ${lista.length ? `<div class="pf-medalhas">${lista.map(c => `<figure>${medalhaArte(c, true)}<figcaption>${esc(c.nome)}</figcaption></figure>`).join('')}</div>`
        : '<p class="fraco">Suas medalhas aparecem aqui.</p>'}
      ${proprio ? `<div class="pf-linha">${lista.length ? '<button class="l-link" data-pf-acao="escolher">Escolher destaques</button>' : ''}<button class="l-link" data-pf-acao="todas">Ver todas</button></div>` : ''}`);
  }

  const livrosHtml = livros => livros?.length ? secao('Lendo atualmente', livros.map(l => `<div class="pf-livro">${capa(l)}<div><b>${esc(l.titulo)}</b><small>${esc(l.autor || '')}</small>
    ${l.pct != null ? `<small>${l.pagina ? `Página ${l.pagina} · ` : ''}${l.pct}%</small>` : ''}</div></div>`).join('')) : '';

  const clubesHtml = (titulo, lista) => lista.length ? secao(titulo, lista.map(k => `<button class="pf-clube" data-mg="clube" data-v="${k.id}"><b>${esc(k.nome)}</b><small>${esc(k.livro_titulo)}</small><i aria-hidden="true">›</i></button>`).join('')) : '';

  const cabeca = (nome, fotoHtml, v) => `<div class="pf-capa" aria-hidden="true"><img src="tunel.avif" alt=""></div><header class="pf-topo">${fotoHtml}<h1>${esc(nome)}</h1>
    ${v.nivel ? `<p class="pf-nivel">Nível ${v.nivel.numero} · ${esc(v.nivel.nome)}</p>` : ''}
    ${v.bio ? `<p class="pf-bio">${esc(v.bio)}</p>` : ''}
    ${v.desde ? `<p class="fraco">No app desde ${mesPorExtenso(v.desde.slice(0, 7))}</p>` : ''}</header>`;

  const voltar = (rotulo = 'Voltar') => `<button class="voltar" data-pf-acao="voltar">${traco('voltar')}${rotulo}</button>`;

  /* O que outra pessoa vê: só o que veio em `v`. A prévia usa esta mesma função. */
  function visaoDeFora(nome, avatarUrl, v, uid) {
    const comuns = Clubes.lista().filter(k => k.membros.some(m => m.usuario === uid));
    const corpo = medalhasHtml(v.conquistas, false) + atividadeHtml(v) + livrosHtml(v.livros);
    return `${cabeca(nome, foto(avatarUrl, nome), v)}${corpo || (v.bio || v.nivel ? '' : '<p class="fraco centro">Este leitor não compartilhou outras informações.</p>')}
      ${clubesHtml('Clubes em comum', comuns)}`;
  }

  /* Uma linha por preferência: o toque na linha inteira muda o interruptor. */
  const GRUPOS = [
    ['Informações pessoais', [['bio', 'Biografia', 'Sua descrição pessoal'], ['desde', 'Data de entrada', 'Quando você entrou no app']]],
    ['Perfil de leitor', [['nivel', 'Nível de leitor', 'Seu nível e título atual'], ['conquistas', 'Conquistas em destaque', 'Medalhas que você destacou'],
      ['estatisticas', 'Estatísticas', 'Horas, páginas e livros lidos'], ['ofensiva', 'Ofensiva', 'Sua sequência de leitura']]],
    ['Leitura', [['livros', 'Livros atuais', 'Livros que você está lendo'], ['progresso', 'Progresso dos livros', 'Sua página ou posição atual']]],
  ];
  const visibilidade = mostrar => `<section class="pf-secao pf-privacidade" aria-labelledby="pf-vis">
    <h2 id="pf-vis">Visibilidade do perfil</h2>
    <p class="pf-sobre">Escolha quais informações os participantes dos seus clubes podem ver. Nome e foto aparecem sempre.</p>
    ${GRUPOS.map(([titulo, itens]) => `<h3>${titulo}</h3>${itens.map(([k, nome, sobre]) => `<label class="pf-chave"><span><b>${nome}</b><small>${sobre}</small></span>
      <input type="checkbox" role="switch" data-pf-muda="${k}" ${mostrar[k] ? 'checked' : ''} ${k === 'progresso' && !mostrar.livros ? 'disabled' : ''}></label>`).join('')}`).join('')}
    ${semBanco ? '<p class="erro">Falta ativar os perfis no banco para os outros verem.</p>' : ''}
  </section>`;

  function tela_() {
    pintarPerfil();
    Tunel.encaixar();
  }
  function pintarPerfil() {
    if (ver.quem) {
      const k = Clubes.lista().find(x => x.membros.some(m => m.usuario === ver.quem)), m = k?.membros.find(x => x.usuario === ver.quem);
      const p = outros[ver.quem];
      const corpo = !m ? '<p class="fraco">Este perfil não está disponível.</p>'
        : visaoDeFora(p?.nome || m.nome, p?.avatar || m.avatar, p?.publico || {}, ver.quem);
      tela.innerHTML = `<div class="leitura pf">${voltar()}${p?.erro ? `<p class="erro" role="alert">${p.erro}</p>` : ''}${p || !m ? corpo : `${cabeca(m.nome, foto(m.avatar, m.nome), {})}<p class="fraco centro" role="status">Carregando…</p>`}</div>`;
      return;
    }
    const meu = meusDados(), mostrar = dados.perfil?.mostrar || {};
    if (ver.como) {
      tela.innerHTML = `<div class="leitura pf">${voltar('Voltar ao meu perfil')}<p class="pf-previa" role="status">É assim que os participantes dos seus clubes veem você.</p>
        ${visaoDeFora(meu.nome, meu.avatar, PerfilRegras.montar(dados, Date.now(), mostrar, usuario?.created_at || ''), eu())}</div>`;
      return;
    }
    // o meu mostra tudo, seja o que for que os outros possam ver
    const tudo = PerfilRegras.montar(dados, Date.now(), Object.fromEntries(PerfilRegras.OPCOES.map(([k]) => [k, true])), usuario?.created_at || '');
    const n = Jornada.nivel(somaSeg(dados.sessoes) / 60);
    tela.innerHTML = `<div class="leitura pf">${voltar()}
      ${cabeca(meu.nome, foto(dados.perfil?.foto, meu.nome), tudo)}
      <div class="pf-botoes"><button class="botao sec" data-pf-acao="editar">Editar perfil</button></div>
      <input type="file" id="foto-perfil" accept="image/*" hidden>
      ${medalhasHtml(tudo.conquistas, true)}
      <section class="pf-secao"><div class="pf-progresso"><div class="barra" role="progressbar" aria-label="Progresso para o próximo nível" aria-valuenow="${Math.floor(n.parte)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${n.parte}%"></i></div>
        <small>${n.prox ? `Faltam ${horas(Math.ceil(n.prox.minutos - n.minutos) * 60)} de leitura para ${n.prox.nome}` : 'Último nível alcançado'}</small></div></section>
      ${atividadeHtml(tudo)}
      ${livrosHtml(tudo.livros)}
      ${clubesHtml('Meus clubes', Clubes.lista())}
      ${visibilidade(mostrar)}
      <button class="l-link pf-como" data-pf-acao="como">Visualizar como outro leitor ›</button></div>`;
  }

  /* ---------- editar ---------- */
  const folhaEditar = () => abrirFolha(`<form class="d-form" data-pf-form="editar" novalidate><h2>Editar perfil</h2>
    <label class="botao sec" for="foto-perfil">Trocar foto</label>
    <label>Nome<input name="nome" maxlength="30" value="${esc(dados.perfil?.nome || '')}" required></label>
    <label>Biografia<textarea name="bio" maxlength="160" rows="3" placeholder="O que você gosta de ler?">${esc(dados.perfil?.bio || '')}</textarea></label>
    <p class="erro" role="alert" hidden></p><button class="dourado">Salvar</button><button type="button" class="botao sec" data-acao="fechar">Cancelar</button></form>`);

  function folhaDestaques() {
    const ganhas = Jornada.CONQUISTAS.filter(c => dados.conquistas?.[c.id]), atuais = PerfilRegras.destaques(dados);
    abrirFolha(`<form class="d-form" data-pf-form="destaques" novalidate><h2>Conquistas em destaque</h2>
      <p class="fraco">Escolha até ${PerfilRegras.MAX_DESTAQUES}.</p>
      <div class="pf-escolha">${ganhas.map(c => `<label>${medalhaArte(c, true)}<span>${esc(c.nome)}</span><input type="checkbox" name="c" value="${c.id}" ${atuais.includes(c.id) ? 'checked' : ''}></label>`).join('')}</div>
      <p class="erro" role="alert" hidden></p><button class="dourado">Salvar</button><button type="button" class="botao sec" data-acao="fechar">Cancelar</button></form>`);
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', e => {
    const quem = e.target.closest('[data-pf]');
    if (quem) return abrir(quem.dataset.pf);
    const periodo = e.target.closest('[data-pf-periodo]');
    if (periodo) { ver.periodo = periodo.dataset.pfPeriodo; return desenhar(); }
    const b = e.target.closest('[data-pf-acao]');
    if (!b) return;
    const acao = b.dataset.pfAcao;
    if (acao === 'editar') return folhaEditar();
    if (acao === 'escolher') return folhaDestaques();
    if (acao === 'como') ver.como = true;
    if (acao === 'voltar') { if (ver.como) ver.como = false; else vista = ver.volta; }
    if (acao === 'todas') { vista = null; aba = 'retro'; }
    desenhar(); scrollTo(0, 0);
  });

  document.addEventListener('change', e => {
    const k = e.target.dataset.pfMuda;
    if (!k) return;
    dados.perfil.mostrar = { ...dados.perfil.mostrar, [k]: e.target.checked };
    salvar();
    // sem redesenhar: o interruptor desliza e o foco fica onde está
    if (k === 'livros') tela.querySelector('[data-pf-muda=progresso]').disabled = !e.target.checked;
    avisarSalvo('✓ Salvo');
  });

  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-pf-form]');
    if (!f) return;
    e.preventDefault();
    const d = new FormData(f), erro = f.querySelector('.erro'), falhar = t => { erro.textContent = t; erro.hidden = false; };
    if (f.dataset.pfForm === 'editar') {
      const nome = String(d.get('nome')).trim();
      if (!nome) return falhar('Escreva o seu nome.');
      Object.assign(dados.perfil, { nome, bio: String(d.get('bio')).trim().slice(0, 160) });
    } else {
      const ids = d.getAll('c');
      if (ids.length > PerfilRegras.MAX_DESTAQUES) return falhar(`Escolha no máximo ${PerfilRegras.MAX_DESTAQUES}.`);
      dados.perfil.destaques = ids;
    }
    salvar(); folha.close(); desenhar(); avisarSalvo('✓ Perfil salvo');
  });

  return { abrir, telaPerfil: tela_, agendar, publicar, esquecer: () => { outros = {}; semBanco = false; localStorage.removeItem(ENVIADO); } };
})();
