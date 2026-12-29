// Telas do app. A lógica (dados, busca, cronômetro) fica em app.js.
const pct = l => Digital.eEpubSo(l) ? Digital.porcento(l) : l.paginas ? Math.min(100, Math.round((l.pagina || 0) / l.paginas * 100)) : 0;
const somaSeg = ss => ss.reduce((a, s) => a + s.segundos, 0);
/* Segundos de leitura de um dia, já repartindo as sessões que passam da meia-noite. */
const segundosDoDia = d => Tempo.segundosPorDia(dados.sessoes).get(dia(d)) || 0;
const doLivro = l => dados.sessoes.filter(s => s.livro === l.id);
const doAno = ano => dados.sessoes.filter(s => new Date(s.inicio).getFullYear() === ano);
const lidosNoAno = ano => dados.livros.filter(l => Estante.conclusoes(l).some(t => new Date(t).getFullYear() === ano));
const horas = s => (s / 3600).toFixed(1).replace('.', ',');

function desenhar() {
  clearInterval(tique);
  vigiarJornada();
  // citações antigas e cópias vindas de outro aparelho passam para o diário (sem marcar como alteração)
  const migrou = Caderno.migrar(dados), atribuiu = Caderno.atribuir(dados, CITACOES);
  if (migrou || atribuiu) {
    const antes = localStorage.getItem(CHAVE);
    if (antes && !localStorage.getItem('leituras-antes-do-diario')) try { localStorage.setItem('leituras-antes-do-diario', antes); } catch { /* sem espaço */ }
    try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch { /* grava na próxima mudança */ }
  }
  document.body.classList.remove('digitando');
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('ativo', b.dataset.aba === aba));
  if (precisaEntrar() || carregando || modoLogin === 'nova') {
    document.body.classList.remove('na-estante');
    document.body.classList.remove('inicio');
    document.body.classList.add('foco');
    window.cenaUniverso?.('entrada');
    return telaConta();
  }
  if (!dados.perfil || dados.refazendo) {
    document.body.classList.remove('inicio');
    document.body.classList.add('foco');
    window.cenaUniverso?.('perguntas');
    return telaQuestionario();
  }
  const l = livroAberto && livro(livroAberto);
  document.body.classList.toggle('inicio', !vista && !l && (aba === 'estante' || aba === 'buscar' || aba === 'retro'));
  document.body.classList.remove('foco');
  document.body.classList.toggle('na-estante', !vista && !!(l || aba === 'minha'));
  // cada aba é uma parada no universo
  window.cenaUniverso?.(vista || l ? 'galaxia'
    : { estante: 'magnetar', buscar: 'buraco', minha: 'terra', retro: 'galaxia', ajustes: 'telescopio' }[aba]);
  queueMicrotask(pulsarRelogio); // a barra de sessão acompanha a tela
  CitacaoDia.agendar(0); // na primeira entrada do dia, a frase abre por cima
  setTimeout(adiantarImagens, 800);
  if (vista === 'leitura') return telaCronometro();
  if (vista === 'historico') return telaHistorico();
  if (vista === 'calendario') return telaCalendario();
  if (vista === 'estatisticas') return telaCentral();
  if (vista === 'diario') return telaDiario();
  if (vista === 'vocabulario') return telaVocabulario();
  if (vista === 'clubes') return Conversas.telaClubes();
  if (vista === 'perfil') return Perfil.telaPerfil();
  if (l) return telaLivro(l);
  ({ estante: telaEstante, buscar: telaBuscar, minha: telaColecao, retro: telaRetro, ajustes: telaAjustes })[aba]();
}

function cartao(l, acao = 'abrir', valor = l.id) {
  return `<button class="livro" data-acao="${acao}" data-v="${esc(valor)}">${capa(l)}<div>
    <b>${esc(l.titulo)}</b><p class="fraco">${esc(l.autor || 'Autor não informado')}</p>
    ${l.status === 'lendo' && l.paginas ? `<div class="barra"><i style="width:${pct(l)}%"></i></div><p class="fraco">${pct(l)}%</p>` : ''}
    ${l.nota ? `<p class="estrelas">${'★'.repeat(l.nota)}</p>` : ''}
  </div></button>`;
}

