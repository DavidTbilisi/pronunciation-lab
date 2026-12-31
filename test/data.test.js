const test = require('node:test'), assert = require('node:assert');
const LANGS = require('../lab/langs.js'), S = require('../lab/score.js'), V = require('../lab/voice.js');
global.self = global; require('../lab/tract.js');
const COUNT = { en: 39, gb: 42, fr: 33, ka: 33 };
for (const [code, L] of Object.entries(LANGS)) {
  const ids = new Set(L.SOUNDS.map(s => s.ipa));
  test(`${code}: ${COUNT[code]} unique sounds, each complete, with a posture and a target`, () => {
    S.use(code); assert.equal(L.SOUNDS.length, COUNT[code]); assert.equal(ids.size, COUNT[code]);
    for (const s of L.SOUNDS) {
      assert.equal(s.steps.length, 3, s.ipa); assert.equal(s.words.length, 5, s.ipa); assert.ok(Tract.POSES[s.pose || s.ipa], 'pose ' + s.ipa);
      for (const k of ['pose2', 'after']) if (s[k]) assert.ok(Tract.POSES[s[k]], s.ipa + ' ' + s[k]);
      const set = { vowel: S.VOWELS, glide: S.GLIDES, nasalvowel: S.NASAL }[s.kind]; if (set) assert.ok(set[s.ipa], s.ipa);
      if (!['en', 'gb'].includes(code)) assert.ok(s.gloss, s.ipa);
    }
    for (const [k] of L.tune) assert.ok(S.VOWELS[k], k); S.use('en');
  });
  test(`${code}: every reference points at a real sound`, () => {
    for (const c of L.CONTRASTS) { assert.ok(ids.has(c.a) && ids.has(c.b), c.id); assert.ok(c.pairs.length >= 4, c.id); for (const p of c.pairs) { assert.equal(p.length, 2); assert.notEqual(p[0], p[1]); } }
    for (const [k, l] of Object.entries({ ...L.L1, COMMON: L.COMMON })) for (const i of l) assert.ok(ids.has(i), k + ' ' + i);
    for (const l of L.LINES) for (const i of l.focus) assert.ok(ids.has(i), i);
  });
  test(`${code}: no two words share a clip name`, () => {
    const t = new Set([...L.CONTRASTS.flatMap(c => c.pairs.flat()), ...L.SOUNDS.flatMap(s => [s.word, ...s.words]), ...L.LINES.map(l => l.text)].map(w => w.toLowerCase()));
    assert.equal(new Set([...t].map(V.slug)).size, t.size);
  });
}
