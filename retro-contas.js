// As contas da retrospectiva, sem tela. Usa as mesmas funções do calendário, das estatísticas e da ofensiva.
const RetroContas = (() => {
  const T = typeof Tempo !== 'undefined' ? Tempo : require('./tempo.js');
  const A = typeof Atividade !== 'undefined' ? Atividade : require('./atividade.js');
  const E = typeof Estante !== 'undefined' ? Estante : require('./estante.js');
  const M = typeof Metricas !== 'undefined' ? Metricas : require('./metricas.js');
  const J = typeof Jornada !== 'undefined' ? Jornada : require('./jornada.js');

  const PERIODOS = [
    { id: 'madrugada', nome: 'Madrugada', de: '00h', ate: '05h59', titulo: 'Leitor da madrugada' },
    { id: 'manha', nome: 'Manhã', de: '06h', ate: '11h59', titulo: 'Leitor matutino' },
    { id: 'tarde', nome: 'Tarde', de: '12h', ate: '17h59', titulo: 'Leitor vespertino' },
    { id: 'noite', nome: 'Noite', de: '18h', ate: '23h59', titulo: 'Leitor noturno' },
  ];
  /* Mínimos para afirmar alguma coisa sobre os hábitos. */
  const MINIMOS = { horarioSessoes: 3, horarioSegundos: 1800, tituloSessoes: 5, tituloParte: .5, generoLivros: 3, variedade: 4, sequencia: 14, nota: 3, rotinaDias: 20, rotinaParte: .4, volumeLivros: 3, volumePaginas: 450 };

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

  /* Perfis de leitor, em ordem de prioridade. Só aparecem quando há dados que os sustentem. */
  function titulos({ horario, generos, comGenero, sequencia, dias = 0, decorridos = 365, concluidos = [] }) {
    const saida = [];
    const h = horario.favoritos[0];
    if (h && horario.favoritos.length === 1 && h.parte >= MINIMOS.tituloParte && horario.sessoes >= MINIMOS.tituloSessoes)
      saida.push({ id: 'horario', simbolo: h.id, nome: h.titulo, porque: `${Math.round(h.parte * 100)}% do seu tempo de leitura foi registrado entre ${h.de} e ${h.ate}.` });
    const g = generos[0];
    if (g && g.quantos >= MINIMOS.generoLivros && g.quantos / comGenero >= MINIMOS.tituloParte)
      saida.push({ id: 'genero', simbolo: 'genero', nome: `Leitor de ${g.nome}`, porque: `${g.quantos} de ${comGenero} livros concluídos com gênero são desse.` });
    const grandes = concluidos.filter(l => l.paginas >= MINIMOS.volumePaginas).length;
    if (grandes >= MINIMOS.volumeLivros)
      saida.push({ id: 'volumes', simbolo: 'volumes', nome: 'Leitor de grandes volumes', porque: `Você concluiu ${grandes} livros com ${MINIMOS.volumePaginas} páginas ou mais.` });
    if (dias >= MINIMOS.rotinaDias && dias / decorridos >= MINIMOS.rotinaParte)
      saida.push({ id: 'rotina', simbolo: 'rotina', nome: 'Leitor de rotina', porque: `Você leu em ${dias} dos ${decorridos} dias do período.` });
    if (sequencia && sequencia.dias >= MINIMOS.sequencia)
      saida.push({ id: 'sequencia', simbolo: 'sequencia', nome: 'Guardião da sequência', porque: `${sequencia.dias} dias seguidos lendo.` });
    if (generos.length >= MINIMOS.variedade)
      saida.push({ id: 'variedade', simbolo: 'variedade', nome: 'Leitor de muitos mundos', porque: `Você concluiu livros de ${generos.length} gêneros diferentes.` });
    return saida;
  }

  /* A mesma ordem "aleatória" toda vez que o mesmo ano é aberto. */
  function sorteio(semente) {
    let x = semente % 2147483646 + 1;
    return () => (x = (x * 16807) % 2147483647) / 2147483647;
  }
  const embaralhar = (lista, sorte) => lista.map(v => [sorte(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const NOMES_MES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
  const maiusc = t => t.charAt(0).toUpperCase() + t.slice(1);

  /* Perguntas sobre o próprio ano: só quando há três alternativas de verdade e uma resposta sem empate. */
  function quiz({ ano, lidos, meses, generos, conclusoesEm }) {
    const sorte = sorteio(ano * 31 + lidos.length), saida = [];
    const pergunta = (id, texto, ordenados, valor, opcao, explica) => {
      if (ordenados.length < 3 || valor(ordenados[0]) === valor(ordenados[1])) return;
      const opcoes = embaralhar([ordenados[0], ...embaralhar(ordenados.slice(1), sorte).slice(0, 2)], sorte);
      saida.push({ id, pergunta: texto, opcoes: opcoes.map(opcao), certa: opcoes.indexOf(ordenados[0]), explica: explica(ordenados[0]) });
    };
    const horas = s => s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min` : `${Math.floor(s / 60)} min`;
    pergunta('livro', 'Qual destes livros ficou mais tempo com você?', lidos, x => Math.round(x.segundos), x => ({ texto: x.livro.titulo, livro: x.livro }),
      x => `${x.livro.titulo}: ${horas(x.segundos)} de leitura.`);
    pergunta('mes', 'Em qual mês você mais leu?', meses.filter(m => m.segundos > 0).sort((a, b) => b.segundos - a.segundos), m => Math.round(m.segundos),
      m => ({ texto: maiusc(NOMES_MES[m.mes]) }), m => `${maiusc(NOMES_MES[m.mes])}: ${horas(m.segundos)} de leitura.`);
    pergunta('genero', 'Qual gênero apareceu mais nos livros que você terminou?', generos, g => g.quantos, g => ({ texto: g.nome }),
      g => `${g.nome}: ${g.quantos} livros concluídos.`);
    const primeiros = [...conclusoesEm].sort((a, b) => a.em - b.em).filter((x, i, l) => l.findIndex(y => y.livro === x.livro) === i);
    pergunta('primeiro', 'Qual foi o primeiro livro que você terminou no ano?', primeiros, x => T.dia(x.em), x => ({ texto: x.livro.titulo, livro: x.livro }),
      x => `${x.livro.titulo}, em ${new Date(x.em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}.`);
    return saida.slice(0, 3);
  }

  /* Os acontecimentos reais do ano, cada um no seu mês. */
  function capitulos({ meses, mesesDestaque, mesesComLeitura, sequencia, maisLongo, conclusoesEm, ano }) {
    const porMes = new Map();
    const por = (mes, item) => (porMes.get(mes) || porMes.set(mes, []).get(mes)).push(item);
    if (mesesComLeitura > 1 && mesesDestaque.length === 1) por(mesesDestaque[0].mes, { rotulo: 'O mês em que você mais leu', valor: 'tempo', numero: mesesDestaque[0].segundos });
    if (sequencia && sequencia.dias > 2 && sequencia.ate.startsWith(ano + '-')) por(+sequencia.ate.slice(5, 7) - 1, { rotulo: 'Sua maior sequência terminou aqui', valor: 'dias', numero: sequencia.dias });
    if (maisLongo.length === 1) {
      const c = conclusoesEm.find(x => x.livro === maisLongo[0]);
      if (c) por(new Date(c.em).getMonth(), { rotulo: 'O livro mais longo que você terminou', valor: 'paginas', numero: maisLongo[0].paginas, livro: maisLongo[0] });
    }
    const quantos = meses.map((_, m) => conclusoesEm.filter(x => new Date(x.em).getMonth() === m));
    const max = Math.max(...quantos.map(q => q.length));
    if (max > 1 && quantos.filter(q => q.length === max).length === 1)
      por(quantos.findIndex(q => q.length === max), { rotulo: 'O mês em que você mais terminou livros', valor: 'livros', numero: max, livro: quantos.find(q => q.length === max)[0].livro });
    return [...porMes].sort((a, b) => a[0] - b[0]).map(([mes, itens]) => ({ mes, itens }));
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
    const mesesDestaque = empatados(meses, m => Math.round(m.segundos)), mesesComLeitura = meses.filter(m => m.segundos > 0).length;
    const conclusoesEm = concluidos.flatMap(l => E.conclusoes(l).filter(x => T.dia(x) >= de && T.dia(x) <= ate).map(em => ({ livro: l, em })));
    // a primeira leitura registrada no ano, com o livro dela
    const primeira = sessoes.filter(s => T.dia(s.inicio).startsWith(n + '-') && livros.some(l => l.id === s.livro)).sort((a, b) => a.inicio - b.inicio)[0];
    const memorias = diario.filter(r => ['citacao', 'anotacao', 'reflexao'].includes(r.tipo) && (r.texto || '').trim()
      && (r.criado ? new Date(r.criado).getFullYear() === n : idsDoAno.has(r.livro)))
      .sort((a, b) => (b.doAno ? 1 : 0) - (a.doAno ? 1 : 0) || (a.tipo === 'citacao' ? 0 : 1) - (b.tipo === 'citacao' ? 0 : 1) || (b.favorita ? 1 : 0) - (a.favorita ? 1 : 0) || (b.criado || 0) - (a.criado || 0));
    const medalhas = J.CONQUISTAS.filter(c => { const em = dados.conquistas?.[c.id]?.em; return em && new Date(em).getFullYear() === n; })
      .sort((a, b) => J.PESO[b.medalha] - J.PESO[a.medalha]);
    // o livro do ano é a sua maior nota; sem nota, não se declara favorito
    const doAno = empatados(concluidos.filter(l => l.nota >= MINIMOS.nota), l => l.nota);
    return {
      ano: n, parcial: n === hoje.getFullYear() && hoje.getMonth() < 11,
      temDados: t.segundos > 0 || concluidos.length > 0,
      segundos: t.segundos, paginas: t.paginas, sessoes: t.sessoes, dias: t.dias, datas: t.datas,
      totalDias, decorridos, concluidos, conclusoes: conclusoes.length, releituras, lidos, meses,
      mesesDestaque, mesesComLeitura, memorias, medalhas, doAno,
      primeira: primeira && { sessao: primeira, livro: livros.find(l => l.id === primeira.livro) },
      top: lidos.filter(x => x.segundos > 0).slice(0, 5),
      estrelas: t.datas.map(data => ({ data, segundos: mapa.get(data).segundos, livros: [...new Set(mapa.get(data).sessoes.map(x => x.s.livro))] })),
      quiz: quiz({ ano: n, lidos: lidos.filter(x => x.segundos > 0), meses, generos, conclusoesEm }),
      capitulos: capitulos({ ano: n, meses, mesesDestaque, mesesComLeitura, sequencia, maisLongo, conclusoesEm }),
      sequencia, horario, generos, comGenero,
      generosDestaque: empatados(generos, g => g.quantos),
      destaque: lidos[0] || null, maisLongo, melhores, citacoes,
      titulos: titulos({ horario, generos, comGenero, sequencia, dias: t.dias, decorridos, concluidos }),
      ceu: ceu(concluidos),
    };
  }

  /* "7 dias e 18 horas" */
  function equivale(segundos) {
    const h = Math.floor(segundos / 3600), d = Math.floor(h / 24), r = h % 24;
    if (!d) return '';
    return `${d} ${d === 1 ? 'dia' : 'dias'}${r ? ` e ${r} ${r === 1 ? 'hora' : 'horas'}` : ''}`;
  }

  return { PERIODOS, MINIMOS, ano, anos, periodos, titulos, quiz, capitulos, sorteio, ceu, equivale };
})();

if (typeof module !== 'undefined') module.exports = RetroContas;