const NIVEIS = Jornada.NIVEIS; // as regras moram em jornada.js

/* Ícones de linha usados nas Conquistas. */
const DESENHOS = {
  relogio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  livro: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11',
  calendario: 'M5 6h14v14H5zM5 10h14M9 3v4M15 3v4',
  lua: 'M19 14.500A8 8 0 0 1 9.500 5a8 8 0 1 0 9.500 9.500z',
  chama: 'M12 3c1 4 6 5.500 6 11a6 6 0 0 1-12 0c0-2.500 1.500-4 2.500-5 0 2 1 3 2 3 0-3 0-6 1.500-9z',
  pagina: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  trofeu: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1.500 4 3 4M16 6h3c0 3-1.500 4-3 4M12 13v4M8 20h8M10 17h4',
  broto: 'M12 21v-8M12 13c0-4-3-6-7-6 0 4 3 6 7 6M12 11c0-4 3-7 7-7 0 4-3 7-7 7',
  raio: 'M13 3 5 14h6l-1 7 8-11h-6z',
  coroa: 'M4 8l4 4 4-7 4 7 4-4-2 11H6z',
  pilha: 'M5 4h4v16H5zM10 7h4v13h-4zM15.500 5.500l3.800-1 3.200 14.500-3.800 1z',
  monte: 'M3 19l6-11 4 6 2-3 6 8z',
  alvo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
  ampulheta: 'M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9',
  gema: 'M7 4h10l4 5-9 11L3 9zM3 9h18',
  cadeado: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
};
const icone = nome => `<svg class="traco" viewBox="0 0 24 24" aria-hidden="true"><path d="${DESENHOS[nome]}"/></svg>`;
/* Tempo do jeito que se fala: "0 min", "45 min", "2 h", "2 h 10 min". */
const tempo = seg => {
  const min = Math.floor(seg / 60), h = Math.floor(min / 60);
  return !h ? `${min} min` : min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
};

let aneisAntes = 0; // o anel parte de onde estava da última vez
function telaRetro() {
  tela.innerHTML = `<div class="conquistas">
    <h1>Conquistas</h1>
    <p class="j-sub">Sua jornada de leitura</p>
    ${cartaoRetro()}
    ${cartaoNivel()}
    ${cartaoOfensiva()}
    ${cartaoMetas()}
    <nav class="j-atalhos" aria-label="Mais sobre suas leituras"><button data-cal>${icone('calendario')}<span>Calendário</span></button>
      <button data-est>${iconeGrafico()}<span>Estatísticas</span></button><button data-l="historico">${icone('relogio')}<span>Histórico</span></button></nav>
    ${colecaoMedalhas()}
    ${colecaoDoCeu()}
  </div>`;

  const { parte } = Jornada.nivel(minutosLidos()), arco = tela.querySelector('.arco');
  if (parte !== aneisAntes && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    arco.animate([{ strokeDashoffset: 100 - aneisAntes }, { strokeDashoffset: 100 - parte }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
  aneisAntes = parte;

}

/* Capas de outros sites só entram na imagem se o servidor permitir; senão, fica de fora. */
const carregar = src => new Promise(ok => {
  if (!src) return ok(null);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => ok(img);
  img.onerror = () => ok(null);
  img.src = src + (src.startsWith('data:') ? '' : (src.includes('?') ? '&' : '?') + 'cors=1');
});

/* Baixa antes da hora o que a próxima aba vai mostrar: o fundo da Estante e as capas dos livros. */
const imagensAdiantadas = new Map();
function adiantarImagens() {
  ['nebulosa.jpg', ...dados.livros.slice(0, 60).map(l => l.capa)].forEach(u => {
    if (!u || u.startsWith('data:') || imagensAdiantadas.has(u)) return;
    const img = new Image();
    img.src = u;
    imagensAdiantadas.set(u, img);
  });
}
