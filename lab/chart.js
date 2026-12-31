/* The IPA vowel chart, and the bend that carries measured resonances on to it. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js')); else root.Chart = factory(root.DSP);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  /* Across: 0 is front, 1 is back. Down: 0 close, 1 close-mid, 2 open-mid, 3 open. Read off the 2015 chart. */
  const SIDE = 0.045, AT = {}, DOTS = [];
  for (const [l, r, x, y] of [['i', 'y', 0, 0], ['ɨ', 'ʉ', 0.5, 0], ['ɯ', 'u', 1, 0], ['e', 'ø', 0.169, 1], ['ɘ', 'ɵ', 0.583, 1], ['ɤ', 'o', 1, 1],
    ['ɛ', 'œ', 0.337, 2], ['ɜ', 'ɞ', 0.667, 2], ['ʌ', 'ɔ', 1, 2], ['a', 'ɶ', 0.509, 3], ['ɑ', 'ɒ', 1, 3]]) { DOTS.push([x, y]); AT[l] = [x - SIDE, y]; AT[r] = [x + SIDE, y]; }
  Object.assign(AT, { 'ɪ': [0.183, 0.47], 'ʏ': [0.259, 0.47], 'ʊ': [0.829, 0.47], 'ə': [0.626, 1.48], 'æ': [0.36, 2.55], 'ɐ': [0.711, 2.5] });
  const LINES = [[[0, 0], [1, 0]], [[0.169, 1], [1, 1]], [[0.337, 2], [1, 2]], [[0.509, 3], [1, 3]], [[0, 0], [0.509, 3]], [[0.5, 0], [0.754, 3]], [[1, 0], [1, 3]]];
  /* The r-coloured vowel is the chart's ɜ with a hook. Nasal vowels sit with their plain partners. */
  const base = k => (k === 'ɝ' ? 'ɜ' : k.normalize('NFD')[0]), spot = k => AT[base(k)];
  /* Georgian writes a, e and o for vowels that sit between the chart's points: a central a, and mid e and o. */
  const HOME = { a: AT.a, e: AT.e, o: AT.o, u: AT.u, 'ɔ': AT['ɔ'], 'ʌ': AT['ʌ'] }, MOVED = { ka: { a: [0.754, 3], e: [0.254 - SIDE, 1.5], o: [1 + SIDE, 1.5] }, gb: { u: [0.7, 0], 'ɔ': [1 + SIDE, 1.3], 'ʌ': [0.8, 2.35] } }, use = code => { Object.assign(AT, HOME, MOVED[code]); };

  function solve(A, b) {
    const n = b.length, M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  /* A thin-plate bend: exact at every known vowel, smooth in between. */
  function warp(refs) {
    const P = refs.map(([, F]) => [D.bark(F[1]), D.bark(F[0])]), n = P.length, U = (a, b) => { const q = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2; return q ? q * Math.log(q) : 0; };
    const A = [...P.map((p, i) => [...P.map(q => U(p, q)), 1, ...p]), ...[0, 1, 2].map(j => [...P.map(p => (j ? p[j - 1] : 1)), 0, 0, 0])];
    const W = [0, 1].map(d => solve(A, [...refs.map(([, , to]) => to[d]), 0, 0, 0]));
    return F => { const p = [D.bark(F[1]), D.bark(F[0])]; return W.map(w => P.reduce((s, q, i) => s + w[i] * U(p, q), w[n] + w[n + 1] * p[0] + w[n + 2] * p[1])); };
  }
  return { AT, DOTS, LINES, spot, use, warp };
});
