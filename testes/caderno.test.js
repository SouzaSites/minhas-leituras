const test = require('node:test');
const assert = require('node:assert');
const C = require('../caderno.js');

const livros = () => [{ id: 'a', titulo: 'Dom Casmurro', autor: 'Machado de Assis' }, { id: 'b', titulo: 'O Hobbit', autor: 'Tolkien', anotacoes: 'Gostei do final', terminado: 500 }];
const registros = [
  { id: '1', tipo: 'citacao', livro: 'a', texto: 'Olhos de ressaca', pagina: '82', tags: ['Amor'], favorita: true, criado: 100 },
  { id: '2', tipo: 'anotacao', livro: 'b', texto: 'O dragão aparece', titulo: 'Capítulo 12', criado: 300 },
  { id: '3', tipo: 'reflexao', livro: null, texto: 'Ler devagar', criado: 200 },
];

test('migra as citações antigas uma vez só, sem inventar data', () => {
  const dados = { livros: [{ id: 'a', frases: [{ texto: 'x', pagina: '1' }, { texto: 'x', pagina: '1' }, { texto: 'y' }] }] };
  assert.equal(C.migrar(dados), true);
  assert.equal(dados.diario.length, 3);
  assert.equal(new Set(dados.diario.map(r => r.id)).size, 3);
  assert.equal(dados.diario[0].criado, null);
  assert.equal(dados.livros[0].frases, undefined);
  dados.livros[0].frases = [{ texto: 'x', pagina: '1' }]; // cópia vinda de outro aparelho
  C.migrar(dados);
  assert.equal(dados.diario.length, 3);
  assert.deepEqual(C.ordenar(dados.diario).map(r => r.texto), ['y', 'x', 'x']);
});

test('frase do catálogo salva no livro errado vai para a obra certa, sem criar livro', () => {
  const catalogo = [{ id: 'k', autor: 'Stephen King', obra: 'A Vida de Chuck', texto: 'Uma frase de teste, só.' }];
  const dados = { livros: [{ id: 'd', titulo: 'Duna', autor: 'Frank Herbert' }, { id: 's', titulo: 'Com Sangue', autor: 'Stephen King' }],
    diario: [{ id: '1', tipo: 'citacao', livro: 'd', texto: '“Uma frase de teste só”' }, { id: '2', tipo: 'citacao', livro: 's', texto: 'Uma frase de teste, só.' },
      { id: '3', tipo: 'citacao', livro: 'd', texto: 'Outra frase.' }] };
  assert.strictEqual(C.atribuir(dados, catalogo), true);
  assert.deepStrictEqual([dados.diario[0].livro, dados.diario[0].obra], ['', 'A Vida de Chuck']);
  assert.strictEqual(dados.diario[1].livro, 's');
  assert.strictEqual(dados.diario[2].livro, 'd');
  assert.strictEqual(dados.livros.length, 2);
  assert.strictEqual(C.atribuir(dados, catalogo), false);
});

test('a resenha do exemplar entra como reflexão sem ser copiada', () => {
  const todos = C.todos({ diario: registros, livros: livros() });
  assert.equal(todos.length, 4);
  assert.equal(todos.at(-1).id, 'res-b');
});

test('busca ignora acentos e combina filtros', () => {
  const ids = f => C.filtrar(registros, livros(), f).map(r => r.id);
  assert.deepEqual(ids({ busca: 'dragao' }), ['2']);
  assert.deepEqual(ids({ busca: 'machado' }), ['1']);
  assert.deepEqual(ids({ busca: 'pagina 82' }), ['1']);
  assert.deepEqual(ids({ busca: 'amor' }), ['1']);
  assert.deepEqual(ids({ tipo: 'citacao', livro: 'a', favoritas: true }), ['1']);
  assert.deepEqual(ids({ tag: 'amor' }), ['1']);
  assert.deepEqual(ids({ tipo: 'anotacao', favoritas: true }), []);
  assert.deepEqual(C.ordenar(registros, 'antigas').map(r => r.id), ['1', '3', '2']);
});

test('tags sem repetição', () => {
  assert.deepEqual(C.lerTags('Amor, amor ,  Coragem,'), ['amor', 'Coragem']);
});

test('citação do dia: fixa no dia, outra no dia seguinte', () => {
  const cs = [{ id: '1' }, { id: '2' }];
  const hoje = C.doDia(cs, null, '2026-12-26', false, () => 0);
  assert.equal(C.doDia(cs, hoje, '2026-12-26', false, () => .9).id, hoje.id);
  assert.notEqual(C.doDia(cs, hoje, '2026-12-27', false, () => 0).id, hoje.id);
  assert.notEqual(C.doDia(cs, hoje, '2026-12-26', true, () => 0).id, hoje.id);
  assert.equal(C.doDia([{ id: '1' }], hoje, '2026-12-27').id, '1');
  assert.equal(C.doDia([], hoje, '2026-12-27'), null);
});

test('exportação em texto e markdown', () => {
  const txt = C.exportar(registros, livros(), 'txt');
  assert.match(txt, /== Dom Casmurro — Machado de Assis ==/);
  assert.match(txt, /“Olhos de ressaca”/);
  assert.match(txt, /página 82/);
  assert.match(C.exportar(registros, livros(), 'md'), /> Olhos de ressaca/);
});

test('quebra de linhas não perde texto', () => {
  const medir = t => t.length;
  assert.deepEqual(C.quebrar('um dois três', 6, medir), ['um', 'dois', 'três']);
  const l = C.quebrar('abcdefghij', 4, medir);
  assert.equal(l.join(''), 'abcdefghij');
  assert.ok(l.every(x => x.length <= 4));
});
