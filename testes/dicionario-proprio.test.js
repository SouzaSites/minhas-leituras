const test = require('node:test'), assert = require('node:assert');
globalThis.DicionarioProprio = require('../dicionario-proprio.js');
const Vocab = require('../vocab.js');
const vazio = async () => ({ ok: true, json: async () => ({ query: { pages: [] } }) });

test('palavra do dicionário do app responde sem pedir nada à internet', async () => {
  const r = await Vocab.consultar('Efêmero.', async () => { throw new Error('não devia pedir'); });
  assert.equal(r.estado, 'ok');
  assert.match(r.sentidos[0].definicao, /dura pouco/);
  assert.equal(r.fonte.url, undefined);
});
test('plural cai no verbete do app, avisando', async () => {
  const r = await Vocab.consultar('agruras', async u => u.includes('dicionario-aberto') ? { ok: true, json: async () => [] } : vazio());
  assert.deepEqual([r.estado, r.palavra, r.de], ['ok', 'agrura', 'agruras']);
});
test('toda palavra do app tem definição e exemplo', () => {
  const fonte = require('node:fs').readFileSync(require.resolve('../dicionario-proprio.js'), 'utf8');
  const palavras = fonte.split('TEXTO = `')[1].split('`;')[0].trim().split(/\r?\n/).map(l => l.split('|')[0]);
  assert.equal(palavras.length, DicionarioProprio.quantas());
  for (const p of palavras) { const s = DicionarioProprio.achar(p); assert.ok(s.classe && s.definicao && s.exemplo, p); }
});
