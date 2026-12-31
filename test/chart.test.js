const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { S } = require('./helpers.js'), C = require('../lab/chart.js');
const sets = { en: () => S.VOWELS, fr: () => S.VOWELS, 'fr nasal': () => ({ ...S.NASAL, i: S.VOWELS.i, u: S.VOWELS.u }), ka: () => S.VOWELS, gb: () => S.VOWELS };
for (const [name, get] of Object.entries(sets)) test(`${name}: the voice dot fits the IPA chart`, () => {
  S.use(name.slice(0, 2)); C.use(name.slice(0, 2)); const refs = Object.entries(get()).map(([k, F]) => [k, F, C.spot(k)]), at = C.warp(refs);
  for (const [k, F, to] of refs) { const p = at(F); assert.ok(Math.hypot(p[0] - to[0], p[1] - to[1]) < 1e-6, k); }
  /* No folds: a small move of the tongue never flips direction on the chart. */
  let clear = 0, right = 0;
  for (let a = 300; a <= 760; a += 15) for (let b = 850; b <= 2300; b += 25) {
    const byEar = refs.map(r => [S.dist([a, b], r[1]), r[0]]).sort((x, y) => x[0] - y[0]); if (byEar[0][0] > 1.1) continue;
    const p = at([a, b]), q = at([a, b - 5]), r = at([a + 3, b]);
    assert.ok((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0, `folds at ${a}/${b}`);
    if (byEar[1][0] - byEar[0][0] < 0.5) continue; /* a borderline sound */
    clear++; if (refs.map(r => [Math.hypot((p[0] - r[2][0]) * 430, (p[1] - r[2][1]) * 80), r[0]]).sort((x, y) => x[0] - y[0])[0][1] === byEar[0][1]) right++;
  }
  assert.ok(right / clear > 0.85, `the dot sits by the vowel that scoring hears: ${(right / clear).toFixed(2)}`);
});
test('every taught vowel has a place on the chart', () => { for (const l of ['en', 'gb', 'fr', 'ka']) { S.use(l); C.use(l); for (const k of Object.keys({ ...S.VOWELS, ...S.NASAL })) assert.ok(C.spot(k), k); } });
test('the chart is a true map of the tongue: its highest point follows the symbols', () => {
  const g = {}; g.self = g; vm.createContext(g); vm.runInContext(fs.readFileSync(path.join(__dirname, '../lab/tract.js'), 'utf8'), g);
  const { POSES, peak, fromChart } = g.Tract; C.use('en');
  /* The vowels of "cup" and "bird" are left out: the chart shows them further back and lower than they are said today. */
  for (const k of ['i', 'y', 'ɪ', 'e', 'ø', 'ɛ', 'œ', 'æ', 'a', 'ɑ', 'ɔ', 'o', 'ʊ', 'u']) { const a = peak(POSES[k]), b = peak(fromChart(C.AT[k])); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 24, `${k} ${a.map(Math.round)} vs ${b.map(Math.round)}`); }
  C.use('ka'); for (const [k, own] of [['a', 'ä'], ['e', 'e̞'], ['o', 'o̞']]) { const a = peak(POSES[own]), b = peak(fromChart(C.AT[k])); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 24, own); }
});
