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

  const tamanho = n => n >= 1073741824 ? `${(n / 1073741824).toFixed(1).replace('.', ',').replace(',0', '')} GB` : n >= 1048576 ? `${(n / 1048576).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

  // o PDF é lido em pedaços e pode ser grande; o EPUB tem de ser aberto inteiro na memória
  const LIMITES = { pdf: 1024 * 1048576, epub: 200 * 1048576 };

  /* SHA-256 em partes: o navegador só sabe calcular com o arquivo inteiro na memória. */
  const K = new Uint32Array(64), H0 = new Uint32Array(8);
  for (let n = 2, achados = 0; achados < 64; n++) {
    let primo = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { primo = false; break; }
    if (!primo) continue;
    if (achados < 8) H0[achados] = (Math.sqrt(n) % 1) * 4294967296;
    K[achados++] = (Math.cbrt(n) % 1) * 4294967296;
  }
  function sha256() {
    const H = H0.slice(), W = new Uint32Array(64), resto = new Uint8Array(64);
    let sobra = 0, total = 0;
    function bloco(b, i) {
      for (let t = 0; t < 16; t++, i += 4) W[t] = (b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3];
      for (let t = 16; t < 64; t++) {
        const x = W[t - 15], y = W[t - 2];
        W[t] = W[t - 16] + W[t - 7] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3))
          + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10));
      }
      let a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let t = 0; t < 64; t++) {
        const t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[t] + W[t]) | 0;
        const t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    return {
      somar(dados) {
        let i = 0;
        total += dados.length;
        if (sobra) {
          while (sobra < 64 && i < dados.length) resto[sobra++] = dados[i++];
          if (sobra < 64) return;
          bloco(resto, 0); sobra = 0;
        }
        for (; i + 64 <= dados.length; i += 64) bloco(dados, i);
        while (i < dados.length) resto[sobra++] = dados[i++];
      },
      fim() {
        const cauda = new Uint8Array(sobra < 56 ? 64 : 128), bits = total * 8, v = new DataView(cauda.buffer);
        cauda.set(resto.subarray(0, sobra)); cauda[sobra] = 0x80;
        v.setUint32(cauda.length - 8, Math.floor(bits / 4294967296));
        v.setUint32(cauda.length - 4, bits >>> 0);
        for (let i = 0; i < cauda.length; i += 64) bloco(cauda, i);
        return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
      },
    };
  }

  return { LIMITES, sha256, FORMATOS, formatoDe, protegido, eEpubSo, porcento, texto, mover, juntar, tamanho };
})();

if (typeof module !== 'undefined') module.exports = Digital;
