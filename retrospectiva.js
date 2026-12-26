// A retrospectiva é a surpresa do ano: fica fechada até dezembro e abre uma revelação por tela.
const chaveRetroVista = ano => `leituras-retro-${ano}`;
function retroAberta(ano, agora = new Date()) { return ano < agora.getFullYear() || agora.getMonth() === 11; }
/* O ano que já passou não tem surpresa a guardar; o deste ano aparece depois de ser aberto. */
const retroRevelada = ano => retroAberta(ano) && (ano < new Date().getFullYear() || localStorage.getItem(chaveRetroVista(ano)) === '1');

function retroFechada(ano) {
  const agora = new Date();
  const falta = Math.round((new Date(ano, 11, 1) - new Date(agora.getFullYear(), agora.getMonth(), agora.getDate())) / 86400000);
  return `<section class="cartao-ceu retro-porta">${icone('cadeado')}<p class="rotulo">Retrospectiva ${ano}</p>
    <h2>Abre em ${falta} ${falta === 1 ? 'dia' : 'dias'}</h2>
    <p>Seu ano está sendo guardado. Continue lendo: em 1º de dezembro tudo é revelado de uma vez.</p></section>`;
}

function retroPronta(ano) {
  return `<section class="cartao-ceu retro-porta pronta">${icone('trofeu')}<p class="rotulo">Retrospectiva ${ano}</p>
    <h2>Seu ano está pronto</h2><p>Uma revelação de cada vez.</p>
    <button class="dourado" data-r="abrir">✦ Abrir minha retrospectiva</button></section>`;
}

/* Só entram as retroTelas que têm o que contar. */
function revelacoes(ano) {
  const r = resumo(ano), a = Atividade.ano(mapaDe(''), ano);
  const num = n => n.toLocaleString('pt-BR');
  return [
    [`Seu ${ano} em livros`, '✦', 'Vamos ver o que você viveu.'],
    ['Você passou lendo', tempo(a.segundos), `em ${a.dias} ${a.dias === 1 ? 'dia' : 'dias'} do ano`],
    a.paginas && ['Você virou', num(a.paginas), a.paginas === 1 ? 'página' : 'páginas'],
    r.lidos.length && ['Você terminou', num(r.lidos.length), r.lidos.length === 1 ? 'livro' : 'livros'],
    r.lidos.length && ['Sua constelação de ' + ano, '', `${r.lidos.length} ${r.lidos.length === 1 ? 'estrela acesa' : 'estrelas acesas'}`, null, desenhoCeu(Estante.estrelas(r.lidos.map(l => ({ ...l, status: 'lido' }))), null)],
    r.top && ['Seu livro do ano', esc(r.top.titulo), esc(r.top.autor || ''), r.top],
    r.autor && r.autor !== 'Não informado' && ['Quem mais te acompanhou', esc(r.autor), 'seu autor do ano'],
    a.melhorMes !== null && ['Seu mês mais forte', maiuscula(MESES[a.melhorMes]), tempo(a.meses[a.melhorMes].segundos) + ' de leitura'],
    a.diaFavorito !== null && a.dias >= 7 && ['Seu dia de ler', maiuscula(SEMANA[a.diaFavorito]), 'é quando você mais abre um livro'],
    r.perfil && ['Você é', r.perfil, 'é o horário em que você mais lê'],
    a.maiorSequencia > 1 && ['Sua maior ofensiva', `${a.maiorSequencia} dias`, 'seguidos sem apagar'],
    a.maiorSessao && ['Seu maior mergulho', tempo(a.maiorSessao), 'numa sessão só'],
    ['Fim', '✦', `Que venha ${ano + 1}.`],
  ].filter(Boolean);
}

let retroPasso = 0, retroTelas = [];
function mostrarRevelacao() {
  const [rotulo, grande, legenda, l, ceuDoAno] = retroTelas[retroPasso], fim = retroPasso === retroTelas.length - 1;
  abrirFolha(`<div class="revela" role="group" aria-live="polite">
    <div class="revela-passos" aria-label="Tela ${retroPasso + 1} de ${retroTelas.length}">${retroTelas.map((_, i) => `<i class="${i <= retroPasso ? 'on' : ''}"></i>`).join('')}</div>
    <div class="revela-meio"><p class="rotulo">${rotulo}</p>${l ? capa(l, 'grande') : ''}${ceuDoAno || ''}<b class="${String(grande).length > 14 ? 'longo' : ''}">${grande}</b><p>${legenda}</p></div>
    <button class="dourado" data-r="${fim ? 'fim' : 'avancar'}">${fim ? 'Ver meu resumo' : 'Continuar'}</button>
    <div class="revela-baixo"><button data-r="voltar" ${retroPasso ? '' : 'disabled'}>‹ Voltar</button><button data-acao="fechar">Fechar</button></div>
  </div>`);
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-r]');
  if (!b) return;
  const acao = b.dataset.r;
  if (acao === 'abrir') {
    if (!dados.sessoes.some(s => new Date(s.inicio).getFullYear() === anoRetro)) return;
    retroTelas = revelacoes(anoRetro); retroPasso = 0;
  } else if (acao === 'avancar') retroPasso++;
  else if (acao === 'voltar') retroPasso--;
  else {
    localStorage.setItem(chaveRetroVista(anoRetro), '1');
    folha.close(); desenhar(); return scrollTo(0, 0);
  }
  mostrarRevelacao();
});
