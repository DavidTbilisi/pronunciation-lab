/* Turns measurements into feedback. Every check names what was measured, and `blind` says what a microphone cannot tell. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./dsp.js'));
  else root.Score = factory(root.DSP);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';
  /* Adult male formants: the mean of Peterson & Barney (1952) and Hillenbrand et al. (1995).
     /æ/ is from 1952 only, because the 1995 speakers had a strongly regional one. Scaled to each speaker by tuning. */
  const VOWELS = {
    'i': [306, 2306, 3005], 'ɪ': [409, 2012, 2600], 'ɛ': [555, 1820, 2540], 'æ': [660, 1720, 2410], 'ɑ': [749, 1212, 2480],
    'ɔ': [611, 919, 2465], 'ʊ': [455, 1071, 2262], 'u': [339, 934, 2270], 'ʌ': [632, 1195, 2470], 'ɝ': [482, 1365, 1700]
  };
  /* Equally standard today: a fronted "too", and "law" with the vowel of "hot". */
  const ALSO = { 'u': [340, 1500, 2300], 'ɔ': [749, 1212, 2480] };
  const GLIDES = {
    'eɪ': [[470, 1900, 2500], [330, 2180, 2800]], 'aɪ': [[720, 1250, 2450], [400, 1950, 2550]], 'ɔɪ': [[560, 880, 2400], [400, 1900, 2500]],
    'aʊ': [[720, 1300, 2450], [440, 960, 2300]], 'oʊ': [[500, 1050, 2350], [370, 850, 2250]]
  };
  /* French males: Gendrot & Adda-Decker (2005), table 3. Third resonances are approximate. The nasal
     vowels are medians of six words each from the male TTS_ka voice. */
  const FR = {
    'i': [300, 2050, 3000], 'y': [300, 1800, 2150], 'e': [350, 1950, 2650], 'ɛ': [450, 1700, 2550], 'a': [650, 1300, 2500], 'œ': [500, 1450, 2400],
    'ø': [400, 1450, 2250], 'ɔ': [550, 1050, 2400], 'o': [400, 900, 2300], 'u': [350, 850, 2150]
  };
  const NASAL = { 'ɛ̃': [605, 1280, 2500], 'ɑ̃': [540, 1060, 2500], 'ɔ̃': [430, 870, 2500] };
  /* Georgian has five well-spaced vowels. Approximate centres. */
  const KA = { 'i': [310, 2200, 2900], 'e': [510, 1780, 2500], 'a': [710, 1230, 2500], 'o': [510, 950, 2450], 'u': [350, 850, 2300] };
  /* Standard Southern British, male. Approximate centres: textbook-style values moved halfway to what the male TTS_ka voice says. */
  const GB = { 'i': [285, 2310, 2850], 'ɪ': [410, 1970, 2570], 'ɛ': [580, 1820, 2550], 'æ': [820, 1450, 2500], 'ɑ': [700, 1110, 2520], 'ɒ': [590, 960, 2530],
    'ɔ': [420, 780, 2610], 'ʊ': [415, 1230, 2400], 'u': [320, 1560, 2350], 'ʌ': [705, 1290, 2580], 'ɜ': [535, 1420, 2530] };
  const GB_ALSO = { 'u': [310, 1100, 2300] };
  const GB_GLIDES = { 'eɪ': [[560, 1820, 2540], [370, 2120, 2700]], 'aɪ': [[760, 1340, 2500], [420, 1950, 2550]], 'ɔɪ': [[450, 840, 2500], [400, 1950, 2520]], 'aʊ': [[780, 1410, 2500], [480, 1080, 2400]],
    'əʊ': [[540, 1420, 2500], [390, 1200, 2370]], 'ɪə': [[400, 2000, 2600], [500, 1620, 2530]], 'ɛə': [[580, 1820, 2550], [560, 1620, 2530]] };
  const REF = { gb: { VOWELS: GB, ALSO: GB_ALSO, GLIDES: GB_GLIDES, NASAL: {} }, en: { VOWELS, ALSO, GLIDES, NASAL: {} }, fr: { VOWELS: FR, ALSO: {}, GLIDES: {}, NASAL }, ka: { VOWELS: KA, ALSO: {}, GLIDES: {}, NASAL: {} } };
  let ref = REF.en;
  const near = (v, good, bad) => D.clamp(1 - (v - good) / (bad - good), 0, 1);
  const dist = (a, b) => Math.hypot(D.bark(a[0]) - D.bark(b[0]), D.bark(a[1]) - D.bark(b[1]));
  const hz = v => Math.round(v / 10) * 10 + ' Hz';
  const kHz = v => (v / 1000).toFixed(1) + ' kHz';

  /* Rank vowels. The third resonance only matters for the r-coloured vowel. */
  function nearest(F, scale, want, set = ref.VOWELS) {
    const f = F.map(v => v / scale), far = v => Math.hypot(dist(f, v), f[2] ? (D.bark(f[2]) - D.bark(v[2])) * 0.5 : 0);
    return Object.entries(set).map(([k, v]) => ({ k, d: k === want && ref.ALSO[k] ? Math.min(far(v), far(ref.ALSO[k])) : far(v) }))
      .sort((a, b) => a.d - b.d || (b.k === want) - (a.k === want));
  }
  function calibrate(list) {
    const logs = [];
    for (const { k, F1, F2 } of list) { logs.push(Math.log(F1 / ref.VOWELS[k][0])); if (k !== 'u') logs.push(Math.log(F2 / ref.VOWELS[k][1])); /* the tongue position of oo varies too much */ }
    if (!logs.every(Number.isFinite)) return 1;
    return D.clamp(Math.exp(logs.reduce((a, b) => a + b, 0) / logs.length), 0.85, 1.6);
  }
  const guessScale = f0 => (f0 > 260 ? 1.35 : f0 > 165 ? 1.16 : 1);

  function vowelTip(m, t) {
    const dh = D.bark(m[0]) - D.bark(t[0]), df = D.bark(m[1]) - D.bark(t[1]), out = [];
    if (dh > 0.45) out.push('Close your jaw a little and raise your tongue.');
    if (dh < -0.45) out.push('Open your jaw a little more and lower your tongue.');
    if (df > 0.6) out.push(t[1] < 1000 ? 'Pull your tongue back and round your lips.' : 'Pull your tongue slightly back.');
    if (df < -0.6) out.push(t[1] > 1600 ? 'Push your tongue forward and spread your lips.' : 'Move your tongue slightly forward and relax your lips.');
    return out.join(' ');
  }
  function voiceCheck(want, share) {
    const ok = want ? near(-share, -0.65, -0.2) : near(share, 0.2, 0.65);
    return { name: 'Voice', ok, value: share > 0.6 ? 'on' : share < 0.3 ? 'off' : 'partly on', target: want ? 'on' : 'off',
      tip: want ? 'Hum while you make it. You should feel your throat buzz.' : 'Whisper it. Your throat should not buzz.' };
  }

  function score(sound, x, sr, scale) {
    const an = D.analyze(x, sr, { ceiling: sound.kind === 'nasalvowel' ? 4500 : scale > 1.1 ? 5500 : 5000 }), out = { an, checks: [], blind: '' };
    if (an.speech.length < 6 || an.top < -62) return Object.assign(out, { error: 'I could not hear you. Move closer to the microphone and try again.' });
    if (an.duration > 0.6 && an.snr < 9 && an.speech.length < an.frames.length * 0.85) out.warn = 'The room is noisy, so this reading is less certain.';
    const s = D.steady(an), kind = sound.kind;

    if (kind === 'vowel' || kind === 'rhotic' || kind === 'lateral' || kind === 'glide' || kind === 'nasalvowel' || kind === 'uvular') {
      if (s.n < 5) return Object.assign(out, { error: 'I heard sound but no clear voice. Hold the sound with a steady voice for about a second.' });
    }
    if (kind === 'vowel') {
      const m = [s.F1, s.F2, s.F3], rank = nearest(m, scale, sound.ipa), me = rank.find(r => r.k === sound.ipa);
      const n = m.map(v => v / scale), alt = ref.ALSO[sound.ipa], t = alt && dist(n, alt) < dist(n, ref.VOWELS[sound.ipa]) ? alt : ref.VOWELS[sound.ipa], d = dist(n, t), won = me.d - rank[0].d < 0.3; /* a tie within measuring error counts as a match */
      out.point = n; out.heard = won ? sound.ipa : rank[0].k;
      out.checks.push({ name: 'Tongue and jaw', ok: won ? Math.max(0.75, near(d, 0.5, 3)) : Math.min(0.7, near(d, 0.4, 2.8)), value: won ? 'closest to /' + sound.ipa + '/' : 'closer to /' + rank[0].k + '/',
        target: '/' + sound.ipa + '/', tip: vowelTip(n, t) || 'Very close. Make small changes and watch the amber dot.', won, d: me.d });
      if (sound.ipa === 'ɝ') out.checks.push(rCheck(s.F3 / scale));
      out.detail = `F1 ${hz(s.F1)}, F2 ${hz(s.F2)}` + (s.F3 ? `, F3 ${hz(s.F3)}` : '');
    } else if (kind === 'nasalvowel') {
      /* A high voice has too few harmonics down here: checked on a female voice, only the open front vowel was read reliably. */
      if (s.f0 > 165 && sound.ipa !== 'ɛ̃') return Object.assign(out, { error: 'Your voice is too high for a reliable reading of this vowel. Play your take next to the recording and compare them by ear.' });
      const m = [s.F1, s.F2], n = m.map(v => v / scale), rank = nearest(m, scale, sound.ipa, ref.NASAL), me = rank.find(r => r.k === sound.ipa), won = me.d - rank[0].d < 0.4, t = ref.NASAL[sound.ipa];
      out.point = n; out.heard = won ? sound.ipa : rank[0].k;
      out.checks.push({ name: 'Mouth shape', ok: won ? Math.max(0.75, near(me.d, 1, 4)) : Math.min(0.7, near(me.d, 0.8, 3.5)), value: (won ? 'closest to /' : 'closer to /') + out.heard + '/', target: '/' + sound.ipa + '/', tip: vowelTip(n, t) || 'Close. Compare it with the recording.' }, voiceCheck(true, s.voiced));
      out.blind = 'This checks your mouth, not your nose. To check that, pinch your nose: the sound should change.'; out.detail = `F1 ${hz(s.F1)}, F2 ${hz(s.F2)}`;
    } else if (kind === 'uvular') {
      const f3 = s.F3 / scale;
      out.checks.push({ name: 'French R, not English R', ok: near(-f3, -2150, -1800), value: f3 < 1975 ? 'sounds English' : 'not English', target: 'made at the back', tip: 'Drop your tongue tip and keep it behind your lower teeth. Lift only the back.' }, voiceCheck(true, s.voiced));
      out.blind = 'This catches an English R. It cannot tell a rub at the uvula from a rolled tongue tip.'; out.detail = `F3 ${hz(s.F3)}`;
    } else if (kind === 'tap') {
      const e = an.speech.map(f => f.level); let dips = 0;
      for (let i = 2; i < e.length - 2; i++) if (e[i] <= e[i - 1] && e[i] < e[i + 1] && Math.max(...e.slice(Math.max(0, i - 4), i)) - e[i] > 2 && Math.max(...e.slice(i + 1, i + 5)) - e[i] > 2) dips++;
      const rate = dips / (e.length / 100); out.checks.push({ name: 'Flapping', ok: dips < 2 ? 0.2 : near(-rate, -8, -2), value: dips < 2 ? 'no flapping' : `${dips} taps`, target: 'several quick taps', tip: 'Loosen your tongue tip and blow harder. Try saying “d-d-d” faster and faster.' }, voiceCheck(true, s.voiced));
      out.detail = `${dips} taps in ${(e.length / 100).toFixed(1)} seconds`;
    } else if (kind === 'glide') {
      const a = D.steady(an, 0.08, 0.3), b = D.steady(an, 0.72, 0.94), [ta, tb] = ref.GLIDES[sound.ipa];
      const A = [a.F1 / scale, a.F2 / scale], B = [b.F1 / scale, b.F2 / scale];
      if (![...A, ...B].every(Number.isFinite)) return Object.assign(out, { error: 'I lost your voice partway through. Say it once more, slowly and steadily.' });
      const v = [D.bark(B[0]) - D.bark(A[0]), D.bark(B[1]) - D.bark(A[1])], w = [D.bark(tb[0]) - D.bark(ta[0]), D.bark(tb[1]) - D.bark(ta[1])];
      const move = (v[0] * w[0] + v[1] * w[1]) / (w[0] ** 2 + w[1] ** 2);
      out.path = [A, B];
      out.checks.push({ name: 'Start', ok: near(dist(A, ta), 1, 3.2), value: 'near /' + nearest(A, 1)[0].k + '/', target: 'start of /' + sound.ipa + '/', tip: 'At the start: ' + (vowelTip(A, ta) || 'very close.') });
      /* These two are often just held today, so length is the point and movement is optional. */
      if (sound.flat) out.blind = 'This checks where the vowel starts. It does not check length: make it clearly longer than a short vowel.';
      else out.checks.push({ name: 'Glide', ok: near(-move, -0.6, 0), value: move < 0.25 ? 'little movement' : move < 0.6 ? 'some movement' : 'clear movement', target: 'clear movement', tip: 'Do not stop on the first vowel. Keep moving until the end.' });
      out.detail = `F1 ${hz(a.F1)} to ${hz(b.F1)}, F2 ${hz(a.F2)} to ${hz(b.F2)}`;
    } else if (kind === 'rhotic') {
      out.checks.push(rCheck(s.F3 / scale), voiceCheck(true, s.voiced)); out.detail = `F3 ${hz(s.F3)}`;
    } else if (kind === 'lateral') {
      const f3 = s.F3 / scale;
      out.checks.push({ name: 'L, not R', ok: near(-f3, -2350, -1850), value: f3 < 2050 ? 'closer to R' : 'clear L', target: 'clear L', tip: 'Press the tip of your tongue on the ridge and keep it there. Do not curl it back.' }, voiceCheck(true, s.voiced));
      out.detail = `F3 ${hz(s.F3)}`;
      out.blind = 'This tells L from R. It cannot see whether your tongue tip is touching.';
    } else if (kind === 'hiss') {
      const q = s.noise, c = q.centroid, w = sound.hiss;
      if (w === 'x') out.checks.push({ name: 'Scrape at the back', ok: near(c, 3600, 5200), value: 'centred at ' + kHz(c), target: 'below 3.6 kHz', tip: 'Move the rub further back. Your tongue tip rests low and does nothing.' });
      if (w === 's') out.checks.push({ name: 'Hiss', ok: Math.min(near(-c, -4900, -3600), Math.max(near(q.spread, 2000, 2600), near(q.lowShare, 0.1, 0.25))), value: q.spread > 2200 && q.lowShare > 0.14 ? 'too spread out, like TH' : 'centred at ' + kHz(c), target: 'sharp, above 4.9 kHz', tip: q.spread > 2200 && q.lowShare > 0.14 ? 'Groove your tongue so the air leaves in one thin jet. Keep the tip behind your teeth.' : 'Make it sharper: smile slightly and move your tongue tip forward, just behind your teeth.' });
      if (w === 'ʃ') out.checks.push({ name: 'Hiss', ok: Math.min(near(c, 4700, 6000), near(-c, -2200, -1500)), value: 'centred at ' + kHz(c), target: '2.2 to 4.7 kHz', tip: c > 4500 ? 'Make it darker: round your lips and pull your tongue back a little.' : 'Bring your tongue closer to the roof to sharpen the hiss.' });
      if (w === 'soft') out.checks.push({ name: 'Soft, wide hiss', ok: Math.min(near(-q.spread, -2000, -1500), near(-q.lowShare, -0.12, -0.04)), value: q.spread < 1875 || q.lowShare < 0.1 ? 'too focused, like S or SH' : 'spread out', target: 'spread out', tip: 'Flatten your tongue so the air spreads. If it whistles, you are making S or Z.' });
      out.checks.push(voiceCheck(sound.voice, s.voiced));
      if (w === 'soft') out.blind = 'TH and F sound almost the same to a microphone. Use a mirror: ' + (sound.dental ? 'your tongue tip should show between your teeth.' : 'your top teeth should rest on your lower lip.');
      out.detail = `centre ${kHz(c)}, spread ${kHz(q.spread)}, voiced ${Math.round(s.voiced * 100)}%`;
    } else if (kind === 'stop') {
      const v = D.vot(x, sr);
      if (!v) return Object.assign(out, { error: `I could not find a clear start. Pause, then say “${sound.word}” once.` });
      out.vot = v; const puff = v.ms < 0 ? 'none, voice starts early' : Math.round(v.ms) + ' ms', weak = 'Add a puff of air before the vowel. A strip of paper at your lips should move.';
      out.checks.push(sound.vot === 'plain'
        ? { name: 'No puff', ok: near(v.ms, 48, 85), value: puff, target: 'under 48 ms', tip: 'Too much breath. Hold back the air and go straight into the vowel.' }
        : sound.vot === 'pre'
        ? { name: 'Voice first', ok: near(-Math.max(v.hum, -v.ms), -24, 4), value: Math.max(v.hum, -v.ms) >= 24 ? 'hums before it opens' : 'starts late', target: 'voice before the release', tip: 'Start humming while your mouth is still closed, then open.' }
        : sound.vot === 'breath'
        ? { name: 'Puff of air', ok: Math.min(near(-v.ms, -42, -18), near(-v.breath, 19, 30)), value: v.ms > 42 && v.breath < -19 ? 'silent before the vowel' : puff, target: 'over 42 ms', tip: weak }
        : sound.vot === 'light'
        ? { name: 'Voice starts at once', ok: v.hum >= 24 ? 1 : near(v.ms, 36, 65), value: v.hum >= 24 ? 'hums before it opens' : puff, target: 'under 36 ms', tip: 'Too much breath. Start your voice as your mouth opens.' }
        : sound.voice
        ? { name: 'Puff of air', ok: near(v.ms, 28, 60), value: v.ms < 0 ? 'voice starts early' : Math.round(v.ms) + ' ms', target: 'under 28 ms', tip: 'Too much air. Start your voice as soon as you open.' }
        : { name: 'Puff of air', ok: near(-v.ms, -40, -12), value: v.ms < 0 ? 'none, voice starts early' : Math.round(v.ms) + ' ms', target: 'over 40 ms', tip: 'Add a puff of air before the vowel. A strip of paper at your lips should move.' });
      out.detail = `voice onset time ${Math.round(v.ms)} ms`;
      out.blind = 'This measures the timing of your voice. It cannot tell whether you said P, T or K.';
    } else if (kind === 'ejective') {
      const v = D.vot(x, sr); if (!v) return Object.assign(out, { error: `I could not find a clear start. Pause, then say “${sound.word}” once.` });
      if (v.floor > -21) return Object.assign(out, { error: 'The room is too noisy to hear the silence after a pop. Move closer to the microphone or find a quieter place.' });
      out.checks.push(popCheck(v), { name: 'Timing', ok: Math.min(near(v.ms, 110, 170), near(-v.ms, -25, -10)), value: v.ms < 10 ? 'voice starts at once' : Math.round(v.ms) + ' ms', target: '25 to 110 ms', tip: v.ms < 25 ? 'Leave a tiny silence after the pop, before the vowel.' : 'Go into the vowel sooner after the pop.' });
      out.detail = `voice onset time ${Math.round(v.ms)} ms, breath ${Math.round(v.breath)} dB`; out.blind = 'This hears the pop and the silence after it. It cannot tell პ, ტ, კ and ყ apart.';
    } else if (kind === 'affricate') {
      const first = an.speech.findIndex((f, i) => [0, 1, 2, 3].every(k => (an.speech[i + k] || f).voiced)), ms = first < 0 ? 999 : first * 10, sharp = sound.hiss === 's';
      const all = part(an.speech, 0, 0.35), pre = all.slice(0, D.clamp(first < 0 ? all.length : first + 1, sound.voice && sharp ? all.length : 5, all.length)), sh = pre.map(f => D.noiseShape(f.spec, sr, an.floor)).sort((a, b) => b.level - a.level).slice(0, 5);
      const c = D.median(sh.map(q => q.centroid));
      out.checks.push(sharp ? { name: 'Hiss', ok: near(-c, -5600, -4400), value: 'centred at ' + kHz(c), target: 'over 5.6 kHz', tip: 'Release into a thin, sharp S. Keep your tongue tip close behind your teeth and your lips flat.' } : { name: 'Hiss', ok: Math.min(near(c, 5400, 6600), near(-c, -2000, -1300)), value: 'centred at ' + kHz(c), target: '2 to 5.4 kHz', tip: c > 4800 ? 'Round your lips and pull your tongue back a little, as in SH.' : 'Release into a clear SH-like hiss.' });
      out.checks.push(sound.voice
        ? { name: 'Voice start', ok: near(ms, 95, 150), value: ms + ' ms', target: 'under 95 ms', tip: 'Start your voice almost at once.' }
        : { name: 'Voice start', ok: near(-ms, -85, -45), value: ms + ' ms', target: 'over 85 ms', tip: 'Let the hiss run a little longer before the vowel.' });
      out.detail = `centre ${kHz(c)}, voice after ${ms} ms`;
      out.blind = sound.eject ? 'This cannot tell a pop from a puff in this sound. Feel for air on your hand: there should be none.' : 'This cannot confirm that your tongue fully blocked the air first.';
    } else if (kind === 'nasal') {
      const drop = s.level - s.low;
      out.checks.push(voiceCheck(true, s.voiced), { name: 'Hum', ok: near(drop, 3, 9), value: drop < 6 ? 'steady hum' : 'too open', target: 'steady hum', tip: 'Close your mouth passage completely so all the air leaves through your nose.' });
      out.blind = 'M, N and NG hum almost alike. Pinch your nose: the sound should stop.';
      out.detail = `voiced ${Math.round(s.voiced * 100)}%`;
    } else if (kind === 'glideword') {
      const lo = sound.ipa === 'w', a = { F2: D.quantile(part(an.speech, 0, 0.35).filter(f => f.voiced && f.F.length > 1).map(f => f.F[1]), lo ? 0.2 : 0.8) }, f2 = a.F2 / scale;
      if (!Number.isFinite(f2)) return Object.assign(out, { error: `I could not hear the start clearly. Say “${sound.word}” slowly.` });
      out.checks.push({ name: lo ? 'Rounded start' : 'High front start', ok: sound.f2 ? near(lo ? f2 : -f2, ...sound.f2) : lo ? near(f2, 1000, 1500) : near(-f2, -1950, -1500), value: hz(f2), target: sound.f2 ? (lo ? 'under ' : 'over ') + Math.abs(sound.f2[0]) + ' Hz' : lo ? 'under 1000 Hz' : 'over 1950 Hz',
        tip: lo ? 'Start with tight, round lips, as if to whistle. Your teeth must not touch your lip.' : 'Start with your tongue high and forward, as in “ee”, then move off quickly.' });
      out.detail = `F2 at the start ${hz(a.F2)}`;
    } else if (kind === 'breath') {
      /* The breath is far quieter than the vowel, so use the sensitive onset detector. */
      const v = D.vot(x, sr); if (!v) return Object.assign(out, { error: `I could not find a clear start. Pause, then say “${sound.word}” once.` });
      const ms = Math.max(0, Math.round(v.ms));
      out.checks.push({ name: 'Breath first', ok: near(-ms, -40, -10), value: ms + ' ms', target: 'over 40 ms', tip: 'Breathe out before your voice starts, as if fogging a mirror.' });
      out.detail = `breath lasts ${ms} ms`;
    }
    out.score = Math.min(...out.checks.map(c => c.ok));
    if (!Number.isFinite(out.score)) return Object.assign(out, { error: 'I could not measure that clearly. Try once more, slowly.' });
    out.band = out.score >= 0.75 ? 'good' : out.score >= 0.4 ? 'near' : 'off';
    return out;
  }
  const part = (a, p, q) => a.slice(Math.floor(a.length * p), Math.max(1, Math.ceil(a.length * q)));
  /* A popped (ejective) sound is followed by silence. A breathy one hisses until the voice starts. */
  function popCheck(v) { return { name: 'No breath after the pop', ok: near(v.breath, -15.5, -7), value: v.breath < -15.5 ? 'clean' : 'breathy', target: 'silence', tip: 'Hold your breath, shut your throat, and pop. Feel for air on your hand: there should be none.' }; }
  function rCheck(f3) {
    return { name: 'R colour', ok: near(f3, 1950, 2450), value: f3 < 2050 ? 'strong' : f3 < 2300 ? 'weak' : 'missing', target: 'strong', tip: 'Bunch your tongue up and back so its sides press your upper back teeth. The tip touches nothing.' };
  }
  return { use: code => { ref = REF[code]; }, get VOWELS() { return ref.VOWELS; }, get ALSO() { return ref.ALSO; }, get GLIDES() { return ref.GLIDES; }, get NASAL() { return ref.NASAL; }, score, nearest, calibrate, guessScale, dist };
});
