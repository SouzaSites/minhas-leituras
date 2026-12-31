const test = require('node:test'), assert = require('node:assert');
globalThis.DicionarioProprio = require('../dicionario-proprio.js');
const Vocab = require('../vocab.js');

test('palavra do dicionário do app responde sem pedir nada à internet', async () => {
  const r = await Vocab.consultar('Efêmero.');
  assert.equal(r.estado, 'ok');
  assert.match(r.sentidos[0].definicao, /dura pouco/);
  assert.equal(r.fonte.url, undefined);
});
test('plural, feminino e verbo conjugado caem no verbete, avisando', async () => {
  for (const [dito, verbete] of [['agruras', 'agrura'], ['taciturna', 'taciturno'], ['perscrutou', 'perscrutar'], ['insurgiu', 'insurgir-se']]) {
    const r = await Vocab.consultar(dito);
    assert.deepEqual([r.estado, r.palavra, r.de], ['ok', verbete, dito]);
  }
});
test('fora do dicionário não se pede nada a lugar nenhum', async () => {
  globalThis.fetch = async () => { throw new Error('não devia pedir'); };
  assert.equal((await Vocab.consultar('xyzzy')).estado, 'nao');
});
test('toda palavra do app tem definição e exemplo', () => {
  const fonte = require('node:fs').readFileSync(require.resolve('../dicionario-proprio.js'), 'utf8');
  const palavras = fonte.split('TEXTO = `')[1].split('`;')[0].trim().split(/\r?\n/).map(l => l.split('|')[0]);
  assert.equal(palavras.length, DicionarioProprio.quantas());
  for (const p of palavras) { const s = DicionarioProprio.achar(p); assert.ok(s.classe && s.definicao && s.exemplo, p); }
});
