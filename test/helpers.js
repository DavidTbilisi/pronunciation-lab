/* Shared signal helpers. Signals are synthesized, so the right answer is known. */
const D = require('../lab/dsp.js'), S = require('../lab/score.js');
const sr = 48000;
const pad = (x, noise = 0.0004) => { const p = Math.round(sr * 0.3), y = new Float32Array(x.length + 2 * p); y.set(x, p); for (let i = 0; i < y.length; i++) y[i] += (Math.random() * 2 - 1) * noise; return y; };
const vowel = (F, scale = 1, f0 = 120) => pad(D.synth({ sr, from: F.map(f => f * scale), f0, scale, dur: 0.9 }));
const run = (s, x, scale = 1) => S.score(s, x, sr, scale);

module.exports = { D, S, sr, pad, vowel, run };
