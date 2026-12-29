// Roteiro da retrospectiva no navegador, só com dados de teste. Guarda e devolve o que já existia.
window.roteiroRetro = async () => {
  const antes = localStorage.getItem('minhas-leituras');
  const r = {}, erros = [], ouvir = e => erros.push(e.message);
  addEventListener('error', ouvir);
  usuario = { id: 'teste', email: 'segredo@exemplo.com' }; carregando = false; agendarEnvio = () => {};
  const espera = ms => new Promise(ok => setTimeout(ok, ms));
  const ate = async f => { for (let i = 0; i < 100 && !f(); i++) await espera(80); return !!f(); };
  const janela = () => document.getElementById('retro');
  const q = s => document.querySelector('#retro ' + s), qa = s => [...document.querySelectorAll('#retro ' + s)];
  const clicar = s => q(s).click();
  const irConquistas = () => { aba = 'retro'; vista = null; livroAberto = null; desenhar(); };
  const ids = () => retro.telas.map(t => t.id);
  const ano = new Date().getFullYear();
  const em = (a, m, d, h) => +new Date(a, m, d, h);
  const s = (id, inicio, min, livro) => ({ id, livro, inicio, fim: inicio + min * 60000, pausas: [], segundos: min * 60, paginas: Math.round(min / 2) });
  const titulo = 'Um título de livro muito comprido mesmo, daqueles que não cabem em lugar nenhum da tela nem do pôster';
  const nomes = ['Fantasia', 'Fantasia', 'Fantasia', 'Romance', 'História', 'Clássico'];
  localStorage.removeItem(`leituras-retro-doano-${ano}`);
  const livros = nomes.map((g, i) => ({ id: 'l' + i, titulo: i === 0 ? titulo : 'Livro ' + i, autor: 'Autor ' + i, genero: g, status: 'lido', nota: i < 2 ? 5 : 4, paginas: 100 + i * 130, terminado: em(ano, i, 20, 12), capa: i === 1 ? 'https://exemplo.invalido/capa.jpg' : '' }));
  const sessoes = Array.from({ length: 60 }, (_, i) => s('s' + i, em(ano, i % 11, 1 + (i % 25), 21), 40 + (i % 3) * 15, 'l' + (i % 6)));
  for (let d = 0; d < 20; d++) sessoes.push(s('seq' + d, em(ano, 6, 1 + d, 22), 30, 'l0'));
  sessoes.push(s('velha', em(ano - 1, 5, 5, 9), 50, 'l5'));
  const base = { perfil: { nome: 'Cabo Teste', tipo: 'casual', generos: [9031] }, meta: 30 };
  ['poster', 'citacao'].forEach(k => [ano, ano - 1].forEach(a => localStorage.removeItem(`leituras-retro-${k}-${a}`)));

  window.cenaRetro = () => { substituir({ ...base, livros, sessoes, diario: [{ id: 'c1', tipo: 'citacao', livro: 'l0', texto: 'Frase de teste para a retrospectiva, um pouco mais longa para ver como a página se comporta.', pagina: 12, criado: em(ano, 3, 3, 12) }], conquistas: Object.fromEntries(Jornada.CONQUISTAS.slice(0, 5).map((c, i) => [c.id, { em: em(ano, i, 5, 12) }])) }); anoRetro = ano; irConquistas(); };

  // sem nada
  substituir({ ...base, livros: [], sessoes: [] }); anoRetro = ano; irConquistas();
  r.acesso = !!tela.querySelector('[data-retro=abrir]');
  tela.querySelector('[data-retro=abrir]').click();
  r.vazio = janela().open && ids().join() === 'vazio' && /começa com a primeira leitura/.test(janela().innerText);
  clicar('[data-retro=iniciar]'); r.iniciar = !janela().open && aba === 'buscar';

  // pouca coisa
  substituir({ ...base, livros: [{ id: 'a', titulo: 'Só um', autor: '', status: 'lendo' }], sessoes: [s('u', em(ano, 2, 2, 10), 12, 'a')] }); irConquistas();
  tela.querySelector('[data-retro=abrir]').click();
  r.curta = ids().join() === 'abertura,comeco,dias,paginas,tempo,destaque,constelacao,fim' || ids().join();
  clicar('.retro-x');

  // completa
  substituir({ ...base, livros, sessoes, diario: [{ id: 'c1', tipo: 'citacao', livro: 'l0', texto: 'Frase de teste para a retrospectiva.', pagina: 12, criado: em(ano, 3, 3, 12) }] }); irConquistas();
  r.anos = [...tela.querySelectorAll('.retro-acesso .chips button')].map(b => b.textContent).join() === `${ano},${ano - 1}`;
  tela.querySelector('[data-retro=abrir]').click();
  r.todas = ids().join();
  r.semEmail = !janela().innerText.includes('segredo@');
  r.voltarDesligado = q('.retro-nav [data-retro=voltar]').disabled;
  clicar('.ab-ir'); r.avancou = retro.passo === 1;
  janela().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); r.teclado = retro.passo === 2;
  janela().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true })); r.tecladoVolta = retro.passo === 1;
  const gesto = (de, para, alvo = '.retro-palco') => {
    const t = ([x, y]) => new Touch({ identifier: 1, target: q(alvo), clientX: x, clientY: y });
    q(alvo).dispatchEvent(new TouchEvent('touchstart', { touches: [t(de)], changedTouches: [t(de)], bubbles: true }));
    q(alvo).dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t(para)], bubbles: true }));
  };
  const rolar = fim => { q('.retro-palco').scrollTop = fim ? 9999 : 0; };
  rolar(true); gesto([150, 500], [150, 250]); r.gestoSobe = retro.passo === 2; rolar(false); gesto([150, 250], [150, 500]); r.gestoDesce = retro.passo === 1;
  gesto([300, 400], [100, 400]); r.ladoNaoTroca = retro.passo === 1;
  clicar('.retro-x'); tela.querySelector('[data-retro=abrir]').click();
  r.retomar = !!q('[data-retro=retomar]'); clicar('[data-retro=retomar]'); r.retomou = retro.passo === 1;

  // a viagem: texto espera a chegada, dá para pular, pausar e voltar
  retro.passo = ids().indexOf('dias') - 1; mostrarRetro(); Viagem.pular();
  andarRetro(1);
  r.viajando = janela().classList.contains('voando') && Viagem.estado().voando && getComputedStyle(q('.retro-tela')).opacity === '0';
  clicar('[data-retro=pular]'); r.pulou = !janela().classList.contains('voando') && !Viagem.estado().voando && Viagem.estado().arte === 'nebulosa';
  andarRetro(1); r.chegaSozinho = await ate(() => !janela().classList.contains('voando'));
  clicar('[data-retro=pausa]'); await espera(100); const parada = Viagem.estado().cam.join(); await espera(500);
  r.pausou = Viagem.estado().pausado && Viagem.estado().cam.join() === parada;
  clicar('[data-retro=pausa]'); await espera(500); r.continuou = Viagem.estado().cam.join() !== parada;
  andarRetro(-1); Viagem.pular(); r.voltou = retro.telas[retro.passo].id === 'dias';

  // toque nos lados e avanço sozinho
  const tocarEm = x => q('.retro-palco').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: 300 }));
  retro.passo = ids().indexOf('dias'); mostrarRetro(); Viagem.pular();
  tocarEm(innerWidth - 20); r.toqueDireita = retro.telas[retro.passo].id === ids()[ids().indexOf('dias') + 1];
  tocarEm(20); r.toqueEsquerda = retro.telas[retro.passo].id === 'dias'; Viagem.pular();
  r.semBotoesVisiveis = q('.retro-nav').getBoundingClientRect().width <= 1;
  await ate(() => !document.getElementById('retro').classList.contains('voando')); await espera(600); const enchendo = +q('.retro-passos i.agora').style.getPropertyValue('--p'); r.barraEnche = enchendo > 0 && enchendo < .5;
  clicar('[data-retro=pausa]'); await espera(100); const parou = retro.corrido; await espera(500); r.pausaSegura = retro.corrido === parou; clicar('[data-retro=pausa]');
  retro.corrido = 6.9; r.avancaSozinho = await ate(() => retro.telas[retro.passo].id !== 'dias');
  retro.passo = ids().indexOf('quiz'); mostrarRetro(); Viagem.pular(); clicar('[data-retro=quiz-comecar]'); retro.corrido = 13.95; await espera(400); r.quizEspera = retro.telas[retro.passo].id === 'quiz';
  retro.passo = retro.telas.length - 1; mostrarRetro(); Viagem.pular(); retro.corrido = 99; await espera(300); r.fimNaoPassa = retro.passo === retro.telas.length - 1;
  Object.assign(retro, { quiz: { i: -1, acertos: 0, escolha: null } });

  // todas as telas sem estourar para os lados
  const largas = [];
  for (let i = 0; i < retro.telas.length; i++) {
    retro.passo = i; mostrarRetro(); await espera(30);
    const p = q('.retro-palco');
    if (p.scrollWidth > p.clientWidth + 1) largas.push(retro.telas[i].id);
  }
  r.semEstouro = !largas.length; if (largas.length) r.largas = largas;
  r.naoPassaDoFim = (andarRetro(1), retro.passo === retro.telas.length - 1);

  const ir = id => { retro.passo = ids().indexOf(id); mostrarRetro(); };
  ir('mes'); qa('.me-colunas button')[2].click(); r.mes = /Março/.test(q('#me-detalhe').textContent);
  ir('capitulos'); const abas = qa('.ca-abas button'); abas[1].click(); r.capitulo = abas[1].getAttribute('aria-pressed') === 'true' && q('#ca-pagina').classList.contains('vira');
  ir('quiz'); clicar('[data-retro=quiz-comecar]');
  r.quizParado = (await espera(400), retro.telas[retro.passo].id === 'quiz');
  let certas = 0;
  for (let i = 0; i < retro.r.quiz.length; i++) {
    const p = retro.r.quiz[i]; qa('.qz-carta')[p.certa].click(); certas++;
    qa('.qz-carta')[(p.certa + 1) % 3].click(); // a segunda escolha não vale
    r['quizVira' + i] = q('.qz-carta.certa').classList.contains('virada') && /Isso mesmo/.test(q('.qz-explica').textContent);
    clicar('[data-retro=quiz-seguir]');
  }
  r.quizFim = retro.quiz.acertos === certas && /lembra de tudo/.test(q('#qz').textContent);
  ir('genero'); r.genero = /Fantasia/.test(q('.ge-primeiro').textContent) && qa('.ge-outros>div').length === 3;
  ir('horario'); qa('.ho-faixas button')[0].click(); r.periodo = /00h e 05h59/.test(q('#ho-detalhe').textContent);
  ir('top5'); const puxa = (tipo, y) => q('.en-aba')?.dispatchEvent(new PointerEvent(tipo, { clientY: y, bubbles: true }));
  r.envelopeFechado = q('.en') && !q('.en-carta');
  puxa('pointerdown', 400); puxa('pointermove', 340);
  r.envelopeAbriu = await ate(() => q('[data-retro=proximo-livro]'));
  const vistos = [];
  for (let i = 0; i < retro.r.top.length; i++) { clicar('[data-retro=proximo-livro]'); vistos.push(q('.en-posicao').textContent); }
  r.revelaDeBaixoParaCima = vistos.join() === '5º,4º,3º,2º,1º' || vistos.join();
  clicar('[data-retro=proximo-livro]'); r.topCompleto = qa('.en-todos li').length === 5;
  ir('abertura'); ir('top5'); r.topNaoReinicia = qa('.en-todos li').length === 5;
  ir('destaque'); r.seloEsconde = getComputedStyle(q('.da-depois')).display === 'none';
  clicar('[data-retro=selo]'); await ate(() => q('#da').classList.contains('aberto')); r.seloAbre = getComputedStyle(q('.da-depois')).display === 'flex' && /Seu livro do ano/i.test(q('.da-depois').textContent);
  qa('.retro-opcoes button')[1].click(); r.escolheEmpate = q('.da-depois h2').textContent === 'Livro 1';
  ir('galeria'); qa('.ga .retro-livro')[0].click();
  r.exemplar = !!q('.retro-exemplar') && /Sessões no ano/.test(q('.retro-exemplar').innerText);
  clicar('[data-retro=voltar-do-livro]'); r.fechouExemplar = !q('.retro-exemplar') && janela().open;
  ir('memoria'); clicar('.retro-frases button'); r.memoria = /Frase de teste/.test(q('.mm-pagina').textContent);
  ir('perfil'); const opcoes = qa('.retro-opcoes button'); opcoes.at(-1).click();
  r.trocaTitulo = q('.retro-titulo').textContent === opcoes.at(-1).textContent;
  ir('constelacao'); r.estrelas = Constelacao.montar(dados.sessoes, retro.r.ano).estrelas.length === retro.r.dias && !!q('canvas.ceu');
  { const c = q('canvas.ceu'), bx = c.getBoundingClientRect(), e = Constelacao.montar(dados.sessoes, retro.r.ano).estrelas[0];
    c.controle.completo(); c.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: bx.left + bx.width / 2 + (e.x - 50) * bx.width / 108, clientY: bx.top + bx.height / 2 + (e.y - 50) * bx.width / 108 })); }
  r.tocaEstrela = /Livro|Um título/.test(q('#cs-detalhe').textContent);

  // sem movimento: nada se mexe e os números já aparecem prontos
  retro.calmo = true; const mexendo = [];
  for (const id of ids()) { ir(id); await espera(20); if (janela().getAnimations({ subtree: true }).length) mexendo.push(id); }
  ir('tempo'); r.calmoNumero = /\d+\s*h/.test(q('.retro-conta').textContent) && !/^0/.test(q('.retro-conta').textContent);
  r.calmoParado = !mexendo.length || mexendo.join(); retro.calmo = false;

  // imagem de cada cena
  window.imagens = {};
  for (const tipo of ['ofensiva', 'generos', 'top5', 'livro', 'memoria', 'galeria', 'constelacao']) {
    const cena = { generos: 'genero', livro: 'destaque' }[tipo] || tipo;
    ir(cena);
    q(`[data-retro=poster][data-v=${tipo}]`).click();
    const ok = await ate(() => q('[data-retro=salvar]') && !q('[data-retro=salvar]').disabled);
    r['img-' + tipo] = ok && q('#retro-canvas').width === 1080 && q('#retro-canvas').height === 1920 && arquivoPoster.name.endsWith(`-${tipo}.png`);
    if (ok) window.imagens[tipo] = q('#retro-canvas').toDataURL('image/png');
    clicar('.retro-editor [data-retro=sair-poster]');
    r['volta-' + tipo] = retro.telas[retro.passo].id === cena;
  }

  // pôster
  ir('fim'); clicar('[data-retro=poster][data-v=resumo]');
  r.pronto = await ate(() => q('[data-retro=salvar]') && !q('[data-retro=salvar]').disabled);
  r.vertical = q('#retro-canvas').width === 1080 && q('#retro-canvas').height === 1920;
  const guardarFoto = async nome => { (window.posters ||= {})[nome] = q('#retro-canvas').toDataURL('image/png'); };
  const mudar = async (seletor, feito) => {
    const el = q(seletor); if (el.type === 'radio' || el.type === 'checkbox') el.click(); else { el.value = feito; el.dispatchEvent(new Event('change', { bubbles: true })); }
    await espera(60); return ate(() => !q('[data-retro=salvar]').disabled);
  };
  await guardarFoto('vertical-sistema');
  r.modeloPadrao = lerPoster().modelo === 'sistema';
  await mudar('[data-poster=modelo][value=aneis]');
  r.arquivo = arquivoPoster?.type === 'image/png' && arquivoPoster.size > 30000;
  await mudar('[data-poster=formato][value=retrato]'); r.retrato = q('#retro-canvas').height === 1350; await guardarFoto('retrato-aneis');
  r.avisoRetrato = q('#retro-aviso').textContent;
  await mudar('[data-poster=modelo][value=asteroides]'); await guardarFoto('retrato-asteroides');
  await mudar('[data-poster=formato][value=vertical]'); await mudar('[data-poster=modelo][value=nebulosa]'); await guardarFoto('vertical-nebulosa');
  r.comNome = conteudoPoster(retro.r, lerPoster()).nome === 'Cabo Teste';
  await mudar('[data-poster=nome]'); r.semNome = conteudoPoster(retro.r, lerPoster()).nome === '';
  await mudar('[data-poster=metrica][value=paginas]'); r.semPaginas = !conteudoPoster(retro.r, lerPoster()).numeros.some(n => /página/.test(n[1]));
  await mudar('[data-poster=livro]', 'l3'); r.trocaLivro = conteudoPoster(retro.r, lerPoster()).destaque.livro.id === 'l3';
  r.editorSemEstouro = q('.retro-palco').scrollWidth <= q('.retro-palco').clientWidth + 1;

  // compartilhar: com e sem o recurso do navegador
  let baixou = 0, enviado = null;
  const clique = HTMLAnchorElement.prototype.click, pode = navigator.canShare, manda = navigator.share;
  HTMLAnchorElement.prototype.click = function () { if (this.download) baixou++; else clique.call(this); };
  navigator.canShare = () => false; clicar('[data-retro=compartilhar]'); r.semCompartilhar = baixou === 1 && /baixada/.test(q('#retro-aviso').textContent);
  navigator.canShare = () => true; navigator.share = async d => { enviado = d; }; clicar('[data-retro=compartilhar]'); await espera(50);
  r.compartilhou = enviado?.files?.[0]?.type === 'image/png' && baixou === 1;
  clicar('[data-retro=salvar]'); r.salvou = baixou === 2;
  HTMLAnchorElement.prototype.click = clique; navigator.canShare = pode; navigator.share = manda;
  clicar('.retro-editor [data-retro=sair-poster]'); r.voltouDoPoster = !!q('[data-tela=fim]');
  clicar('.retro-x'); r.fechou = !janela().open;

  // dado alterado entra na próxima abertura
  abrirRetro(ano); const t1 = retro.r.segundos; janela().close(); dados.sessoes = dados.sessoes.filter(x => x.id !== 's0'); abrirRetro(ano); r.atualiza = retro.r.segundos < t1; janela().close();
  // ano anterior
  tela.querySelector(`.retro-acesso [data-v="${ano - 1}"]`).click(); tela.querySelector('[data-retro=abrir]').click();
  r.anoAnterior = retro.r.ano === ano - 1 && retro.r.segundos === 3000; janela().close();

  r.semErros = !erros.length; if (erros.length) r.erros = erros;
  removeEventListener('error', ouvir);
  antes ? localStorage.setItem('minhas-leituras', antes) : localStorage.removeItem('minhas-leituras');
  anoRetro = ano;
  return r;
};
