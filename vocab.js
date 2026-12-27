// Vocabulário: a consulta ao dicionário e as regras, sem tela. Cada registro em dados.vocabulario:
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

  /* ---------- Wikcionário ---------- */
  const CLASSES = /^(substantivo|adjetivo|verbo|advérbio|adverbio|pronome|preposição|conjunção|interjeição|numeral|artigo|contração|expressão|prefixo|sufixo|locução|forma|particípio|nome próprio|antropônimo|topônimo|sigla)/i;
  function limparWiki(t) {
    let s = String(t).replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>|<!--[\s\S]*?-->|<[^>]+>/g, '')
      .replace(/\{\{(?:escopo2?|term|âmbito)\|(?:pt\|)?([^{}|]+)[^{}]*\}\}/gi, '($1)')
      .replace(/\{\{(?:l|link|ligação|m)\|(?:pt\|)?([^{}|]+)[^{}]*\}\}/gi, '$1');
    for (let i = 0; i < 3; i++) s = s.replace(/\{\{[^{}]*\}\}/g, '');
    return s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\S+ ?([^\]]*)\]/g, '$1').replace(/'{2,}/g, '')
      .replace(/&nbsp;/g, ' ').replace(/\(\s*\)/g, '').replace(/\s+([,;.:])/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,;:]+|[\s,;:]+$/g, '');
  }

  function lerWikcionario(texto) {
    const vazio = { sentidos: [], sinonimos: [], base: '' };
    const ini = /(^|\n)=\s*\{\{-pt-\}\}\s*=[^\n]*\n/.exec(texto || '');
    if (!ini) return vazio;
    const corpo = texto.slice(ini.index + ini[0].length).split(/\n=\s*\{\{-[a-z-]+-\}\}\s*=/)[0];
    const sentidos = [], sinonimos = [];
    let classe = '', parte = '', base = '';
    for (const linha of corpo.split('\n')) {
      const h = /^(={2,5})\s*(.*?)\s*\1\s*$/.exec(linha);
      if (h) {
        const nome = (/^\{\{\s*([^|{}]+)/.exec(h[2])?.[1] || limparWiki(h[2])).trim();
        if (CLASSES.test(nome)) { classe = nome.charAt(0).toUpperCase() + nome.slice(1); parte = 'classe'; }
        else parte = /^sin[ôó]nimos?$/i.test(nome) ? 'sin' : '';
        continue;
      }
      if (parte === 'sin' && /^\*/.test(linha)) {
        for (const m of linha.matchAll(/\[\[(?:[^\]|]*\|)?([^\]:]+)\]\]/g)) if (!sinonimos.includes(m[1])) sinonimos.push(m[1]);
      } else if (parte === 'classe' && /^#(?![*:#])/.test(linha)) {
        const definicao = limparWiki(linha.slice(1));
        if (definicao.length < 2) continue;
        if (/^forma/i.test(classe)) base ||= /do (?:verbo|substantivo|adjetivo)\s+\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/i.exec(linha)?.[1] || /\bde\s+'{0,3}\[\[(?:[^\]|]*\|)?([^\]]+)\]\]'{0,3}\s*\.?\s*$/i.exec(linha)?.[1] || '';
        sentidos.push({ classe, definicao, exemplo: '' });
      } else if (parte === 'classe' && /^#[*:]/.test(linha) && sentidos.length) {
        // só frases em itálico são exemplo de uso; o resto é referência bibliográfica
        const resto = linha.replace(/^#[*:#]+\s*/, '').trim(), ultimo = sentidos.at(-1);
        if (!ultimo.exemplo && /^''(?!')[\s\S]*''\.?$/.test(resto)) ultimo.exemplo = limparWiki(resto);
      }
    }
    return { sentidos: sentidos.slice(0, 12), sinonimos: sinonimos.slice(0, 10), base };
  }

  /* ---------- Dicionário Aberto (Cândido de Figueiredo, 1913) ---------- */
  const GRAMATICA = [[/^adj/i, 'Adjetivo'], [/^adv/i, 'Advérbio'], [/^interj/i, 'Interjeição'], [/^prep/i, 'Preposição'], [/^pron/i, 'Pronome'],
    [/^conj/i, 'Conjunção'], [/^v/i, 'Verbo'], [/^m\b|^m\./i, 'Substantivo masculino'], [/^f\b|^f\./i, 'Substantivo feminino']];
  function lerDicionarioAberto(entradas) {
    const sentidos = [];
    for (const e of Array.isArray(entradas) ? entradas : []) {
      for (const s of String(e.xml || '').match(/<sense[\s\S]*?<\/sense>/g) || []) {
        const g = /<gramGrp>([\s\S]*?)<\/gramGrp>/.exec(s)?.[1]?.trim() || '';
        const def = /<def>([\s\S]*?)<\/def>/.exec(s)?.[1] || '';
        const classe = GRAMATICA.find(([re]) => re.test(g))?.[1] || '';
        for (const linha of def.split('\n')) {
          const definicao = linha.replace(/<[^>]+>/g, '').replace(/_|\^\d/g, '').trim();
          if (definicao.length > 1) sentidos.push({ classe, definicao, exemplo: '' });
        }
      }
    }
    return { sentidos: sentidos.slice(0, 12), sinonimos: [], base: '' };
  }

  const FONTES = {
    wikcionario: { nome: 'Wikcionário', licenca: 'CC BY-SA 4.0', licencaUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt', pagina: p => 'https://pt.wiktionary.org/wiki/' + encodeURIComponent(p) },
    aberto: { nome: 'Dicionário Aberto', licenca: 'CC BY-SA 2.5 PT', licencaUrl: 'https://creativecommons.org/licenses/by-sa/2.5/pt/', pagina: p => 'https://dicionario-aberto.net/?search=' + encodeURIComponent(p) },
  };
  const fonteDe = (f, p) => ({ nome: FONTES[f].nome, licenca: FONTES[f].licenca, url: FONTES[f].pagina(p) });

  /* { estado: 'ok'|'nao'|'erro', palavra, sentidos, sinonimos, fonte, base } */
  async function consultar(palavra, buscar = fetch) {
    const nome = chave(palavra);
    if (!nome) return { estado: 'nao', sentidos: [] };
    const json = async url => {
      const r = await buscar(url, { signal: AbortSignal.timeout(9000) });
      if (!r.ok) throw new Error(r.status);
      return r.json();
    };
    const wiki = async titulo => {
      const j = await json('https://pt.wiktionary.org/w/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&origin=*&titles=' + encodeURIComponent(titulo));
      return lerWikcionario(j.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content);
    };
    let falhou = false;
    try {
      let titulo = nome, lido = await wiki(titulo);
      const digitado = limpar(palavra);
      if (!lido.sentidos.length && digitado !== nome) { titulo = digitado; lido = await wiki(titulo); }
      // verbete que só manda ver outra grafia: segue uma vez
      const outro = lido.sentidos.length === 1 && /^(?:vide|ver|veja|o mesmo que)\s+([\p{L}-]+)\.?$/iu.exec(lido.sentidos[0].definicao)?.[1];
      if (outro) { const la = await wiki(outro); if (la.sentidos.some(s => !/^(vide|ver|veja)\s/i.test(s.definicao))) { titulo = outro; lido = la; } else lido = { sentidos: [] }; }
      if (lido.sentidos?.length) return { estado: 'ok', palavra: nome, ...lido, fonte: fonteDe('wikcionario', titulo) };
    } catch { falhou = true; }
    try {
      const lido = lerDicionarioAberto(await json('https://api.dicionario-aberto.net/word/' + encodeURIComponent(nome)));
      if (lido.sentidos.length) return { estado: 'ok', palavra: nome, ...lido, fonte: fonteDe('aberto', nome) };
    } catch { falhou = true; }
    return { estado: falhou ? 'erro' : 'nao', palavra: nome, sentidos: [] };
  }

  return { STATUS_VOCAB, FONTES, limpar, chave, idDe, lista, achar, pendente, fraseEm, guardar, excluir, revisar, juntarRegistro, fila, doAno, limparWiki, lerWikcionario, lerDicionarioAberto, consultar };
})();

if (typeof module !== 'undefined') module.exports = Vocab;
