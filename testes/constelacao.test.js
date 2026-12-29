const test = require('node:test');
const assert = require('node:assert');
const C = require('../constelacao.js');

const dias = (n, passo = 1, hora = 15) => Array.from({ length: n }, (_, i) => ({ inicio: +new Date(2025, 0, 1 + i * passo, hora), segundos: 900 }));
const depois = +new Date(2026, 0, 10);

test('uma estrela para cada dia lido, nem mais nem menos', () => {
  for (const n of [3, 15, 30, 80, 147, 365]) assert.strictEqual(C.montar(dias(n), 2025, depois).estrelas.length, n);
  assert.strictEqual(C.montar([...dias(2), ...dias(2)], 2025, depois).estrelas.length, 2);
});
test('estrela acesa não muda de lugar quando chegam dias novos da mesma figura', () => {
  const a = C.montar(dias(40, 3), 2025, depois), b = C.montar(dias(60, 3), 2025, depois);
  assert.strictEqual(a.chave, b.chave);
  assert.deepStrictEqual(a.estrelas.map(e => [e.x, e.y]), b.estrelas.slice(0, 40).map(e => [e.x, e.y]));
});
test('o jeito de ler escolhe a figura', () => {
  assert.strictEqual(C.montar(dias(300), 2025, depois).chave, 'fenix');
  assert.strictEqual(C.montar(dias(20), 2025, depois).chave, 'serpente');
  assert.strictEqual(C.montar(dias(12, 9, 22), 2025, depois).chave, 'coruja');
  assert.strictEqual(C.montar(dias(12, 9, 15), 2025, depois).chave, 'livro');
});
test('cada vértice depois do primeiro liga só a vértices que já existem', () => {
  for (const f of Object.values(C.FIGURAS)) f.estrelas.forEach(([, , ...de], i) => de.forEach(k => assert.ok(k < i)));
});
