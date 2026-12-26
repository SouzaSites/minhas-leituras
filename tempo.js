// Contas do tempo de leitura. Não toca na tela nem no armazenamento, para poder ser testado.
//
// Sessão em andamento:  { sid, livro, inicio, paginaInicial, trechos: [[de, ate|null]], ajuste, ausencia }
// Sessão salva:         { id, livro, inicio, fim, pausas: [[de, ate]], segundos, paginaInicial, paginaFinal, paginas, nota, semHora }
// As sessões antigas só têm { id, livro, inicio, segundos, paginas } e continuam valendo.
const Tempo = (() => {
  const dia = t => {
    const d = new Date(t);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const meiaNoiteSeguinte = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(); };
  const diaAnterior = d => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - 1); return dia(x); };

  /* ---------- cronômetro ---------- */
  const novo = ({ sid, livro, paginaInicial, agora }) =>
    ({ sid, livro, inicio: agora, paginaInicial, trechos: [[agora, null]], ajuste: 0 });

  // O formato antigo guardava só { livro, inicio, desde, acumulado }.
  function migrar(c) {
    if (!c || c.trechos) return c;
    const trechos = [];
    if (c.acumulado) trechos.push([c.inicio, c.inicio + c.acumulado * 1000]);
    if (c.desde) trechos.push([c.desde, null]);
    if (!trechos.length) trechos.push([c.inicio, c.inicio]);
    return { sid: 'a' + c.inicio.toString(36), livro: c.livro, inicio: c.inicio, paginaInicial: null, trechos, ajuste: 0 };
  }

  const ultimo = c => c.trechos[c.trechos.length - 1];
  const rodando = c => ultimo(c)[1] === null;
  // relógio do aparelho atrasado nunca vira tempo negativo
  const somaMs = (c, agora) => c.trechos.reduce((s, [de, ate]) => s + Math.max(0, (ate ?? agora) - de), 0);
  const segundos = (c, agora) => Math.max(0, somaMs(c, agora) / 1000 + (c.ajuste || 0));

  function pausar(c, agora) {
    if (rodando(c)) ultimo(c)[1] = Math.max(agora, ultimo(c)[0]);
    return c;
  }
  function continuar(c, agora) {
    if (!rodando(c)) c.trechos.push([Math.max(agora, ultimo(c)[1]), null]);
    return c;
  }
  /* Para corrigir: a pessoa diz quanto leu de verdade. */
  function definirSegundos(c, valor, agora) {
    pausar(c, agora);
    c.ajuste = Math.max(0, valor) - somaMs(c, agora) / 1000;
    return c;
  }

  const pausas = c => c.trechos.slice(1).map(([de], i) => [c.trechos[i][1], de]).filter(([a, b]) => b > a);

  function registro(c, agora) {
    const fim = ultimo(c)[1] ?? Math.max(agora, ultimo(c)[0]);
    return { id: c.sid, livro: c.livro, inicio: c.inicio, fim, pausas: pausas(c), segundos: Math.round(segundos(c, agora)) };
  }

  /* ---------- dias de leitura ---------- */
  const fimDe = s => s.fim ?? s.inicio + s.segundos * 1000;

  // Quantos segundos da sessão caem em cada dia (uma leitura pode atravessar a meia-noite).
  function porDia(s) {
    const unico = new Map([[dia(s.inicio), s.segundos]]);
    if (s.semHora || !s.segundos) return unico;
    const ativos = [];
    let de = s.inicio;
    for (const [a, b] of s.pausas || []) { if (a > de) ativos.push([de, a]); de = Math.max(de, b); }
    if (fimDe(s) > de) ativos.push([de, fimDe(s)]);
    const ms = new Map();
    let total = 0;
    for (let [a, b] of ativos) {
      while (a < b) {
        const corte = Math.min(b, meiaNoiteSeguinte(a));
        ms.set(dia(a), (ms.get(dia(a)) || 0) + corte - a);
        total += corte - a;
        a = corte;
      }
    }
    if (!total) return unico;
    // a duração pode ter sido corrigida: cada dia fica com a sua proporção
    return new Map([...ms].map(([d, v]) => [d, s.segundos * v / total]));
  }

  function segundosPorDia(sessoes) {
    const mapa = new Map();
    for (const s of sessoes) for (const [d, v] of porDia(s)) mapa.set(d, (mapa.get(d) || 0) + v);
    return mapa;
  }

  // Um dia conta quando tem pelo menos um minuto daquela sessão (ou é o dia em que ela começou).
  function dias(sessoes) {
    const saida = new Set();
    for (const s of sessoes) {
      const bons = [...porDia(s)].filter(([, v]) => v >= 60);
      if (bons.length) bons.forEach(([d]) => saida.add(d));
      else saida.add(dia(s.inicio));
    }
    return saida;
  }

  function sequencia(sessoes, agora) {
    const lidos = dias(sessoes);
    let d = dia(agora), n = 0;
    if (!lidos.has(d)) d = diaAnterior(d); // hoje ainda não acabou
    while (lidos.has(d)) { n++; d = diaAnterior(d); }
    return n;
  }

  function recorde(sessoes) {
    let maior = 0, n = 0, anterior = '';
    for (const d of [...dias(sessoes)].sort()) {
      n = diaAnterior(d) === anterior ? n + 1 : 1;
      maior = Math.max(maior, n);
      anterior = d;
    }
    return maior;
  }

  /* ---------- páginas e progresso ---------- */
  function erroDePaginas(inicial, final, total) {
    if (![inicial, final].every(n => Number.isInteger(n) && n >= 0)) return 'Informe as páginas com números.';
    if (total && (inicial > total || final > total)) return `O livro tem ${total} páginas.`;
    if (final < inicial) return 'A página final é menor que a inicial. Corrija uma das duas.';
    return '';
  }

  const maisRecente = (sessoes, s) => !sessoes.some(o => o.id !== s.id && o.livro === s.livro && fimDe(o) > fimDe(s));

  // Depois de apagar a sessão mais nova, o livro volta para onde estava antes dela.
  function paginaSemA(sessoes, apagada, atual) {
    if (apagada.paginaFinal !== atual || !maisRecente(sessoes, apagada)) return atual;
    const anterior = sessoes.filter(s => s.id !== apagada.id && s.livro === apagada.livro && s.paginaFinal != null)
      .sort((a, b) => fimDe(b) - fimDe(a))[0];
    return anterior ? anterior.paginaFinal : apagada.paginaInicial ?? atual;
  }

  return { dia, novo, migrar, rodando, segundos, pausar, continuar, definirSegundos, pausas, registro,
    fimDe, porDia, segundosPorDia, dias, sequencia, recorde, erroDePaginas, maisRecente, paginaSemA };
})();

if (typeof module !== 'undefined') module.exports = Tempo;
