// Regras de posição e spoiler dos comentários, sem tela e sem rede, para poderem ser testadas.
//
// comentário: { id, autor, pai, capitulo, capitulo_num, pagina, pct, pos, spoiler, spoiler_ref, sinalizado }
//   pos = { formato: 'epub'|'pdf'|'fisico', hash, isbn, cfi, pagina, rects }
// leitor:    { hash, formato, isbn, pct, paginaPdf, paginaFisica, capitulo, lido }  (sempre o mais longe que já chegou)
const Margens = (() => {
  const ROMANOS = { i: 1, v: 5, x: 10, l: 50, c: 100 };
  function romano(t) {
    let n = 0;
    for (let i = 0; i < t.length; i++) n += ROMANOS[t[i]] < (ROMANOS[t[i + 1]] || 0) ? -ROMANOS[t[i]] : ROMANOS[t[i]];
    return n;
  }
  /* "Capítulo 4", "CAPÍTULO IV", "4. O olhar" → 4. Sem número confiável → null. */
  function capituloNum(texto) {
    const t = String(texto || '').trim().toLowerCase();
    const m = t.match(/^(?:cap[íi]tulo|cap\.?|chapter)\s*(\d{1,4}|[ivxlc]+)\b/) || t.match(/^(\d{1,4})(?=$|\s*[.\-–—:])/) || t.match(/^([ivxlc]+)$/);
    if (!m) return null;
    return /^\d+$/.test(m[1]) ? +m[1] : romano(m[1]) || null;
  }

  /* Do livro da estante: até onde a pessoa já chegou. Voltar páginas não diminui. */
  function leitorDe(livro, sessoes = []) {
    const d = livro?.digital, max = d?.max || d?.pos;
    const fisica = d?.so ? 0 : Math.max(0, livro?.pagina || 0, livro?.paginaMax || 0, ...sessoes.filter(s => s.livro === livro?.id).map(s => s.paginaFinal || 0));
    return {
      hash: d?.hash || '', formato: d?.formato || 'fisico', isbn: livro?.isbn || '',
      pct: max?.pct || 0, paginaPdf: d?.formato === 'pdf' ? max?.pagina || 0 : 0, paginaFisica: fisica,
      capitulo: Math.max(capituloNum(max?.capitulo) || 0, livro?.capituloAtual || 0) || null,
      lido: livro?.status === 'lido',
    };
  }

  /* true = já chegou; false = ainda não; null = não dá para saber com segurança. */
  function alcancou(ref, leitor) {
    if (leitor.lido) return true;
    const pos = ref.pos || {};
    if (pos.hash && pos.hash === leitor.hash) {
      if (pos.formato === 'pdf' && ref.pagina) return leitor.paginaPdf >= ref.pagina;
      if (ref.pct != null) return leitor.pct >= ref.pct - .003;
    }
    if (ref.capitulo_num != null && leitor.capitulo != null) return leitor.capitulo >= ref.capitulo_num;
    // mesmo número de página só vale entre exemplares físicos da mesma edição
    if (pos.formato === 'fisico' && ref.pagina && pos.isbn && pos.isbn === leitor.isbn && leitor.paginaFisica) return leitor.paginaFisica >= ref.pagina;
    return null;
  }

  const temPosicao = c => c.capitulo_num != null || !!c.capitulo || c.pagina != null || c.pct != null;

  /* 'livre' | 'meu' | 'revelado' | 'adiante' | 'incerto' | 'spoiler' | 'sinalizado' */
  function estado(c, leitor, { eu = '', revelados = [], ocultar = true, raiz = null } = {}) {
    if (c.autor === eu) return 'meu';
    if (!ocultar) return 'livre';
    if (revelados.includes(c.id)) return 'revelado';
    // a resposta sem marcação própria segue a conversa; com marcação, tem a sua referência
    if (raiz && !c.spoiler && !c.sinalizado) return estado(raiz, leitor, { eu, revelados, ocultar });
    if (c.sinalizado) return 'sinalizado';
    let ref = c;
    if (c.spoiler) {
      const r = c.spoiler_ref;
      if (!r || (r.capitulo_num == null && r.pagina == null && r.pct == null)) return leitor.lido ? 'livre' : 'spoiler';
      ref = { capitulo_num: r.capitulo_num ?? null, pagina: r.pagina ?? null, pct: r.pct ?? null, pos: r.pos || c.pos };
    } else if (!temPosicao(c)) return 'livre'; // conversa geral, sem posição
    const chegou = alcancou(ref, leitor);
    return chegou ? 'livre' : chegou === false ? 'adiante' : 'incerto';
  }
  const visivel = e => e === 'livre' || e === 'meu' || e === 'revelado';

  /* O que se diz de uma conversa escondida, sem contar nada do que há nela. */
  const MOTIVOS = {
    adiante: 'Esta conversa é de uma parte que você ainda não leu.',
    incerto: 'Não dá para saber se você já chegou a esta parte.',
    spoiler: 'Marcada como spoiler.',
    sinalizado: 'Alguém avisou que pode ter spoiler. Aguardando revisão.',
  };

  /* Onde a conversa fica, em palavras. Capítulo escondido usa só o número, porque o nome pode contar a história. */
  function onde(c, escondido = false) {
    const cap = c.capitulo_num != null ? `Capítulo ${c.capitulo_num}` : escondido ? '' : c.capitulo;
    const pag = c.pagina ? `Página ${c.pagina}${c.pos?.formato === 'fisico' ? ' (edição física)' : ''}` : '';
    return [cap, pag, !cap && !pag && c.pct != null ? `${Math.round(c.pct * 100)}% do livro` : ''].filter(Boolean).join(' · ') || 'Conversa geral';
  }

  /* O ponto exato só existe no mesmo arquivo. */
  const mesmoArquivo = (c, hash) => !!c.pos?.hash && c.pos.hash === hash;

  const ordem = c => [c.capitulo_num ?? 1e6, c.pct ?? 2, c.pagina ?? 1e6];
  const porPosicao = (a, b) => { const x = ordem(a), y = ordem(b); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || String(a.criado).localeCompare(String(b.criado)); };

  /* O livro da estante que corresponde ao do clube: ISBN igual ou mesmo título. */
  const simples = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  function livroDoClube(clube, livros, escolhido) {
    return livros.find(l => l.id === escolhido)
      || livros.find(l => clube.livro_isbn && l.isbn === clube.livro_isbn)
      || livros.find(l => simples(l.titulo) === simples(clube.livro_titulo));
  }

  return { capituloNum, leitorDe, alcancou, estado, visivel, MOTIVOS, onde, mesmoArquivo, porPosicao, livroDoClube };
})();

if (typeof module !== 'undefined') module.exports = Margens;
