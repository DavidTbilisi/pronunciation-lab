/* Every state of the voice box must give paths a browser can read, all the way to fully shut. */
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
test('the voice box draws clean shapes while opening, buzzing and shutting', () => {
  const node = () => { const n = { dataset: {}, style: {}, at: {}, setAttribute(k, v) { n.at[k] = String(v); }, append() {}, querySelector: () => node() }; return n; };
  const all = [], host = () => { const n = node(), kids = {}; n.querySelectorAll = () => [...new Set([...n.innerHTML.matchAll(/data-k="([^"]+)"/g)].map(m => m[1]))].map(k => { const c = kids[k] = node(); c.dataset.k = k; all.push(c); return c; }); return n; };
  const g = { document: { createElementNS: () => { const n = node(); all.push(n); return n; } } }; g.self = g; vm.createContext(g); vm.runInContext(fs.readFileSync(path.join(__dirname, '../lab/larynx.js'), 'utf8'), g);
  const small = host(), draw = g.Larynx(small, host()); let t = 0;
  for (const [o, name] of [[{ air: 'oral' }, 'open'], [{ voice: true, air: 'oral' }, 'on'], [{ glottis: 'shut', air: 'block' }, 'shut'], [{}, 'open']]) for (let i = 0; i < 200; i++) {
    draw(o, t++, true); assert.equal(small.dataset.state, name);
    for (const n of all) for (const [k, v] of Object.entries(n.at)) assert.ok(k === 'd' ? /^[MLCQZ\d\s,.e-]+$/.test(v) : k === 'fill' || Number.isFinite(+v), `${name}: ${k}=${v}`);
  }
});
