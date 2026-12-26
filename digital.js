// Regras dos livros digitais, sem tela: formato, proteção, posição e progresso.
//
// livro.digital = { formato: 'pdf'|'epub', hash, tamanho, nome, so, identificador, paginas, pos, max }
//   so  = o exemplar só existe em arquivo (um livro físico vinculado fica com so = false)
//   pos = onde está agora; max = o ponto mais adiante já alcançado
//   posição = { cfi | pagina, pct (0 a 1), capitulo, em }
const Digital = (() => {
  const FORMATOS = { pdf: 'PDF', epub: 'EPUB' };

  /* Pelo conteúdo, não pelo nome do arquivo. 'zip' ainda precisa ser conferido como EPUB. */
  function formatoDe(bytes) {
    const inicio = String.fromCharCode(...bytes.slice(0, 1024));
    if (inicio.includes('%PDF-')) return 'pdf';
    return inicio.startsWith('PK\u0003\u0004') ? 'zip' : null;
  }

  /* Só o embaralhamento de fontes, previsto no padrão EPUB, não é proteção de conteúdo. */
  const SO_FONTES = ['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#RC'];
  function protegido(encryptionXml, temRights) {
    if (temRights) return true;
    const algoritmos = [...String(encryptionXml || '').matchAll(/EncryptionMethod[^>]*Algorithm\s*=\s*["']([^"']+)["']/g)].map(m => m[1]);
    return algoritmos.some(a => !SO_FONTES.includes(a));
  }

  const eEpubSo = l => !!l.digital?.so && l.digital.formato === 'epub';
  const porcento = l => Math.round((l.digital?.pos?.pct || 0) * 100);

  /* "Capítulo 4 · 32%" para EPUB, "Página 12 de 90 · 13%" para PDF. */
  function texto(d) {
    const p = d.pos, n = Math.round((p?.pct || 0) * 100);
    if (d.formato === 'pdf') return `Página ${p?.pagina || 1}${d.paginas ? ' de ' + d.paginas : ''} · ${n}%`;
    return [p?.capitulo, n + '%'].filter(Boolean).join(' · ');
  }

  /* Voltar páginas muda a posição atual e não apaga a mais avançada. */
  function mover(d, pos, agora) {
    d.pos = { ...pos, em: agora };
    if (!d.max || (d.pos.pct || 0) > (d.max.pct || 0)) d.max = d.pos;
    return d;
  }

  /* Duas cópias do mesmo exemplar: vale a posição mais recente e o avanço mais distante. */
  function juntar(a, b) {
    if (!a || !b || a.hash !== b.hash) return a || b;
    const recente = (b.pos?.em || 0) > (a.pos?.em || 0) ? b.pos : a.pos;
    const longe = (b.max?.pct || 0) > (a.max?.pct || 0) ? b.max : a.max;
    return { ...a, pos: recente, max: longe };
  }

  const tamanho = n => n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

  return { FORMATOS, formatoDe, protegido, eEpubSo, porcento, texto, mover, juntar, tamanho };
})();

if (typeof module !== 'undefined') module.exports = Digital;
