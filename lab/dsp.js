/* Speech analysis and synthesis. No dependencies, no DOM: runs in the browser and in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DSP = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TAU = Math.PI * 2;
  const db = p => 10 * Math.log10(p + 1e-12);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const bark = f => 26.81 * f / (1960 + f) - 0.53;

  function median(a) {
    const s = a.filter(Number.isFinite).sort((x, y) => x - y);
    if (!s.length) return NaN;
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }
  function quantile(a, q) {
    const s = a.filter(Number.isFinite).sort((x, y) => x - y);
    return s.length ? s[Math.round((s.length - 1) * q)] : NaN;
  }

  /* Second-order filter (RBJ cookbook). */
  function biquad(x, sr, type, fc, q = 0.7071) {
    const w = TAU * Math.min(fc, sr * 0.49) / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    const k = type === 'low' ? (1 - c) / 2 : (1 + c) / 2;
    const b0 = k / a0, b1 = (type === 'low' ? 1 - c : -(1 + c)) / a0, b2 = b0;
    const a1 = -2 * c / a0, a2 = (1 - al) / a0;
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }

  /* Windowed-sinc resampler, used to go down to about 10 kHz for formants. */
  function resample(x, from, to) {
    const ratio = from / to, n = Math.floor(x.length / ratio), y = new Float32Array(n);
    const fc = Math.min(1, to / from) * 0.94, half = Math.ceil(12 / fc);
    for (let i = 0; i < n; i++) {
      const c = i * ratio, a = Math.max(0, Math.ceil(c - half)), b = Math.min(x.length - 1, Math.floor(c + half));
      let s = 0;
      for (let j = a; j <= b; j++) {
        const d = j - c, p = Math.PI * d * fc;
        s += x[j] * (d === 0 ? fc : fc * Math.sin(p) / p) * (0.5 + 0.5 * Math.cos(Math.PI * d / half));
      }
      y[i] = s;
    }
    return y;
  }

  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, wr = Math.cos(TAU / len), wi = -Math.sin(TAU / len);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = i; k < i + h; k++) {
          const r = re[k + h] * cr - im[k + h] * ci, m = re[k + h] * ci + im[k + h] * cr;
          re[k + h] = re[k] - r; im[k + h] = im[k] - m; re[k] += r; im[k] += m;
          const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
        }
      }
    }
  }
  function powerSpectrum(x, start, len, size) {
    const re = new Float64Array(size), im = new Float64Array(size);
    for (let i = 0; i < len; i++) re[i] = (x[start + i] || 0) * (0.5 - 0.5 * Math.cos(TAU * i / (len - 1)));
    fft(re, im);
    const p = new Float64Array(size / 2);
    for (let i = 0; i < p.length; i++) p[i] = (re[i] * re[i] + im[i] * im[i]) / (len * len);
    return p;
  }

  /* Pitch by normalised autocorrelation. Expects a signal already low-passed near 900 Hz. */
  function pitch(x, sr, start, len) {
    const lo = Math.floor(sr / 420), hi = Math.min(Math.ceil(sr / 65), len >> 1);
    const n = len - hi, r = new Float64Array(hi + 2);
    let best = 0;
    for (let lag = lo - 1; lag <= hi; lag++) {
      let xy = 0, xx = 0, yy = 0;
      for (let i = start; i < start + n; i++) { const a = x[i], b = x[i + lag]; xy += a * b; xx += a * a; yy += b * b; }
      r[lag] = xy / Math.sqrt(xx * yy + 1e-18);
      if (lag >= lo && r[lag] > best) best = r[lag];
    }
    if (best < 0.3) return { f0: 0, clarity: best };
    /* The first strong peak wins, which avoids dropping an octave. */
    for (let lag = lo; lag < hi; lag++) {
      if (r[lag] >= best * 0.9 && r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1]) {
        const a = r[lag - 1], b = r[lag], c = r[lag + 1], d = a - 2 * b + c;
        return { f0: sr / (lag + (d ? 0.5 * (a - c) / d : 0)), clarity: b };
      }
    }
    return { f0: 0, clarity: best };
  }

  function roots(a) {
    const n = a.length - 1, re = [], im = [];
    for (let i = 0; i < n; i++) { re[i] = 0.9 * Math.cos(TAU * i / n + 0.4); im[i] = 0.9 * Math.sin(TAU * i / n + 0.4); }
    for (let it = 0; it < 80; it++) {
      let move = 0;
      for (let i = 0; i < n; i++) {
        let pr = 1, pi = 0, qr = 1, qi = 0;
        for (let k = 1; k <= n; k++) { const t = pr * re[i] - pi * im[i] + a[k]; pi = pr * im[i] + pi * re[i]; pr = t; }
        for (let j = 0; j < n; j++) if (j !== i) {
          const dr = re[i] - re[j], di = im[i] - im[j], t = qr * dr - qi * di; qi = qr * di + qi * dr; qr = t;
        }
        const m = qr * qr + qi * qi + 1e-300, dr = (pr * qr + pi * qi) / m, di = (pi * qr - pr * qi) / m;
        re[i] -= dr; im[i] -= di; move += Math.abs(dr) + Math.abs(di);
      }
      if (move < 1e-9) break;
    }
    return re.map((r, i) => [r, im[i]]);
  }

  /* Vocal-tract resonances: linear prediction, then the poles of the filter. */
  function formants(x, sr, start, len, order = 10) {
    const w = new Float64Array(len), pre = Math.exp(-TAU * 50 / sr);
    let e = 0;
    for (let i = 0; i < len; i++) {
      const v = (x[start + i] || 0) - pre * (x[start + i - 1] || 0);
      w[i] = v * (0.54 - 0.46 * Math.cos(TAU * i / (len - 1))); e += w[i] * w[i];
    }
    if (e < 1e-10) return [];
    const r = [];
    for (let k = 0; k <= order; k++) { let s = 0; for (let i = k; i < len; i++) s += w[i] * w[i - k]; r[k] = s; }
    r[0] *= 1 + 1e-7;
    let a = [1], err = r[0];
    for (let i = 1; i <= order; i++) {
      let acc = r[i];
      for (let j = 1; j < i; j++) acc += a[j] * r[i - j];
      const k = -acc / err, b = a.slice(); b[i] = k;
      for (let j = 1; j < i; j++) b[j] = a[j] + k * a[i - j];
      a = b; err *= 1 - k * k;
      if (err <= 0) return [];
    }
    return roots(a).filter(z => z[1] > 0)
      .map(z => ({ f: Math.atan2(z[1], z[0]) * sr / TAU, b: -Math.log(Math.hypot(z[0], z[1])) * sr / Math.PI }))
      .filter(p => p.f > 180 && p.f < sr / 2 - 150 && p.b < 550)
      .sort((p, q) => p.f - q.f);
  }

  /* Centre, peak and spread of noise energy above 1 kHz. */
  function noiseShape(p, sr, floor) {
    const hz = sr / (p.length * 2), a = Math.ceil(1000 / hz), b = Math.min(p.length - 1, Math.floor(Math.min(11000, sr * 0.47) / hz));
    let s = 0, m = 0, v = 0, pk = 0, peak = 0, lowE = 0;
    for (let i = a; i <= b; i++) {
      const e = Math.max(0, p[i] - (floor ? floor[i] * 1.5 : 0)); s += e; m += e * i * hz; if (i * hz < 3500) lowE += e;
      const sm = (p[i - 1] + p[i] + (p[i + 1] || 0)) / 3; if (sm > pk) { pk = sm; peak = i * hz; }
    }
    if (!s) return { centroid: 0, spread: 0, peak: 0, lowShare: 0, level: -120 };
    m /= s;
    for (let i = a; i <= b; i++) { const e = Math.max(0, p[i] - (floor ? floor[i] * 1.5 : 0)); v += e * (i * hz - m) ** 2; }
    return { centroid: m, spread: Math.sqrt(v / s), peak, lowShare: lowE / s, level: db(s) };
  }

  /* One frame, fast enough to run on every screen refresh. */
  function live(x, sr, ceiling = 5000) {
    const y = resample(x, sr, ceiling * 2), sy = ceiling * 2, low = biquad(biquad(y, sy, 'high', 70), sy, 'low', 900);
    let e = 0; for (const v of x) e += v * v;
    const pl = Math.min(low.length, Math.round(sy * 0.045)), p = pitch(low, sy, low.length - pl, pl);
    const fl = Math.min(y.length, Math.round(sy * 0.03));
    return { level: db(e / x.length), f0: p.f0, clarity: p.clarity, formants: formants(y, sy, y.length - fl - 20, fl).map(q => q.f) };
  }

  /* A whole take: tracks every 10 ms plus the stretch that contains speech. */
  function analyze(x, sr, opt = {}) {
    const ceiling = opt.ceiling || 5000, sy = ceiling * 2, hop = 0.01;
    const y = resample(x, sr, sy), low = biquad(biquad(y, sy, 'high', 70), sy, 'low', 900);
    const n = Math.max(0, Math.floor((x.length / sr - 0.05) / hop));
    const win = Math.round(sr * 0.025), size = sr > 30000 ? 2048 : 1024;
    const frames = [];
    for (let i = 0; i < n; i++) {
      const t = i * hop + 0.025, s = Math.round((t - 0.0125) * sr);
      let e = 0, el = 0;
      for (let j = 0; j < win; j++) e += (x[s + j] || 0) ** 2;
      const ls = Math.round((t - 0.0225) * sy), ll = Math.round(sy * 0.045);
      for (let j = 0; j < ll; j++) el += (low[ls + j] || 0) ** 2;
      frames.push({ t, level: db(e / win), low: db(el / ll), ls, ll, spec: powerSpectrum(x, s, win, size) });
    }
    if (!n) return { frames, speech: [], sr, duration: x.length / sr };
    const noise = quantile(frames.map(f => f.level), 0.1), top = quantile(frames.map(f => f.level), 0.98);
    const gate = Math.max(top - 28, Math.min(noise + 8, top - 12), -72);
    const quiet = frames.filter(f => f.level <= noise + 2 && f.level < top - 15);
    const floor = quiet.length > 3 ? quiet[0].spec.map((_, k) => quiet.reduce((a, f) => a + f.spec[k], 0) / quiet.length) : null;
    for (const f of frames) {
      f.on = f.level > gate;
      f.f0 = 0; f.clarity = 0; f.F = [];
      if (!f.on) continue;
      const p = pitch(low, sy, f.ls, Math.min(f.ll, low.length - f.ls));
      f.clarity = p.clarity;
      f.voiced = p.clarity > 0.62 && f.low > f.level - 32;
      if (f.voiced) f.f0 = p.f0;
      const fl = Math.round(sy * 0.03);
      f.F = formants(y, sy, Math.round((f.t - 0.015) * sy), fl).map(q => q.f);
    }
    /* Longest run of speech, bridging gaps under 120 ms. */
    let best = [0, -1], a = -1, last = -99;
    for (let i = 0; i <= n; i++) {
      if (i < n && frames[i].on) { if (i - last > 12) a = i; last = i; if (last - a > best[1] - best[0]) best = [a, last]; }
    }
    const speech = best[1] >= best[0] ? frames.slice(best[0], best[1] + 1) : [];
    return { frames, speech, sr, duration: x.length / sr, noise, top, floor, snr: top - noise };
  }

  const part = (a, p, q) => a.slice(Math.floor(a.length * p), Math.max(Math.floor(a.length * p) + 1, Math.ceil(a.length * q)));
  function steady(an, p = 0.2, q = 0.8) {
    const fr = part(an.speech, p, q), v = fr.filter(f => f.voiced && f.F.length >= 2);
    const spec = fr.length ? fr[0].spec.map((_, k) => fr.reduce((s, f) => s + f.spec[k], 0) / fr.length) : null;
    return {
      n: v.length, F1: median(v.map(f => f.F[0])), F2: median(v.map(f => f.F[1])), F3: median(v.map(f => f.F[2])),
      f0: median(v.map(f => f.f0)), voiced: fr.length ? fr.filter(f => f.voiced).length / fr.length : 0,
      noise: spec ? noiseShape(spec, an.sr, an.floor) : null, spec,
      level: median(fr.map(f => f.level)), low: median(fr.map(f => f.low))
    };
  }

  /* Voice onset time: gap between the release burst and the start of voicing, in ms. */
  function vot(x, sr) {
    const hi = biquad(x, sr, 'high', 1200), lo = biquad(biquad(x, sr, 'high', 100), sr, 'low', 450);
    const hop = Math.round(sr * 0.002), n = Math.floor(x.length / hop) - 5;
    const env = (s, w) => Array.from({ length: Math.max(0, n) }, (_, i) => { let e = 0; const a = i * hop; for (let j = 0; j < w; j++) e += (s[a + j] || 0) ** 2; return db(e / w); });
    const H = env(hi, hop * 2), L = env(lo, hop * 4);
    if (n < 40) return null;
    const hTop = quantile(H, 0.98), lTop = quantile(L, 0.98), hN = quantile(H, 0.1), lN = quantile(L, 0.1);
    if (hTop - hN < 15 || lTop - lN < 15) return null;
    const hGate = Math.max(hN + 10, hTop - 30), lGate = Math.max(lN + 9, lTop - 13);
    const burst = H.findIndex((v, i) => v > hGate && H[i + 1] > hGate && H[i + 2] > hGate);
    const voice = L.findIndex((v, i) => v > lGate && L.slice(i, i + 10).every(w => w > lGate - 3));
    if (burst < 0 || voice < 0) return null;
    /* Windows look forward, so shift each to its centre before comparing. */
    const b = burst * 0.002 + 0.002, v = voice * 0.002 + 0.006;
    /* How much breath is left just before the voice starts, next to the vowel. A popped stop goes silent there. */
    const from = Math.min(voice - 2, Math.round(burst + (voice - burst) * 0.55)), gap = H.slice(Math.max(0, from), Math.max(1, voice - 1));
    /* Humming through a closed mouth: low voicing before the vowel opens, while the high end is still quiet. */
    const l = L.map(q => q - lTop), h = H.map(q => q - hTop), open = l.findIndex((q, i) => q > -10 && l.slice(i, i + 8).every((w, k) => w > -12 && h[i + k] > -20));
    let hum = 0; for (let i = 0; i < open; i++) if (l[i] > -24 && l[i] - h[i] > 9) hum += 2;
    return { burst: b, voice: v, hum, ms: (v - b) * 1000, breath: gap.length ? gap.reduce((p, q) => p + q, 0) / gap.length - hTop : 0, floor: hN - hTop };
  }

  /* Small formant synthesizer: gives reference tones and known-truth test signals. */
  function synth(o) {
    const sr = o.sr || 44100, dur = o.dur || 0.8, n = Math.round(dur * sr), y = new Float32Array(n);
    const from = o.from, to = o.to || o.from, scale = o.scale || 1, voice = o.voice === undefined ? 1 : o.voice;
    let seed = o.seed || 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    if (from) {
      const top = [3500, 4500].map(f => f * scale), bw = [70, 90, 140, 220, 280], z = bw.map(() => [0, 0]);
      const pole = Math.exp(-TAU * 90 / sr);
      let ph = 0, g1 = 0, g2 = 0, prev = 0;
      const start = (o.voiceAt || 0) * sr, asp = o.aspirate || 0;
      for (let i = 0; i < n; i++) {
        const u = i / n, m = clamp((u - 0.25) / 0.5, 0, 1), mix = m * m * (3 - 2 * m);
        const f0 = (o.f0 || 120) * (1.04 - 0.1 * u); ph += f0 / sr;
        let s = 0; if (ph >= 1) { ph -= 1; s = i >= start ? voice : 0; }
        g1 = pole * g1 + s; g2 = pole * g2 + g1; let v = (g2 - prev) * 0.02; prev = g2;
        if (i < start || !voice) v += rnd() * asp * 0.004;
        const F = [0, 1, 2].map(k => from[k] + (to[k] - from[k]) * mix).concat(top);
        for (let k = 0; k < 5; k++) {
          /* Open vocal folds damp the first resonance, so breath has little low energy. */
          const r = Math.exp(-Math.PI * (k === 0 && asp && i < start ? 450 : bw[k]) / sr), c = 2 * r * Math.cos(TAU * F[k] / sr), d = -r * r;
          const w = (1 - c - d) * v + c * z[k][0] + d * z[k][1]; z[k][1] = z[k][0]; z[k][0] = w; v = w;
        }
        y[i] = v;
      }
    }
    if (o.noise) {
      let h = Float32Array.from({ length: n }, rnd);
      h = biquad(biquad(h, sr, 'high', o.noise.lo), sr, 'low', o.noise.hi);
      let pv = 0, ph2 = 0; for (let i = 0; i < n; i++) pv = Math.max(pv, Math.abs(y[i])), ph2 = Math.max(ph2, Math.abs(h[i]));
      for (let i = 0; i < n; i++) y[i] = (pv ? y[i] / pv * 0.6 : 0) + h[i] / ph2 * (o.noise.gain || 1);
    }
    let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v));
    const edge = Math.min(n / 4, sr * (o.edge === undefined ? 0.04 : o.edge));
    for (let i = 0; i < n; i++) y[i] *= (o.gain || 0.5) / (pk || 1) * (edge ? Math.min(1, i / edge, (n - i) / edge) : 1);
    return y;
  }

  return { analyze, steady, live, vot, synth, bark, median, quantile, clamp, powerSpectrum, noiseShape, formants, pitch, resample, biquad, db };
});
