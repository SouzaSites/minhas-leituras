const test = require('node:test'), assert = require('node:assert');
const R = require('../contexto-regras.js');
const leitor = x => ({ capitulo: null, lido: false, paginaFisica: 0, paginaPdf: 0, fisica: '', arquivo: '', ...x });

test('o mesmo livro é reconhecido em estantes diferentes', () => {
  assert.equal(R.obraDe('Duna (Crônicas de Duna, #1)'), R.obraDe('DUNA: livro um'));
  assert.equal(R.autorDe('Frank Herbert'), R.autorDe('frank  herbert'));
  assert.ok(R.mesmoAutor('', 'herbert'));
  assert.ok(!R.mesmoAutor('asimov', 'herbert'));
});

test('o capítulo mínimo esconde o que está adiante', () => {
  const p = { id: '1', autor: 'x', cap_min: 5 };
  assert.equal(R.estado(p, leitor({ capitulo: 4 })), 'adiante');
  assert.equal(R.estado(p, leitor({ capitulo: 5 })), 'livre');
  assert.equal(R.estado(p, leitor()), 'incerto');
  assert.equal(R.estado(p, leitor({ lido: true })), 'livre');
  assert.equal(R.estado(p, leitor(), { eu: 'x' }), 'meu');
});

test('a mesma página de outra edição não libera nada', () => {
  const p = { id: '1', autor: 'x', pagina: 120, edicao: 'isbn:111' };
  assert.equal(R.estado(p, leitor({ fisica: 'isbn:222', paginaFisica: 300 })), 'incerto');
  assert.equal(R.estado(p, leitor({ fisica: 'isbn:111', paginaFisica: 300 })), 'livre');
  assert.equal(R.estado(p, leitor({ fisica: 'isbn:111', paginaFisica: 50 })), 'adiante');
  assert.match(R.onde(p, leitor({ fisica: 'isbn:222' })), /outra edição/);
  assert.equal(R.edicoes({ titulo: 'X' }).fisica, '');
});

test('não aceita trecho longo do livro', () => {
  assert.equal(R.recusa('Ele fugiu porque descobriu o segredo.'), '');
  assert.equal(R.recusa(`O trecho diz "${'a '.repeat(150)}"`), R.COPIA);
  assert.match(R.recusa('a'.repeat(1300)), /1\.200/);
  assert.ok(R.recusa('oi', true));
});
