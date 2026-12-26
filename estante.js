// Regras da Minha Estante, sem tela: busca, filtros, ordem, duplicatas, releituras, fila e constelação.
const Estante = (() => {
  const limpo = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const soIsbn = t => String(t || '').replace(/[^0-9Xx]/g, '').toUpperCase();

  // cada gênero tem a sua cor de estrela
  const GENEROS = {
    'Fantasia': '#7fb2ff', 'Ficção científica': '#b48cff', 'Clássico': '#f2c45a', 'Mistério e suspense': '#cfd8e6',
    'Filosofia': '#4fd1a5', 'Romance': '#ff94bd', 'Ficção literária': '#ffab7a', 'Biografia e memórias': '#e0b48a',
    'História': '#d9916a', 'Quadrinhos e HQs': '#ff7d6e', 'Desenvolvimento pessoal': '#8fe0a0', 'Outro': '#f6f0e4',
  };
  const corGenero = g => GENEROS[g] || GENEROS.Outro;

  /* Datas em que o livro foi concluído: as releituras anteriores e a atual. */
  const conclusoes = l => [...(l.conclusoes || []), ...(l.status === 'lido' && l.terminado ? [l.terminado] : [])];
  const jaLido = l => l.status === 'lido' || !!l.conclusoes?.length;

  /* Começar de novo sem perder nada: a conclusão vai para o histórico e a página volta ao início. */
  function reler(l, agora) {
    l.conclusoes = conclusoes(l);
    delete l.terminado;
    l.status = 'lendo';
    l.pagina = 0;
    l.relendoDesde = agora;
  }

  const progresso = l => l.status === 'lido' ? 100 : l.digital?.so && l.digital.formato === 'epub' ? Math.round((l.digital.pos?.pct || 0) * 100) : l.paginas ? Math.min(100, Math.round((l.pagina || 0) / l.paginas * 100)) : null;

  const colecoesDe = (colecoes, livroId) => colecoes.filter(c => c.livros.includes(livroId));

  function filtrar(livros, f = {}, colecoes = []) {
    const palavras = limpo(f.busca).split(/\s+/).filter(Boolean);
    const dentro = f.colecao && colecoes.find(c => c.id === f.colecao);
    return livros.filter(l => (!f.status || f.status === 'todos' || (f.status === 'favoritos' ? l.favorito : l.status === f.status))
      && (!f.genero || l.genero === f.genero)
      && (!f.autor || l.autor === f.autor)
      && (!f.favoritos || l.favorito)
      && (!f.tipo || f.tipo === 'todos' || (f.tipo === 'digitais' ? !!l.digital : !l.digital?.so))
      && (!f.nota || (l.nota || 0) >= +f.nota)
      && (!f.colecao || !!dentro?.livros.includes(l.id))
      && (!palavras.length || (() => {
        const tudo = limpo([l.titulo, l.autor, l.genero, ...colecoesDe(colecoes, l.id).map(c => c.nome)].join(' '));
        return palavras.every(p => tudo.includes(p));
      })()));
  }

  /* dados.livros guarda o mais novo primeiro; sem valor, o livro vai para o fim mantendo essa ordem. */
  function ordenar(livros, ordem, ultimaLeitura = () => 0) {
    const texto = campo => (a, b) => (!a[campo] - !b[campo]) || String(a[campo] || '').localeCompare(String(b[campo] || ''), 'pt-BR');
    const maior = valor => (a, b) => (valor(b) ?? -1) - (valor(a) ?? -1);
    const regras = {
      titulo: texto('titulo'), autor: texto('autor'),
      leitura: maior(l => ultimaLeitura(l) || -1), progresso: maior(progresso),
      nota: maior(l => l.nota || -1), conclusao: maior(l => Math.max(-1, ...conclusoes(l))),
    };
    return regras[ordem] ? [...livros].sort(regras[ordem]) : [...livros];
  }

  /* Mesmo ISBN, ou mesmo título e autor. É só um aviso: outra edição pode ser adicionada. */
  const duplicata = (livros, novo) => livros.find(l => (soIsbn(novo.isbn) && soIsbn(l.isbn) === soIsbn(novo.isbn))
    || (limpo(l.titulo) === limpo(novo.titulo) && limpo(l.autor) === limpo(novo.autor)));

  /* A fila de próximas leituras: a ordem escolhida primeiro, o resto depois. */
  function fila(livros, ordemSalva = []) {
    const quero = livros.filter(l => l.status === 'quero');
    const posicao = l => { const i = ordemSalva.indexOf(l.id); return i < 0 ? Infinity : i; };
    return [...quero].sort((a, b) => posicao(a) - posicao(b) || 0);
  }
  function mover(ids, id, passo) {
    const i = ids.indexOf(id), j = i + passo, novo = [...ids];
    if (i < 0 || j < 0 || j >= ids.length) return novo;
    [novo[i], novo[j]] = [novo[j], novo[i]];
    return novo;
  }

  /* Posições em espiral, sempre iguais para a mesma quantidade: a constelação só cresce. */
  const estrelas = livros => livros.filter(jaLido).reverse().map((l, i) => {
    const angulo = i * 2.39996, raio = 6 + 42 * Math.sqrt((i + .5) / Math.max(12, livros.filter(jaLido).length));
    return { livro: l, x: 50 + raio * Math.cos(angulo), y: 50 + raio * Math.sin(angulo), cor: corGenero(l.genero) };
  });

  return { GENEROS, corGenero, limpo, conclusoes, jaLido, reler, progresso, colecoesDe, filtrar, ordenar, duplicata, fila, mover, estrelas };
})();

if (typeof module !== 'undefined') module.exports = Estante;
