const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const V = require('../lab/voice.js'), root = path.join(__dirname, '..');
for (const code of V.codes) test(code + ': every word and sentence has a real clip in every planned voice', () => { const L = V.forLang(code);
  const bad = Object.values(L.plan).flatMap(p => p.voices.map(v => L.path(p.text, v))).filter(f => { try { return fs.statSync(path.join(root, f)).size < 1000; } catch (e) { return true; } });
  assert.deepEqual(bad, []);
});
