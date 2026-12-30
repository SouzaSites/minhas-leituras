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

const livros = (n, extra = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: 'l' + i, titulo: 'Livro ' + i, status: 'quero', adicionado: i + 1, ...extra(i) })).reverse();

test('adicionar livros não muda o lugar dos que já estavam', async () => {
  const { mundosDe, mapear } = await carregar();
  for (const n of [1, 5, 20, 100]) {
    const antes = mapear(mundosDe({ livros: livros(n) }), null);
    assert.equal(new Set(Object.values(antes).map(v => v[0] + ':' + v[1])).size, n);
    assert.equal(Math.max(...Object.values(antes).map(v => v[0])) + 1, Math.ceil(n / 5));
    const depois = mapear(mundosDe({ livros: livros(n + 3) }), antes);
    for (const id of Object.keys(antes)) assert.deepEqual(depois[id], antes[id]);
  }
});

test('os livros de uma série ficam no mesmo sistema, pelo campo ou pelo título', async () => {
  const { mundosDe, mapear, serieDe } = await carregar();
  assert.deepEqual(serieDe({ titulo: 'A Sociedade (O Senhor dos Anéis, #1)' }), { chave: 'o senhor dos aneis', nome: 'O Senhor dos Anéis', volume: 1 });
  assert.equal(serieDe({ titulo: 'Fundação - Volume 2' }).chave, 'fundacao');
  assert.equal(serieDe({ titulo: '1984' }), null);
  const mapa = mapear(mundosDe({ livros: livros(14, i => i % 4 === 0 ? { serie: 'Duna', volume: i / 4 + 1 } : {}) }), null);
  const regioes = [0, 4, 8, 12].map(i => mapa['l' + i][0]);
  assert.equal(new Set(regioes).size, 1);
  assert.ok(Object.entries(mapa).filter(([, v]) => v[0] === regioes[0]).every(([, v]) => v[2] === 'duna'));
});

test('um livro removido deixa a vaga para o próximo, sem empurrar os outros', async () => {
  const { mundosDe, mapear } = await carregar();
  const antes = mapear(mundosDe({ livros: livros(12) }), null);
  const agora = livros(13).filter(l => l.id !== 'l2');
  const depois = mapear(mundosDe({ livros: agora }), antes);
  assert.deepEqual(depois.l11, antes.l11);
  assert.deepEqual(depois.l12.slice(0, 2), antes.l2.slice(0, 2));
});
