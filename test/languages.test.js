/* French and Georgian scoring, checked with synthetic signals whose true values are known. */
const test = require('node:test'), assert = require('node:assert');
const { D, S, sr, pad } = require('./helpers.js'), L = require('../lab/langs.js');
const get = (c, ipa) => L[c].SOUNDS.find(s => s.ipa === ipa);
const run = (c, ipa, x, scale = 1) => { S.use(c); try { return S.score(get(c, ipa), x, sr, scale); } finally { S.use('en'); } };
const hold = (F, o = {}) => pad(D.synth({ sr, dur: 0.9, from: F, f0: 120, ...o }));

for (const [c, set] of [['fr', 'VOWELS'], ['fr', 'NASAL'], ['ka', 'VOWELS'], ['gb', 'VOWELS']]) test(`${c} ${set}: each target vowel is recognised, and no other vowel passes for it`, () => {
  S.use(c); const T = { ...S[set] }; S.use('en');
  for (const [said, F] of Object.entries(T)) { const x = hold(F); for (const want of Object.keys(T)) { const r = run(c, want, x); assert.equal(r.checks[0].ok >= 0.75, want === said, `want ${want}, said ${said}: ${r.detail}`); } }
});
test('nasal "on" from a high voice is not graded', () => assert.match(run('fr', 'ɔ̃', hold([500, 1000, 2900], { f0: 210 }), 1.17).error, /too high/));

/* A puff of 1.8 leaves breath about as loud as in the real Georgian clips. */
const vowelAt = (ms, puff) => D.synth({ sr, dur: 0.5, from: [700, 1200, 2500], f0: 120, voiceAt: ms / 1000, aspirate: puff, edge: 0.001 });
/* A pop: a 6 ms click, then silence, then the vowel. */
const pop = ms => { const v = D.synth({ sr, dur: 0.4, from: [700, 1200, 2500], f0: 120, edge: 0.001 }), x = new Float32Array(Math.round(sr * ms / 1000) + v.length), n = D.synth({ sr, dur: 0.006, noise: { lo: 1500, hi: 6000 }, edge: 0.001 }); x.set(n.map(q => q * 0.8)); x.set(v, Math.round(sr * ms / 1000)); return pad(x); };
/* A hum behind closed lips, 18 dB under the vowel, then the vowel. */
const hummed = ms => { const v = vowelAt(0, 0), h = Math.round(sr * ms / 1000), x = new Float32Array(h + v.length); let top = 0; for (const q of v) top = Math.max(top, Math.abs(q)); for (let i = 0; i < h; i++) x[i] = top * 0.09 * Math.sin(2 * Math.PI * 120 * i / sr); x.set(v, h); return pad(x); };
test('French: no puff on P, T, K, and a hum before B, D, G', () => {
  assert.equal(run('fr', 'p', pad(vowelAt(20, 0.6))).band, 'good'); assert.notEqual(run('fr', 'p', pad(vowelAt(80, 0.6))).band, 'good');
  assert.equal(run('fr', 'b', hummed(70)).band, 'good'); assert.notEqual(run('fr', 'b', pad(vowelAt(20, 0.6))).band, 'good');
});
test('Georgian: a pop, a puff and a voiced stop are told apart', () => {
  const said = { 'pʼ': pop(50), 'pʰ': pad(vowelAt(75, 1.8)), b: pad(vowelAt(12, 0.6)) };
  for (const want of Object.keys(said)) for (const k of Object.keys(said)) { const r = run('ka', want, said[k]); assert.equal(r.band === 'good', want === k, `want ${want}, said ${k}: ${JSON.stringify(r.checks)}`); }
});
const noise = (lo, hi, voiced) => pad(D.synth({ sr, dur: 0.8, noise: { lo, hi, gain: voiced ? 0.35 : 1 }, from: voiced ? [300, 1500, 2500] : null, f0: 120 }));
test('Georgian: a noisy room gives no verdict on a pop', () => assert.match(run('ka', 'pʼ', pop(50).map(q => q + (Math.random() - 0.5) * 0.12)).error || '', /noisy|clear start/));
test('Georgian: the back scrape is told from SH and S', () => {
  assert.equal(run('ka', 'χ', noise(900, 2600)).band, 'good'); assert.equal(run('ka', 'ʁ', noise(900, 2600, true)).band, 'good');
  assert.notEqual(run('ka', 'χ', noise(5200, 9000)).band, 'good'); assert.equal(run('ka', 'ʁ', noise(900, 2600)).band, 'off');
});
test('Georgian: a rolled R flaps, a held vowel does not', () => {
  const v = D.synth({ sr, dur: 0.9, from: [480, 1350, 2500], f0: 120 }), rolled = v.map((q, i) => q * (1 - 0.8 * Math.max(0, Math.sin(2 * Math.PI * 24 * i / sr)) ** 2));
  assert.equal(run('ka', 'r', pad(rolled)).band, 'good'); assert.notEqual(run('ka', 'r', pad(v)).band, 'good');
});
test('French: an English R is caught', () => { assert.equal(run('fr', 'ʁ', hold([450, 1200, 2450])).band, 'good'); assert.notEqual(run('fr', 'ʁ', hold([330, 1060, 1600])).band, 'good'); });
