/* Run all with: node --test */
const test = require('node:test'), assert = require('node:assert');
const { D, S, sr, pad, vowel, run } = require('./helpers.js');

for (const [name, scale, f0] of [['low voice', 1, 115], ['high voice', 1.16, 205]])
  for (const [k, F] of Object.entries(S.VOWELS))
    test(`${name}: /${k}/ is recognised as itself`, () => {
      const r = run({ kind: 'vowel', ipa: k }, vowel(F, scale, f0), scale);
      assert.equal(r.error, undefined);
      assert.equal(r.heard, k, r.detail);
      assert.equal(r.band, 'good', r.detail);
    });
test('formants are close to the truth for a low voice', () => {
  for (const [k, F] of Object.entries(S.VOWELS)) {
    const s = D.steady(D.analyze(vowel(F), sr));
    assert.ok(Math.abs(s.F1 / F[0] - 1) < 0.16 && Math.abs(s.F2 / F[1] - 1) < 0.08, `${k} F1 ${s.F1}/${F[0]} F2 ${s.F2}/${F[1]}`);
  }
});
test('the wrong vowel is not accepted', () => {
  for (const [want, said] of [['i', 'ɪ'], ['ɪ', 'i'], ['æ', 'ɛ'], ['ʊ', 'u'], ['ʌ', 'ɑ'], ['ɝ', 'ʌ']]) {
    const r = run({ kind: 'vowel', ipa: want }, vowel(S.VOWELS[said]));
    assert.notEqual(r.band, 'good', `${said} passed as ${want}`); assert.equal(r.heard, said);
  }
});
test('calibration recovers voice size', () => {
  for (const scale of [1, 1.17, 1.3]) {
    const got = S.calibrate(['i', 'ɑ', 'u'].map(k => { const s = D.steady(D.analyze(vowel(S.VOWELS[k], scale, 110 * scale * scale), sr, { ceiling: scale > 1.1 ? 5500 : 5000 })); return { k, F1: s.F1, F2: s.F2 }; }));
    assert.ok(Math.abs(got / scale - 1) < 0.07, `${got} for ${scale}`);
  }
});
test('pitch is accurate and does not jump octaves', () => {
  for (const f0 of [90, 130, 200, 300]) { const s = D.steady(D.analyze(vowel(S.VOWELS['ʌ'], 1, f0), sr)); assert.ok(Math.abs(s.f0 / (f0 * 0.99) - 1) < 0.05, `${s.f0} for ${f0}`); }
});
