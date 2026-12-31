/* Which voices read which words, and where each clip lives. Shared by the page, the generator and the tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./langs.js')); else root.VOICE = factory(root.LANGS);
})(typeof self !== 'undefined' ? self : this, function (LANGS) {
  'use strict';
  /* Plain file names: every accent and Georgian letter gets its own spelling, so no two words share a clip. */
  const MAP = {}; 'à a2 â a3 ç c2 é e2 è e3 ê e4 ë e5 î i2 ï i3 ô o2 û u2 ù u3 œ oe2 ა a ბ b გ g დ d ე e ვ v ზ z თ t ი i კ k1 ლ l მ m ნ n ო o პ p1 ჟ zh რ r ს s ტ t1 უ u ფ p ქ k ღ gh ყ q1 შ sh ჩ ch ც c ძ dz წ c1 ჭ ch1 ხ x ჯ j ჰ h'.split(' ').forEach((v, i, a) => { if (i % 2 === 0) MAP[v] = a[i + 1]; });
  const slug = t => t.toLowerCase().replace(/[^\x00-\x7f]/g, c => MAP[c] || '-').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function forLang(code) {
    const L = LANGS[code], EXTRA = L.studio ? [L.studio] : [], ALL = [...L.voices, ...EXTRA], TWO = [...L.voices.slice(0, 2), ...EXTRA], plan = {};
    const skip = new Set(L.skip);
    const add = (text, all) => { const voices = skip.has(text) ? all.filter(v => v !== L.studio) : all, k = slug(text), p = plan[k]; if (!p || p.voices.length < voices.length) plan[k] = { text: p ? p.text : text, voices }; };
    for (const c of L.CONTRASTS) for (const p of c.pairs) for (const w of p) add(w, ALL);
    for (const s of L.SOUNDS) { add(s.word, ALL); for (const w of s.words) add(w, TWO); }
    for (const l of L.LINES) add(l.text, TWO);
    /* Stories: two narrators read the lines, and one voice is enough for a tapped word. */
    if (L.STORIES) for (const s of L.STORIES.LIST) for (const t of s.lines) { add(t, TWO); for (const w of L.STORIES.words(t)) add(w.key, TWO.slice(0, 1)); }
    return { ALL, studio: L.studio, plan, slug, locale: L.locale, voicesFor: t => (plan[slug(t)] || { voices: [] }).voices, path: (t, v) => `lab/audio/${v.toLowerCase()}/${slug(t)}.mp3` };
  }
  return { forLang, slug, codes: Object.keys(LANGS) };
});
