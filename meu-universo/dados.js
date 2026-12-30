/* Meu Universo: como um livro vira um mundo. Só contas, sem tela; lê os dados do app e nunca escreve neles. */
export const TIPOS = ['gigante', 'oceano', 'violeta', 'deserto', 'rochoso'];
export const POR_REGIAO = 5;

/* A mesma conta sempre dá o mesmo número: o planeta de um livro não muda de uma visita para outra. */
export function sorteDe(texto) {
  let h = 2166136261;
  for (const c of String(texto)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

export function progresso(l) {
  if (l.status === 'lido') return 1;
  const papel = l.paginas > 0 ? (l.pagina || 0) / l.paginas : 0;
  const tela = l.digital?.pos?.pct || 0;
  return Math.min(1, Math.max(0, papel, tela));
}

const simples = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/* A série do livro: o campo preenchido na estante ou, na falta dele, o que o título diz. */
const NO_TITULO = [
  /\(([^()]+?),?\s*(?:#|vol\.?|volume|livro|book)\s*(\d+)\)\s*$/i,
  /^(.+?)\s*[-–:,]\s*(?:vol\.?|volume|livro|book)\s*(\d+)\b/i,
  /^(.+?)\s+(?:vol\.?|volume)\s*(\d+)\s*$/i,
];
export function serieDe(l) {
  const nome = String(l.serie || '').trim();
  if (nome) return { chave: simples(nome), nome, volume: +l.volume || 0 };
  for (const forma of NO_TITULO) {
    const a = forma.exec(String(l.titulo || ''));
    if (a) return { chave: simples(a[1]), nome: a[1].trim(), volume: +a[2] };
  }
  return null;
}

/* Onde fica cada mundo. O que já tem lugar não se mexe; os novos ocupam vagas, e os de uma série ficam juntos.
   Só muda de lugar o livro cuja série a própria pessoa mudou. Devolve { id: [região, vaga, série] }. */
export function mapear(mundos, guardado) {
  const porSerie = new Map();
  for (const m of mundos) if (m.serie) porSerie.set(m.serie.chave, (porSerie.get(m.serie.chave) || 0) + 1);
  const mapa = {}, regioes = [];
  const por = (m, r, s) => {
    const regiao = regioes[r] ||= { vagas: [], series: new Set() };
    const chave = m.serie?.chave || '';
    regiao.vagas[s] = m.id;
    if (chave && porSerie.get(chave) > 1) regiao.series.add(chave);
    mapa[m.id] = [r, s, chave];
  };
  const vaga = r => { for (let s = 0; s < POR_REGIAO; s++) if (!regioes[r]?.vagas[s]) return s; return -1; };
  const emOrdem = [...mundos].sort((a, b) => a.adicionado - b.adicionado || b.ordem - a.ordem);
  const semLugar = [];
  for (const m of emOrdem) {
    const g = guardado?.[m.id], r = g?.[0], s = g?.[1];
    if (g && g[2] === (m.serie?.chave || '') && r >= 0 && s >= 0 && s < POR_REGIAO && !regioes[r]?.vagas[s]) por(m, r, s);
    else semLugar.push(m);
  }
  for (const m of semLugar) {
    const chave = m.serie && porSerie.get(m.serie.chave) > 1 ? m.serie.chave : '';
    const total = regioes.length;
    let r = -1;
    for (let i = 0; i < total && r < 0; i++) {
      if (vaga(i) < 0) continue;
      const series = regioes[i]?.series;
      if (chave ? series?.has(chave) : !series?.size) r = i;
    }
    if (r < 0) { r = 0; while (r < total && regioes[r]?.vagas.some(Boolean)) r++; } // sistema ou região nova
    por(m, r, vaga(r));
  }
  return mapa;
}

const ORDEM = { lendo: 0, lido: 1, quero: 2, abandonado: 3 };

/* Os livros da pessoa, na ordem em que aparecem: o que está lendo vem primeiro. */
export function mundosDe(dados) {
  return (dados?.livros || []).filter(l => l && l.id && l.titulo).map((l, i) => {
    const s = sorteDe(l.id);
    return {
      id: String(l.id), titulo: String(l.titulo), autor: String(l.autor || ''), capaUrl: /^(https:|data:image\/)/.test(l.capa || '') ? l.capa : '',
      status: l.status || 'quero', p: progresso(l), pagina: l.pagina || 0, paginas: l.paginas || 0, digital: !!l.digital,
      tipo: TIPOS[s % TIPOS.length], matiz: (((s >>> 8) % 101) / 100 - .5) * .7, giro: ((s >>> 16) % 628) / 100, ordem: i,
      // do mesmo número saem a inclinação, o porte e o rumo das faixas: dois mundos do mesmo tipo não ficam iguais
      tombo: (((s >>> 4) % 101) / 100 - .5) * .5, porte: .9 + ((s >>> 20) % 101) / 500, espelho: !!(s & 8), serie: serieDe(l), adicionado: l.adicionado || 0,
    };
  }).sort((a, b) => (ORDEM[a.status] ?? 9) - (ORDEM[b.status] ?? 9) || a.ordem - b.ordem);
}

/* O que mudou desde a última visita: quem cresceu e quem acabou de ser concluído. */
export function novidades(mundos, visto) {
  return mundos.map(m => {
    const antes = visto?.[m.id];
    return { id: m.id, cresceu: antes != null && m.p > antes + .004 ? antes : null, concluiu: antes != null && antes < 1 && m.p >= 1 };
  });
}

/* Em que pé está cada mundo, em palavras. */
const MARCOS = {
  gigante: [[0, 'as faixas ainda estão pálidas'], [.01, 'as cores começam pelo equador'], [.35, 'um anel de poeira está se formando'], [.7, 'os anéis estão se abrindo']],
  oceano: [[0, 'o mar dorme debaixo do gelo'], [.01, 'o gelo começou a recuar'], [.4, 'o mar apareceu e as nuvens se juntam'], [.7, 'as primeiras luzes acenderam na costa']],
  violeta: [[0, 'o mundo está apagado'], [.01, 'os primeiros veios acenderam'], [.45, 'a luz se espalha pelos cristais'], [.75, 'quase todos os veios estão acesos']],
  deserto: [[0, 'só há poeira'], [.01, 'a água voltou a alguns vales'], [.45, 'surgem margens verdes'], [.75, 'os rios cruzam o deserto']],
  rochoso: [[0, 'fragmentos soltos giram em volta'], [.01, 'as pedras começam a se juntar'], [.35, 'nasceu a primeira lua'], [.7, 'a segunda lua está no céu']],
};
const FINAL = { gigante: 'auroras nos polos', oceano: 'auroras sobre um mar vivo', violeta: 'os cristais brilham por inteiro', deserto: 'um céu com nuvens sobre o oásis', rochoso: 'rios de brasa sob as luas' };
export function estadoDe(tipo, p) {
  if (p >= 1) return `Mundo completo: ${FINAL[tipo]}.`;
  const t = MARCOS[tipo].filter(([de]) => p >= de).at(-1)[1];
  return t[0].toUpperCase() + t.slice(1) + '.';
}
