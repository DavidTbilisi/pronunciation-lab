/* The Georgian symbols follow https://en.wikipedia.org/wiki/Help:IPA/Georgian. One choice differs: ყ is written qʼ, which that page also gives as the usual form of χʼ. */
const test = require('node:test'), assert = require('node:assert'), { SOUNDS, CONTRASTS, L1, COMMON, LINES } = require('../lab/ka.js');
const KEY = Object.fromEntries('ა a ბ b გ g დ d ე e ვ v ზ z თ tʰ ი i კ kʼ ლ l მ m ნ n ო o პ pʼ ჟ ʒ რ r ს s ტ tʼ უ u ფ pʰ ქ kʰ ღ ʁ ყ qʼ შ ʃ ჩ tʃʰ ც tsʰ ძ dz წ tsʼ ჭ tʃʼ ხ χ ჯ dʒ ჰ h'.split(' ').reduce((r, v, i, a) => (i % 2 ? r : [...r, [v, a[i + 1]]]), []));
test('all 33 letters use the symbols of the key', () => assert.deepEqual(Object.fromEntries(SOUNDS.map(s => [s.sym, s.ipa])), KEY));
test('no list still points to an old symbol', () => { const all = new Set(Object.values(KEY)); for (const k of [...CONTRASTS.flatMap(c => [c.a, c.b]), ...Object.values(L1).flat(), ...COMMON, ...LINES.flatMap(l => l.focus)]) assert.ok(all.has(k), k); });
