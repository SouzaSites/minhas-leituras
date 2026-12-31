const test = require('node:test'), assert = require('node:assert');
const V = require('../vocab.js');
const Sincronia = require('../sincronia.js');

const WIKI = `{{grafiaPtbr|lacónico}}
={{-pt-}}=
==Adjetivo==
{{flex.pt|ms=lacônico}}
{{proparoxítona|la|cô|ni|co}}
# [[resumido]], [[sucinto]], [[breve]]
#* ''Sua resposta '''lacônica''' encerrou a conversa.''
#: '''2004''', Fulano, ''Um livro'', página: 2
=={{Substantivo|pt}}==
# {{escopo|pt|figurado}} pessoa de poucas [[palavra|palavras]]<ref>x</ref>
===Sinônimos===
* [[sucinto]]
* [[conciso]]
===Tradução===
* {{trad|en|laconic}}
={{-es-}}=
==Adjetivo==
# outra língua`;

test('não duplica: a mesma palavra em outro livro vira outra ocorrência', () => {
  const d = {};
  assert.ok(V.guardar(d, { palavra: 'Lacônico.', definicao: 'breve', ocorrencia: { livro: 'a', pagina: '82' } }, 1).nova);
  assert.strictEqual(V.guardar(d, { palavra: 'lacônico', ocorrencia: { livro: 'a', pagina: '82' } }, 2).repetida, true);
  V.guardar(d, { palavra: 'lacônico', ocorrencia: { livro: 'b', pagina: '3' } }, 3);
  assert.strictEqual(V.lista(d).length, 1);
  assert.strictEqual(V.lista(d)[0].ocorrencias.length, 2);
  assert.strictEqual(V.lista(d)[0].definicao, 'breve');
  assert.strictEqual(V.lista(d)[0].palavra, 'lacônico');
});

test('pendente, revisão, fila, exclusão e números do ano', () => {
  const d = {}, em = (a, m) => +new Date(a, m, 5);
  V.guardar(d, { palavra: 'um', definicao: 'x', ocorrencia: { livro: 'a' } }, em(2026, 1));
  V.guardar(d, { palavra: 'dois', definicao: 'y', ocorrencia: { livro: 'a' } }, em(2026, 2));
  V.guardar(d, { palavra: 'tres', ocorrencia: { livro: 'b' } }, em(2025, 2));
  assert.strictEqual(V.pendente(V.achar(d, 'tres')), true);
  V.revisar(V.achar(d, 'um'), true, em(2026, 3));
  V.revisar(V.achar(d, 'um'), true, em(2026, 4));
  V.revisar(V.achar(d, 'dois'), false, em(2026, 4));
  assert.deepStrictEqual(V.fila(V.lista(d)).map(p => p.palavra), ['dois', 'um']);
  const n = V.doAno(d, 2026);
  assert.deepStrictEqual([n.descobertas.length, n.aprendidas.length, n.porLivro], [2, 1, [{ livro: 'a', quantas: 2 }]]);
  V.excluir(d, 'p-um', em(2026, 5));
  assert.strictEqual(V.lista(d).length, 2);
  assert.ok(V.guardar(d, { palavra: 'um', ocorrencia: { livro: 'b' } }, em(2026, 6)).nova);
});

test('sincronização entre aparelhos: soma ocorrências, respeita exclusão, não duplica', () => {
  globalThis.Vocab = V;
  const a = {}, b = {};
  V.guardar(a, { palavra: 'ermo', ocorrencia: { livro: 'a' } }, 10);                       // pendente, sem internet
  V.guardar(b, { palavra: 'ermo', definicao: 'deserto', ocorrencia: { livro: 'b' } }, 5);
  V.guardar(a, { palavra: 'velha', definicao: 'x' }, 1); V.guardar(b, { palavra: 'velha', definicao: 'x' }, 1);
  V.excluir(b, 'p-velha', 20);
  for (const junto of [Sincronia.juntar(a, b), Sincronia.juntar(b, a)]) {
    assert.strictEqual(junto.vocabulario.length, 2);
    assert.deepStrictEqual(V.lista(junto).map(p => p.palavra), ['ermo']);
    assert.strictEqual(V.lista(junto)[0].ocorrencias.length, 2);
    assert.strictEqual(V.lista(junto)[0].definicao, 'deserto');
  }
});

test('frase ao redor vem do próprio texto', () => {
  const t = 'Ele chegou. Sua resposta lacônica encerrou a conversa! Depois saiu.';
  assert.strictEqual(V.fraseEm(t, t.indexOf('lacônica')), 'Sua resposta lacônica encerrou a conversa!');
  assert.strictEqual(V.fraseEm('', 0), '');
});

test('organizar: junta parecidos, deixa regionais por último e usa a frase', () => {
  const s = (definicao, exemplo = '') => ({ classe: 'Verbo', definicao, exemplo });
  const todos = [s('(Trás-os-Montes) copular'), s('andar de namoro com'), s('procurar ou inspirar amor'), s('pretender o amor de'), s('admirar', 'Ficava namorando as vitrines.'), s('admirar')];
  const sem = V.organizar(todos, '', 'namorar');
  assert.deepStrictEqual(sem.lista.map(x => x.definicao), ['andar de namoro com', 'procurar ou inspirar amor; pretender o amor de', 'admirar', '(Trás-os-Montes) copular']);
  assert.strictEqual(sem.combina, false);
  const com = V.organizar(todos, 'Parou diante da vitrine, namorando.', 'namorar');
  assert.deepStrictEqual([com.lista[0].definicao, com.combina], ['admirar', true]);
});
