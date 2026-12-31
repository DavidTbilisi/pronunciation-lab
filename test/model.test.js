/* The 3D head: the stored model is whole, and every posture that moves it is complete. */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const w = {}; new Function('self', read('lab/mouth-model.js'))(w); new Function('self', read('lab/tract.js'))(w);
const M = w.MouthModel, buf = s => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const pts = d => Array.from(new Int16Array(buf(d.p)), (v, i) => v / M.pos + M.off[i % 3]);

test('every part has matching points, triangles and moves', () => {
  assert.deepStrictEqual(Object.keys(M.parts).sort(), ['eyes', 'gum', 'leaf', 'lower', 'skin', 'upper', 'walls']);
  for (const [k, d] of Object.entries(M.parts)) {
    assert.strictEqual(pts(d).length, d.n * 3, k); assert.strictEqual(buf(d.a).byteLength, d.n * 2, k);
    assert.ok(new Uint16Array(buf(d.i)).every(i => i < d.n), k);
    for (const [at, by] of Object.values(d.m)) { const a = new Uint16Array(buf(at)); assert.ok(a.every(i => i < d.n)); assert.strictEqual(buf(by).byteLength, a.length * 6); }
  }
});
test('only the far half is stored', () => { for (const [k, d] of Object.entries(M.parts)) assert.ok(pts(d).every((v, i) => i % 3 !== 1 || v < 1e-3), k); });
test('the upper teeth stay still and the lower teeth drop with the jaw', () => {
  assert.deepStrictEqual(M.parts.upper.m, {}); const by = new Int16Array(buf(M.parts.lower.m.open[1])); let s = 0; for (let i = 2; i < by.length; i += 3) s += by[i]; assert.ok(s < 0);
});
test('every posture is complete and within range', () => {
  const all = Object.entries(w.Tract.POSES); assert.ok(all.length > 40);
  for (const [k, p] of all) { assert.strictEqual(p.t.length, 6, k); for (const q of ['jaw', 'round', 'close', 'dental', 'velum']) assert.ok(p[q] >= 0 && p[q] <= 1, k + ' ' + q); }
});
