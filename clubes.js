// Clubes: o que vai e vem do banco, a cópia guardada no aparelho e os rascunhos.
// Só comentários e a referência da posição são compartilhados; arquivos e notas privadas nunca.
const Clubes = (() => {
  const COPIA = 'leituras-clubes', RASCUNHOS = 'leituras-clube-rascunhos', PAGINA = 200;
  let copia = null;

  const eu = () => usuario?.id || dados.dono || '';
  const ligado = () => !!(nuvem && usuario);
  /* A cópia e os rascunhos são de uma conta: trocar de conta não mostra os da outra. */
  const guardado = chave => { const g = lerGuardado(chave, null); return g && g.uid === eu() ? g : null; };
  const lista = () => (copia?.uid === eu() ? copia : (copia = guardado(COPIA) || { uid: eu(), lista: [] })).lista;
  const guardarCopia = () => { try { localStorage.setItem(COPIA, JSON.stringify(copia)); } catch { /* sem espaço: fica só na memória */ } };
  const clube = cid => lista().find(k => k.id === cid);
  const esquecer = () => { copia = null; localStorage.removeItem(COPIA); localStorage.removeItem(RASCUNHOS); };

  const exigir = ({ data, error }) => {
    if (!error) return data;
    const e = new Error(error.message || 'falha');
    e.code = error.code;
    e.semBanco = ['42P01', 'PGRST202', 'PGRST205'].includes(error.code);
    throw e;
  };
  const tudo = async consulta => {
    const saida = [];
    for (let de = 0; ; de += PAGINA) {
      const parte = exigir(await consulta().range(de, de + PAGINA - 1)) || [];
      saida.push(...parte);
      if (parte.length < PAGINA) return saida;
    }
  };

  async function completar(k) {
    const deste = (t, ordem) => tudo(() => nuvem.from(t).select('*').eq('clube_id', k.id).order(ordem));
    const [membros, comentarios, reacoes, sinalizacoes] = await Promise.all([
      deste('membros', 'entrou'), deste('comentarios', 'criado'), deste('reacoes', 'comentario_id'), deste('sinalizacoes', 'comentario_id')]);
    return { ...k, membros, comentarios, reacoes, sinalizacoes };
  }

  /* Sem argumento, atualiza tudo; com ids, só os clubes pedidos. */
  async function carregar(ids) {
    if (!ligado()) return lista();
    const uid = eu();
    const meus = await tudo(() => nuvem.from('clubes').select('*').order('criado'));
    const novos = await Promise.all(meus.map(k => !ids || ids.includes(k.id) || !clube(k.id) ? completar(k) : clube(k.id)));
    if (eu() !== uid) return [];
    copia = { uid, lista: novos };
    guardarCopia();
    return novos;
  }

  /* ---------- rascunhos: o que foi escrito e ainda não saiu ---------- */
  const rascunhos = () => Object.values(guardado(RASCUNHOS)?.itens || {});
  const mexerRascunhos = fn => {
    const itens = guardado(RASCUNHOS)?.itens || {};
    fn(itens);
    try { localStorage.setItem(RASCUNHOS, JSON.stringify({ uid: eu(), itens })); } catch { /* sem espaço */ }
  };
  const guardarRascunho = c => mexerRascunhos(i => { i[c.id] = c; });
  const descartar = cid => mexerRascunhos(i => { delete i[cid]; });

  const CAMPOS = ['id', 'clube_id', 'pai', 'para', 'texto', 'capitulo', 'capitulo_num', 'pagina', 'pct', 'pos', 'spoiler', 'spoiler_ref', 'cor'];
  const enviando = new Set();
  /* O id nasce no aparelho: tentar de novo nunca publica duas vezes. */
  async function publicar(c) {
    guardarRascunho(c);
    if (!ligado() || !navigator.onLine) throw new Error('sem conexão');
    if (enviando.has(c.id)) return;
    enviando.add(c.id);
    try {
      const linha = { ...Object.fromEntries(CAMPOS.filter(k => c[k] !== undefined).map(k => [k, c[k]])), autor: eu() };
      const { error } = await nuvem.from('comentarios').insert(linha);
      if (error && error.code !== '23505') exigir({ error });
      descartar(c.id);
    } finally { enviando.delete(c.id); }
    await carregar([c.clube_id]).catch(() => {});
  }

  async function editar(c, novo) {
    exigir(await nuvem.from('comentarios').update(novo).eq('id', c.id));
    await carregar([c.clube_id]);
  }
  /* Com respostas, o texto sai e a conversa fica; sem respostas, o comentário é apagado. */
  async function excluir(c) {
    const { error } = await nuvem.from('comentarios').delete().eq('id', c.id);
    if (error?.code === '23503') exigir(await nuvem.from('comentarios').update({ apagado: true, texto: '', cor: '' }).eq('id', c.id));
    else exigir({ error });
    await carregar([c.clube_id]);
  }
  async function reagir(c, tipo) {
    const k = clube(c.clube_id), meu = r => r.comentario_id === c.id && r.usuario === eu() && r.tipo === tipo;
    const tinha = k.reacoes.some(meu);
    if (tinha) exigir(await nuvem.from('reacoes').delete().eq('comentario_id', c.id).eq('usuario', eu()).eq('tipo', tipo));
    else {
      const { error } = await nuvem.from('reacoes').insert({ comentario_id: c.id, clube_id: c.clube_id, usuario: eu(), tipo });
      if (error && error.code !== '23505') exigir({ error });
    }
    k.reacoes = k.reacoes.filter(r => !meu(r));
    if (!tinha) k.reacoes.push({ comentario_id: c.id, clube_id: c.clube_id, usuario: eu(), tipo });
    guardarCopia();
  }
  async function chamar(nome, args, cid) {
    const r = exigir(await nuvem.rpc(nome, args));
    await carregar(cid ? [cid] : undefined);
    return r;
  }
  const criar = v => chamar('criar_clube', v);
  const entrar = v => chamar('entrar_no_clube', v);
  const sinalizar = c => chamar('sinalizar_spoiler', { p_comentario: c.id }, c.clube_id);
  const revisar = (c, confirma) => chamar('revisar_spoiler', { p_comentario: c.id, p_confirma: confirma }, c.clube_id);
  async function sairDo(cid) {
    exigir(await nuvem.from('membros').delete().eq('clube_id', cid).eq('usuario', eu()));
    await carregar();
  }
  /* Só o responsável consegue; o banco recusa os outros. */
  async function remover(cid, usuarioId) {
    exigir(await nuvem.from('membros').delete().eq('clube_id', cid).eq('usuario', usuarioId));
    await carregar([cid]);
  }
  const trocarCodigo = cid => chamar('trocar_codigo', { p_clube: cid }, cid);
  /* Apaga no banco (membros, comentários, reações e avisos saem junto, por cascata). Só dá por feito
     se o clube realmente sumiu: apagar sem permissão não devolve erro, só não apaga nada. */
  const mudarCapa = (cid, capa, capaLivro = null) => chamar('capa_do_clube', { p_clube: cid, p_capa: capa, p_capa_livro: capaLivro }, cid);
  async function apagarClube(cid) {
    if (!ligado() || !navigator.onLine) throw new Error('sem conexão');
    exigir(await nuvem.from('clubes').delete().eq('id', cid));
    const sobrou = exigir(await nuvem.from('clubes').select('*').eq('id', cid));
    if (sobrou?.length) throw new Error('o clube continua lá');
    copia = { uid: eu(), lista: lista().filter(k => k.id !== cid) };
    guardarCopia();
    await carregar().catch(() => {});
  }

  return { eu, ligado, lista, clube, carregar, esquecer, rascunhos, guardarRascunho, descartar, publicar, editar, excluir, reagir, criar, entrar, sinalizar, revisar, sairDo, remover, trocarCodigo, mudarCapa, apagarClube };
})();
