// Cronômetro de leitura: preparar, ler, encerrar, registrar à mão e rever o histórico.
// As contas ficam em tempo.js; aqui é só a tela.
const CHAVE_BATIMENTO = 'leituras-batimento'; // última vez que o app esteve aberto com a sessão
const AUSENCIA = 20 * 60000; // sumiu por mais que isto: pergunta antes de contar
let vista = null; // 'leitura' | 'historico' | null
let preparo = { livro: null, pagina: null };
let fecho = null; // rascunho do encerramento
let filtroHistorico = { livro: '', periodo: '3m' };

const cron = () => (dados.cronometro = Tempo.migrar(dados.cronometro));

const TRACOS = {
  play: 'play-cheio',
  pausa: 'pause-cheio',
  fim: 'check',
  voltar: 'caret-left',
  editar: 'pencil-simple',
  apagar: 'trash',
};
const traco = n => Ph(TRACOS[n], 'l-ic');

/* "42 min 18 s" */
const extenso = seg => {
  const s = Math.max(0, Math.round(seg)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return h ? `${h} h ${m} min` : m ? `${m} min ${s % 60} s` : `${s} s`;
};
/* Cada algarismo numa caixa de largura fixa: o relógio não treme enquanto anda. */
const algarismos = seg => [...relogio(seg)].map(c => `<i class="${c === ':' ? 'dp' : ''}">${c}</i>`).join('');

const paginaSugerida = l => (l.status === 'lido' && l.paginas && l.pagina >= l.paginas ? 0 : l.pagina || 0); // releitura começa do zero
const ultimaLeitura = l => Math.max(0, ...dados.sessoes.filter(s => s.livro === l.id).map(s => s.inicio));
const porPrioridade = () => [...dados.livros].sort((a, b) => (b.status === 'lendo') - (a.status === 'lendo') || ultimaLeitura(b) - ultimaLeitura(a));
const barraLivro = (l, pagina) => Digital.eEpubSo(l)
  ? `<div class="barra"><i style="width:${Digital.porcento(l)}%"></i></div><p class="fraco">${esc(Digital.texto(l.digital))}</p>`
  : l.paginas
  ? `<div class="barra"><i style="width:${Math.min(100, pagina / l.paginas * 100)}%"></i></div><p class="fraco">Página ${pagina} de ${l.paginas} · ${Math.min(100, Math.round(pagina / l.paginas * 100))}%</p>`
  : `<p class="fraco">Página ${pagina}</p>`;

let voltaDoCron = null; // 'clubes' quando o cronômetro foi aberto de dentro de um clube
function irParaCronometro(livroId, volta = null) {
  voltaDoCron = volta;
  if (!dados.cronometro) preparo = { livro: livroId || porPrioridade()[0]?.id || null, pagina: null };
  vista = 'leitura';
  desenhar(); scrollTo(0, 0);
}

/* ---------- tela do cronômetro ---------- */
function telaCronometro() {
  const c = cron(), l = c && livro(c.livro);
  const voltar = `<button class="voltar" data-l="voltar">${traco('voltar')}Voltar</button>`;
  if (!c || !l) return telaPreparo(voltar);
  const ativa = Tempo.rodando(c);
  tela.innerHTML = `<div class="leitura l-sessao ${ativa ? 'ativa' : 'parada'}">
    <div class="l-topo">${voltar}<span class="estado" role="status">${ativa ? 'Lendo agora' : 'Pausado'}</span></div>
    <div class="l-livro">${capa(l)}<div><h2>${esc(l.titulo)}</h2><p class="fraco">${esc(l.autor || 'Autor não informado')}</p>
      <p class="fraco">${c.digital && c.paginaInicial == null ? `Começou em ${Math.round((c.posInicial?.pct || 0) * 100)}%` : `Começou na página ${c.paginaInicial ?? l.pagina ?? 0}`}</p></div></div>
    ${l.digital && Arquivos.tem(l.id) ? `<button class="botao sec" data-dig="ler" data-v="${l.id}">Abrir no leitor</button>` : ''}
    <div class="mostrador">
      <svg viewBox="0 0 240 240" aria-hidden="true"><circle class="trilho" cx="120" cy="120" r="112"/><circle class="arco" cx="120" cy="120" r="112" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg>
      <div><div class="digitos" data-relogio role="timer"></div><small id="meta-hoje"></small></div>
    </div>
    <div class="l-progresso">${barraLivro(l, l.pagina || 0)}<button class="l-link" data-l="ver-livro">Livro e diário ${Ph('caret-right')}</button></div>
    <div class="d-acoes l-atalhos" role="group" aria-label="Guardar algo desta leitura">
      <button class="a-nota" data-d="novo" data-v="anotacao"><i>${Ph('pencil-simple')}</i><span>Anotar</span></button>
      <button class="a-citacao" data-d="novo" data-v="citacao"><i>${Ph('quotes')}</i><span>Guardar citação</span></button>
      <button class="d-palavra" data-voc="nova"><i aria-hidden="true">Aa</i><span>Adicionar palavra</span></button>
      <button class="a-foto" data-comp="foto" data-v="${l.id}"><i>${Ph('camera')}</i><span>Fotografar página</span></button>
    </div>
    <div class="comp-atalhos l-lembrar">${botaoLembrar(l)}</div>
    <section class="l-opcoes" aria-label="Opções da sessão">
      <h3>Opções da sessão</h3>
      <button class="l-bloqueio" role="switch" aria-checked="${player.ligado()}" data-l="bloqueio"><span><b>Mostrar na tela de bloqueio</b><small id="bloqueio-estado">${player.ligado() ? player.situacao() : 'Em teste. Usa o áudio do celular, então sua música para.'}</small></span><i></i></button>
      <button class="l-link perigo" data-l="descartar">Descartar sessão</button>
    </section>
    <div class="l-controles l-dock">
      <button class="dourado" data-l="${ativa ? 'pausar' : 'continuar'}">${traco(ativa ? 'pausa' : 'play')}${ativa ? 'Pausar' : 'Continuar'}</button>
      <button class="contorno" data-l="finalizar">${traco('fim')}Finalizar</button>
    </div>
  </div>`;
  pulsarRelogio();
}

function telaPreparo(voltar) {
  const lista = porPrioridade();
  if (!lista.length) {
    tela.innerHTML = `<div class="leitura">${voltar}<div class="l-vazio"><h2>Qual vai ser a primeira leitura?</h2>
      <p>Adicione o livro que está com você para ligar o cronômetro.</p><button class="dourado" data-aba="buscar">Procurar livro</button></div></div>`;
    return;
  }
  const l = livro(preparo.livro) || lista[0];
  preparo.livro = l.id;
  const pagina = preparo.pagina ?? paginaSugerida(l);
  tela.innerHTML = `<div class="leitura">
    ${voltar}
    <h1>Nova leitura</h1>
    <div class="l-cartao">
      <label for="p-livro">Livro</label>
      <select id="p-livro">${lista.map(x => `<option value="${x.id}" ${x.id === l.id ? 'selected' : ''}>${esc(x.titulo)}</option>`).join('')}</select>
      <div class="l-livro">${capa(l)}<div><h2>${esc(l.titulo)}</h2><p class="fraco">${esc(l.autor || 'Autor não informado')}</p>${barraLivro(l, l.pagina || 0)}</div></div>
      ${l.digital?.so ? '<p class="fraco">Este livro é digital: o cronômetro é iniciado dentro do leitor.</p>' : `<label for="p-pagina">Começando na página</label>
      <input id="p-pagina" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${pagina}">`}
      <p class="erro" id="p-erro" role="alert" hidden></p>
    </div>
    ${atalhosDoCompanheiro(l)}
    ${l.digital?.so ? `<button class="dourado grande" data-dig="ler" data-v="${l.id}">Abrir no leitor</button>` : `<button class="dourado grande" data-l="iniciar">${traco('play')}Iniciar leitura</button>`}
  </div>`;
}

function iniciar() {
  if (dados.cronometro) return irParaCronometro(); // nunca duas sessões ao mesmo tempo
  const l = livro(preparo.livro);
  const pagina = +document.getElementById('p-pagina').value;
  const erro = Tempo.erroDePaginas(pagina, pagina, l.paginas);
  if (erro) return mostrarErro('p-erro', erro);
  dados.cronometro = Tempo.novo({ sid: id(), livro: l.id, paginaInicial: pagina, agora: Date.now() });
  if (l.status !== 'lido') mudarStatus(l, 'lendo');
  bater();
  salvar(); desenhar(); scrollTo(0, 0);
}

function mostrarErro(alvo, texto) {
  const el = document.getElementById(alvo);
  el.textContent = texto; el.hidden = false;
}

/* ---------- relógio, barra de sessão ativa e ausência ---------- */
const barra = document.createElement('div');
barra.id = 'ativa';
barra.hidden = true;
document.body.append(barra);

function pulsarRelogio() {
  const c = cron(), l = c && livro(c.livro);
  const noCartao = tela.querySelector('[data-tempo-inicio]');
  const mostrar = !!l && !noCartao && vista !== 'leitura' && !precisaEntrar() && !carregando && !!dados.perfil;
  barra.hidden = !mostrar;
  document.body.classList.toggle('com-sessao', mostrar);
  if (!l) return;
  const agora = Date.now(), seg = Tempo.segundos(c, agora), ativa = Tempo.rodando(c);

  if (noCartao) noCartao.textContent = relogio(seg);
  if (mostrar) {
    const assinatura = `${c.sid}|${ativa}`;
    if (barra.dataset.de !== assinatura) {
      barra.dataset.de = assinatura;
      barra.innerHTML = `<button class="abrir" data-l="abrir">${capa(l)}<span><b>${esc(l.titulo)}</b><small>${ativa ? Ph('play-cheio') + ' Lendo' : Ph('pause-cheio') + ' Pausado'} · <time data-relogio-curto></time></small></span></button>
        <button class="redondo" data-l="${ativa ? 'pausar' : 'continuar'}" aria-label="${ativa ? 'Pausar' : 'Continuar'}">${traco(ativa ? 'pausa' : 'play')}</button>`;
    }
    barra.querySelector('time').textContent = relogio(seg);
  }
  const mostrador = tela.querySelector('[data-relogio]');
  if (!mostrador) return;
  const texto = relogio(seg);
  if (mostrador.dataset.t !== texto) {
    mostrador.dataset.t = texto;
    mostrador.innerHTML = algarismos(seg);
    mostrador.setAttribute('aria-label', extenso(seg));
    // anel: quanto da meta de hoje já foi, contando esta sessão
    const s = Tempo.registro(c, agora);
    const hoje = (Tempo.segundosPorDia(dados.sessoes).get(Tempo.dia(agora)) || 0) + (Tempo.porDia(s).get(Tempo.dia(agora)) || 0);
    const falta = dados.meta * 60 - hoje;
    tela.querySelector('.mostrador .arco').style.strokeDashoffset = 100 - Math.min(100, hoje / (dados.meta * 60) * 100);
    document.getElementById('meta-hoje').textContent = falta > 0 ? `faltam ${Math.ceil(falta / 60)} min para a meta` : 'meta de hoje batida';
  }
}

const lerBatimento = () => { try { return JSON.parse(localStorage.getItem(CHAVE_BATIMENTO)) || {}; } catch { return {}; } };
function bater() {
  const c = dados.cronometro;
  if (c) try { localStorage.setItem(CHAVE_BATIMENTO, JSON.stringify({ sid: c.sid, t: Date.now() })); } catch { /* sem espaço */ }
}

/* Com a sessão correndo e o app sumido há muito tempo, a pessoa revisa antes de o tempo valer. */
function conferirAusencia() {
  const c = cron();
  if (!c || !livro(c.livro) || carregando || precisaEntrar()) return;
  if (document.hidden) { if (!c.ausencia && player.tocando()) bater(); return; }
  if (!c.ausencia && Tempo.rodando(c)) {
    const b = lerBatimento();
    const visto = b.sid === c.sid ? b.t : c.trechos[c.trechos.length - 1][0];
    if (Date.now() - visto > AUSENCIA) { c.ausencia = visto; salvar(); }
  }
  if (c.ausencia) { if (!folha.open) folhaAusencia(); }
  else bater();
}

function folhaAusencia() {
  const c = cron(), agora = Date.now();
  const tudo = Tempo.segundos(c, agora), ate = Tempo.segundos(c, c.ausencia);
  const hora = new Date(c.ausencia).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  abrirFolha(`<h2>Sua leitura ficou aberta</h2>
    <p class="fraco">Você saiu do app em ${hora}. Quanto desse tempo foi de leitura?</p>
    <button class="botao" data-l="aus-tudo">Eu estava lendo: ${extenso(tudo)}</button>
    <button class="botao sec" data-l="aus-ate">Parei quando saí: ${extenso(ate)}</button>
    <form id="aus-form" class="aus-outro" novalidate><label>Ou informe os minutos lidos
      <input id="aus-min" inputmode="numeric" pattern="[0-9]*" maxlength="4"></label>
      <p class="erro" id="aus-erro" role="alert" hidden></p><button class="botao sec">Usar este tempo</button></form>`);
}

function resolverAusencia(como, minutos) {
  const c = cron(), agora = Date.now();
  if (como === 'ate') Tempo.pausar(c, c.ausencia);
  if (como === 'min') Tempo.definirSegundos(c, Math.min(minutos * 60, Tempo.segundos(c, agora)), agora);
  delete c.ausencia;
  bater(); salvar(); folha.close(); desenhar();
}

/* ---------- encerrar ---------- */
function finalizar() {
  const c = cron(), l = livro(c.livro), agora = Date.now();
  if (c.ausencia) return folhaAusencia();
  const estava = Tempo.rodando(c);
  Tempo.pausar(c, agora); // o tempo para enquanto a pessoa preenche
  salvar(); desenhar();
  // páginas só valem em PDF sem exemplar de papel; EPUB e exemplar vinculado contam tempo e posição
  const semPaginas = !!c.digital && !(c.digital === 'pdf' && l.digital?.so);
  const inicial = c.paginaInicial ?? paginaSugerida(l);
  const final = c.digital && !semPaginas ? Math.max(c.ate || inicial, inicial) : null;
  fecho = { sid: c.sid, estava, semPaginas, segundos: Math.round(Tempo.segundos(c, agora)), corrigido: false, inicial, final, nota: lerRascunho(c.sid) ?? '', estrelas: l.nota || 0, concluir: c.digital ? false : null };
  folhaFim();
}

function folhaFim() {
  const l = livro(cron().livro);
  abrirFolha(`<h2>Encerrar leitura</h2>
    <form id="fim" novalidate>
      <p class="l-tempo">${extenso(fecho.segundos)}<small>de leitura</small></p>
      ${fecho.semPaginas ? `<p class="l-conta">${posicaoSessao()}</p>` : `<div class="l-dupla">
        <label>Página inicial<input id="f-inicial" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${fecho.inicial}"></label>
        <label>Página final<input id="f-final" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${fecho.final ?? ''}" placeholder="${l.paginas ? 'até ' + l.paginas : 'onde parou'}"></label>
      </div>
      <p class="l-conta" id="f-conta" aria-live="polite"></p>`}
      ${campoNota('f-nota', 'Anotação (opcional)', fecho.nota)}
      <details ${fecho.corrigido ? 'open' : ''}><summary>Corrigir o tempo</summary>
        <label>Minutos lidos<input id="f-min" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="${Math.round(fecho.segundos / 60)}"></label></details>
      <p class="erro" id="f-erro" role="alert" hidden></p>
      <button class="botao">Ver resumo</button>
      <button type="button" class="botao sec" data-acao="fechar">Voltar à leitura</button>
    </form>`);
  contarPaginas();
}

/* "Do 12% ao 18% do livro": o que dá para dizer de um livro sem páginas fixas. */
function posicaoSessao() {
  const c = cron(), de = Math.round((c.posInicial?.pct || 0) * 100), ate = Math.round((c.posFinal?.pct || 0) * 100);
  return `De ${de}% a ${ate}% do livro${c.posFinal?.capitulo ? ' · ' + esc(c.posFinal.capitulo) : ''}`;
}

function contarPaginas() {
  if (!document.getElementById('f-inicial')) return;
  const a = document.getElementById('f-inicial').value, b = document.getElementById('f-final').value;
  const n = b === '' ? null : +b - +a;
  document.getElementById('f-conta').textContent = n === null || n < 0 ? '' : `${n} ${n === 1 ? 'página lida' : 'páginas lidas'}`;
}

function resumoSessao() {
  const c = cron(), l = livro(c.livro);
  const texto = i => document.getElementById(i).value.trim();
  const sem = fecho.semPaginas;
  const inicial = sem ? 0 : +texto('f-inicial'), final = sem ? 0 : texto('f-final') === '' ? NaN : +texto('f-final');
  const minutos = texto('f-min');
  const erro = (sem ? '' : Tempo.erroDePaginas(inicial, final, l.paginas)) || (minutos !== '' && !(+minutos >= 1 && +minutos <= 1440) ? 'O tempo deve ficar entre 1 e 1440 minutos.' : '');
  if (erro) return mostrarErro('f-erro', erro);
  Object.assign(fecho, { inicial, final, nota: texto('f-nota') });
  if (minutos !== '') Object.assign(fecho, { segundos: +minutos * 60, corrigido: true });
  fecho.concluir ??= !sem && !!l.paginas && final >= l.paginas;
  folhaResumo();
}

function folhaResumo() {
  const l = livro(cron().livro), paginas = fecho.final - fecho.inicial;
  abrirFolha(`<h2 class="centro">Sessão concluída</h2>
    <div class="l-resumo">${capa(l, 'media')}<h3>${esc(l.titulo)}</h3>
      <dl>
        <div><dt>Tempo de leitura</dt><dd>${extenso(fecho.segundos)}</dd></div>
        ${fecho.semPaginas ? `<div><dt>Progresso</dt><dd>${posicaoSessao()}</dd></div>` : `<div><dt>Páginas lidas</dt><dd>${paginas}</dd></div>
        <div><dt>Progresso</dt><dd>Página ${fecho.final}${l.paginas ? ' de ' + l.paginas : ''}</dd></div>`}
      </dl>
      ${fecho.segundos > 4 * 3600 ? '<p class="erro">Mais de 4 horas seguidas. Se não foi isso, toque em Editar dados.</p>' : ''}
      <label class="concluir"><input type="checkbox" id="f-concluir" ${fecho.concluir ? 'checked' : ''}> Terminei o livro</label>
      <div class="nota-estrelas" id="f-estrelas" ${fecho.concluir ? '' : 'hidden'}>${[1, 2, 3, 4, 5].map(n => `<button class="${n <= fecho.estrelas ? 'on' : ''}" data-l="estrela" data-v="${n}" aria-label="${n} ${n === 1 ? 'estrela' : 'estrelas'}">${tracos(ESTRELA)}</button>`).join('')}</div>
    </div>
    <button class="botao" data-l="salvar">Salvar sessão</button>
    <button class="botao sec" data-l="editar-fim">Editar dados</button>
    <button class="botao perigo" data-l="descartar">Descartar sessão</button>`);
}

function salvarSessao() {
  const c = cron();
  if (!c || !fecho || c.sid !== fecho.sid) return folha.close(); // já foi salva (ou em outra aba)
  const l = livro(c.livro), s = Tempo.registro(c, Date.now());
  if (!dados.sessoes.some(x => x.id === s.id)) {
    Object.assign(s, { segundos: fecho.segundos, paginaInicial: fecho.inicial, paginaFinal: fecho.final, paginas: fecho.final - fecho.inicial, nota: fecho.nota });
    if (c.digital) Object.assign(s, { formato: c.digital, posInicial: c.posInicial, posFinal: c.posFinal });
    if (fecho.semPaginas) { delete s.paginaInicial; delete s.paginaFinal; Object.assign(s, { paginas: 0, semPaginas: true }); }
    dados.sessoes.push(s);
    if (!fecho.semPaginas) l.pagina = fecho.final;
  }
  const terminou = fecho.concluir && l.status !== 'lido';
  if (fecho.concluir) {
    if (l.status !== 'lido') { mudarStatus(l, 'lido'); l.terminado = s.fim; }
    l.nota = fecho.estrelas;
  }
  dados.cronometro = null;
  fecho = null;
  tirarRascunho(s.id);
  localStorage.removeItem(CHAVE_BATIMENTO);
  salvar(); folha.close();
  if (!Leitor.aberto()) { vista = voltaDoCron; if (!voltaDoCron) livroAberto = l.id; }
  desenhar(); if (!Leitor.aberto()) scrollTo(0, 0);
  avisarSalvo('✓ Sessão salva');
  if (terminou) folhaAvaliar(l.id, true);
}

/* Fechou a janela sem salvar: a leitura volta a contar. (A janela é criada em app.js, que carrega depois.) */
document.addEventListener('close', e => {
  const c = dados.cronometro;
  if (e.target !== folha || !fecho || !c || folha.open) return;
  if (fecho.estava) Tempo.continuar(c, Date.now());
  fecho = null;
  bater(); salvar(); desenhar();
}, true);

function descartar() {
  if (!confirm('Descartar esta leitura sem salvar?')) return;
  tirarRascunho(dados.cronometro?.sid);
  dados.cronometro = null;
  fecho = null;
  localStorage.removeItem(CHAVE_BATIMENTO);
  salvar(); folha.close(); vista = voltaDoCron; desenhar();
}

/* ---------- registro manual e edição ---------- */
function folhaRegistro(livroId, sessaoId, data) {
  const s = dados.sessoes.find(x => x.id === sessaoId);
  const lista = porPrioridade();
  if (!lista.length) return alert('Adicione um livro antes de registrar a leitura.');
  const l = livro(s?.livro || livroId) || lista[0];
  const hora = s && !s.semHora ? new Date(s.inicio).toTimeString().slice(0, 5) : '';
  const min = s ? Math.max(1, Math.round(s.segundos / 60)) : 0;
  const pi = s ? s.paginaInicial ?? '' : l.pagina || 0, pf = s ? s.paginaFinal ?? '' : '';
  // a mesma composição do caderno: a folha em destaque e os dados da leitura recolhidos abaixo dela
  abrirFolha(`<form id="registro" class="d-form cad sessao" novalidate data-sid="${s ? s.id : id()}" data-editando="${s ? 1 : ''}">
    <header class="cad-topo">
      <button type="button" class="cad-x" data-acao="fechar" aria-label="Fechar">${Ph('x')}</button>
      <h2>${s ? 'Editar sessão' : 'Registrar leitura'}</h2><span></span>
    </header>
    <div class="cad-rolagem">
      <div class="ses-folha">${desenhoDaPagina('planeta')}
        ${campoNota('r-nota', 'Anotação (opcional)', lerRascunho(s ? s.id : 'nova') ?? s?.nota)}
        ${desenhoDaPagina('foguete')}</div>
      <section class="ses-dados" aria-labelledby="ses-dados">
        <h3 id="ses-dados">${Ph('book-open')} Dados da leitura</h3>
        <label>Livro<select id="r-livro" ${s ? 'disabled' : ''}>${lista.map(x => `<option value="${x.id}" ${x.id === l.id ? 'selected' : ''}>${esc(x.titulo)}</option>`).join('')}</select></label>
        <div class="l-dupla">
          <label>Data<input type="date" id="r-data" max="${dia(Date.now())}" value="${s ? dia(s.inicio) : data || dia(Date.now())}"></label>
          <label>Hora (opcional)<input type="time" id="r-hora" value="${hora}"></label>
        </div>
        <div class="ses-quatro">
          <label>Horas<input id="r-h" inputmode="numeric" pattern="[0-9]*" maxlength="2" value="${min ? Math.floor(min / 60) : ''}" placeholder="0"></label>
          <label>Minutos<input id="r-m" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="${min ? min % 60 : ''}" placeholder="30"></label>
          <label>Pág. inicial<input id="r-pi" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${pi}"></label>
          <label>Pág. final<input id="r-pf" inputmode="numeric" pattern="[0-9]*" maxlength="5" value="${pf}"></label>
        </div>
      </section>
    </div>
    <div class="d-salvar"><p class="erro" id="r-erro" role="alert" hidden></p>
      <button type="button" class="ses-cancelar" data-acao="fechar">Cancelar</button><button class="dourado">Salvar</button></div>
  </form>`);
  abrirCaderno();
}

function salvarRegistro(f) {
  const v = i => document.getElementById(i).value.trim();
  const sid = f.dataset.sid, editando = !!f.dataset.editando;
  const antiga = dados.sessoes.find(x => x.id === sid);
  if (editando !== !!antiga) return folha.close(); // toque repetido, ou mudou em outra aba
  const l = livro(antiga?.livro || v('r-livro'));
  const data = v('r-data'), hora = v('r-hora');
  const minutos = +v('r-h') * 60 + +v('r-m');
  const semPaginas = v('r-pi') !== '' && v('r-pf') === '' || v('r-pf') === ''; // páginas são opcionais
  const pi = +v('r-pi'), pf = +v('r-pf');
  const inicio = new Date(`${data}T${hora || '12:00'}`).getTime();
  const erro = !data || Number.isNaN(inicio) ? 'Informe a data.'
    : data > dia(Date.now()) ? 'A data não pode ser no futuro.'
    : !(minutos >= 1 && minutos <= 1440) ? 'Informe uma duração entre 1 minuto e 24 horas.'
    : hora && inicio + minutos * 60000 > Date.now() + 60000 ? 'Esse horário ainda não terminou. Confira o início e a duração.'
    : semPaginas ? '' : v('r-pi') === '' ? 'Informe também a página inicial.' : Tempo.erroDePaginas(pi, pf, l.paginas);
  if (erro) return mostrarErro('r-erro', erro);

  const segundos = minutos * 60;
  const mesmoHorario = antiga && !antiga.semHora === !!hora && dia(antiga.inicio) === data
    && (!hora || new Date(antiga.inicio).toTimeString().slice(0, 5) === hora) && Math.max(1, Math.round(antiga.segundos / 60)) === minutos;
  const s = mesmoHorario ? { ...antiga } : { id: sid, livro: l.id, inicio, fim: hora ? inicio + segundos * 1000 : inicio, pausas: [], segundos, semHora: !hora, manual: true };
  s.nota = v('r-nota');
  if (antiga?.notaFavorita) s.notaFavorita = true;
  if (!semPaginas) Object.assign(s, { paginaInicial: pi, paginaFinal: pf, paginas: pf - pi });
  // quem apagou as páginas quer zero; sessões antigas, só com o total, continuam com ele
  else if (antiga && antiga.paginaFinal == null) s.paginas = antiga.paginas || 0;
  else { delete s.paginaInicial; delete s.paginaFinal; s.paginas = 0; }

  if (antiga) dados.sessoes[dados.sessoes.indexOf(antiga)] = s; else dados.sessoes.push(s);
  if (!semPaginas && Tempo.maisRecente(dados.sessoes, s)) l.pagina = pf;
  if (l.status === 'quero') mudarStatus(l, 'lendo');
  tirarRascunho(antiga ? sid : 'nova');
  salvar(); folha.close(); desenhar();
  avisarSalvo(data < Metricas.limite(dia(Date.now())) ? '✓ Guardada para a retrospectiva' : antiga ? '✓ Sessão atualizada' : '✓ Sessão registrada');
}

function apagarSessao(sid) {
  const s = dados.sessoes.find(x => x.id === sid);
  if (!s || !confirm('Excluir esta sessão? O tempo e as páginas dela saem das estatísticas.' + ((s.nota || '').trim() ? ' A anotação da sessão também será apagada.' : ''))) return;
  const l = livro(s.livro);
  if (l) l.pagina = Tempo.paginaSemA(dados.sessoes, s, l.pagina);
  dados.sessoes = dados.sessoes.filter(x => x.id !== sid);
  salvar(); desenhar(); avisarSalvo('Sessão excluída');
}

/* ---------- a página de anotação ---------- */
const DESENHOS_DA_PAGINA = {
  estrelas: '<svg class="pn-estrelas" viewBox="0 0 84 66" aria-hidden="true"><g fill="#ffcb2f" stroke="#e59a00" stroke-width="2" stroke-linejoin="round"><path d="M21.4 3.5L30.3 15.4L45.1 14.0L36.5 26.1L42.3 39.7L28.2 35.3L17.1 45.1L16.9 30.3L4.1 22.7L18.2 17.9Z"/><path d="M65.1 5.4L66.8 14.0L75.0 17.1L67.3 21.3L66.9 30.1L60.5 24.1L52.0 26.4L55.8 18.4L51.0 11.1L59.7 12.2Z"/><path d="M51.3 39.0L54.5 44.9L61.3 45.3L56.7 50.2L58.4 56.7L52.3 53.8L46.7 57.5L47.5 50.8L42.3 46.6L48.9 45.3Z"/></g></svg>',
  planeta: '<svg class="pn-planeta" viewBox="0 0 130 100" aria-hidden="true"><defs><radialGradient id="pnp" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="#ffd977"/><stop offset=".55" stop-color="#f4962c"/><stop offset="1" stop-color="#a9481b"/></radialGradient><clipPath id="pnc"><circle cx="65" cy="50" r="35"/></clipPath></defs><g transform="rotate(-18 65 50)"><path d="M5 50a60 17 0 0 1 120 0" fill="none" stroke="#c98a2e" stroke-width="7"/></g><circle cx="65" cy="50" r="35" fill="url(#pnp)"/><g clip-path="url(#pnc)" fill="none" stroke-linecap="round" transform="rotate(-10 65 50)"><path d="M24 32q40 9 82 0" stroke="#fbe0a0" stroke-width="6" opacity=".75"/><path d="M24 49q40 11 82 0" stroke="#c8611f" stroke-width="8" opacity=".6"/><path d="M24 68q40 9 82 0" stroke="#fbd58a" stroke-width="4" opacity=".6"/></g><g transform="rotate(-18 65 50)" fill="none"><path d="M5 50a60 17 0 0 0 120 0" stroke="#ffcb4a" stroke-width="7"/><path d="M12 52a53 13 0 0 0 106 0" stroke="#fff0bd" stroke-width="2"/></g></svg>',
  foguete: '<svg class="pn-foguete" viewBox="0 0 100 120" aria-hidden="true"><g transform="rotate(-28 50 60)"><path d="M38 90q-3 16 12 29 15-13 12-29Z" fill="#ff9a1f"/><path d="M43 90q-1 10 7 18 8-8 7-18Z" fill="#ffe25c"/><path d="M33 58Q14 68 17 95l19-13ZM67 58q19 10 16 37L64 82Z" fill="#e8453c"/><path d="M50 4C73 22 73 62 65 90H35C27 62 27 22 50 4Z" fill="#f4f7ff"/><path d="M50 4C73 22 73 62 65 90H52C62 62 62 24 50 4Z" fill="#c3d2ee"/><path d="M50 4q13 10 18 26H32Q37 14 50 4Z" fill="#e8453c"/><circle cx="50" cy="49" r="13" fill="#ffc83d"/><circle cx="50" cy="49" r="9" fill="#2f86d8"/><path d="M44 47a7 7 0 0 1 7-5" fill="none" stroke="#cfeaff" stroke-width="2.5" stroke-linecap="round"/><path d="M50 68v24" stroke="#e8453c" stroke-width="6" stroke-linecap="round"/><rect x="37" y="87" width="26" height="6" rx="3" fill="#8c9cc0"/></g></svg>',
};

/* Os desenhos se repetem na tela: cada cópia precisa dos seus próprios ids, senão o planeta perde a cor. */
let serieDoDesenho = 0;
const desenhoDaPagina = nome => { const n = ++serieDoDesenho; return DESENHOS_DA_PAGINA[nome].replace(/pn([pc])\b/g, `pn$1${n}`); };

/* A anotação da sessão é escrita numa página de tela cheia. O campo escondido no formulário guarda o texto. */
const CHAVE_RASCUNHO = sid => 'nota-rascunho:' + sid;
const lerRascunho = sid => localStorage.getItem(CHAVE_RASCUNHO(sid));
const tirarRascunho = sid => localStorage.removeItem(CHAVE_RASCUNHO(sid));
const sidDaNota = campo => campo.id === 'f-nota' ? fecho?.sid : campo.form.dataset.editando ? campo.form.dataset.sid : 'nova';

function campoNota(cid, titulo, texto) {
  return `<div class="nota-campo">
    <textarea id="${cid}" hidden>${esc(texto)}</textarea>
    <button type="button" class="nota-abrir" data-nota="${cid}">${desenhoDaPagina('estrelas')}<small>${titulo}</small><span${texto ? '' : ' class="vazia"'}>${esc(texto) || 'Toque para abrir a página e escrever'}</span></button>
  </div>`;
}

/* A página de caderno: a mesma para escrever numa leitura nova, ao editar a sessão e direto pelo histórico. */
function abrirPaginaDeCaderno({ rotulo, titulo, quando, texto, aoEscrever, aoGuardar }) {
  let d = document.getElementById('pagina-nota');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'pagina-nota';
    document.body.append(d);
  }
  const data = new Date(quando || Date.now()).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  d.innerHTML = `<header><div><small>${rotulo}</small><b>${esc(titulo || '')}</b></div><button type="button" class="pn-feito">Concluir</button></header>
    <div class="pn-folha">
      <div class="pn-topo">${desenhoDaPagina('estrelas')}<time>${data}</time></div>
      <textarea class="pn-texto" aria-label="${rotulo}" placeholder="Escreva aqui…">${esc(texto)}</textarea>
      <div class="pn-pe"></div>
    </div>
    ${desenhoDaPagina('planeta')}${desenhoDaPagina('foguete')}`;
  const area = d.querySelector('.pn-texto');
  area.addEventListener('input', () => aoEscrever(area.value));
  d.querySelector('.pn-feito').addEventListener('click', () => d.close());
  const escondeu = () => { if (document.hidden) aoGuardar?.(); }; // fechou o app no meio: já fica salvo
  document.addEventListener('visibilitychange', escondeu);
  d.addEventListener('close', () => {
    aoGuardar?.();
    d.replaceChildren();
    document.removeEventListener('visibilitychange', escondeu);
    window.visualViewport?.removeEventListener('resize', ajustarPagina);
    window.visualViewport?.removeEventListener('scroll', ajustarPagina);
  }, { once: true });
  d.showModal();
  window.visualViewport?.addEventListener('resize', ajustarPagina);
  window.visualViewport?.addEventListener('scroll', ajustarPagina);
  ajustarPagina();
  if (!texto) area.focus(); else d.querySelector('.pn-feito').blur();
}

/* Dentro de um formulário: o texto vai para o campo escondido e é salvo junto com o resto. */
function paginaDeNota(cid) {
  const campo = document.getElementById(cid);
  const idLivro = cid === 'f-nota' ? cron().livro : document.getElementById('r-livro').value;
  const quando = cid === 'r-nota' && document.getElementById('r-data').value;
  const sid = cid === 'r-nota' && campo.form.dataset.editando && campo.form.dataset.sid;
  abrirPaginaDeCaderno({
    rotulo: 'Anotação da leitura', titulo: livro(idLivro)?.titulo, quando: quando && new Date(quando + 'T12:00'), texto: campo.value,
    aoGuardar: sid && (() => {
      const atual = dados.sessoes.find(x => x.id === sid);
      if (!atual || campo.value === (atual.nota || '')) return;
      atual.nota = campo.value;
      tirarRascunho(sid);
      salvar(); avisarSalvo('✓ Anotação salva');
      atualizarEscritos();
    }),
    aoEscrever: valor => {
      campo.value = valor;
      if (cid === 'f-nota' && fecho) fecho.nota = valor;
      try { localStorage.setItem(CHAVE_RASCUNHO(sidDaNota(campo)), valor); } catch { /* sem espaço: o campo continua com o texto */ }
      const previa = campo.nextElementSibling.querySelector('span');
      previa.textContent = valor || 'Toque para abrir a página e escrever';
      previa.classList.toggle('vazia', !valor);
    },
  });
}

/* Direto de uma sessão já salva: muda só a anotação dela, sem criar nada novo. */
function notaDaSessao(sid) {
  const s = dados.sessoes.find(x => x.id === sid);
  if (!s) return;
  let texto = lerRascunho(sid) ?? s.nota ?? '';
  abrirPaginaDeCaderno({
    rotulo: 'Anotação da leitura', titulo: livro(s.livro)?.titulo, quando: s.inicio, texto,
    aoEscrever: valor => {
      texto = valor;
      try { localStorage.setItem(CHAVE_RASCUNHO(sid), valor); } catch { /* segue na memória até concluir */ }
    },
    aoGuardar: () => {
      const atual = dados.sessoes.find(x => x.id === sid);
      if (!atual) return;
      tirarRascunho(sid);
      if (texto === (atual.nota || '')) return;
      atual.nota = texto;
      salvar(); avisarSalvo('✓ Anotação salva');
      atualizarEscritos();
    },
  });
}

/* No iPhone o teclado cobre a tela sem encolhê-la: a página acompanha só o pedaço visível. */
function ajustarPagina() {
  const d = document.getElementById('pagina-nota'), v = window.visualViewport;
  if (!d || !v) return;
  Object.assign(d.style, { height: v.height + 'px', top: v.offsetTop + 'px' });
  d.classList.toggle('curta', v.height < 600); // teclado aberto: os enfeites encolhem e sobra papel
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-nota], [data-caderno]');
  if (b?.dataset.nota) paginaDeNota(b.dataset.nota);
  else if (b) notaDaSessao(b.dataset.caderno);
});
/* Desistir da edição também desiste do rascunho dela. */
document.addEventListener('close', e => {
  if (e.target !== folha || folha.open) return;
  const f = folha.querySelector('#registro');
  if (f) tirarRascunho(f.dataset.editando ? f.dataset.sid : 'nova');
}, true);

/* ---------- histórico ---------- */
function itemSessao(s, comLivro) {
  const l = livro(s.livro);
  const linha = [extenso(s.segundos), s.semPaginas ? s.formato === 'epub' ? 'EPUB' : 'PDF' : `${s.paginas} ${s.paginas === 1 ? 'página' : 'páginas'}`].filter(Boolean).join(' · ');
  return `<article class="h-item">
    <div>${comLivro ? `<b>${esc(l?.titulo || 'Livro removido')}</b>` : ''}${horarioDaSessao(s)}<span>${linha}</span></div>
    <button data-l="editar" data-v="${s.id}" aria-label="Editar sessão">${traco('editar')}</button>
    <button data-l="excluir" data-v="${s.id}" aria-label="Excluir sessão">${traco('apagar')}</button>
    ${vinculosDaSessao(s)}
  </article>`;
}

/* Os registros do Diário feitos durante uma sessão (mesmo livro, entre o começo e dez minutos depois do fim).
   O vínculo é calculado na hora: nada é copiado nem alterado. */
function registrosDaSessao(s) {
  if (s.semHora) return [];
  const fim = (s.fim ?? s.inicio + s.segundos * 1000) + 600000;
  return (dados.diario || []).filter(r => r.livro === s.livro && r.criado >= s.inicio && r.criado <= fim
    && !dados.sessoes.some(o => o.livro === s.livro && !o.semHora && o.inicio > s.inicio && o.inicio <= r.criado));
}

function vinculosDaSessao(s) {
  const temNota = !!(s.nota || '').trim();
  const elo = (atributo, tipo, icone, texto) => `<button type="button" class="h-elo ${tipo}" ${atributo}>${Ph(icone)}<span>${texto}</span></button>`;
  const elos = [
    temNota ? elo(`data-caderno="${s.id}"`, 'anotacao', 'book-open-text', 'Anotação da sessão') : '',
    ...registrosDaSessao(s).map(r => elo(`data-registro="${r.id}"`, r.tipo, r.tipo === 'citacao' ? 'book-open' : 'pencil-simple',
      Caderno.TIPOS_REGISTRO[r.tipo] + (r.pagina ? ' · pág. ' + esc(r.pagina) : ''))),
    temNota ? '' : elo(`data-caderno="${s.id}"`, 'escrever', 'pencil-simple', 'Escrever no caderno'),
  ].join('');
  return `<div class="h-vinculos" data-sessao="${s.id}">${elos}</div>`;
}

/* Algo foi escrito ou mudou: Histórico e Diário mostram o mesmo registro, sem perder a rolagem. */
function atualizarEscritos() {
  document.querySelectorAll('.h-vinculos').forEach(x => {
    const s = dados.sessoes.find(y => y.id === x.dataset.sessao);
    if (s) x.outerHTML = vinculosDaSessao(s);
  });
  const aba = document.getElementById('s-diario');
  if (aba && livro(livroAberto)) aba.innerHTML = diario(livro(livroAberto));
  else if (vista === 'diario') desenhar();
  if (typeof telaMemoria !== 'undefined' && telaMemoria.open) desenharMemoria();
}

/* "Começou 20:10 · Terminou 20:27". Registro sem hora informada não inventa horário. */
function horarioDaSessao(s) {
  if (s.semHora) return '';
  const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const fim = s.fim ?? s.inicio + s.segundos * 1000;
  const outroDia = dia(fim) === dia(s.inicio) ? '' : ` (${diaEMes(fim)})`;
  return `<p class="h-horas"><b>${hora(s.inicio)}</b> às <b>${hora(fim)}</b>${outroDia}${s.pausas?.length ? ' <small>com pausa</small>' : ''}</p>`;
}
const diaEMes = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

function listaPorData(sessoes, comLivro) {
  const hoje = dia(Date.now()), ontem = dia(new Date().setDate(new Date().getDate() - 1));
  const grupos = new Map();
  for (const s of [...sessoes].sort((a, b) => b.inicio - a.inicio)) {
    const d = dia(s.inicio);
    if (!grupos.has(d)) grupos.set(d, []);
    grupos.get(d).push(s);
  }
  return [...grupos].map(([d, ss]) => `<h3 class="h-dia">${d === hoje ? 'Hoje · ' + diaEMes(d + 'T12:00') : d === ontem ? 'Ontem · ' + diaEMes(d + 'T12:00')
    : new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</h3>${ss.map(s => itemSessao(s, comLivro)).join('')}`).join('');
}

function telaHistorico() {
  const { livro: qual, periodo } = filtroHistorico, agora = new Date();
  const janela = Metricas.naJanela(dados.sessoes, dia(Date.now()));
  const desde = periodo === '7' ? new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 6)
    : periodo === 'mes' ? new Date(agora.getFullYear(), agora.getMonth(), 1) : 0;
  const lista = janela.filter(s => (!qual || s.livro === qual) && s.inicio >= +desde);
  const comSessao = dados.livros.filter(l => janela.some(s => s.livro === l.id));
  tela.innerHTML = `<div class="leitura historico">
    <button class="voltar" data-l="voltar">${traco('voltar')}Voltar</button>
    <h1>Histórico</h1>
    ${!dados.sessoes.length ? `<div class="l-vazio"><h2>Nenhuma leitura por aqui ainda</h2><p>Sua primeira sessão aparece neste diário assim que você salvar.</p>
        <button class="dourado" data-l="preparar">Iniciar a primeira leitura</button></div>` : `
      <div class="l-dupla">
        <label>Livro<select id="h-livro"><option value="">Todos</option>${comSessao.map(l => `<option value="${l.id}" ${l.id === qual ? 'selected' : ''}>${esc(l.titulo)}</option>`).join('')}</select></label>
        <label>Período<select id="h-periodo">${[['7', '7 dias'], ['mes', 'Este mês'], ['3m', '3 meses']].map(([k, n]) => `<option value="${k}" ${k === periodo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      </div>
      <p class="h-janela">Aqui ficam os últimos 3 meses. O que é mais antigo continua guardado para a retrospectiva.</p>
      <button class="contorno largo" data-l="registrar">+ Registrar leitura manualmente</button>
      <p class="h-total">${lista.length} ${lista.length === 1 ? 'sessão' : 'sessões'} · ${extenso(somaSeg(lista))} · ${lista.reduce((a, s) => a + s.paginas, 0)} páginas</p>
      ${lista.length ? listaPorData(lista, true) : '<p class="fraco centro">Nada neste período.</p>'}`}
  </div>`;
}

/* ---------- eventos ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-l]');
  if (!b) return;
  const { l: acao, v } = b.dataset;
  if (acao === 'iniciar') return iniciar();
  if (acao === 'preparar') return irParaCronometro(v);
  if (acao === 'abrir') return irParaCronometro();
  if (acao === 'voltar') { vista = vista === 'leitura' ? voltaDoCron : null; desenhar(); return scrollTo(0, 0); }
  if (acao === 'historico') { vista = 'historico'; livroAberto = null; filtroHistorico.livro = v || ''; desenhar(); return scrollTo(0, 0); }
  if (acao === 'registrar') return folhaRegistro(v || filtroHistorico.livro);
  if (acao === 'editar') return folhaRegistro(null, v);
  if (acao === 'excluir') return apagarSessao(v);
  const c = cron();
  if (!c) return folha.close();
  if (acao === 'pausar' || acao === 'continuar') {
    if (c.ausencia) return folhaAusencia();
    Tempo[acao](c, Date.now());
    bater(); salvar(); desenhar();
  }
  else if (acao === 'finalizar') finalizar();
  else if (acao === 'descartar') descartar();
  else if (acao === 'ver-livro') { vista = null; livroAberto = c.livro; desenhar(); scrollTo(0, 0); }
  else if (acao === 'aus-tudo') resolverAusencia('tudo');
  else if (acao === 'aus-ate') resolverAusencia('ate');
  else if (acao === 'editar-fim') folhaFim();
  else if (acao === 'salvar') salvarSessao();
  else if (acao === 'estrela') {
    fecho.estrelas = +v === fecho.estrelas ? 0 : +v;
    document.querySelectorAll('#f-estrelas button').forEach(x => x.classList.toggle('on', +x.dataset.v <= fecho.estrelas));
  }
});

document.addEventListener('submit', e => {
  const f = e.target;
  if (!['fim', 'registro', 'aus-form'].includes(f.id)) return;
  e.preventDefault();
  if (f.id === 'fim') resumoSessao();
  else if (f.id === 'registro') salvarRegistro(f);
  else {
    const m = +document.getElementById('aus-min').value;
    if (!(m >= 1)) return mostrarErro('aus-erro', 'Informe quantos minutos você leu.');
    resolverAusencia('min', m);
  }
});

document.addEventListener('input', e => {
  const t = e.target;
  if (/^(p-pagina|f-inicial|f-final|f-min|r-h|r-m|r-pi|r-pf|aus-min)$/.test(t.id)) t.value = t.value.replace(/\D/g, '');
  if (t.id === 'p-pagina') preparo.pagina = t.value;
  if (t.id === 'f-inicial' || t.id === 'f-final') contarPaginas();
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'p-livro') { preparo = { livro: t.value, pagina: null }; desenhar(); }
  else if (t.id === 'h-livro' || t.id === 'h-periodo') { filtroHistorico[t.id === 'h-livro' ? 'livro' : 'periodo'] = t.value; desenhar(); }
  else if (t.id === 'r-livro' && !t.form.dataset.editando) document.getElementById('r-pi').value = livro(t.value).pagina || 0;
  else if (t.id === 'f-concluir') { fecho.concluir = t.checked; document.getElementById('f-estrelas').hidden = !t.checked; }
});

/* Outra aba mexeu nos dados: passa a usar os dela, para nada ser contado duas vezes. */
window.addEventListener('storage', e => {
  if (e.key !== CHAVE || !e.newValue) return;
  const novos = JSON.parse(e.newValue);
  for (const k of Object.keys(dados)) delete dados[k];
  Object.assign(dados, { livros: [], sessoes: [], cronometro: null, meta: 20 }, novos);
  if (fecho && dados.cronometro?.sid !== fecho.sid) { fecho = null; folha.close(); }
  if (!document.activeElement?.matches('input, textarea, select')) desenhar();
});

document.addEventListener('visibilitychange', () => { if (!document.hidden) { conferirAusencia(); pulsarRelogio(); } });
document.addEventListener('DOMContentLoaded', () => {
  setInterval(() => { conferirAusencia(); pulsarRelogio(); }, 500);
});
