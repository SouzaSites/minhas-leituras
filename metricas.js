// Contas da Central de Estatísticas: períodos, comparações, médias e estimativas.
// A atividade por dia vem de atividade.js, a mesma usada pelo calendário e pela retrospectiva.
const Metricas = (() => {
  const T = typeof Tempo !== 'undefined' ? Tempo : require('./tempo.js');
  const A = typeof Atividade !== 'undefined' ? Atividade : require('./atividade.js');
  const E = typeof Estante !== 'undefined' ? Estante : require('./estante.js');
  const data = d => new Date(d + 'T12:00');
  const mais = A.somarDia;
  const tamanho = (de, ate) => Math.round((data(ate) - data(de)) / 86400000) + 1;
  const diasEntre = (de, ate) => [...Array(Math.max(0, tamanho(de, ate)))].map((_, i) => mais(de, i));

  /* Semana começa na segunda. */
  function intervalo(tipo, ref) {
    const d = data(ref), a = d.getFullYear(), m = d.getMonth();
    if (tipo === 'semana') {
      const de = mais(ref, -((d.getDay() + 6) % 7));
      return { de, ate: mais(de, 6) };
    }
    if (tipo === 'ano') return { de: `${a}-01-01`, ate: `${a}-12-31` };
    return { de: T.dia(new Date(a, m, 1, 12)), ate: T.dia(new Date(a, m + 1, 0, 12)) };
  }

  /* A mesma data de referência, um período para frente ou para trás. */
  function deslocar(tipo, ref, passo) {
    const d = data(ref);
    if (tipo === 'semana') return mais(ref, 7 * passo);
    if (tipo === 'ano') return T.dia(new Date(d.getFullYear() + passo, 0, 1, 12));
    return T.dia(new Date(d.getFullYear(), d.getMonth() + passo, 1, 12));
  }

  /* A janela de acompanhamento: o que passou de 3 meses continua guardado, mas só a retrospectiva mostra. */
  function limite(hoje) {
    const d = data(hoje), alvo = new Date(d.getFullYear(), d.getMonth() - 3, 1, 12);
    alvo.setDate(Math.min(d.getDate(), new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate()));
    return T.dia(alvo);
  }
  const naJanela = (sessoes, hoje) => { const de = limite(hoje); return sessoes.filter(s => T.dia(s.inicio) >= de); };

  /* Que trechos comparar. Num período em andamento, o mesmo número de dias dos dois lados. */
  function comparacao(tipo, { de, ate }, hoje) {
    const antes = tipo === 'personalizado'
      ? { de: mais(de, -tamanho(de, ate)), ate: mais(de, -1) }
      : intervalo(tipo, deslocar(tipo, de, -1));
    const emAndamento = de <= hoje && hoje < ate;
    if (!emAndamento) return { atual: { de, ate }, antes, parcial: false };
    const n = Math.min(tamanho(de, hoje), tamanho(antes.de, antes.ate));
    return { atual: { de, ate: mais(de, n - 1) }, antes: { de: antes.de, ate: mais(antes.de, n - 1) }, parcial: true };
  }

  const temPaginas = s => !s.semPaginas && s.paginas != null && !(s.manual && s.paginaInicial == null);

  function totais(mapa, de, ate) {
    const dias = [...mapa.values()].filter(d => d.data >= de && d.data <= ate);
    const sessoes = [...new Map(dias.flatMap(d => d.sessoes.map(x => [x.s.id, x.s]))).values()];
    return {
      segundos: dias.reduce((a, d) => a + d.segundos, 0),
      paginas: dias.reduce((a, d) => a + d.paginas, 0),
      dias: dias.filter(d => d.ativo).length,
      sessoes,
      semPaginas: sessoes.filter(s => !temPaginas(s)).length,
    };
  }

  /* Sem base de comparação não há porcentagem. */
  const variacao = (agora, antes) => ({ dif: agora - antes, pct: antes > 0 ? Math.round((agora - antes) / antes * 100) : null });

  /* Cada releitura concluída conta: são ciclos, não cópias. */
  const concluidos = (livros, de, ate, livroId) => livros.filter(l => !livroId || l.id === livroId)
    .flatMap(l => E.conclusoes(l).filter(t => T.dia(t) >= de && T.dia(t) <= ate).map(() => l));

  function medias(t) {
    const n = t.sessoes.length;
    const comPaginas = t.sessoes.filter(temPaginas);
    const ritmo = comPaginas.filter(s => s.segundos >= 60 && s.paginas > 0);
    const seg = ritmo.reduce((a, s) => a + s.segundos, 0);
    return {
      sessoes: n,
      tempoPorSessao: n ? t.sessoes.reduce((a, s) => a + s.segundos, 0) / n : null,
      paginasPorSessao: comPaginas.length ? comPaginas.reduce((a, s) => a + Math.max(0, s.paginas), 0) / comPaginas.length : null,
      tempoPorDia: t.dias ? t.segundos / t.dias : null,
      paginasPorDia: t.dias && comPaginas.length ? t.paginas / t.dias : null,
      paginasPorHora: seg ? ritmo.reduce((a, s) => a + s.paginas, 0) / (seg / 3600) : null,
    };
  }

  /* Barras do gráfico: por dia, por semana ou por mês. */
  function barras(mapa, de, ate, por) {
    const grupos = new Map();
    for (const d of diasEntre(de, ate)) {
      const chave = por === 'mes' ? d.slice(0, 7) : por === 'semana' ? Math.floor((tamanho(de, d) - 1) / 7) : d;
      if (!grupos.has(chave)) grupos.set(chave, []);
      grupos.get(chave).push(d);
    }
    return [...grupos.values()].map(ds => {
      const t = totais(mapa, ds[0], ds[ds.length - 1]);
      return { de: ds[0], ate: ds[ds.length - 1], segundos: t.segundos, paginas: t.paginas, sessoes: t.sessoes.length, semPaginas: t.semPaginas };
    });
  }

  /* Só com histórico suficiente do próprio livro, e sempre como aproximação. */
  function estimativa(livro, sessoes) {
    const falta = livro.paginas - (livro.pagina || 0);
    if (!livro.paginas || falta <= 0) return null;
    const boas = sessoes.filter(s => s.livro === livro.id && temPaginas(s) && s.segundos >= 60 && s.paginas > 0)
      .sort((a, b) => b.inicio - a.inicio).slice(0, 10);
    const seg = boas.reduce((a, s) => a + s.segundos, 0), pag = boas.reduce((a, s) => a + s.paginas, 0);
    if (boas.length < 2 || seg < 20 * 60 || pag < 10) return null;
    const segundos = falta / pag * seg;
    const porDia = seg / new Set(boas.map(s => T.dia(s.inicio))).size;
    return { segundos, dias: Math.max(1, Math.ceil(segundos / porDia)) };
  }

  /* Topo do eixo: um número redondo acima do maior valor. */
  function teto(maior, metrica) {
    const degraus = metrica === 'tempo' ? [15, 30, 60, 120, 180, 240, 360, 480, 600, 900, 1200, 1800, 2400, 3600, 6000]
      : [10, 20, 50, 100, 200, 300, 500, 1000, 2000, 3000, 5000];
    return degraus.find(d => d >= maior) || Math.ceil(maior / degraus.at(-1)) * degraus.at(-1);
  }

  return { limite, naJanela, intervalo, deslocar, comparacao, totais, variacao, concluidos, medias, barras, estimativa, teto, tamanho, diasEntre, temPaginas };
})();

if (typeof module !== 'undefined') module.exports = Metricas;
