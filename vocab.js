// Vocabulário: a consulta ao dicionário do app (dicionario-proprio.js) e as regras, sem tela. Cada registro em dados.vocabulario:
// { id, palavra, definicao, classe, sinonimos, exemplo, fonte, ocorrencias: [{ id, livro, pagina, pos, onde, contexto, criado }],
//   status: 'nova'|'revisar'|'sei', revisadaEm, aprendidaEm, criado, modificado, excluida }
// Sem definição, o registro está "pendente de consulta". Excluído vira só uma marca, para não voltar de outro aparelho.
const Vocab = (() => {
  const STATUS_VOCAB = { nova: 'Nova', revisar: 'Quero revisar', sei: 'Já sei' };
  /* Só a palavra sai do aparelho: sem pontuação em volta. */
  const limpar = t => String(t || '').normalize('NFC').replace(/[­]/g, '').replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').replace(/\s+/g, ' ').slice(0, 60);
  const chave = t => limpar(t).toLocaleLowerCase('pt-BR');
  const idDe = t => 'p-' + chave(t);
  const resumoDe = t => { let h = 5381; for (const c of t) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
  const lista = dados => (dados.vocabulario || []).filter(p => !p.excluida);
  const achar = (dados, palavra) => lista(dados).find(p => p.id === idDe(palavra));
  const pendente = p => !(p.definicao || '').trim();

  /* A frase ao redor da posição `i` de um texto do livro. Só recorta, nunca completa. */
  function fraseEm(texto, i) {
    const t = String(texto || '').replace(/\s/g, ' ');
    if (!t.trim()) return '';
    const antes = t.slice(0, i), ini = Math.max(...['. ', '! ', '? ', '… ', '." ', '.” '].map(s => antes.lastIndexOf(s) + (antes.lastIndexOf(s) < 0 ? 0 : s.length)), 0);
    const fim = t.slice(i).search(/[.!?…]["”»)]?(\s|$)/);
    const frase = t.slice(ini, fim < 0 ? t.length : i + fim + 2).replace(/\s+/g, ' ').trim();
    if (frase.length <= 320) return frase;
    const de = Math.max(0, i - ini - 150);
    return (de ? '…' : '') + frase.slice(de, de + 300).trim() + '…';
  }

  const mesmaOcorrencia = o => `o-${resumoDe(`${o.livro || ''}|${o.pagina || ''}|${o.pos?.cfi || ''}|${o.contexto || ''}`)}`;

  /* Guarda uma palavra. A mesma palavra em outro livro ou página vira outra ocorrência, não outro registro. */
  function guardar(dados, { palavra, ocorrencia, ...campos }, agora = Date.now()) {
    const nome = limpar(palavra);
    if (!nome) return null;
    dados.vocabulario ||= [];
    const rid = idDe(nome);
    let p = dados.vocabulario.find(x => x.id === rid);
    const nova = !p || p.excluida;
    if (nova) {
      const limpo = { id: rid, palavra: /^\p{Lu}[^\p{Lu}]*$/u.test(nome) ? nome.toLocaleLowerCase('pt-BR') : nome, ocorrencias: [], status: 'nova', criado: agora };
      if (p) { for (const k of Object.keys(p)) delete p[k]; Object.assign(p, limpo, { renascida: agora }); }
      else dados.vocabulario.push(p = limpo);
    }
    for (const k of ['definicao', 'classe', 'sinonimos', 'exemplo', 'fonte']) if (campos[k] !== undefined) p[k] = campos[k];
    let repetida = false;
    if (ocorrencia && (ocorrencia.livro || ocorrencia.contexto)) {
      const oid = mesmaOcorrencia(ocorrencia);
      if (p.ocorrencias.some(o => o.id === oid)) repetida = true;
      else p.ocorrencias.push({ ...ocorrencia, id: oid, criado: agora });
    }
    p.modificado = agora;
    return { registro: p, nova, repetida };
  }

  function excluir(dados, rid, agora = Date.now()) {
    const i = (dados.vocabulario || []).findIndex(p => p.id === rid);
    if (i >= 0) dados.vocabulario[i] = { id: rid, palavra: dados.vocabulario[i].palavra, excluida: true, modificado: agora };
  }

  function revisar(p, sabe, agora = Date.now()) {
    p.status = sabe ? 'sei' : 'revisar';
    p.revisadaEm = p.modificado = agora;
    if (sabe) p.aprendidaEm ||= agora; else delete p.aprendidaEm;
  }

  /* Junta duas cópias do mesmo registro (dois aparelhos): vale o mais novo, e as ocorrências se somam. */
  function juntarRegistro(a, b) {
    const [novo, velho] = (b.modificado || 0) > (a.modificado || 0) ? [b, a] : [a, b];
    if (novo.excluida || velho.excluida) return novo;
    const ids = new Set((novo.ocorrencias || []).map(o => o.id));
    const juntas = [...(novo.ocorrencias || []), ...(velho.ocorrencias || []).filter(o => !ids.has(o.id) && o.criado >= (novo.renascida || 0))];
    const saida = { ...novo, ocorrencias: juntas, criado: Math.min(novo.criado || Infinity, velho.criado || Infinity) };
    // um aparelho salvou pendente e o outro já tinha consultado: a definição não se perde
    if (pendente(novo) && !pendente(velho)) for (const k of ['definicao', 'classe', 'sinonimos', 'exemplo', 'fonte']) saida[k] = velho[k];
    return saida;
  }

  /* O que revisar primeiro: as marcadas para revisar, depois as novas, depois as sabidas há mais tempo. */
  const fila = registros => registros.filter(p => !pendente(p)).sort((a, b) =>
    ['revisar', 'nova', 'sei'].indexOf(a.status) - ['revisar', 'nova', 'sei'].indexOf(b.status) || (a.revisadaEm || 0) - (b.revisadaEm || 0) || a.criado - b.criado);

  /* Números do ano. Revisar de novo não conta como descoberta. */
  function doAno(dados, ano) {
    const no = t => !!t && new Date(t).getFullYear() === ano;
    const descobertas = lista(dados).filter(p => no(p.criado));
    const porLivro = new Map();
    for (const p of descobertas) for (const id of new Set((p.ocorrencias || []).map(o => o.livro).filter(Boolean))) porLivro.set(id, (porLivro.get(id) || 0) + 1);
    return { descobertas, aprendidas: lista(dados).filter(p => p.status === 'sei' && no(p.aprendidaEm)),
      porLivro: [...porLivro].map(([livro, quantas]) => ({ livro, quantas })).sort((a, b) => b.quantas - a.quantas) };
  }

  /* Formas que não têm verbete próprio: as palavras de onde podem ter vindo. */
  const TROCAS = [[/ões$/, 'ão'], [/ães$/, 'ão'], [/ais$/, 'al'], [/éis$/, 'el'], [/eis$/, 'el'], [/óis$/, 'ol'], [/is$/, 'il'], [/ns$/, 'm'], [/([rzs])es$/, '$1'], [/s$/, ''],
    [/a$/, 'o'], [/as$/, 'o']];
  // terminações de verbo: só valem se o verbete encontrado for mesmo um verbo
  const VERBAIS = [[/(a|am|ou|ava|avam|ando|aram|ei|ad[oa]s?)$/, 'ar'], [/(e|em|eu|ia|iam|endo|eram|id[oa]s?)$/, 'er'], [/(e|em|iu|ia|iam|indo|iram|id[oa]s?)$/, 'ir']];
  const candidatos = nome => [...new Set(TROCAS.filter(([re]) => re.test(nome)).map(([re, por]) => nome.replace(re, por)))].filter(c => c.length > 2 && c !== nome);
  const verbos = nome => VERBAIS.filter(([re]) => re.test(nome)).map(([re, por]) => nome.replace(re, por)).filter(c => c.length > 3 && c !== nome);

  /* ---------- organizar os sentidos para a tela ---------- */
  const VAZIAS = new Set('para como algo alguem alguém pessoa outra outro onde sobre entre quando mais menos muito pouco essa esse esta este isso aquele aquela pela pelo pelos pelas seus suas você ambos estar esta fazer sentido'.split(' '));
  /* As palavras de conteúdo, pelo começo: "vitrines" e "vitrine" contam como a mesma. */
  const raizes = texto => new Set((String(texto || '').toLocaleLowerCase('pt-BR').match(/\p{L}{4,}/gu) || []).filter(p => !VAZIAS.has(p)).map(p => p.normalize('NFD').replace(/\p{M}/gu, '').slice(0, 5)));
  const REGIONAL = /^\((?!figurado|por extensão|brasil\)|informal|popular)[^)]*(portugal|trás-os|açores|madeira|minho|angola|moçambique|antigo|arcaico|desusado|obsoleto|raro|regional)/i;

  /* Junta o que é quase a mesma coisa (sem perder nenhum texto), deixa regionais e antigos por último
     e, havendo uma frase, traz para a frente o sentido que tem palavras em comum com ela. */
  function organizar(sentidos, frase = '', palavra = '') {
    const lista = [];
    for (const s of sentidos) {
      const r = raizes(s.definicao);
      const igual = lista.find(x => {
        if (x.classe !== s.classe) return false;
        const comuns = [...r].filter(w => x.r.has(w)).length;
        return x.definicao.toLocaleLowerCase('pt-BR') === s.definicao.toLocaleLowerCase('pt-BR')
          || (comuns >= 2 && comuns / (r.size + x.r.size - comuns) >= .6)
          || (comuns >= 1 && r.size <= 3 && x.r.size <= 3); // duas frases curtas sobre a mesma coisa
      });
      if (!igual) { lista.push({ ...s, r }); continue; }
      if (!igual.definicao.toLocaleLowerCase('pt-BR').includes(s.definicao.toLocaleLowerCase('pt-BR'))) igual.definicao += '; ' + s.definicao;
      igual.exemplo ||= s.exemplo;
      igual.termos = [...new Set([...(igual.termos || []), ...(s.termos || [])])].slice(0, 3);
      r.forEach(w => igual.r.add(w));
    }
    lista.sort((a, b) => REGIONAL.test(a.definicao) - REGIONAL.test(b.definicao));
    const daPalavra = raizes(palavra), daFrase = [...raizes(frase)].filter(w => !daPalavra.has(w));
    const pontos = s => { const t = raizes(`${s.definicao} ${s.exemplo || ''}`); return daFrase.filter(w => t.has(w)).length; };
    let melhor = 0;
    lista.forEach((s, i) => { if (pontos(s) > pontos(lista[melhor])) melhor = i; });
    const combina = daFrase.length > 0 && lista.length > 0 && pontos(lista[melhor]) > 0;
    if (combina) lista.unshift(...lista.splice(melhor, 1));
    return { lista: lista.map(({ r, ...s }) => s), combina };
  }

  const doApp = p => (typeof DicionarioProprio !== 'undefined' && DicionarioProprio.achar(chave(p))) || null;

  /* { estado: 'ok'|'nao', palavra, sentidos, sinonimos, fonte, de }. Tudo acontece no aparelho.
     `de` é o que se digitou quando o verbete mostrado é o de outra palavra (flexão). */
  async function consultar(palavra) {
    const nome = chave(palavra);
    if (!nome) return { estado: 'nao', sentidos: [] };
    const acha = (titulo, soVerbo) => [titulo, `${titulo}-se`].map(x => ({ titulo: x, s: doApp(x) })).find(x => x.s && (!soVerbo || x.s.classe === 'Verbo'));
    let achado = acha(nome);
    for (const c of candidatos(nome)) achado ||= acha(c);
    for (const c of verbos(nome)) achado ||= acha(c, true);
    if (!achado) return { estado: 'nao', palavra: nome, sentidos: [] };
    const { titulo, s } = achado;
    return { estado: 'ok', palavra: titulo, sentidos: [s], sinonimos: s.sinonimos, base: '', de: titulo === nome ? '' : nome, forma: '', fonte: { nome: 'Dicionário do app' } };
  }

  /* Outros dicionários só como ligação para abrir no navegador: os termos deles não deixam copiar para dentro do app. */
  const comparar = palavra => {
    const p = chave(palavra), semAcento = p.normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, '-');
    return [['Dicio', `https://www.dicio.com.br/${encodeURIComponent(semAcento)}/`],
      ['Michaelis', `https://michaelis.uol.com.br/moderno-portugues/busca/portugues-brasileiro/${encodeURIComponent(p)}/`],
      ['Priberam', `https://dicionario.priberam.org/${encodeURIComponent(p)}`]];
  };

  return { STATUS_VOCAB, limpar, chave, idDe, lista, achar, pendente, fraseEm, guardar, excluir, revisar, juntarRegistro, fila, doAno, consultar, comparar, candidatos, organizar, doApp };
})();

if (typeof module !== 'undefined') module.exports = Vocab;
