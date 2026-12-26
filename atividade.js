// Atividade de leitura por dia, mês e ano. Só contas: o calendário, a retrospectiva
// e os testes usam as mesmas funções. A divisão do tempo por dia vem de tempo.js.
const Atividade = (() => {
  const T = typeof Tempo !== 'undefined' ? Tempo : require('./tempo.js');

  // Limites de cada tom, do mais fraco ao mais forte. O tempo está em minutos.
  const ESCALAS = {
    tempo: { cortes: [15, 30, 60], nomes: ['1 a 14 min', '15 a 29 min', '30 a 59 min', '60 min ou mais'] },
    paginas: { cortes: [10, 25, 50], nomes: ['1 a 9 pág.', '10 a 24', '25 a 49', '50 ou mais'] },
    sessoes: { cortes: [2, 3, 4], nomes: ['1 sessão', '2', '3', '4 ou mais'] },
  };
  const MARCOS = [3, 7, 15, 30, 60, 100, 200, 365];

  const valor = (d, metrica) => !d ? 0 : metrica === 'paginas' ? d.paginas : metrica === 'sessoes' ? d.sessoes.length : d.segundos / 60;
  function nivel(d, metrica = 'tempo') {
    const v = valor(d, metrica);
    return v > 0 ? 1 + ESCALAS[metrica].cortes.filter(c => v >= c).length : 0;
  }
  const metaBatida = (d, meta) => !!d && meta > 0 && d.segundos >= meta * 60;

  /* Um registro por dia. `ativo` é o dia que vale para a ofensiva (mesma regra de tempo.js). */
  function indice(sessoes, livroId) {
    const mapa = new Map(), vistos = new Set();
    const pegar = data => mapa.get(data) || mapa.set(data, { data, segundos: 0, paginas: 0, sessoes: [], ativo: false }).get(data);
    for (const s of sessoes) {
      if (vistos.has(s.id) || (livroId && s.livro !== livroId)) continue;
      vistos.add(s.id);
      const partes = T.porDia(s);
      const validos = [...T.dias([s])].sort();
      // as páginas não são divididas entre dois dias: ficam no primeiro em que houve leitura
      const diaDasPaginas = validos[0];
      for (const data of new Set([...partes.keys(), diaDasPaginas])) {
        const d = pegar(data), segundos = partes.get(data) || 0;
        const paginas = data === diaDasPaginas ? Math.max(0, s.paginas || 0) : 0;
        d.segundos += segundos;
        d.paginas += paginas;
        d.sessoes.push({ s, segundos, paginas });
        if (validos.includes(data)) d.ativo = true;
      }
    }
    return mapa;
  }

  const ativos = mapa => [...mapa.values()].filter(d => d.ativo).map(d => d.data).sort();
  const somarDia = (data, n) => { const d = new Date(data + 'T12:00'); d.setDate(d.getDate() + n); return T.dia(d); };

  /* Sequências de dias seguidos (datas em ordem). */
  function sequencias(datas) {
    const saida = [];
    for (const data of datas) {
      const atual = saida[saida.length - 1];
      if (atual && somarDia(atual[atual.length - 1], 1) === data) atual.push(data);
      else saida.push([data]);
    }
    return saida;
  }
  const maiorSequencia = datas => Math.max(0, ...sequencias(datas).map(s => s.length));
  const proximoMarco = n => MARCOS.find(m => m > n) || null;

  /* Totais de um período: '2026' para o ano, '2026-03' para o mês. */
  function periodo(mapa, prefixo) {
    const dias = [...mapa.values()].filter(d => d.data.startsWith(prefixo));
    const datas = dias.filter(d => d.ativo).map(d => d.data).sort();
    const sessoes = new Map(dias.flatMap(d => d.sessoes.map(x => [x.s.id, x.s])));
    return {
      dias: datas.length,
      segundos: dias.reduce((a, d) => a + d.segundos, 0),
      paginas: dias.reduce((a, d) => a + d.paginas, 0),
      maiorSequencia: maiorSequencia(datas),
      sessoes: sessoes.size,
      maiorSessao: Math.max(0, ...[...sessoes.values()].map(s => s.segundos)),
      datas,
    };
  }

  function ano(mapa, n) {
    const r = periodo(mapa, n + '-');
    const meses = [...Array(12)].map((_, m) => periodo(mapa, `${n}-${String(m + 1).padStart(2, '0')}`));
    const semana = [0, 0, 0, 0, 0, 0, 0];
    for (const data of r.datas) semana[new Date(data + 'T12:00').getDay()]++;
    const melhor = lista => { const max = Math.max(...lista); return max > 0 ? lista.indexOf(max) : null; };
    return { ...r, meses, semana, melhorMes: melhor(meses.map(m => m.segundos)), diaFavorito: melhor(semana) };
  }

  const diasDoMes = (a, m) => [...Array(new Date(a, m + 1, 0).getDate())].map((_, i) => T.dia(new Date(a, m, i + 1, 12)));
  const diasDoAno = a => [...Array(12)].flatMap((_, m) => diasDoMes(a, m));
  const outroMes = (a, m, passo) => { const d = new Date(a, m + passo, 1); return { ano: d.getFullYear(), mes: d.getMonth() }; };

  return { ESCALAS, MARCOS, valor, nivel, metaBatida, indice, ativos, somarDia, sequencias, maiorSequencia,
    proximoMarco, periodo, ano, diasDoMes, diasDoAno, outroMes };
})();

if (typeof module !== 'undefined') module.exports = Atividade;
