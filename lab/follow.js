/* Lines a take up with the narrator, so single sounds can be found inside a spoken sentence. No DOM: runs in the browser and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js')); else root.Follow = factory(root.DSP);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  const HOP = 0.02, BANDS = 24, KEEP = 12, SR = 16000;
  const mel = f => 2595 * Math.log10(1 + f / 700), hz = m => 700 * (10 ** (m / 2595) - 1);
  /* One row per 20 ms: the shape of the sound, with the speaker's own average taken out. */
  function features(x, sr) {
    const y = sr === SR ? x : D.resample(x, sr, SR), size = 512, rows = [], edge = Array.from({ length: BANDS + 2 }, (_, i) => hz(mel(120) + (mel(7200) - mel(120)) * i / (BANDS + 1)) / (SR / size));
    for (let s = 0; s + 400 <= y.length; s += SR * HOP) {
      const p = D.powerSpectrum(y, s, 400, size), e = [];
      for (let b = 0; b < BANDS; b++) { const [l, c, r] = edge.slice(b, b + 3); let v = 0; for (let k = Math.ceil(l); k < r && k < p.length; k++) v += p[k] * (k < c ? (k - l) / (c - l) : (r - k) / (r - c)); e.push(v); }
      rows.push(e);
    }
    const top = Math.max(...rows.flat(), 1e-12);
    const cep = rows.map(e => { const l = e.map(v => Math.log(v / top + 1e-5)); return Array.from({ length: KEEP }, (_, k) => l.reduce((a, v, b) => a + v * Math.cos(Math.PI * k * (b + 0.5) / BANDS), 0)); });
    const loud = rows.map(e => e.reduce((a, b) => a + b, 0)), hi = Math.max(...loud), on = loud.map((v, i) => (v > hi * 6e-4 ? i : -1)).filter(i => i >= 0);
    if (!on.length) return cep;
    for (let k = 0; k < KEEP; k++) { const v = on.map(i => cep[i][k]), m = v.reduce((a, b) => a + b, 0) / v.length, s = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1; for (const c of cep) c[k] = (c[k] - m) / s; }
    return cep;
  }
  /* Rows as text, one letter per number. */
  const pack = f => f.map(r => r.map(v => String.fromCharCode(33 + 1 + Math.round(D.clamp(v, -3.8, 3.8) * 11) + 42)).join('')).join('').replace(/["\\<]/g, c => ({ '"': '\u00a1', '\\': '\u00a2', '<': '\u00a3' })[c]);
  const unpack = t => { t = t.replace(/[\u00a1-\u00a3]/g, c => ({ '\u00a1': '"', '\u00a2': '\\', '\u00a3': '<' })[c]); const f = []; for (let i = 0; i < t.length; i += KEEP) f.push(Array.from({ length: KEEP }, (_, k) => (t.charCodeAt(i + k) - 76) / 11)); return f; };
  /* For each narrator row, the first and last row of the take that match it. The ends of the take are free, so silence costs little. */
  function align(ref, take) {
    if (!ref.length || !take.length) return { span: ref.map(() => [0, 0]), cost: Infinity };
    const n = ref.length, m = take.length, cost = new Float64Array(n * m), from = new Uint8Array(n * m);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      let d = 0; for (let k = 0; k < KEEP; k++) d += (ref[i][k] - take[j][k]) ** 2; d = Math.sqrt(d);
      const at = i * m + j, a = i && j ? cost[at - m - 1] + d : Infinity, b = i ? cost[at - m] + d * 1.2 : Infinity, c = j ? cost[at - 1] + d * 1.2 : Infinity;
      if (!i && !j) cost[at] = d; else if (a <= b && a <= c) { cost[at] = a; from[at] = 0; } else if (b <= c) { cost[at] = b; from[at] = 1; } else { cost[at] = c; from[at] = 2; }
    }
    const span = Array.from({ length: n }, () => [Infinity, -1]); let i = n - 1, j = m - 1;
    for (;;) { span[i][0] = Math.min(span[i][0], j); span[i][1] = Math.max(span[i][1], j); if (!i && !j) break; const f = from[i * m + j]; if (f === 0) { i--; j--; } else if (f === 1) i--; else j--; }
    return { span, cost: cost[n * m - 1] / (n + m) };
  }
  /* Rough share of a word each sound takes. */
  const weight = p => (/^(eɪ|aɪ|ɔɪ|aʊ|oʊ)$/.test(p) ? 2.4 : p === 'ə' ? 1 : /^[iɪɛæɑɔʊuʌɝ]$/.test(p) ? 2 : 1.2);
  function parts(say, start, length) { const all = say.reduce((a, p) => a + weight(p), 0); let c = 0; return say.map(p => { const a = c / all; c += weight(p); return { p, t: start + a * length, end: start + c / all * length }; }); }

  /* What tells each pair apart: the number to measure, then the last value that is clearly the first sound and the first that is clearly the second.
     Between them the page says it is unsure. Set by measuring computer voices saying the lines rightly and wrongly. */
  const RULES = {
    'i-ɪ': { cut: [335, 372], read: (fr, k) => { const v = fr.filter(f => f.voiced && f.F.length > 1), m = D.median(v.map(f => f.F[0])) / k; return v.length > 2 && m < 800 ? m : NaN; } },
    'θ-s': { cut: [15, 20], pad: 0.02, read: (fr, k, sr) => { const hz = sr / (fr[0].spec.length * 2), sum = (f, a, b) => { let s = 0; for (let i = Math.round(a / hz); i < Math.min(f.spec.length, b / hz); i++) s += f.spec[i]; return D.db(s); }; let hi = -999, out = NaN; for (const f of fr) { const h = sum(f, 4000, 11000); if (h > hi) { hi = h; out = h - sum(f, 100, 900); } } return out; } },
    'v-w': { cut: [1180, 960], pad: 0.02, read: (fr, k) => D.quantile(fr.filter(f => f.voiced && f.F.length > 1).map(f => f.F[1]), 0.15) / k }
  };
  const judge = (pair, v) => { const [a, b] = RULES[pair].cut; return !Number.isFinite(v) ? '' : a < b ? (v <= a ? 'a' : v >= b ? 'b' : '') : v >= a ? 'a' : v <= b ? 'b' : ''; };
  /* narrators and others: [{ shape, times }] for this line and for the rest of the story. Gives each checked word 'right', 'wrong' or 'unsure', or an error when the line was not followed. */
  function check(story, marked, narrators, others, x, sr, scale) {
    const an = D.analyze(x, sr, { ceiling: scale > 1.1 ? 5500 : 5000 });
    if (an.speech.length < 20 || an.top < -62) return { error: 'I could not hear you. Move closer to the microphone and try again.' };
    const take = features(x, sr), best = narrators.map(n => ({ n, ...align(unpack(n.shape), take) })).sort((a, b) => a.cost - b.cost)[0], pair = story.a + '-' + story.b, rule = RULES[pair], pad = rule.pad || 0;
    /* Off the script, no reading makes sense. */
    if (best.cost > 2.1 || others.some(o => o.some(n => align(unpack(n.shape), take).cost < best.cost - 0.1))) return { error: 'That did not sound like this line. Listen once more, then say the whole line.' };
    const row = t => best.span[D.clamp(Math.round(t / HOP), 0, best.span.length - 1)];
    const words = marked.map((w, i) => {
      if (!w.check) return null; const [t0, len] = best.n.times[i], q = parts(w.say, t0 / 1000, len / 1000).find(q => q.p === story.a || q.p === story.b);
      const from = row(q.t)[0] * HOP - pad, to = (row(q.end)[1] + 1) * HOP + pad, fr = an.frames.filter(f => f.t >= from && f.t <= to), want = q.p === story.a ? 'a' : 'b', value = fr.length ? rule.read(fr, scale, sr) : NaN, got = judge(pair, value);
      return { want, value, state: !got ? 'unsure' : got === want ? 'right' : 'wrong' };
    });
    return { words, cost: best.cost, an };
  }
  return { features, pack, unpack, align, parts, check, HOP };
});
