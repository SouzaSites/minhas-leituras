// Contexto da Comunidade: as regras, sem tela e sem rede, para poderem ser testadas.
const ContextoRegras = (() => {
  const simples = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  /* O mesmo livro na estante de duas pessoas: título sem subtítulo nem série, e o sobrenome de quem escreveu. */
  const obraDe = titulo => simples(String(titulo || '').replace(/\([^)]*\)\s*$/, '').split(/[:–—]| - /)[0]).slice(0, 200) || simples(titulo).slice(0, 200) || 'sem titulo';
  const autorDe = autor => simples(String(autor || '').split(/[,;&]| e /)[0]).split(' ').at(-1) || '';
  const mesmoAutor = (a, b) => !a || !b || a === b;

  /* Página só se compara dentro da mesma edição. Sem como saber a edição, não se compara. */
  function edicoes(l) {
    const d = l?.digital;
    const isbn = String(l?.isbn || '').replace(/[^0-9xX]/g, '');
    return {
      fisica: d?.so ? '' : isbn ? 'isbn:' + isbn : l?.editora && l?.paginas ? `ed:${simples(l.editora)}:${l.paginas}` : '',
      arquivo: d?.hash && d.formato === 'pdf' ? 'arq:' + String(d.hash).slice(0, 100) : '',
    };
  }
  function nomeDaEdicao(l, arquivo) {
    if (arquivo) return 'PDF';
    return [l?.editora, l?.ano, l?.paginas ? `${l.paginas} págs.` : ''].filter(Boolean).join(' · ').slice(0, 120);
  }

  /* 'meu' | 'livre' | 'revelado' | 'adiante' | 'incerto'
     leitor vem de Margens.leitorDe, com as edições: { capitulo, lido, paginaFisica, paginaPdf, fisica, arquivo } */
  function estado(p, leitor, { eu = '', revelados = [], raiz = null } = {}) {
    if (p.autor === eu) return 'meu';
    if (revelados.includes(p.id)) return 'revelado';
    if (leitor.lido) return 'livre';
    if (p.cap_min != null) return leitor.capitulo == null ? 'incerto' : leitor.capitulo >= p.cap_min ? 'livre' : 'adiante';
    if (p.sem_spoiler) return 'livre';
    if (p.pagina && p.edicao) {
      const minha = p.edicao === leitor.fisica ? leitor.paginaFisica : p.edicao === leitor.arquivo ? leitor.paginaPdf : 0;
      if (minha) return minha >= p.pagina ? 'livre' : 'adiante';
      return 'incerto';
    }
    // resposta sem marcação própria segue a pergunta
    if (raiz) return estado(raiz, leitor, { eu, revelados });
    return 'incerto';
  }
  const visivel = e => e === 'meu' || e === 'livre' || e === 'revelado';

  function motivo(p) {
    return p.cap_min != null ? `Pede a leitura até o capítulo ${p.cap_min}.`
      : p.pagina ? 'Marcada numa página de outra edição ou adiante da sua.' : 'Não dá para saber se você já chegou a esta parte.';
  }

  /* Onde o texto fica. Página de outra edição aparece avisada, para ninguém confundir. */
  function onde(p, leitor) {
    const cap = p.capitulo_num != null ? `Capítulo ${p.capitulo_num}` : '';
    const minha = p.edicao && (p.edicao === leitor.fisica || p.edicao === leitor.arquivo);
    const ha = leitor.fisica || leitor.arquivo;
    const pag = p.pagina ? `pág. ${p.pagina}${minha ? '' : ha && p.edicao ? ' (outra edição)' : ' (varia entre edições)'}` : '';
    return [cap, pag].filter(Boolean).join(' · ') || 'Sobre o livro';
  }

  /* Perto de onde a pessoa está e mais útil primeiro. */
  function ordenar(lista, leitor) {
    const longe = p => leitor.capitulo == null || p.capitulo_num == null ? 500 : Math.abs(p.capitulo_num - leitor.capitulo);
    return [...lista].sort((a, b) => longe(a) - longe(b) || b.votos - a.votos || String(b.criado).localeCompare(String(a.criado)));
  }

  /* Explicar com as próprias palavras: trecho longo entre aspas ou muitas linhas coladas não passam. */
  const COPIA = 'Explique com as suas palavras. Cite no máximo uma frase curta do livro.';
  function recusa(texto, pergunta) {
    const t = String(texto || '').trim();
    if (t.length < (pergunta ? 8 : 3)) return pergunta ? 'Escreva a sua pergunta.' : 'Escreva a sua resposta.';
    if (t.length > (pergunta ? 400 : 1200)) return pergunta ? 'A pergunta passou de 400 letras.' : 'A resposta passou de 1.200 letras.';
    if ([...t.matchAll(/[“"«]([^”"»]*)[”"»]/g)].some(m => m[1].length > 200)) return COPIA;
    return '';
  }

  return { obraDe, autorDe, mesmoAutor, edicoes, nomeDaEdicao, estado, visivel, motivo, onde, ordenar, recusa, COPIA };
})();

if (typeof module !== 'undefined') module.exports = ContextoRegras;
