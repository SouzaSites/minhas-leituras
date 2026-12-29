// Memória da leitura, sem tela: junta o que a própria pessoa registrou num livro, só até onde ela leu.
// Nada é gerado nem enviado para fora: o resumo é montado com os dados e as palavras dela.
const Memoria = (() => {
  const limpo = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* Onde a leitura está: página (papel e PDF) ou fração do livro (EPUB sem exemplar de papel). */
  function onde(l) {
    const d = l.digital, p = d?.pos;
    if (d?.so && d.formato === 'epub') return { pct: p?.pct || 0, capitulo: p?.capitulo || '' };
    if (d?.so) return { pagina: p?.pagina || l.pagina || 0 };
    return { pagina: l.pagina || 0 };
  }

  /* Depois do ponto em que a pessoa está? Sem posição anotada, não dá para saber: conta como lido. */
  function adiante(item, l) {
    if (l.status === 'lido') return false;
    const aqui = onde(l);
    if ('pct' in aqui) return (item.pos?.pct || 0) > aqui.pct + .005;
    const p = +item.pagina || 0;
    return p > 0 && p > aqui.pagina;
  }

  function reunir(dados, l) {
    const itens = [];
    for (const r of dados.diario || []) if (r.livro === l.id)
      itens.push({ tipo: r.tipo, texto: r.texto, titulo: r.titulo || '', comentario: r.comentario || '', pagina: r.pagina || '', capitulo: r.capitulo || r.pos?.capitulo || '', pos: r.pos, quando: r.criado || 0, id: r.id });
    for (const s of dados.sessoes || []) if (s.livro === l.id && (s.nota || '').trim())
      itens.push({ tipo: 'sessao', texto: s.nota.trim(), pagina: s.paginaFinal ? String(s.paginaFinal) : '', pos: s.posFinal, quando: s.inicio, sid: s.id });
    // cada palavra uma vez: vale o ponto mais avançado já lido; só se todos estiverem adiante ela fica lá
    for (const p of dados.vocabulario || []) if (!p.excluida) {
      const vezes = (p.ocorrencias || []).filter(o => o.livro === l.id)
        .map(o => ({ tipo: 'palavra', texto: p.palavra, comentario: p.definicao || '', contexto: o.contexto || '', pagina: o.pagina || '', pos: o.pos, quando: o.criado || 0, id: p.id }))
        .sort((a, b) => adiante(a, l) - adiante(b, l) || (+b.pagina || 0) - (+a.pagina || 0) || b.quando - a.quando);
      if (vezes.length) itens.push({ ...vezes[0], contexto: vezes.filter(v => adiante(v, l) === adiante(vezes[0], l)).map(v => v.contexto).filter(Boolean).join(' ') });
    }
    // do ponto mais avançado para trás; sem página, pelo dia
    itens.sort((a, b) => (+b.pagina || 0) - (+a.pagina || 0) || (b.pos?.pct || 0) - (a.pos?.pct || 0) || b.quando - a.quando);
    return { antes: itens.filter(i => !adiante(i, l)), depois: itens.filter(i => adiante(i, l)) };
  }

  const sessoesDe = (dados, l) => (dados.sessoes || []).filter(s => s.livro === l.id).sort((a, b) => b.inicio - a.inicio);
  const diasSem = (dados, l, agora = Date.now()) => {
    const u = sessoesDe(dados, l)[0];
    return u ? Math.floor((new Date(agora).setHours(0, 0, 0, 0) - new Date(u.inicio).setHours(0, 0, 0, 0)) / 86400000) : null;
  };

  /* Só há resumo com material de verdade: duas coisas escritas pela pessoa, palavras não contam. */
  const paraResumo = itens => itens.filter(i => i.tipo !== 'palavra' && (i.texto || '').trim());
  const temResumo = itens => paraResumo(itens).length >= 2;
  /* As últimas quatro, na ordem da leitura. */
  const resumo = itens => temResumo(itens) ? paraResumo(itens).slice(0, 4).reverse() : [];

  /* Frases em que o assunto aparece no que a pessoa guardou, até o ponto atual. */
  function procurar(itens, assunto) {
    const vazias = new Set('quem qual quais que como onde quando sobre esse essa este esta isso aqui era foi sao para por com uma uns das dos nas nos ele ela significa aconteceu'.split(' '));
    const termos = limpo(assunto).match(/[a-z0-9]{3,}/g)?.filter(t => !vazias.has(t)) || [];
    if (!termos.length) return [];
    const achados = [];
    for (const i of itens) {
      const texto = [i.titulo, i.texto, i.comentario, i.contexto].filter(Boolean).join('. ');
      const frases = texto.match(/[^.!?…\n]+[.!?…]*/g) || [];
      const boas = frases.filter(f => { const c = limpo(f); return termos.some(t => new RegExp(`(^|[^a-z0-9])${t}`).test(c)); });
      if (boas.length) achados.push({ ...i, trecho: [...new Set(boas.map(f => f.trim()))].slice(0, 2).join(' '), pontos: termos.filter(t => limpo(texto).includes(t)).length });
    }
    return achados.sort((a, b) => b.pontos - a.pontos).slice(0, 20);
  }

  return { onde, adiante, reunir, sessoesDe, diasSem, temResumo, resumo, procurar };
})();
if (typeof module !== 'undefined') module.exports = Memoria;
