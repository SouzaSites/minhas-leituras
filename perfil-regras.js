// O que vai no perfil. As contas são as mesmas de Estatísticas e Conquistas; só entra o que foi autorizado.
const PerfilRegras = (() => {
  const T = typeof Tempo !== 'undefined' ? Tempo : require('./tempo.js');
  const A = typeof Atividade !== 'undefined' ? Atividade : require('./atividade.js');
  const E = typeof Estante !== 'undefined' ? Estante : require('./estante.js');
  const M = typeof Metricas !== 'undefined' ? Metricas : require('./metricas.js');
  const J = typeof Jornada !== 'undefined' ? Jornada : require('./jornada.js');
  const MAX_DESTAQUES = 4;
  /* Tudo desligado: a pessoa escolhe o que mostrar. Nome e foto já aparecem nos clubes. */
  const OPCOES = [['bio', 'Biografia'], ['nivel', 'Nível de leitor'], ['conquistas', 'Conquistas em destaque'], ['estatisticas', 'Estatísticas do mês e do total'],
    ['ofensiva', 'Ofensiva'], ['livros', 'Livros que estou lendo'], ['progresso', 'Progresso desses livros'], ['desde', 'Data em que entrei no app']];

  /* As escolhidas; sem escolha, as de maior peso entre as obtidas. */
  function destaques(dados) {
    const ganhas = J.CONQUISTAS.filter(c => dados.conquistas?.[c.id]);
    const escolhidas = (dados.perfil?.destaques || []).map(x => ganhas.find(c => c.id === x)).filter(Boolean);
    return (escolhidas.length ? escolhidas : ganhas.sort((a, b) => J.PESO[b.medalha] - J.PESO[a.medalha])).slice(0, MAX_DESTAQUES).map(c => c.id);
  }

  function atividade(dados, agora) {
    const hoje = T.dia(agora), mapa = A.indice(dados.sessoes || []);
    const periodo = (de, ate) => {
      const t = M.totais(mapa, de, ate);
      return { segundos: Math.round(t.segundos), paginas: t.paginas, dias: t.dias, livros: M.concluidos(dados.livros || [], de, ate).length };
    };
    return { mes: { chave: hoje.slice(0, 7), ...periodo(hoje.slice(0, 7) + '-01', hoje) }, total: periodo('0000-01-01', hoje) };
  }

  const porcento = l => l.paginas ? Math.min(100, Math.round((l.pagina || 0) / l.paginas * 100)) : l.digital?.pos ? Math.round((l.digital.pos.pct || 0) * 100) : null;
  const lendo = (dados, comProgresso) => (dados.livros || []).filter(l => l.status === 'lendo').slice(0, 4).map(l => ({
    titulo: String(l.titulo).slice(0, 200), autor: String(l.autor || '').slice(0, 200),
    capa: /^https:/.test(l.capa || '') || /^data:image\//.test(l.capa || '') && l.capa.length < 14000 ? l.capa : '',
    ...(comProgresso ? { pct: porcento(l), pagina: l.pagina || null } : {}),
  }));

  function montar(dados, agora, mostrar = dados.perfil?.mostrar || {}, desde = '') {
    const r = {}, bio = String(dados.perfil?.bio || '').trim().slice(0, 160);
    if (mostrar.bio && bio) r.bio = bio;
    if (mostrar.desde && desde) r.desde = String(desde).slice(0, 10);
    if (mostrar.nivel) {
      const n = J.nivel((dados.sessoes || []).reduce((a, s) => a + s.segundos, 0) / 60);
      r.nivel = { numero: n.numero, nome: n.nome };
    }
    if (mostrar.conquistas) r.conquistas = destaques(dados);
    if (mostrar.estatisticas) Object.assign(r, atividade(dados, agora));
    if (mostrar.ofensiva) {
      const o = J.ofensiva(dados.sessoes || [], dados.protecoes, agora);
      r.ofensiva = { atual: o.atual, recorde: o.recorde.dias, em: T.dia(agora) };
    }
    if (mostrar.livros) r.livros = lendo(dados, !!mostrar.progresso);
    return r;
  }

  return { OPCOES, MAX_DESTAQUES, destaques, atividade, lendo, montar };
})();

if (typeof module !== 'undefined') module.exports = PerfilRegras;
