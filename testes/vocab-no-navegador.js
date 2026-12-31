// Roteiro do vocabulário no navegador local. Antes: demonstracao.js + demo(), e arquivos-de-teste.js.
// O dicionário é simulado aqui, para o teste não depender da internet.
window.roteiroVocab = async fotos => {
  const r = {}, ok = (nome, cond, extra) => { r[nome] = cond ? true : `FALHOU ${extra ?? ''}`; };
  const espera = ms => new Promise(s => setTimeout(s, ms));
  const ate = async (fn, ms = 15000) => { const fim = Date.now() + ms; while (Date.now() < fim) { try { const v = fn(); if (v) return v; } catch { /* ainda não */ } await espera(80); } return null; };
  const q = s => document.querySelector(s), todos = s => [...document.querySelectorAll(s)];
  const clicar = s => { const el = q(s); if (!el) throw new Error('não achei ' + s); el.click(); };
  const escrever = (s, v) => { const el = q(s); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  window.confirm = () => true;
  // verbetes fixos, para o roteiro não depender do conteúdo do dicionário
  const entrada = (classe, definicao, sinonimos = [], exemplo = '') => ({ classe, definicao, sinonimos, exemplo });
  const verbetes = { 'lacônico': entrada('Adjetivo', 'Que diz muito pouco.', ['conciso'], 'Sua resposta lacônica foi um não.'), 'cidadão': entrada('Substantivo', 'Quem mora numa cidade.') };
  DicionarioProprio.achar = p => verbetes[p];
  const consultas = [], original = window.fetch;
  window.fetch = (url, op) => { if (/wiktionary|dicionario-aberto/.test(String(url?.url || url))) consultas.push(String(url)); return original(url, op); };
  const palavra = async p => { escrever('#voc-palavra', p); clicar('#voc-form [data-voc=consultar]'); };
  const reg = p => Vocab.achar(dados, p);
  const foto = async nome => { if (fotos) { await espera(700); window.__foto = nome; await ate(() => window.__foto === null, 8000); } };
  const semSobra = () => document.documentElement.scrollWidth <= innerWidth + 1 && (!folha.open || folha.scrollWidth <= folha.clientWidth + 1);

  /* ---------- livro físico, com o cronômetro correndo ---------- */
  dados.cronometro = null; dados.vocabulario = []; salvar(); vista = 'leitura'; desenhar();
  dados.cronometro = { sid: 'voc', livro: 'a', paginaInicial: 114, ate: 0, inicio: Date.now() - 60000 };
  iniciarLeituraDeTeste();
  function iniciarLeituraDeTeste() { salvar(); vista = 'leitura'; desenhar(); }
  const antes = JSON.stringify(dados.cronometro);
  ok('botaoNoCronometro', await ate(() => q('.d-palavra'), 3000));
  await foto('cronometro');
  clicar('.d-palavra');
  ok('livroEPaginaPreenchidos', q('#voc-livro').value === 'a' && q('#voc-pagina').value === '114', `${q('#voc-livro')?.value} ${q('#voc-pagina')?.value}`);
  clicar('#voc-form [data-voc=consultar]');
  ok('semPalavra', !q('#voc-erro').hidden);
  await palavra('xyzzy');
  ok('naoEncontrada', await ate(() => q('.voc-aviso')?.textContent.includes('não está no dicionário')) && q('#voc-palavra').value === 'xyzzy');
  await palavra('lacônico');
  ok('achada', await ate(() => q('#voc-definicao').value === 'Que diz muito pouco.') && q('#voc-resultado').textContent.includes('Sinônimos') && q('#voc-resultado').textContent.includes('Exemplo') && !q('.voc-fonte a'));
  ok('nadaSaiDoAparelho', consultas.length === 0);
  escrever('#voc-contexto', 'Sua resposta lacônica encerrou a conversa.');
  ok('semSobraNaJanela', semSobra());
  await foto('achada');
  clicar('#voc-form button.dourado');
  ok('salva', !folha.open && reg('lacônico')?.ocorrencias[0].pagina === '114' && reg('lacônico').fonte.nome === 'Dicionário do app');
  ok('cronometroIntacto', JSON.stringify(dados.cronometro) === antes);

  // de novo, em outro livro: não duplica
  clicar('.d-palavra'); await palavra('Lacônico.');
  await ate(() => q('#voc-definicao').value);
  escrever('#voc-livro', 'b'); escrever('#voc-pagina', '9'); clicar('#voc-form button.dourado');
  ok('semDuplicar', Vocab.lista(dados).length === 1 && reg('lacônico').ocorrencias.length === 2);
  clicar('.d-palavra'); escrever('#voc-palavra', 'lacônico'); folha.close();
  folhaPalavra({ palavra: 'lacônico' });
  ok('jaSalva', q('#voc-resultado').textContent.includes('já salvou')); folha.close();

  /* ---------- flexão e palavra fora do dicionário ---------- */
  clicar('.d-palavra'); await palavra('cidadãos');
  ok('flexao', await ate(() => q('#voc-palavra').value === 'cidadão' && q('.voc-achado').textContent.includes('não tem verbete próprio')), q('#voc-resultado').textContent);
  ok('comparar', todos('.voc-comparar a').length === 3 && todos('.voc-comparar a').every(a => a.target === '_blank'));
  await foto('flexao');
  clicar('[data-voc=manter]');
  ok('manterForma', q('#voc-palavra').value === 'cidadãos');
  folha.close();
  clicar('.d-palavra'); await palavra('inefável');
  ok('foraDoDicionario', await ate(() => q('.voc-aviso')?.textContent.includes('não está no dicionário')));
  clicar('#voc-form button.dourado');
  ok('pendente', reg('inefável') && Vocab.pendente(reg('inefável')) && JSON.parse(localStorage.getItem('minhas-leituras')).vocabulario.length === 2);
  dados.cronometro = null; salvar();

  /* ---------- PDF ---------- */
  const confirmar = async () => { await ate(() => q('#dg-form')); q('#dg-form').requestSubmit(); await ate(() => !folha.open); };
  Arquivos.escolher(); await Arquivos.receber(pdfDeTeste(8, { titulo: 'Vocabulário PDF' })); await confirmar();
  const f = dados.livros[0];
  await Leitor.abrir(f.id);
  await ate(() => q('.lt-pag[data-p="1"] .textLayer span'));
  Leitor.motor().ir({ pagina: 3 }); await ate(() => q('.lt-pag[data-p="3"] .textLayer span')); await espera(1500);
  const selecionarPdf = async () => {
    const span = q('.lt-pag[data-p="3"] .textLayer span:nth-of-type(2)'), b = span.getBoundingClientRect(), y = b.top + b.height / 2;
    const mouse = (tipo, x) => span.dispatchEvent(new PointerEvent(tipo, { bubbles: true, pointerType: 'mouse', button: 0, buttons: tipo === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
    mouse('pointerdown', b.left + 4); mouse('pointermove', b.left + 14); mouse('pointerup', b.left + 14);
    return ate(() => !q('.lt-selecao').hidden && q('[data-lt=significado]'), 4000);
  };
  ok('pdfAcoes', await selecionarPdf() && !!q('[data-lt=destacar]') && !!q('[data-lt=anotar]') && !!q('[data-lt=palavra]'), q('.lt-selecao').textContent);
  await foto('selecao');
  const ondeEstava = q('.lt-pdf').scrollTop;
  clicar('[data-lt=significado]');
  const escolhida = q('#voc-palavra').value;
  ok('pdfJanela', folha.open && !!escolhida && q('#voc-pagina').value === '3' && q('#voc-livro').value === f.id, `${escolhida} ${q('#voc-pagina')?.value}`);
  ok('pdfOfereceFrase', !!q('[data-voc=usar-frase]') && q('#voc-contexto').value === '');
  clicar('[data-voc=usar-frase]');
  ok('pdfFrase', q('#voc-contexto').value.includes(escolhida), q('#voc-contexto').value);
  escrever('#voc-definicao', 'meu significado');
  clicar('#voc-form button.dourado');
  ok('pdfSalva', reg(escolhida)?.ocorrencias[0].pagina === '3' && reg(escolhida).fonte.nome === 'Escrito por você');
  ok('pdfMesmoPonto', Leitor.aberto() === f.id && Math.abs(q('.lt-pdf').scrollTop - ondeEstava) < 2);
  Vocab.excluir(dados, Vocab.idDe(escolhida)); salvar();
  await espera(300);
  ok('pdfGuardar', !!(await selecionarPdf()));
  const q2 = consultas.length;
  clicar('[data-lt=palavra]');
  ok('pdfGuardaDireto', !folha.open && !!reg(escolhida));
  await ate(() => consultas.length > q2); await espera(600);
  // digitar à mão, para PDF escaneado: o menu do leitor tem a entrada
  clicar('[data-lt=menu]');
  ok('menuDoLeitor', !!q('#folha [data-voc=nova]'));
  clicar('#folha [data-voc=nova]');
  ok('digitarNoLeitor', q('#voc-livro').value === f.id && q('#voc-pagina').value === '3');
  folha.close(); await Leitor.fechar();

  /* ---------- EPUB ---------- */
  Arquivos.escolher(); await Arquivos.receber(await epubDeTeste({})); await confirmar();
  const e = dados.livros[0];
  await Leitor.abrir(e.id);
  await ate(() => Leitor.motor() && q('.lt-epub iframe'));
  const doc = () => q('.lt-epub iframe').contentDocument;
  await ate(() => doc().body.textContent.includes('Parágrafo')); await espera(2500);
  const p = await ate(() => [...doc().querySelectorAll('p')].find(x => { const b = x.getBoundingClientRect(); return b.width > 0 && b.left >= 0; }));
  const ini = p.firstChild.textContent.indexOf('trecho'), faixa = doc().createRange();
  faixa.setStart(p.firstChild, ini); faixa.setEnd(p.firstChild, ini + 6);
  doc().defaultView.getSelection().removeAllRanges(); doc().defaultView.getSelection().addRange(faixa);
  ok('epubAcoes', !!(await ate(() => !q('.lt-selecao').hidden && q('[data-lt=significado]'), 5000)));
  clicar('[data-lt=significado]');
  ok('epubSemPaginaInventada', !q('#voc-pagina') && q('.voc-lugar')?.textContent.includes('%'), q('#voc-lugar')?.textContent);
  clicar('[data-voc=usar-frase]');
  ok('epubFrase', q('#voc-contexto').value.includes('trecho'), q('#voc-contexto').value);
  escrever('#voc-definicao', 'pedaço');
  clicar('#voc-form button.dourado');
  ok('epubSalva', reg('trecho')?.ocorrencias[0].pos.cfi && reg('trecho').ocorrencias[0].pagina === '' && Leitor.aberto() === e.id);
  await Leitor.fechar();

  /* ---------- a seção ---------- */
  vista = 'diario'; livroAberto = null; desenhar();
  ok('acessoNoDiario', !!q('.d-vocabulario'));
  clicar('.d-vocabulario');
  ok('lista', todos('.voc-item').length === Vocab.lista(dados).length && todos('.voc-item').length >= 3);
  ok('semSobraNaLista', semSobra());
  await foto('lista');
  escrever('#voc-busca', 'lacon');
  ok('busca', todos('.voc-item').length === 1);
  escrever('#voc-busca', '');
  escrever('[data-voc-filtro=livro]', 'b');
  ok('filtroLivro', todos('.voc-item').length === 1);
  escrever('[data-voc-filtro=livro]', ''); escrever('[data-voc-filtro=status]', 'pendente');
  ok('filtroPendente', todos('.voc-item').length >= 1 && todos('.voc-item').every(x => x.textContent.includes('Pendente')));
  escrever('[data-voc-filtro=status]', ''); escrever('[data-voc-filtro=ordem]', 'az');
  const nomes = todos('.voc-item b').map(x => x.textContent);
  ok('ordemAZ', String(nomes) === String([...nomes].sort((a, b) => a.localeCompare(b, 'pt-BR'))), nomes);

  // consultar a pendente depois
  verbetes['inefável'] = entrada('Adjetivo', 'que não se pode exprimir');
  clicar('[data-v="p-inefável"]'); clicar('#folha [data-voc=pesquisar]');
  await ate(() => q('#voc-definicao')?.value);
  clicar('#voc-form button.dourado');
  ok('pendenteConsultada', !Vocab.pendente(reg('inefável')) && reg('inefável').ocorrencias.length === 1, reg('inefável')?.ocorrencias.length);

  clicar('[data-v="p-lacônico"]');
  ok('detalhe', q('.voc-detalhe').textContent.includes('Página 114') && q('.voc-detalhe').textContent.includes('encerrou'));
  await foto('detalhe');
  clicar('#folha [data-voc=editar]');
  escrever('#voc-definicao', 'de poucas palavras'); escrever('[data-oc="0"][data-campo=pagina]', '120');
  await foto('editar');
  clicar('#voc-form button.dourado');
  ok('editada', reg('lacônico').definicao === 'de poucas palavras' && reg('lacônico').ocorrencias[0].pagina === '120' && reg('lacônico').fonte.nome === 'Escrito por você');

  /* ---------- revisão ---------- */
  escrever('[data-voc-filtro=ordem]', 'recentes');
  clicar('[data-voc=revisar]');
  const total = +q('.voc-revisao .fraco').textContent.split(' de ')[1];
  ok('frenteSoAPalavra', !q('.voc-cartao.virado') && q('.voc-verso').inert && q('#voc-resposta').hidden);
  await foto('frente');
  clicar('[data-voc=virar]');
  ok('vira', !!q('.voc-cartao.virado') && !q('#voc-resposta').hidden);
  await foto('verso');
  ok('semSobraNoCartao', semSobra());
  clicar('[data-voc=resposta][data-v="1"]');
  for (let i = 1; i < total; i++) { clicar('[data-voc=virar]'); clicar(`[data-voc=resposta][data-v="${i % 2}"]`); }
  ok('revisaoConcluida', q('.voc-revisao h2').textContent === 'Revisão concluída');
  ok('statusGuardado', Vocab.lista(dados).some(x => x.status === 'sei' && x.revisadaEm) && Vocab.lista(dados).some(x => x.status === 'revisar'));
  await foto('fim');
  const n1 = Vocab.doAno(dados, new Date().getFullYear()).descobertas.length;
  clicar('#folha [data-voc=revisar]'); clicar('[data-voc=virar]'); clicar('[data-voc=resposta][data-v="1"]'); folha.close();
  ok('revisarNaoContaDeNovo', Vocab.doAno(dados, new Date().getFullYear()).descobertas.length === n1);

  /* ---------- estatísticas e retrospectiva ---------- */
  vista = 'estatisticas'; desenhar();
  ok('estatisticas', !!q('.est-palavras'), tela.textContent.slice(0, 80));
  const cena = cenaPalavras({ ano: new Date().getFullYear() });
  ok('cenaNaRetro', cena && cena.html.includes('palavras novas'));
  ok('retroSemDados', cenaPalavras({ ano: 2001 }) === null);
  q('.est-palavras')?.scrollIntoView();
  await foto('estatisticas');

  /* ---------- outro aparelho ---------- */
  const outro = JSON.parse(JSON.stringify(dados));
  Vocab.guardar(outro, { palavra: 'ermo', definicao: 'solitário', ocorrencia: { livro: 'a', pagina: '3' } });
  const quantas = Vocab.lista(dados).length;
  Vocab.guardar(dados, { palavra: 'ermo', ocorrencia: { livro: 'b', pagina: '8' } });
  const junto = Sincronia.juntar(dados, outro);
  ok('sincroniza', Vocab.lista(junto).length === quantas + 1 && Vocab.achar(junto, 'ermo').ocorrencias.length === 2 && Vocab.achar(junto, 'ermo').definicao === 'solitário');

  // excluir
  vista = 'vocabulario'; desenhar();
  clicar('[data-v="p-ermo"]'); clicar('#folha [data-voc=excluir]');
  ok('excluida', !reg('ermo') && !todos('.voc-item').some(x => x.textContent.startsWith('ermo')));
  ok('excluidaNaoVolta', !Vocab.achar(Sincronia.juntar(dados, outro), 'ermo'));

  const guardado = dados.vocabulario; dados.vocabulario = []; desenhar();
  ok('vocabularioVazio', !!q('.voc-inicio'));
  await foto('vazio');
  dados.vocabulario = guardado; salvar(); desenhar();
  window.fetch = original;
  return r;
};
