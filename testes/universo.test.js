const test = require('node:test'), assert = require('node:assert');
const carregar = () => import('../meu-universo/dados.js');

test('o progresso vem das páginas reais, do leitor ou da conclusão', async () => {
  const { progresso } = await carregar();
  assert.equal(progresso({ status: 'lendo', paginas: 200, pagina: 50 }), .25);
  assert.equal(progresso({ status: 'lendo', digital: { pos: { pct: .6 } } }), .6);
  assert.equal(progresso({ status: 'lido' }), 1);
  assert.equal(progresso({ status: 'quero' }), 0);
  assert.equal(progresso({ status: 'lendo', paginas: 100, pagina: 900 }), 1);
});

test('o planeta de um livro é sempre o mesmo, e montar o universo não altera os dados', async () => {
  const { mundosDe } = await carregar();
  const dados = { livros: [{ id: 'b', titulo: 'B', status: 'quero' }, { id: 'a', titulo: 'A', status: 'lendo', paginas: 10, pagina: 5 }] };
  const copia = JSON.stringify(dados), um = mundosDe(dados), dois = mundosDe({ livros: [...dados.livros].reverse() });
  assert.equal(JSON.stringify(dados), copia);
  assert.deepEqual(um.map(m => m.id), ['a', 'b']);
  assert.deepEqual([um[0].tipo, um[0].matiz, um[0].giro], [dois[0].tipo, dois[0].matiz, dois[0].giro]);
});

test('percebe quem cresceu e quem foi concluído desde a última visita', async () => {
  const { novidades } = await carregar();
  const mundos = [{ id: 'a', p: .5 }, { id: 'b', p: 1 }, { id: 'c', p: .2 }];
  assert.deepEqual(novidades(mundos, { a: .3, b: .9 }), [{ id: 'a', cresceu: .3, concluiu: false }, { id: 'b', cresceu: .9, concluiu: true }, { id: 'c', cresceu: null, concluiu: false }]);
  assert.ok(novidades(mundos, null).every(n => n.cresceu === null && !n.concluiu));
});
