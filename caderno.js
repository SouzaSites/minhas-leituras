// Regras do Diário Literário, sem tela: registros, filtros, citação do dia e exportação em texto.
// Cada registro: { id, tipo, livro, texto, titulo, pagina, capitulo, comentario, tags, favorita, doAno, criado, modificado }.
const Caderno = (() => {
  const TIPOS_REGISTRO = { citacao: 'Citação', anotacao: 'Anotação', reflexao: 'Reflexão' };
  const limpo = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const marca = t => { let h = 5381; for (const c of t) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };

  /* As citações antigas ficavam dentro do livro (livro.frases). Passam para dados.diario sem inventar data. */
  function migrar(dados) {
    dados.diario ||= [];
    const ids = new Set(dados.diario.map(r => r.id));
    let mudou = false;
    for (const l of dados.livros || []) {
      if (!l.frases) continue;
      const vezes = new Map();
      l.frases.forEach((f, i) => {
        const chave = marca(`${f.texto}|${f.pagina || ''}`), n = vezes.get(chave) || 0;
        vezes.set(chave, n + 1);
        const rid = `f-${l.id}-${chave}${n ? '-' + n : ''}`;
        if (ids.has(rid)) return;
        ids.add(rid);
        dados.diario.push({ id: rid, tipo: 'citacao', livro: l.id, texto: f.texto, pagina: f.pagina || '', criado: null, ordem: i });
      });
      delete l.frases;
      mudou = true;
    }
    return mudou;
  }

  /* De onde é o registro: o livro da estante ou, se for de fora, a obra guardada nele. */
  function fonte(r, livros) {
    const l = r.livro && livros.find(x => x.id === r.livro);
    if (l) return { titulo: l.titulo, autor: l.autor || '' };
    return r.obra || r.autor ? { titulo: r.obra || r.autor, autor: r.obra ? r.autor || '' : '' } : null;
  }

  /* Frase do catálogo do app leva a obra certa, mesmo que o livro não esteja na estante.
     Só muda o registro quando o texto é o mesmo; livro da mesma obra ou do mesmo autor fica como está. */
  const soLetras = t => limpo(t).replace(/[^a-z0-9]/g, '');
  function atribuir(dados, catalogo) {
    const porTexto = new Map(catalogo.map(c => [soLetras(c.texto), c]));
    const temTitulo = (l, c) => soLetras(l.titulo) === soLetras(c.obra);
    let mudou = false;
    for (const r of dados.diario || []) {
      const c = r.tipo === 'citacao' && porTexto.get(soLetras(r.texto));
      if (!c) continue;
      const atual = r.livro && (dados.livros || []).find(l => l.id === r.livro);
      const sobrenome = soLetras(String(c.autor).split(' ').pop());
      if (atual && (temTitulo(atual, c) || soLetras(atual.autor).includes(sobrenome))) continue;
      const certo = (dados.livros || []).find(l => temTitulo(l, c));
      const novo = certo ? certo.id : '';
      if (r.livro === novo && r.obra === c.obra && r.catalogo === c.id) continue;
      Object.assign(r, { livro: novo, catalogo: c.id, autor: c.autor, obra: c.obra });
      mudou = true;
    }
    return mudou;
  }

  /* A resenha escrita no exemplar aparece no diário como reflexão final, sem cópia. */
  const resenhas = livros => livros.filter(l => (l.anotacoes || '').trim()).map(l => ({
    id: 'res-' + l.id, tipo: 'reflexao', livro: l.id, titulo: 'Impressão final', texto: l.anotacoes, criado: l.terminado || null, resenha: true,
  }));
  const todos = dados => [...(dados.diario || []), ...resenhas(dados.livros || [])];

  function filtrar(registros, livros, f = {}) {
    const porId = new Map(livros.map(l => [l.id, l]));
    const palavras = limpo(f.busca).split(/\s+/).filter(Boolean);
    return registros.filter(r => (!f.tipo || f.tipo === 'tudo' || r.tipo === f.tipo)
      && (!f.livro || r.livro === f.livro)
      && (!f.favoritas || r.favorita)
      && (!f.tag || (r.tags || []).some(t => limpo(t) === limpo(f.tag)))
      && (!palavras.length || (() => {
        const l = porId.get(r.livro);
        const tudo = limpo([r.texto, r.titulo, r.comentario, r.capitulo, l?.titulo, l?.autor, r.obra, r.autor, ...(r.tags || []), r.pagina ? `p. ${r.pagina} pagina ${r.pagina}` : ''].join(' '));
        return palavras.every(p => tudo.includes(p));
      })()));
  }

  /* Sem data (citações antigas) fica por último nas recentes, na ordem em que foram guardadas. */
  const ordenar = (registros, ordem = 'recentes') => [...registros].sort((a, b) =>
    ((a.criado || 0) - (b.criado || 0) || (a.ordem || 0) - (b.ordem || 0)) * (ordem === 'antigas' ? 1 : -1));

  const tags = registros => [...new Map(registros.flatMap(r => r.tags || []).map(t => [limpo(t), t])).values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const lerTags = t => [...new Map(String(t || '').split(',').map(x => x.trim().slice(0, 30)).filter(Boolean).map(x => [limpo(x), x])).values()];

  /* A mesma citação o dia inteiro; no dia seguinte, outra, se houver. */
  function doDia(citacoes, guardado, hoje, outra = false, sorte = Math.random) {
    if (!citacoes.length) return null;
    const existe = citacoes.some(c => c.id === guardado?.id);
    if (existe && guardado.dia === hoje && !outra) return guardado;
    const anterior = guardado?.dia === hoje && !outra ? guardado.anterior : guardado?.id;
    const opcoes = citacoes.length > 1 ? citacoes.filter(c => c.id !== anterior) : citacoes;
    return { dia: hoje, id: opcoes[Math.floor(sorte() * opcoes.length)].id, anterior };
  }

  function exportar(registros, livros, formato) {
    const md = formato === 'md';
    const grupos = new Map();
    for (const r of ordenar(registros, 'antigas')) {
      const f = fonte(r, livros);
      const chave = f ? f.titulo + (f.autor ? ' — ' + f.autor : '') : 'Reflexões gerais';
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(r);
    }
    const item = r => {
      const dados = [TIPOS_REGISTRO[r.tipo], r.capitulo && 'capítulo ' + r.capitulo, r.pagina && 'página ' + r.pagina,
        r.criado && new Date(r.criado).toLocaleDateString('pt-BR'), r.favorita && 'favorita', r.tags?.length && r.tags.map(t => '#' + t).join(' ')].filter(Boolean).join(' · ');
      const corpo = r.tipo !== 'citacao' ? r.texto : md ? r.texto.split('\n').map(x => '> ' + x).join('\n') : `“${r.texto}”`;
      return [r.titulo && (md ? `### ${r.titulo}` : r.titulo), corpo, r.comentario && `Meu comentário: ${r.comentario}`, md ? `_${dados}_` : `(${dados})`].filter(Boolean).join('\n\n');
    };
    return [md ? '# Meu Diário Literário' : 'MEU DIÁRIO LITERÁRIO',
      ...[...grupos].flatMap(([nome, rs]) => [md ? `## ${nome}` : `== ${nome} ==`, ...rs.map(item)])].join('\n\n') + '\n';
  }

  /* Quebra o texto em linhas que cabem na largura; palavra maior que a linha é partida, nunca cortada. */
  function quebrar(texto, largura, medir) {
    const linhas = [];
    for (const paragrafo of String(texto).split('\n')) {
      let linha = '';
      for (let palavra of paragrafo.split(/\s+/).filter(Boolean)) {
        const junta = linha ? `${linha} ${palavra}` : palavra;
        if (medir(junta) <= largura) { linha = junta; continue; }
        if (linha) linhas.push(linha);
        while (medir(palavra) > largura && palavra.length > 1) {
          let n = palavra.length - 1;
          while (n > 1 && medir(palavra.slice(0, n)) > largura) n--;
          linhas.push(palavra.slice(0, n));
          palavra = palavra.slice(n);
        }
        linha = palavra;
      }
      linhas.push(linha);
    }
    return linhas;
  }

  return { TIPOS_REGISTRO, migrar, fonte, atribuir, resenhas, todos, filtrar, ordenar, tags, lerTags, doDia, exportar, quebrar, limpo };
})();

if (typeof module !== 'undefined') module.exports = Caderno;
