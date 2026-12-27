// As contas da retrospectiva, sem tela. Usa as mesmas funções do calendário, das estatísticas e da ofensiva.
const RetroContas = (() => {
  const T = typeof Tempo !== 'undefined' ? Tempo : require('./tempo.js');
  const A = typeof Atividade !== 'undefined' ? Atividade : require('./atividade.js');
  const E = typeof Estante !== 'undefined' ? Estante : require('./estante.js');
  const M = typeof Metricas !== 'undefined' ? Metricas : require('./metricas.js');
  const J = typeof Jornada !== 'undefined' ? Jornada : require('./jornada.js');

  const PERIODOS = [
    { id: 'madrugada', nome: 'Madrugada', de: '00h', ate: '05h59', titulo: 'Leitor da Madrugada' },
    { id: 'manha', nome: 'Manhã', de: '06h', ate: '11h59', titulo: 'Leitor da Manhã' },
    { id: 'tarde', nome: 'Tarde', de: '12h', ate: '17h59', titulo: 'Leitor da Tarde' },
    { id: 'noite', nome: 'Noite', de: '18h', ate: '23h59', titulo: 'Leitor da Noite' },
  ];
  /* Mínimos para afirmar alguma coisa sobre os hábitos. */
  const MINIMOS = { horarioSessoes: 3, horarioSegundos: 1800, tituloSessoes: 5, tituloParte: .5, generoLivros: 3, variedade: 4, sequencia: 14, nota: 3 };

  const bissexto = a => new Date(a, 1, 29).getMonth() === 1;
  const empatados = (lista, valor) => { const max = Math.max(0, ...lista.map(valor)); return max > 0 ? lista.filter(x => valor(x) === max) : []; };

  /* Divide o tempo efetivo de cada sessão pelos quatro períodos do dia, sem contar pausas. */
  function periodos(sessoes, ano) {
    const soma = [0, 0, 0, 0];
    let contadas = 0;
    for (const s of sessoes) {
      if (s.semHora || !(s.segundos > 0)) continue;
      const trechos = [];
      let de = s.inicio;
      for (const [a, b] of s.pausas || []) { if (a > de) trechos.push([de, a]); de = Math.max(de, b); }
      if (T.fimDe(s) > de) trechos.push([de, T.fimDe(s)]);
      const pedacos = [];
      let total = 0;
      for (let [a, b] of trechos) {
        while (a < b) {
          const d = new Date(a), faixa = Math.floor(d.getHours() / 6);
          const corte = Math.min(b, new Date(d.getFullYear(), d.getMonth(), d.getDate(), (faixa + 1) * 6).getTime());
          pedacos.push({ faixa, ano: d.getFullYear(), ms: corte - a });
          total += corte - a;
          a = corte;
        }
      }
      if (!total) continue;
      const dentro = pedacos.filter(p => p.ano === ano);
      if (dentro.length) contadas++;
      for (const p of dentro) soma[p.faixa] += s.segundos * p.ms / total;
    }
    const total = soma.reduce((a, b) => a + b, 0);
    const lista = PERIODOS.map((p, i) => ({ ...p, segundos: soma[i], parte: total ? soma[i] / total : 0 }));
    const suficiente = contadas >= MINIMOS.horarioSessoes && total >= MINIMOS.horarioSegundos;
    return { lista, total, sessoes: contadas, favoritos: suficiente ? empatados(lista, p => Math.round(p.segundos)) : [] };
  }

  /* Títulos de leitor: só aparecem quando há dados que os sustentem. */
  function titulos({ horario, generos, comGenero, sequencia }) {
    const saida = [];
    const h = horario.favoritos[0];
    if (h && horario.favoritos.length === 1 && h.parte >= MINIMOS.tituloParte && horario.sessoes >= MINIMOS.tituloSessoes)
      saida.push({ id: 'horario', nome: h.titulo, porque: `${Math.round(h.parte * 100)}% do seu tempo de leitura foi nesse período.` });
    const g = generos[0];
    if (g && g.quantos >= MINIMOS.generoLivros && g.quantos / comGenero >= MINIMOS.tituloParte)
      saida.push({ id: 'genero', nome: `Explorador de ${g.nome}`, porque: `${g.quantos} de ${comGenero} livros concluídos com gênero.` });
    if (generos.length >= MINIMOS.variedade)
      saida.push({ id: 'variedade', nome: 'Constelação de Leituras', porque: `Você concluiu livros de ${generos.length} gêneros diferentes.` });
    if (sequencia && sequencia.dias >= MINIMOS.sequencia)
      saida.push({ id: 'sequencia', nome: 'Guardião da Sequência', porque: `${sequencia.dias} dias seguidos lendo.` });
    return saida;
  }

  /* Cada livro concluído é uma estrela. Os do mesmo gênero ficam juntos, sempre no mesmo lugar. */
  function ceu(livros) {
    const grupos = new Map();
    for (const l of [...livros].sort((a, b) => String(a.id).localeCompare(String(b.id)))) {
      const g = E.GENEROS[l.genero] ? l.genero : 'Outro';
      (grupos.get(g) || grupos.set(g, []).get(g)).push(l);
    }
    const ordem = Object.keys(E.GENEROS).filter(g => grupos.has(g));
    return ordem.flatMap((g, i) => {
      const volta = ordem.length === 1 ? 0 : i / ordem.length * Math.PI * 2 - Math.PI / 2;
      const afasta = ordem.length === 1 ? 0 : 31;
      const cx = 50 + afasta * Math.cos(volta), cy = 50 + afasta * Math.sin(volta);
      const lista = grupos.get(g), alcance = ordem.length === 1 ? 40 : Math.min(17, 7 + lista.length * 1.6);
      return lista.map((l, n) => {
        const a = n * 2.39996, r = lista.length === 1 ? 0 : alcance * Math.sqrt((n + .5) / lista.length);
        return { livro: l, genero: g, cor: E.corGenero(g), x: Math.min(95, Math.max(5, cx + r * Math.cos(a))), y: Math.min(95, Math.max(5, cy + r * Math.sin(a))) };
      });
    });
  }

  /* Anos que têm leitura ou conclusão registrada, do mais novo para o mais antigo. */
  function anos(dados) {
    const s = new Set();
    for (const d of T.dias(dados.sessoes || [])) s.add(+d.slice(0, 4));
    for (const l of dados.livros || []) for (const t of E.conclusoes(l)) s.add(new Date(t).getFullYear());
    return [...s].sort((a, b) => b - a);
  }

  function ano(dados, n, agora) {
    const sessoes = dados.sessoes || [], livros = dados.livros || [], diario = dados.diario || [];
    const mapa = A.indice(sessoes), de = `${n}-01-01`, ate = `${n}-12-31`;
    const t = A.ano(mapa, n), hoje = new Date(agora);
    const totalDias = bissexto(n) ? 366 : 365;
    const decorridos = n < hoje.getFullYear() ? totalDias : M.tamanho(de, T.dia(agora));

    const conclusoes = M.concluidos(livros, de, ate);
    const concluidos = [...new Set(conclusoes)];
    const releituras = conclusoes.length - concluidos.length
      + concluidos.filter(l => E.conclusoes(l).some(x => T.dia(x) < de)).length;

    // tempo, páginas e sessões de cada livro dentro do ano
    const porLivro = new Map();
    for (const d of mapa.values()) {
      if (!d.data.startsWith(n + '-')) continue;
      for (const x of d.sessoes) {
        const r = porLivro.get(x.s.livro) || porLivro.set(x.s.livro, { segundos: 0, paginas: 0, ids: new Set() }).get(x.s.livro);
        r.segundos += x.segundos; r.paginas += x.paginas; r.ids.add(x.s.id);
      }
    }
    const lidos = livros.filter(l => porLivro.has(l.id))
      .map(l => ({ livro: l, ...porLivro.get(l.id), sessoes: porLivro.get(l.id).ids.size }))
      .sort((a, b) => b.segundos - a.segundos || b.paginas - a.paginas || a.livro.titulo.localeCompare(b.livro.titulo, 'pt-BR'));

    const meses = t.meses.map((m, i) => ({ mes: i, segundos: m.segundos, dias: m.dias, paginas: m.paginas }));
    const sequencia = J.ofensiva(sessoes, dados.protecoes, agora).porAno[String(n)] || null;

    const contagem = new Map();
    for (const l of concluidos) if (l.genero && l.genero !== 'Outro') contagem.set(l.genero, (contagem.get(l.genero) || 0) + 1);
    const generos = [...contagem].map(([nome, quantos]) => ({ nome, quantos }))
      .sort((a, b) => b.quantos - a.quantos || a.nome.localeCompare(b.nome, 'pt-BR'));
    const comGenero = generos.reduce((a, g) => a + g.quantos, 0);

    const doPeriodo = [...new Set([...concluidos, ...lidos.map(x => x.livro)])];
    const avaliados = doPeriodo.filter(l => l.nota >= MINIMOS.nota).sort((a, b) => b.nota - a.nota);
    const melhores = empatados(avaliados, l => l.nota);
    const maisLongo = empatados(concluidos.filter(l => l.paginas > 0), l => l.paginas);

    // citações salvas no ano; as antigas sem data entram se o livro foi lido no ano
    const idsDoAno = new Set(doPeriodo.map(l => l.id));
    const citacoes = diario.filter(r => r.tipo === 'citacao' && (r.texto || '').trim()
      && (r.criado ? new Date(r.criado).getFullYear() === n : idsDoAno.has(r.livro)))
      .sort((a, b) => (b.doAno ? 1 : 0) - (a.doAno ? 1 : 0) || (b.favorita ? 1 : 0) - (a.favorita ? 1 : 0) || (b.criado || 0) - (a.criado || 0));

    const horario = periodos(sessoes, n);
    return {
      ano: n, parcial: n === hoje.getFullYear() && hoje.getMonth() < 11,
      temDados: t.segundos > 0 || concluidos.length > 0,
      segundos: t.segundos, paginas: t.paginas, sessoes: t.sessoes, dias: t.dias, datas: t.datas,
      totalDias, decorridos, concluidos, conclusoes: conclusoes.length, releituras, lidos, meses,
      mesesDestaque: empatados(meses, m => Math.round(m.segundos)), mesesComLeitura: meses.filter(m => m.segundos > 0).length,
      sequencia, horario, generos, comGenero,
      generosDestaque: empatados(generos, g => g.quantos),
      destaque: lidos[0] || null, maisLongo, melhores, citacoes,
      titulos: titulos({ horario, generos, comGenero, sequencia }),
      ceu: ceu(concluidos),
    };
  }

  /* "7 dias e 18 horas" */
  function equivale(segundos) {
    const h = Math.floor(segundos / 3600), d = Math.floor(h / 24), r = h % 24;
    if (!d) return '';
    return `${d} ${d === 1 ? 'dia' : 'dias'}${r ? ` e ${r} ${r === 1 ? 'hora' : 'horas'}` : ''}`;
  }

  return { PERIODOS, MINIMOS, ano, anos, periodos, titulos, ceu, equivale };
})();

if (typeof module !== 'undefined') module.exports = RetroContas;
