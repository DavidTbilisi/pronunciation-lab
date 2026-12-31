const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const REAL = require('../lab/real.js'), LANGS = require('../lab/langs.js'), VOICE = require('../lab/voice.js'), dir = path.join(__dirname, '../lab/audio/real');
for (const g of ['en', 'fr', 'ka', 'sounds']) test(g + ': every real recording has a clip, a speaker, a free licence and a source', () => {
  assert.ok(Object.keys(REAL[g]).length > 20);
  for (const [k, r] of Object.entries(REAL[g])) {
    assert.ok(fs.statSync(path.join(dir, g, k + '.mp3')).size > 1000, k);
    assert.ok(r.who && r.title, k); assert.match(r.lic, /^(CC0|CC BY(-SA)? \d|Public domain)/i, k);
    if (/^CC BY/.test(r.lic)) assert.match(r.licUrl, /^https?:\/\/creativecommons\.org\//, k);
  }
  assert.deepEqual(fs.readdirSync(path.join(dir, g)).filter(f => !REAL[g][f.replace('.mp3', '')]), [], 'clips without a credit');
});
for (const c of VOICE.codes) test(c + ': every real recording belongs to a word in the lab', () => { const plan = VOICE.forLang(c).plan; assert.deepEqual(Object.keys(REAL[c] || {}).filter(k => !plan[k]), []); });
test('single sounds belong to the lab', () => { const all = new Set(Object.values(LANGS).flatMap(l => l.SOUNDS.map(s => s.rec || s.ipa))); for (const r of Object.values(REAL.sounds)) assert.ok(all.has(r.ipa), r.ipa); });
