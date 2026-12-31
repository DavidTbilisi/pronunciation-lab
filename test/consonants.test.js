/* Run all with: node --test */
const test = require('node:test'), assert = require('node:assert');
const { D, S, sr, pad, vowel, run } = require('./helpers.js');

const H = { s: { lo: 5200, hi: 9000 }, 'ʃ': { lo: 2400, hi: 4200 }, soft: { lo: 1200, hi: 10500 } };
const hiss = (k, voiced) => pad(D.synth({ sr, dur: 0.8, noise: { ...H[k], gain: voiced ? 0.35 : 1 }, from: voiced ? [300, 1500, 2500] : null, f0: 125 }));
test('S, SH and TH hisses are told apart, with and without voice', () => {
  for (const voice of [false, true]) for (const want of Object.keys(H)) for (const said of Object.keys(H)) {
    const r = run({ kind: 'hiss', hiss: want, voice }, hiss(said, voice));
    assert.equal(r.checks[0].ok >= 0.75, want === said, `want ${want}, said ${said}, voice ${voice}: ${r.detail}`);
    assert.ok(r.checks[1].ok >= 0.75, `voice ${voice} ${said}: ${r.detail}`);
  }
});
test('missing and unwanted voice are caught', () => {
  assert.equal(run({ kind: 'hiss', hiss: 's', voice: true }, hiss('s', false)).band, 'off');
  assert.equal(run({ kind: 'hiss', hiss: 's', voice: false }, hiss('s', true)).band, 'off');
});
const stop = ms => pad(D.synth({ sr, dur: 0.5, from: [700, 1200, 2500], f0: 120, voiceAt: ms / 1000, aspirate: 0.6, edge: 0.001 }));
test('voice onset time is accurate to 12 ms', () => {
  for (const ms of [10, 20, 45, 70, 90]) { const v = D.vot(stop(ms), sr); assert.ok(v && Math.abs(v.ms - ms) <= 12, `${v && v.ms} for ${ms}`); }
});
test('aspirated and plain stops are separated', () => {
  assert.equal(run({ kind: 'stop', voice: false, word: 'pie' }, stop(70)).band, 'good');
  assert.notEqual(run({ kind: 'stop', voice: false, word: 'pie' }, stop(12)).band, 'good');
  assert.equal(run({ kind: 'stop', voice: true, word: 'buy' }, stop(10)).band, 'good');
});
test('R and L are separated', () => {
  const r = vowel([350, 1200, 1650]), l = vowel([360, 1150, 2700]);
  assert.equal(run({ kind: 'rhotic' }, r).band, 'good'); assert.notEqual(run({ kind: 'rhotic' }, l).band, 'good');
  assert.equal(run({ kind: 'lateral' }, l).band, 'good'); assert.notEqual(run({ kind: 'lateral' }, r).band, 'good');
});
test('diphthongs must move', () => {
  for (const [k, [a, b]] of Object.entries(S.GLIDES)) {
    const g = run({ kind: 'glide', ipa: k }, pad(D.synth({ sr, from: a, to: b, dur: 0.9 }))); assert.equal(g.band, 'good', k + ' ' + g.detail);
    assert.notEqual(run({ kind: 'glide', ipa: k }, vowel(a)).band, 'good', k + ' held still');
  }
});
test('silence gives an error, not a score', () => { const r = run({ kind: 'vowel', ipa: 'i' }, pad(new Float32Array(sr), 0.0003)); assert.ok(r.error); assert.equal(r.score, undefined); });
test('a quiet H is heard, and a dropped H is caught', () => {
  const he = (ms, aspirate) => pad(D.synth({ sr, from: [300, 2200, 3000], f0: 120, dur: 0.7, voiceAt: ms / 1000, aspirate, edge: 0.004 }), 0.0002), h = { kind: 'breath', word: 'he' };
  for (const quiet of [2, 5]) assert.equal(run(h, he(80, quiet)).band, 'good', 'breath ' + quiet);
  assert.equal(run(h, he(0, 0)).band, 'off');
});
