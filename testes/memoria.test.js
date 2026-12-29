const test = require('node:test'), assert = require('node:assert');
const M = require('../memoria.js');

const livro = { id: 'a', status: 'lendo', pagina: 50, paginas: 200 };
const dados = {
  diario: [
    { id: '1', livro: 'a', tipo: 'citacao', texto: 'O vizinho Anselmo guardava o segredo.', pagina: '12', criado: 1 },
    { id: '2', livro: 'a', tipo: 'anotacao', texto: 'Lia abriu o sótão.', pagina: '40', criado: 2 },
    { id: '3', livro: 'a', tipo: 'anotacao', texto: 'Anselmo era o avô dela.', pagina: '180', criado: 3 },
    { id: '4', livro: 'b', tipo: 'anotacao', texto: 'Outro livro.', pagina: '1', criado: 4 },
  ],
  sessoes: [{ livro: 'a', inicio: new Date(2026, 0, 1).getTime(), nota: '' }],
  vocabulario: [{ id: 'p-sótão', palavra: 'sótão', definicao: 'parte de cima da casa', ocorrencias: [{ livro: 'a', pagina: '40' }] }],
};

test('só junta o que é do livro e separa o que está à frente', () => {
  const r = M.reunir(dados, livro);
  assert.deepStrictEqual(r.depois.map(i => i.id), ['3']);
  assert.ok(!r.antes.some(i => i.id === '4'));
});
test('resumo na ordem da leitura, sem passar do ponto atual', () => {
  assert.deepStrictEqual(M.resumo(M.reunir(dados, livro).antes).map(i => i.id), ['1', '2']);
});
test('com uma anotação só não há resumo', () => {
  assert.deepStrictEqual(M.resumo([{ tipo: 'anotacao', texto: 'x' }]), []);
});
test('procurar não revela o que vem depois', () => {
  const a = M.procurar(M.reunir(dados, livro).antes, 'quem é Anselmo?');
  assert.deepStrictEqual(a.map(i => i.id), ['1']);
  assert.deepStrictEqual(M.procurar(M.reunir(dados, livro).antes, 'dragão'), []);
});
test('livro terminado mostra tudo', () => {
  assert.strictEqual(M.reunir(dados, { ...livro, status: 'lido' }).depois.length, 0);
});
test('EPUB sem papel usa a fração do livro', () => {
  const epub = { id: 'a', status: 'lendo', digital: { so: true, formato: 'epub', pos: { pct: .3 } } };
  assert.ok(M.adiante({ pos: { pct: .5 } }, epub));
  assert.ok(!M.adiante({ pos: { pct: .2 } }, epub));
});
test('dias sem ler', () => {
  assert.strictEqual(M.diasSem(dados, livro, new Date(2026, 0, 9, 10).getTime()), 8);
});
