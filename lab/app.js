(function () {
  'use strict';
  const POSES = Tract.POSES;
  const $ = id => document.getElementById(id);
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Saved progress (this browser only) ---------- */
  const KEY = 'articulation-lab-1';
  let db = { lang: 'en', l1: '', scale: 0, f0: 0, sounds: {}, ears: {}, stories: {} };
  try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { /* unreadable: start fresh */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* storage blocked */ } };
  const LANG = LANGS[db.lang] || LANGS.en, { SOUNDS, CONTRASTS, L1, COMMON, LINES } = LANG, VO = VOICE.forLang(LANG.code); Score.use(LANG.code); Chart.use(LANG.code);
  /* Georgian changed to the symbols of Wikipedia's key. Carry earlier progress over, once. */
  for (const box of [db.sounds, db.ears]) for (const k of Object.keys(box)) if (k.startsWith('ka:')) { const n = k.replace(/ɑ/g, 'a').replace(/ɛ/g, 'e').replace(/ɔ/g, 'o').replace(/x/g, 'χ').replace(/ɣ/g, 'ʁ'); if (n !== k) { if (!box[n]) box[n] = box[k]; delete box[k]; } }
  const poseKey = k => (SOUNDS.find(s => s.ipa === k) || {}).pose || k, TONGUES = Object.fromEntries(Object.entries(Score.VOWELS).map(([k, F]) => [poseKey(k), F])), recKey = s => SOUND_KEY[s.rec || s.ipa];
  /* English keeps its original keys, so earlier progress still counts. */
  const sid = k => (LANG.code === 'en' ? k : LANG.code + ':' + k), done = s => db.sounds[sid(s.ipa)], sym = k => { const s = SOUNDS.find(q => q.ipa === k); return s && s.sym ? s.sym : '/' + k + '/'; };
  const focus = () => L1[db.l1] || COMMON;
  const scale = () => db.scale || S0.guessScale(db.f0 || 120), S0 = Score;
  const ceiling = () => (scale() > 1.1 ? 5500 : 5000);

  /* ---------- Playback ---------- */
  let ctx, source;
  const audio = () => { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
  function playSamples(x, sr) {
    const c = audio(), b = c.createBuffer(1, x.length, sr); b.copyToChannel(x, 0);
    hush(); source = c.createBufferSource(); source.buffer = b; source.connect(c.destination); source.start();
  }
  const clip = new Audio(), turn = {}; let tale = null;
  function hush() { try { source && source.stop(); } catch (e) { /* already ended */ } clip.pause(); clip.defaultPlaybackRate = 1; if (tale) tale.stop(); }
  /* Clips are made ahead of time. Pressing again brings the next voice, unless one is asked for. */
  function tell(text, voice) {
    hush(); const vs = VO.voicesFor(text), k = VO.slug(text); if (!voice) { turn[k] = ((turn[k] === undefined ? -1 : turn[k]) + 1) % vs.length; voice = vs[turn[k]]; }
    $('noclip').hidden = true; clip.src = VO.path(text, voice);
    clip.play().catch(e => { if (e.name !== 'AbortError') { $('noclip').textContent = `The recording of “${text}” is missing. Run tools/make_voices.py to make it.`; $('noclip').hidden = false; } });
  }
  /* Real speakers, from Wikimedia Commons. Not every word has one. */
  const REALS = window.REAL || {}, realWord = w => (REALS[LANG.code] || {})[VO.slug(w)], SOUND_KEY = Object.fromEntries(Object.entries(REALS.sounds || {}).map(([k, r]) => [r.ipa, k]));
  const pageOf = r => make('a', { href: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(r.title.replace(/ /g, '_')), target: '_blank', rel: 'noopener', textContent: r.who });
  const licence = r => (r.licUrl ? make('a', { href: r.licUrl, target: '_blank', rel: 'noopener', textContent: r.lic }) : r.lic);
  function playReal(group, key, box) {
    const r = REALS[group][key]; hush(); $('noclip').hidden = true; clip.src = `lab/audio/real/${group}/${key}.mp3`;
    box.replaceChildren(group === 'sounds' ? 'A phonetics example, not a native speaker’s word. Recorded by ' : 'Spoken by ', pageOf(r), ', ', licence(r), ', Wikimedia Commons.'); box.hidden = false;
    clip.play().catch(e => { if (e.name !== 'AbortError') { $('noclip').textContent = 'This recording is missing. Run tools/get_recordings.py to fetch it.'; $('noclip').hidden = false; } });
  }
  const tellReal = (w, box) => playReal(LANG.code, VO.slug(w), box);
  const HISS = { s: { lo: 5200, hi: 9000 }, 'ʃ': { lo: 2400, hi: 4400 }, soft: { lo: 1300, hi: 9500, gain: 0.7 }, x: { lo: 900, hi: 2600 } };
  function tone(s) {
    const k = scale(), f0 = db.f0 || 125, o = { sr: 44100, f0, scale: k, dur: 1 }, up = F => F.map(v => v * k);
    if (s.kind === 'vowel') return { ...o, from: up(Score.VOWELS[s.ipa]) };
    if (s.kind === 'glide') return { ...o, dur: 0.7, from: up(Score.GLIDES[s.ipa][0]), to: up(Score.GLIDES[s.ipa][1]) };
    if (s.kind === 'nasalvowel') return { ...o, from: up(Score.NASAL[s.ipa]) };
    if (s.kind === 'uvular') return { ...o, noise: { ...HISS.x, gain: 0.25 }, from: up([450, 1200, 2450]) };
    if (s.kind === 'rhotic') return { ...o, from: up([350, 1200, 1620]) };
    if (s.kind === 'lateral') return { ...o, from: up([360, 1150, 2700]) };
    if (s.kind === 'hiss') return { ...o, noise: { ...HISS[s.hiss], gain: s.voice ? 0.3 : 1 }, gain: s.hiss === 'soft' ? 0.2 : 0.35, from: s.voice ? up([280, 1500, 2500]) : null };
    return null;
  }

  /* ---------- Microphone ---------- */
  const mic = { stream: null, node: null, chunks: [], on: false, sr: 48000, ring: new Float32Array(8192), warn: '' };
  async function openMic() {
    if (mic.stream && mic.stream.getAudioTracks()[0].readyState === 'live') return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('This browser cannot record. Open the lab in Chrome or Edge.');
    try {
      /* Voice-call processing would erase the hisses we need to measure. */
      mic.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
    } catch (e) {
      throw new Error(e.name === 'NotFoundError' ? 'No microphone was found. Connect one and try again.' : e.name === 'NotAllowedError' ? 'The microphone is blocked. Allow it from the icon in the address bar, then try again.' : 'The microphone could not start. Another app may be using it.');
    }
    const c = audio(), src = c.createMediaStreamSource(mic.stream), rate = mic.stream.getAudioTracks()[0].getSettings().sampleRate;
    mic.sr = c.sampleRate; mic.warn = rate && rate < 32000 ? 'This microphone cuts off high sounds, which is common with Bluetooth headsets. S, SH and TH readings will be unreliable.' : '';
    const take = x => { mic.ring.copyWithin(0, x.length); mic.ring.set(x, mic.ring.length - x.length); if (mic.on) mic.chunks.push(x); };
    try {
      const url = URL.createObjectURL(new Blob(['registerProcessor("tap",class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(1024);this.n=0}process(i){const x=i[0][0];if(x){this.b.set(x,this.n);this.n+=x.length;if(this.n>=1024){this.port.postMessage(this.b.slice());this.n=0}}return true}})'], { type: 'text/javascript' }));
      await c.audioWorklet.addModule(url); mic.node = new AudioWorkletNode(c, 'tap'); mic.node.port.onmessage = e => take(e.data);
    } catch (e) {
      mic.node = c.createScriptProcessor(1024, 1, 1); mic.node.onaudioprocess = e2 => take(e2.inputBuffer.getChannelData(0).slice());
    }
    src.connect(mic.node); const mute = c.createGain(); mute.gain.value = 0; mic.node.connect(mute).connect(c.destination);
  }
  let active = null;
  /* Record one take. Stops on silence after speech, on the time limit, or when pressed again. */
  async function record({ button, hint, max = 4, tail = 0.7, onFrame, onStart }) {
    if (active) { const mine = active.button === button; active.stop(); if (mine) return null; await active.done; }
    let finish; const done = new Promise(r => { finish = r; });
    active = { button, done, stop: () => { active.end = true; } }; const me = active;
    const label = button.textContent;
    try {
      hush(); hint.textContent = mic.stream ? '' : 'Allow the microphone to start.';
      await openMic(); await new Promise(r => setTimeout(r, 120));
      mic.chunks = []; mic.on = true; button.textContent = 'Stop'; button.classList.add('live'); hint.textContent = 'Listening. I stop by myself when you do.';
      if (onStart) onStart();
      const t0 = performance.now(); let heard = 0, last = 0, base = -50;
      await new Promise(res => {
        (function step() {
          const t = (performance.now() - t0) / 1000, buf = mic.ring.slice(-Math.round(mic.sr * 0.06)), f = DSP.live(buf, mic.sr, ceiling());
          if (t < 0.25) base = Math.min(base, f.level);
          if (f.level > Math.max(base + 12, -58)) { heard += 1; last = t; }
          if (onFrame) onFrame(f, buf, t);
          if (me.end || t > max || (heard > 8 && t - last > tail)) res(); else requestAnimationFrame(step);
        })();
      });
      hint.textContent = '';
      const n = mic.chunks.reduce((a, c) => a + c.length, 0), x = new Float32Array(n); let o = 0; for (const c of mic.chunks) { x.set(c, o); o += c.length; }
      return { x, sr: mic.sr };
    } catch (e) { hint.textContent = e.message; return null; }
    finally { mic.on = false; button.textContent = label; button.classList.remove('live'); active = null; finish(); }
  }

  /* ---------- Drawing ---------- */
  function sheet(cv) {
    const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1, w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return { g, w: r.width, h: r.height };
  }
  const B = DSP.bark, YOU = '#ffb52e', GLOW = '#a9d6c8', font = (s, f = '--ui') => `${s}px ${getComputedStyle(document.documentElement).getPropertyValue(f)}`;
  /* The chart is drawn true to the IPA one. Voice measurements are bent to fit it, so a vowel said well lands on its symbol. */
  const bends = {}, bendFor = nasal => bends[nasal] = bends[nasal] || Chart.warp([...Object.entries(nasal ? { ...Score.NASAL, i: Score.VOWELS.i, u: Score.VOWELS.u } : Score.VOWELS)].map(([k, F]) => [k, F, Chart.spot(k)]));
  const mapBox = (w, h) => { const small = w < 460, left = small ? 104 : 124, wide = w - left - (small ? 26 : 44); return { small, X: x => left + x * wide, Y: y => 46 + y / 3 * (h - 76), back: (x, y) => [(x - left) / wide, (y - 46) / (h - 76) * 3] }; };
  let shown = [], probe = null;
  function vowelMap(trail = [], still) {
    shown = [trail, still];
    const { g, w, h } = sheet($('map')), s = cur, nasal = s.kind === 'nasalvowel', { small, X, Y } = mapBox(w, h), bend = bendFor(nasal), at = F => { const [x, y] = bend(F); return [X(x), Y(y)]; };
    const set = nasal ? Score.NASAL : Score.VOWELS, gl = Score.GLIDES[s.ipa], also = Score.ALSO[s.ipa], size = small ? 18 : 22, R = small ? 14 : 17, taught = {};
    for (const k of Object.keys(set)) taught[Chart.spot(k)] = k;
    g.clearRect(0, 0, w, h); g.fillStyle = GLOW; g.font = font(13); g.textAlign = 'left';
    ['Close', 'Close-mid', 'Open-mid', 'Open'].forEach((t, i) => g.fillText(t, 12, Y(i) + 5)); g.fillStyle = '#8fbdb0'; g.fillText('tongue high', 12, Y(0) + 21); g.fillText('tongue low', 12, Y(3) + 21);
    g.fillStyle = GLOW; g.textAlign = 'center'; g.fillText('Tongue forward', X(0) + 14, 20); g.fillText('Central', X(0.5) + 10, 20); g.textAlign = 'right'; g.fillText('Tongue back', w - 12, 20); g.textAlign = 'center';
    g.strokeStyle = '#4d7a6e'; g.lineWidth = 1; g.lineCap = 'butt'; for (const [a, b] of Chart.LINES) { g.beginPath(); g.moveTo(X(a[0]), Y(a[1])); g.lineTo(X(b[0]), Y(b[1])); g.stroke(); }
    g.font = font(size, '--ipa');
    for (const [k, p] of Object.entries(Chart.AT)) { g.fillStyle = '#143a35'; const q = g.measureText(k).width / 2 + 2; g.fillRect(X(p[0]) - q, Y(p[1]) - size * 0.55, q * 2, size * 1.1); }
    g.fillStyle = '#6f9d91'; for (const [x, y] of Chart.DOTS) { g.beginPath(); g.arc(X(x), Y(y), 2.5, 0, 7); g.fill(); }
    const disc = ([x, y], fill, note) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); if (note) { g.fillStyle = '#fff'; g.font = font(13); g.fillText(note, x, y + R + 14); g.font = font(size, '--ipa'); } };
    if (also) disc(at(also), '#dd5b4c88', 'also fine');
    if (set[s.ipa]) { const c = at(set[s.ipa]); disc(c, '#fff'); g.fillStyle = '#dd5b4c'; g.beginPath(); g.arc(...c, R - 2.5, 0, 7); g.fill(); }
    if (gl) { const [a, b] = gl.map(at); g.strokeStyle = '#dd5b4c'; g.lineWidth = R * 1.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    for (const [k, p] of Object.entries(Chart.AT)) { const t = taught[p]; g.fillStyle = t === s.ipa ? '#fff' : t ? '#e4f3ed' : '#5f8d81'; g.fillText(t || k, X(p[0]), Y(p[1]) + size * 0.3); }
    if (gl) { g.font = font(13); g.fillStyle = '#fff'; gl.map(at).forEach(([x, y], i) => g.fillText(i ? 'end' : 'start', x, y + 4)); }
    if (probe) { g.fillStyle = '#dd5b4c'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(X(probe.to[0]), Y(probe.to[1]), probe.k ? R + 3 : 8, 0, 7); if (!probe.k) g.fill(); g.stroke(); }
    const px = p => { const [x, y] = at(p); return [DSP.clamp(x, 10, w - 10), DSP.clamp(y, 10, h - 10)]; };
    trail.forEach((p, i) => { const [x, y] = px(p), last = i === trail.length - 1; g.globalAlpha = last || still ? 1 : 0.12 + 0.4 * i / trail.length; g.fillStyle = YOU; g.beginPath(); g.arc(x, y, last ? 9 : 4, 0, 7); g.fill(); });
    g.globalAlpha = 1; g.textAlign = 'left';
    if (still && trail.length === 2) { g.strokeStyle = YOU; g.lineWidth = 4; g.beginPath(); g.moveTo(...px(trail[0])); g.lineTo(...px(trail[1])); g.stroke(); }
  }
  const ZONE = { s: [4900, 9500], 'ʃ': [2200, 4700], soft: [1500, 10000], x: [700, 3600] };
  function spectrumMap(spec, sr) {
    const { g, w, h } = sheet($('map')), z = ZONE[cur.hiss] || (cur.kind === 'affricate' ? ZONE['ʃ'] : null), X = f => 14 + f / 11000 * (w - 28);
    g.clearRect(0, 0, w, h); g.font = font(13);
    if (z) { g.fillStyle = '#dd5b4c66'; g.fillRect(X(z[0]), 0, X(z[1]) - X(z[0]), h - 26); g.fillStyle = '#fff'; g.fillText('Aim your hiss here', X(z[0]) + 8, 20); }
    g.fillStyle = GLOW; for (const k of [0, 2, 4, 6, 8, 10]) g.fillText(k ? k + ' kHz' : 'low', X(k * 1000), h - 9);
    if (!spec) { g.font = font(17); g.fillStyle = '#e4f3ed'; g.fillText('Press Record to see your sound here.', 16, h / 2); return; }
    const hz = sr / (spec.length * 2), bins = 90, v = [];
    for (let i = 0; i < bins; i++) { const a = Math.floor(i / bins * 11000 / hz), b = Math.max(a + 1, Math.floor((i + 1) / bins * 11000 / hz)); let s = 0; for (let j = a; j < b; j++) s += spec[j] || 0; v.push(DSP.db(s / (b - a))); }
    const top = Math.max(...v, -85); g.strokeStyle = YOU; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath();
    v.forEach((d, i) => { const x = X((i + 0.5) / bins * 11000), y = 34 + DSP.clamp((top - d) / 50, 0, 1) * (h - 66); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
  }
  const isVowel = s => ['vowel', 'glide', 'nasalvowel'].includes(s.kind);
  function idleMap() { probe = null; $('map').classList.toggle('points', isVowel(cur)); $('mapKey').hidden = !isVowel(cur); isVowel(cur) ? vowelMap() : spectrumMap(); }
  /* Spectrogram of a finished take, with resonances marked in amber. */
  function spectrogram(an) {
    const { g, w, h } = sheet($('gram')), fr = an.frames; g.clearRect(0, 0, w, h); if (!fr.length) return;
    const topHz = isVowel(cur) ? 5000 : 10000, hz = an.sr / (fr[0].spec.length * 2), rows = 60, dx = w / fr.length;
    const D = fr.map(f => Array.from({ length: rows }, (_, r) => { const a = Math.floor(r / rows * topHz / hz), b = Math.max(a + 1, Math.floor((r + 1) / rows * topHz / hz)); let s = 0; for (let j = a; j < b; j++) s += f.spec[j] || 0; return DSP.db(s / (b - a)) + r * 0.25; }));
    const max = Math.max(...D.map(c => Math.max(...c)));
    D.forEach((c, i) => c.forEach((v, r) => { const a = DSP.clamp((v - max + 48) / 48, 0, 1); if (a > 0.05) { g.fillStyle = `rgba(${120 + 115 * a | 0},${200 + 45 * a | 0},${190 + 40 * a | 0},${a})`; g.fillRect(i * dx, h - (r + 1) * h / rows, dx + 0.6, h / rows + 0.6); } }));
    if (isVowel(cur) || cur.kind === 'rhotic' || cur.kind === 'lateral') { g.fillStyle = YOU; fr.forEach((f, i) => f.voiced && f.F.slice(0, 3).forEach(q => g.fillRect(i * dx, h - q / topHz * h - 1, Math.max(2, dx), 2.5))); }
  }
  let gramX = 0;
  function liveGram(buf, t, max) {
    const { g, w, h } = sheet($('gram')), n = Math.min(2048, buf.length), p = DSP.powerSpectrum(buf, buf.length - n, n, 2048), x = t / max * w, x0 = gramX < x && x - gramX < w / 5 ? gramX : x - 3; gramX = x;
    for (let r = 0; r < 46; r++) { const b = Math.floor(r / 46 * 10000 / (mic.sr / 2048)); const a = DSP.clamp((DSP.db(p[b] + p[b + 1]) + 100 + r * 0.3) / 55, 0, 1); g.fillStyle = `rgba(169,230,210,${a})`; g.fillRect(x0, h - (r + 1) * h / 46, x - x0 + 0.5, h / 46 + 0.5); }
    return p;
  }

  /* ---------- Sounds room ---------- */
  let cur = SOUNDS[0], clock = 0, held = -1, playing = !calm, ghost = null, myTake = null, tiles = {};
  let tract = null; try { tract = Mouth3D($('mouth')); } catch (e) { /* no 3D on this device */ }
  if (tract) document.querySelectorAll('[data-look]').forEach(b => { b.onclick = () => { tract.look(b.dataset.look); document.querySelectorAll('[data-look]').forEach(q => q.setAttribute('aria-pressed', q === b)); }; });
  else { tract = Tract($('mouth')); $('looks').hidden = true; }
  const groups = [...new Set(SOUNDS.map(s => s.group))];
  for (const gname of groups) {
    const box = make('div', { className: 'tiles' });
    for (const s of SOUNDS.filter(q => q.group === gname)) { const b = make('button', { className: 'tile', textContent: s.sym || s.ipa, onclick: () => { choose(s); if (innerWidth <= 720) document.querySelector('.plate').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); } }); tiles[s.ipa] = b; box.append(b); }
    $('rail').append(make('h3', { textContent: gname }), box);
  }
  $('rail').append(make('p', { className: 'fine', id: 'railKey' })); $('railKey').style.marginTop = '14px';
  function paintRail() {
    for (const s of SOUNDS) {
      const b = tiles[s.ipa], d = done(s), p = d ? Math.round(d.avg * 100) : 0, key = focus().includes(s.ipa);
      b.style.setProperty('--p', p + '%'); b.classList.toggle('key', key); b.setAttribute('aria-pressed', s === cur);
      b.setAttribute('aria-label', `${s.ipa} as in ${s.word}${key ? ', worth extra practice' : ''}${d ? `, ${p} percent` : ''}`); b.title = `as in ${s.word}`;
    }
    $('railKey').textContent = `Red outline: often hard ${db.l1 ? 'for speakers of ' + db.l1 : 'for learners'}. Green bar: your recent takes.`;
  }
  function choose(s) {
    if (active) active.stop();
    cur = s; clock = 0; held = -1; ghost = null; myTake = null; $('ghostKey').hidden = true; $('mine').hidden = true;
    $('ipa').textContent = s.sym || s.ipa; $('word').textContent = s.word; $('spell').textContent = (s.gloss ? `“${s.gloss}”. ` : '') + (s.sym ? `Sound: /${s.ipa}/` : 'Spelled ' + s.spell); $('say').textContent = s.say; $('slip').textContent = s.slip;
    $('hearSound').hidden = !tone(s); $('result').replaceChildren(); $('result').className = '';
    $('steps').replaceChildren(...['Shape', 'Sound', 'Check'].map((t, i) => make('li', {}, make('button', { onclick: () => { held = i; playing = false; paintPlay(); } }, make('b', { textContent: t }), s.steps[i]))));
    $('words').replaceChildren(...s.words.map(w => { const b = make('button', { textContent: w, onclick: () => tell(w) }); if (!realWord(w)) return b; const r = make('button', { className: 'real', lang: 'en', textContent: 'real', onclick: () => tellReal(w, $('credit')) }); r.setAttribute('aria-label', `${w}, real speaker`); return make('span', { className: 'duo' }, b, r); }));
    $('realSound').hidden = !recKey(s); $('realWord').hidden = !realWord(s.word); $('real').hidden = $('realSound').hidden && $('realWord').hidden; $('realKey').hidden = !s.words.some(realWord); $('credit').hidden = true;
    const cs = CONTRASTS.filter(c => c.a === s.ipa || c.b === s.ipa);
    $('toListen').replaceChildren(...cs.slice(0, 4).map(c => make('button', { textContent: `Train your ear: ${c.pairs[0].join(' or ')}`, onclick: () => { pick(c); show('listen'); } })));
    $('recHint').textContent = !db.scale && (isVowel(s) || ['rhotic', 'lateral', 'uvular'].includes(s.kind)) ? 'Tune to your voice first for an accurate reading.' : '';
    const { g, w, h } = sheet($('gram')); g.clearRect(0, 0, w, h); idleMap(); paintRail();
  }
  function paintPlay() { $('play').textContent = playing ? 'Pause' : 'Play'; $('play').setAttribute('aria-pressed', playing); }
  $('play').onclick = () => { playing = !playing; if (playing) held = -1; paintPlay(); };
  $('realWord').onclick = () => tellReal(cur.word, $('credit')); $('realSound').onclick = () => playReal('sounds', recKey(cur), $('credit'));
  $('hearWord').onclick = () => tell(cur.word); $('hearSound').onclick = () => { const o = tone(cur); playSamples(DSP.synth(o), o.sr); };
  $('mine').onclick = () => myTake && playSamples(myTake.x, myTake.sr);

  /* Pointing at the chart moves the tongue there. Pressing a bright symbol opens that sound. */
  const ROUND = new Set('yʉuøɵoœɞɔɶɒʏʊ'); let pose = null, unprobe;
  function aimTongue(e) {
    if (!isVowel(cur) || active) return; clearTimeout(unprobe);
    const r = $('map').getBoundingClientRect(), { X, Y, back } = mapBox(r.width, r.height), x = e.clientX - r.left, y = e.clientY - r.top;
    const [k, d] = Object.entries(Chart.AT).map(([k, p]) => [k, Math.hypot(X(p[0]) - x, Y(p[1]) - y)]).sort((a, b) => a[1] - b[1])[0], [bx, by] = back(x, y), v = DSP.clamp(by, 0, 3);
    if (d < 15) { const own = Object.keys(cur.kind === 'nasalvowel' ? Score.NASAL : Score.VOWELS).find(q => Chart.spot(q) === Chart.AT[k]); probe = { k, own, to: Chart.AT[k], pose: POSES[poseKey(own)] || POSES[k] || Tract.fromChart(Chart.AT[k], ROUND.has(k) ? 0.9 - v * 0.15 : 0) }; }
    else { const to = [DSP.clamp(bx, 0.17 * v, 1), v]; probe = { to, pose: Tract.fromChart(to) }; }
    vowelMap(...shown);
  }
  const letGo = () => { if (probe) { probe = null; if (isVowel(cur)) vowelMap(...shown); } };
  $('map').onpointermove = $('map').onpointerdown = aimTongue; $('map').onpointerleave = e => { clearTimeout(unprobe); if (e.pointerType === 'mouse') letGo(); else unprobe = setTimeout(letGo, 2500); };
  $('map').onclick = () => { const s = probe && !active && SOUNDS.find(q => q.ipa === probe.own); if (s && s !== cur) choose(s); };

  const ease = u => { u = DSP.clamp(u, 0, 1); return u * u * (3 - 2 * u); };
  /* One loop: rest, move into shape, make the sound (or release), rest again. */
  function frame(t) {
    const s = cur, A = POSES[s.pose || s.ipa], Z = s.pose2 ? POSES[s.pose2] : s.after ? POSES[s.after] : null, burst = s.air === 'block';
    const said = Z ? (burst ? ease((t - 2.4) / (s.pose2 ? 0.35 : 0.18)) : ease((t - 1.9) / 1)) : 0;
    const p = t < 1.2 ? Tract.blend(POSES.rest, A, ease(t / 1)) : t < 4 ? (Z ? Tract.blend(A, Z, said) : A) : Tract.blend(Z || A, POSES.rest, ease((t - 4) / 0.6));
    const sounding = t >= 1.6 && t < 4, open = burst && t > 2.45;
    const breathy = s.kind === 'breath' && t < 2.6, popped = s.kind === 'ejective' || s.eject;
    if (s.kind === 'tap' && sounding) p.t = p.t.map((q, i) => (i > 3 ? [q[0], q[1] + (i - 3) * 6 * Math.abs(Math.sin(t * 24))] : q));
    const air = !sounding ? null : burst ? (open ? (popped && t < 2.95 ? null : 'oral') : 'block') : s.air || 'oral';
    return { p, step: t < 1.6 ? 0 : t < 3.2 ? 1 : 2, o: { air, glottis: popped && t > 1 && t < 2.9 ? 'shut' : '', voice: sounding && !breathy && (s.voice ? true : burst ? t > (popped ? 2.95 : s.vot === 'plain' ? 2.5 : 2.75) : s.kind === 'breath'), at: t > 0.8 && !(Z && said > 0.3) ? A.at : null } };
  }
  let before = 0;
  function loop(now) {
    requestAnimationFrame(loop); if ($('sounds').hidden) { before = now; if (tale && !$('stories').hidden) tale.frame(); return; }
    const dt = Math.min(0.05, (now - before) / 1000); before = now;
    if (playing) clock = (clock + dt * +$('speed').value) % 4.9;
    const f = frame(held < 0 ? clock : [1.3, 2.2, 3.4][held]);
    const map = isVowel(cur), aimed = probe && !active; pose = aimed ? Tract.blend(pose || f.p, probe.pose, 0.22) : null;
    tract.draw(pose || f.p, aimed ? { map, ghost, voice: true } : { ...f.o, map, at: map ? null : f.o.at, ghost, still: !playing && calm });
    [...$('steps').children].forEach((li, i) => { const on = i === (held < 0 ? f.step : held), b = li.firstChild; if (on !== b.hasAttribute('aria-current')) on ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
  }

  const TITLE = { good: 'On target', near: 'Close', off: 'Not yet' };
  function report(r) {
    const box = $('result'); box.className = r.band || 'off';
    if (r.error) { box.replaceChildren(make('p', { className: 'verdict', textContent: 'No reading' }), make('p', { textContent: r.error })); return; }
    box.replaceChildren(make('p', { className: 'verdict', textContent: TITLE[r.band] }), ...r.checks.map(c => make('div', { className: 'check' }, make('span', { textContent: c.value }), make('b', { textContent: c.name }), make('p', { textContent: c.ok >= 0.75 ? 'Good.' : c.tip }))));
    for (const t of [r.blind, r.warn, mic.warn && cur.kind !== 'vowel' ? mic.warn : '']) if (t) box.append(make('p', { className: 'blind', textContent: t }));
    if (r.detail) box.append(make('p', { className: 'fine', textContent: 'Measured: ' + r.detail }));
  }
  function handle(x, sr) {
    const r = Score.score(cur, x, sr, scale()); myTake = { x, sr }; $('mine').hidden = false; spectrogram(r.an); report(r);
    const f0 = DSP.median(r.an.speech.filter(f => f.f0).map(f => f.f0)); if (f0) db.f0 = f0;
    if (r.point) { vowelMap([r.point], true); ghost = Tract.fromFormants(r.point, TONGUES, Score.dist); $('ghostKey').hidden = false; }
    else if (r.path) vowelMap(r.path, true); else if (!isVowel(cur) && r.an.speech.length) spectrumMap(DSP.steady(r.an, cur.kind === 'affricate' ? 0 : 0.2, cur.kind === 'affricate' ? 0.25 : 0.8).spec, sr);
    if (r.score !== undefined) { const d = done(cur) || { avg: r.score, n: 0 }; d.avg = d.n ? d.avg * 0.6 + r.score * 0.4 : r.score; d.n++; d.t = Date.now(); db.sounds[sid(cur.ipa)] = d; }
    save(); paintRail(); return r;
  }
  $('rec').onclick = async () => {
    letGo(); const s = cur, word = /once|slowly/.test(s.say), max = word ? 2.5 : 3.5; let trail = [];
    const take = await record({
      button: $('rec'), hint: $('recHint'), max, onStart: () => { $('result').replaceChildren(); const { g, w, h } = sheet($('gram')); g.clearRect(0, 0, w, h); ghost = null; },
      onFrame: (f, buf, t) => {
        const p = liveGram(buf, t, max); if (!isVowel(s)) return spectrumMap(f.level > -62 ? p : null, mic.sr);
        if (f.clarity > 0.7 && f.level > -55 && f.formants.length > 1) {
          const k = scale(), q = [f.formants[0] / k, f.formants[1] / k], l = trail[trail.length - 1]; trail.push(l ? [l[0] * 0.65 + q[0] * 0.35, l[1] * 0.65 + q[1] * 0.35] : q); trail = trail.slice(-40);
          ghost = Tract.fromFormants(trail[trail.length - 1], TONGUES, Score.dist); $('ghostKey').hidden = false;
        }
        vowelMap(trail);
      }
    });
    if (take && cur === s) handle(take.x, take.sr);
  };
  /* Untried sounds first, then the weakest, with older practice drifting back up. */
  $('nextUp').onclick = () => {
    const f = focus(), need = s => { const d = done(s), k = f.indexOf(s.ipa), pri = k < 0 ? 0 : 0.5 - k * 0.01; return (d ? (1 - d.avg) + Math.min(0.4, (Date.now() - d.t) / 864e5 * 0.06) : 0.8) + pri; };
    choose(SOUNDS.filter(s => s !== cur).sort((a, b) => need(b) - need(a))[0]);
  };

  /* ---------- Listen room ---------- */
  let con = CONTRASTS[0], trial = null, bag = [];
  const pairBtn = {};
  for (const c of CONTRASTS) { const b = make('button', { onclick: () => pick(c) }, make('span', { className: 'i', textContent: `${sym(c.a).replace(/\//g, '')}  ${sym(c.b).replace(/\//g, '')}` }), make('small', { textContent: c.pairs[0].join(', ') })); pairBtn[c.id] = b; $('pairs').append(b); }
  function paintPairs() { for (const c of CONTRASTS) { const b = pairBtn[c.id]; b.setAttribute('aria-pressed', c === con); b.classList.toggle('key', focus().includes(c.a) || focus().includes(c.b)); } }
  function pick(c) { con = c; bag = []; $('earTitle').textContent = `Only one sound differs: ${sym(c.a)} or ${sym(c.b)}.`; paintPairs(); deal(); }
  function deal() {
    if (!bag.length) bag = con.pairs.map(p => [p, Math.random()]).sort((a, b) => a[1] - b[1]).map(p => p[0]);
    trial = { pair: bag.pop(), ans: Math.random() < 0.5 ? 0 : 1, voice: VO.ALL[Math.floor(Math.random() * VO.ALL.length)], heard: false, done: false };
    $('earPlay').textContent = 'Play the word'; $('earSays').textContent = ''; $('earReal').hidden = $('earCredit').hidden = true;
    $('choices').replaceChildren(...trial.pair.map((w, i) => make('button', { onclick: () => answer(i), disabled: true }, w, make('small', { textContent: sym(i ? con.b : con.a) })))); stats();
  }
  $('earPlay').onclick = () => {
    if (trial.done) deal();
    trial.heard = true; tell(trial.pair[trial.ans], trial.voice); $('earPlay').textContent = 'Play again'; [...$('choices').children].forEach(b => { b.disabled = false; });
  };
  function answer(i) {
    if (!trial.heard) return;
    if (trial.done) return tell(trial.pair[i], trial.voice);
    trial.done = true; const ok = i === trial.ans, b = $('choices').children;
    b[trial.ans].classList.add('right'); if (!ok) b[i].classList.add('wrong');
    $('earSays').textContent = ok ? `Yes, “${trial.pair[i]}”.` : `It was “${trial.pair[trial.ans]}”. Press both words to compare them.`;
    /* Offered only after answering: different speakers would give the answer away. */
    const heard = trial.pair.filter(realWord); $('earReal').hidden = !heard.length; $('earReal').replaceChildren('Real speaker: ', ...heard.map(w => make('button', { textContent: w, lang: LANG.locale, onclick: () => tellReal(w, $('earCredit')) })));
    db.ears[sid(con.id)] = [...(db.ears[sid(con.id)] || []), ok ? 1 : 0].slice(-20); save(); $('earPlay').textContent = 'Next word'; stats();
  }
  function stats() {
    const l = db.ears[sid(con.id)] || [], y = l.reduce((a, b) => a + b, 0);
    $('earLog').replaceChildren(...l.map(v => make('i', { className: v ? 'y' : '' })));
    $('earStat').textContent = !l.length ? 'Guessing gives about half right. Aim for 9 out of 10.' : `${y} of your last ${l.length} right.` + (l.length >= 10 && y / l.length >= 0.9 ? ' Your ear has this one. Now try saying it.' : '');
  }

  /* ---------- Speak room ---------- */
  let line = LINES[0], lineTake = null; const lineBtn = [];
  LINES.forEach((l, i) => { const b = make('button', { onclick: () => read(l), textContent: l.text }); lineBtn[i] = b; $('lines').append(b); });
  const clean = w => w.toLowerCase().normalize('NFC').replace(/’/g, "'").replace(/[^\p{L}0-9']/gu, '');
  const NUM = { '3rd': 'third', '1st': 'first', '30': 'thirty', '10': 'ten', '4': 'four', '4:00': 'four' }, SAME = [['sea', 'see'], ['won', 'one'], ['two', 'to', 'too'], ['new', 'knew'], ['by', 'buy', 'bye'], ['red', 'read'], ['right', 'write'], ['your', "you're"], ['for', 'four'], ['sun', 'son'], ['their', 'there'], ['blue', 'blew'], ['would', 'wood'], ['our', 'hour']];
  const norm = w => { w = NUM[w] || clean(w); w = NUM[w] || w; const s = LANG.locale.startsWith('en') && SAME.find(g => g.includes(w)); return s ? s[0] : w; };
  /* French spaces its punctuation, so keep marks with the word before them. */
  const words = l => l.text.replace(/ ([?!;:])/g, '\u00a0$1').split(' ');
  function read(l) {
    if (active) active.stop();
    line = l; lineTake = null; $('lineGloss').textContent = l.gloss || ''; $('lineMine').hidden = $('tune2').hidden = $('tuneNote').hidden = true; $('lineResult').textContent = ''; $('lineHint').textContent = '';
    $('line').replaceChildren(...words(l).flatMap(w => [make('span', { textContent: w }), ' '])); lineBtn.forEach((b, i) => b.setAttribute('aria-pressed', LINES[i] === l));
  }
  if (LANG.tip) $('lineTip').textContent = LANG.tip;
  /* Longest common subsequence, so one missed word does not shift the rest. */
  function match(want, got) {
    const n = want.length, m = got.length, T = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = want[i] === got[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
    const hit = new Array(n).fill(false); let i = 0, j = 0;
    while (i < n && j < m) { if (want[i] === got[j]) { hit[i] = true; i++; j++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
    return hit;
  }
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Rec) { $('asr').disabled = true; $('asr').nextElementSibling.textContent = 'Word checking needs Chrome or Edge.'; }
  function melody(x, sr) {
    $('tune2').hidden = $('tuneNote').hidden = false;
    const an = DSP.analyze(x, sr, { ceiling: ceiling() }), { g, w, h } = sheet($('tune2')), fr = an.frames.filter(f => f.on), v = fr.filter(f => f.voiced && f.f0), mid = DSP.median(v.map(f => f.f0)); g.clearRect(0, 0, w, h);
    if (v.length < 10) { $('tuneNote').textContent = 'I could not follow your voice. Move closer and try again.'; return; }
    const st = v.map(f => 12 * Math.log2(f.f0 / mid)), a = fr[0].t, b = fr[fr.length - 1].t, top = Math.max(...v.map(f => f.level));
    v.forEach((f, i) => { if (Math.abs(st[i]) > 11) return; g.fillStyle = YOU; g.beginPath(); g.arc(16 + (f.t - a) / (b - a || 1) * (w - 32), h / 2 - st[i] / 11 * (h / 2 - 14), DSP.clamp(1.5 + (f.level - top + 28) / 5, 1.5, 7), 0, 7); g.fill(); });
    const range = DSP.quantile(st, 0.95) - DSP.quantile(st, 0.05);
    $('tuneNote').textContent = 'Your melody: height is pitch, thickness is loudness. ' + (range < 4 ? 'It is quite flat. Lift your pitch on the words that matter most.' : 'You have clear movement. Check that the peaks fall on the words that matter most.');
  }
  $('lineHear').onclick = () => tell(line.text); $('lineMine').onclick = () => lineTake && playSamples(lineTake.x, lineTake.sr);
  $('lineRec').onclick = async () => {
    if (active) { active.stop(); return; }
    const l = line, spans = [...$('line').children]; spans.forEach(s => { s.className = ''; }); $('lineResult').textContent = '';
    let rec = null, heard = null, ended = Promise.resolve();
    if ($('asr').checked && Rec) {
      rec = new Rec(); rec.lang = LANG.locale; rec.continuous = true; heard = { text: '', err: '' };
      rec.onresult = e => { heard.text = [...e.results].map(r => r[0].transcript).join(' '); }; rec.onerror = e => { heard.err = e.error; };
      ended = new Promise(r => { rec.onend = r; });
    }
    const take = await record({ button: $('lineRec'), hint: $('lineHint'), max: 14, tail: 1.3, onStart: () => { if (rec) try { rec.start(); } catch (e) { heard.err = 'start'; } } });
    if (!take || line !== l) { if (rec) rec.abort(); return; }
    lineTake = take; $('lineMine').hidden = false; melody(take.x, take.sr);
    if (!rec) { $('lineResult').textContent = 'Play the example, then your take. Listen for one difference at a time.'; return; }
    $('lineResult').textContent = 'Checking your words.'; if (heard.err !== 'start') { rec.stop(); await Promise.race([ended, new Promise(r => setTimeout(r, 5000))]); }
    if (line !== l) return;
    if (!heard.text) { $('lineResult').textContent = heard.err && heard.err !== 'no-speech' ? 'Speech recognition is not available right now. You can still compare by ear.' : 'No words were recognised. Speak a little louder and try again.'; return; }
    const hit = match(words(l).map(norm), heard.text.split(/\s+/).map(norm)); spans.forEach((s, i) => { s.className = hit[i] ? 'hit' : 'miss'; });
    const n = hit.filter(Boolean).length; $('lineResult').textContent = n === hit.length ? 'Every word was understood.' : `${n} of ${hit.length} words were understood. It heard: “${heard.text.trim()}”.`;
  };

  /* ---------- Stories ---------- */
  $('storyTab').hidden = !LANG.STORIES;
  if (LANG.STORIES) tale = (() => {
    const T = LANG.STORIES, DATA = STORYDATA, HOWTO = {
      i: 'Raise your tongue, spread your lips and hold it longer.', 'ɪ': 'Relax. Let your tongue drop a little and keep it short.', 'θ': 'Put your tongue tip between your teeth and blow softly.', s: 'Keep your tongue behind your teeth and make a sharp, thin hiss.',
      v: 'Rest your top teeth on your lower lip and hum.', w: 'Start with tight, round lips. Your teeth never touch your lip.' };
    let st = T.LIST[0], at = 0, ws = [], take = null, now = null, all = false, turnV = 0;
    const buttons = T.LIST.map(s => { const b = make('button', { onclick: () => open(s, 0) }, make('b', { textContent: s.title }), make('small')); $('tales').append(b); return b; });
    const said = s => Object.keys(db.stories[s.id] || {}).length, target = w => w.say.find(p => p === st.a || p === st.b), key = (v, t) => v + '/' + VO.slug(t);
    function paint() {
      T.LIST.forEach((s, i) => { buttons[i].setAttribute('aria-pressed', s === st); buttons[i].lastChild.textContent = `${sym(s.a)} and ${sym(s.b)}. ` + (said(s) ? `You have said ${said(s)} of ${s.lines.length} lines.` : `${s.lines.length} pictures.`); });
      const mine = db.stories[st.id] || {}; $('taleDots').replaceChildren(...st.lines.map((_, i) => make('i', { className: (i === at ? 'here ' : '') + (mine[i] !== undefined ? 'said' : '') }))); $('taleDots').setAttribute('aria-label', `Picture ${at + 1} of ${st.lines.length}. You have said ${said(st)} lines.`);
      $('taleBack').disabled = !at; $('taleNext').textContent = at < st.lines.length - 1 ? 'Next' : 'Next story'; $('taleAll').textContent = all ? 'Stop the story' : 'Play the whole story';
    }
    function open(s, i) {
      if (active) active.stop(); hush(); st = s; at = i; take = null; ws = T.words(s.marked[i]);
      $('taleTitle').textContent = s.title; $('taleKey').textContent = `Listen for ${sym(s.a)} and ${sym(s.b)}. They are marked under the words.`; $('scene').innerHTML = StoryArt.draw(s.id, i); $('taleMine').hidden = true; $('taleHint').textContent = s.id === 'ship' && !db.scale ? 'Tune to your voice first for a fairer check.' : ''; $('taleResult').replaceChildren();
      $('taleLine').replaceChildren(...ws.flatMap(w => { const q = target(w), b = make('button', { onclick: () => word(w) }, make('span', { textContent: w.text }), make('small', { textContent: q ? sym(q) : '\u00a0' })); if (q) b.className = q === st.a ? 'sa' : 'sb'; w.b = b; return [b, ' ']; })); paint();
    }
    /* What the mouth does, and when, for the clip that is playing. */
    const track = (list, times) => list.flatMap((w, i) => Follow.parts(w.say, times[i][0] / 1000, times[i][1] / 1000).map(q => ({ ...q, w })));
    function run(text, voice, list, times, rate = 1) { const go = all; hush(); all = go; clip.defaultPlaybackRate = rate; now = { q: track(list, times), list }; clip.src = VO.path(text, voice); $('noclip').hidden = true; clip.play().catch(e => { if (e.name !== 'AbortError') { all = false; paint(); $('noclip').textContent = 'This recording is missing. Run tools/make_voices.py to make it.'; $('noclip').hidden = false; } }); }
    function word(w) { all = false; paint(); const v = VO.voicesFor(w.key)[0]; run(w.key, v, [w], [DATA.words[key(v, w.key)]]); $('watchNote').textContent = `“${w.key}” is ${'/' + w.say.join('') + '/'}.`; }
    function line(rate) { const t = st.lines[at], vs = VO.voicesFor(t), v = vs[turnV++ % vs.length]; run(t, v, ws, DATA.times[key(v, t)], rate); $('watchNote').textContent = 'Press any word to hear it and see how it is made.'; }
    clip.addEventListener('ended', () => { if (!all) return; if (at < st.lines.length - 1) setTimeout(() => { if (all) { const keep = turnV - 1; open(st, at + 1); all = true; paint(); turnV = keep; line(1); } }, 700); else { all = false; paint(); } });
    const of = p => { const s = SOUNDS.find(q => q.ipa === p); return s || { ipa: p, voice: true, kind: 'vowel' }; }, shape = (q, t) => { const s = of(q.p), A = POSES[s.pose || q.p] || POSES.rest; return s.pose2 && s.kind === 'glide' ? Tract.blend(A, POSES[s.pose2], ease((t - q.t) / (q.end - q.t) * 1.4 - 0.2)) : A; };
    function frame() {
      const t = clip.currentTime, live = now && !clip.paused, q = live ? now.q : []; let i = q.findIndex(s => t < s.end); const s = i < 0 ? null : q[i];
      for (const w of ws) if (w.b) w.b.classList.toggle('now', !!(s && t >= s.t - 0.03 && s.w === w));
      if (!s) return tract.draw(POSES.rest, { still: !live && calm });
      const from = i ? q[i - 1] : null, lead = 0.06, gap = s.t - (from ? from.end : -1), start = from && gap < 0.12 ? shape(from, from.end) : POSES.rest, k = of(s.p), on = t >= s.t - 0.02;
      const p = Tract.blend(start, shape(s, Math.max(t, s.t)), ease((t - s.t + lead) / Math.min(0.11, lead + (s.end - s.t) * 0.6)));
      tract.draw(p, on ? { air: k.air || 'oral', voice: k.voice !== false, at: null } : {});
    }
    function verdict(r) {
      if (r.error) { $('taleResult').replaceChildren(make('p', { className: 'verdict', textContent: 'No reading' }), make('p', { textContent: r.error })); return; }
      const c = r.words.map((q, i) => q && { ...q, w: ws[i] }).filter(Boolean), good = c.filter(q => q.state === 'right'), bad = c.filter(q => q.state === 'wrong'), dim = c.filter(q => q.state === 'unsure'), names = l => l.map(q => `“${q.w.key}”`).join(', ');
      c.forEach(q => { q.w.b.classList.add(q.state); q.w.b.lastChild.textContent = sym(target(q.w)) + { right: ' ✓', wrong: ' ✗', unsure: ' ?' }[q.state]; });
      const out = [make('p', { className: 'verdict', textContent: bad.length ? `${good.length} of ${c.length} checked sounds were clear` : good.length ? 'Clear and well said' : 'I could not tell this time' })];
      for (const side of ['a', 'b']) { const l = bad.filter(q => q.want === side); if (l.length) { const p = st[side], o = st[side === 'a' ? 'b' : 'a']; out.push(make('p', {}, `${names(l)} sounded more like ${sym(o)} than ${sym(p)}. ${HOWTO[p]} `, make('button', { textContent: `Practise ${sym(p)}`, onclick: () => { choose(SOUNDS.find(s => s.ipa === p)); show('sounds'); } }))); } }
      if (dim.length) out.push(make('p', { textContent: `Not sure about ${names(dim)}. Play your take and compare.` }));
      out.push(make('p', { className: 'fine', textContent: `This checks only ${sym(st.a)} and ${sym(st.b)}, and it can be wrong. Trust your ear too.` })); $('taleResult').replaceChildren(...out);
    }
    /* Kept apart from the microphone, so a test can hand it a recording. */
    function hear(x, sr) {
      take = { x, sr }; $('taleMine').hidden = false; const pack = t => VO.voicesFor(t).map(v => ({ shape: DATA.shape[key(v, t)], times: DATA.times[key(v, t)] }));
      const f0 = DSP.median(Array.from({ length: 80 }, (_, i) => { const y = Math.floor(i / 80 * (x.length - sr * 0.05)), d = DSP.resample(x.subarray(y, y + Math.round(sr * 0.05)), sr, 10000), p = DSP.pitch(d, 10000, 0, 450); return p.clarity > 0.7 ? p.f0 : NaN; }));
      const r = Follow.check(st, ws, pack(st.lines[at]), st.lines.filter((_, i) => i !== at).map(pack), x, sr, db.scale || Score.guessScale(f0 || db.f0 || 120)); verdict(r);
      if (!r.error) { const c = r.words.filter(Boolean); (db.stories[st.id] = db.stories[st.id] || {})[at] = c.filter(q => q.state === 'right').length / c.length; save(); paint(); } return r;
    }
    $('taleHear').onclick = () => { all = false; paint(); line(1); }; $('taleSlow').onclick = () => { all = false; paint(); line(0.65); }; $('taleMine').onclick = () => take && playSamples(take.x, take.sr);
    $('taleBack').onclick = () => at && open(st, at - 1); $('taleNext').onclick = () => (at < st.lines.length - 1 ? open(st, at + 1) : open(T.LIST[(T.LIST.indexOf(st) + 1) % T.LIST.length], 0));
    $('taleAll').onclick = () => { if (all) { hush(); return; } open(st, 0); all = true; paint(); line(1); };
    $('hideWords').onchange = e => $('taleLine').classList.toggle('veil', e.target.checked);
    $('taleRec').onclick = async () => {
      if (active) { active.stop(); return; } open(st, at); const s = st, i = at, got = await record({ button: $('taleRec'), hint: $('taleHint'), max: 14, tail: 1.3 });
      if (!got || s !== st || i !== at) return; $('taleHint').textContent = 'Checking.'; await new Promise(r => setTimeout(r, 30)); if (s !== st || i !== at) return; $('taleHint').textContent = ''; hear(got.x, got.sr);
    };
    let look = 'side';
    function enter(on) { const m = $('mouth'); if (on && m.parentNode !== $('mouthSpot')) { look = (document.querySelector('[data-look][aria-pressed=true]') || {}).dataset?.look || 'side'; $('mouthSpot').append(m); if (tract.look) tract.look('side'); } else if (!on && m.parentNode === $('mouthSpot')) { $('looks').before(m); if (tract.look) tract.look(look); } }
    return { frame, enter, hear, open, stop: () => { now = null; if (all) { all = false; paint(); } }, get state() { return { st, at, all, now }; } };
  })();

  /* ---------- Tuning ---------- */
  const CAL = LANG.tune; let got = [];
  function calStep() { const done = got.length === 3; $('calPrompt').textContent = done ? 'All set.' : `${got.length + 1} of 3. ${CAL[got.length][1]}`; $('calRec').hidden = done; }
  $('tune').onclick = () => { if (active) active.stop(); got = []; $('calSays').textContent = ''; calStep(); $('cal').showModal(); };
  $('calClose').onclick = () => $('cal').close(); $('cal').addEventListener('close', () => { if (active) active.stop(); });
  $('calRec').onclick = async () => {
    const take = await record({ button: $('calRec'), hint: $('calSays'), max: 3 }); if (!take || !$('cal').open) return;
    const m = calMeasure(take.x, take.sr, CAL[got.length][0]); $('calSays').textContent = m; calStep();
  };
  function calMeasure(x, sr, k) {
    let an = DSP.analyze(x, sr), s = DSP.steady(an); if (s.f0 > 165) { an = DSP.analyze(x, sr, { ceiling: 5500 }); s = DSP.steady(an); }
    if (s.n < 15) return 'That was too short or too quiet. Hold it for a full second.';
    const r = s.F2 / s.F1, fits = k === 'i' ? r > 4.5 : k === 'ɑ' || k === 'a' ? r < 2.6 && s.F1 > 550 : s.F1 < 560 && s.F2 < 1700;
    if (!fits) return `That did not sound like ${CAL.find(c => c[0] === k)[1].match(/“[^“]+”/)[0]}. Try once more, a little stronger.`;
    got.push({ k, F1: s.F1, F2: s.F2, f0: s.f0 }); if (got.length < 3) return 'Got it.';
    db.scale = Score.calibrate(got); db.f0 = DSP.median(got.map(g => g.f0)); save(); choose(cur); paintTune(); return 'The vowel chart now fits your voice.';
  }
  function paintTune() { $('tune').textContent = db.scale ? 'Tune again' : 'Tune to my voice'; }

  /* ---------- Credits ---------- */
  $('credits').hidden = !Object.keys(REALS).length;
  $('credits').onclick = () => {
    if (!$('whoList').childElementCount) for (const [g, set] of Object.entries(REALS)) {
      const by = {}; for (const [k, r] of Object.entries(set)) (by[r.who + '|' + r.lic] = by[r.who + '|' + r.lic] || []).push([k, r]);
      $('whoList').append(make('h3', { textContent: g === 'sounds' ? 'Single sounds' : LANGS[g].name }), ...Object.values(by).sort((a, b) => b.length - a.length).map(l => make('details', {}, make('summary', {}, `${l[0][1].who}, ${l[0][1].lic}, ${l.length} ${l.length === 1 ? 'clip' : 'clips'}`), make('p', {}, 'Licence: ', licence(l[0][1])), make('p', {}, ...l.flatMap(([, r]) => [make('a', { href: pageOf(r).href, target: '_blank', rel: 'noopener', textContent: r.title }), make('br')])))));
    }
    $('who').showModal();
  };
  $('whoClose').onclick = () => $('who').close();

  /* ---------- Rooms ---------- */
  function show(v) {
    if (active) active.stop(); hush();
    for (const id of ['sounds', 'listen', 'speak', 'stories']) $(id).hidden = id !== v;
    document.querySelectorAll('nav button').forEach(b => (b.dataset.view === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    if (tale) tale.enter(v === 'stories');
    if (v === 'sounds') idleMap();
  }
  document.querySelectorAll('nav button').forEach(b => { b.onclick = () => show(b.dataset.view); });
  $('lang').append(...Object.values(LANGS).map(l => make('option', { value: l.code, textContent: l.name }))); $('lang').value = LANG.code; $('lang').onchange = e => { db.lang = e.target.value; save(); location.reload(); };
  document.querySelectorAll('.ipa, #choices, #line, #words, #word, #pairs, #lines').forEach(e => { e.lang = LANG.locale; });
  $('voices').textContent = `${VO.ALL.length} voices take turns: ${VO.ALL.join(', ')}. ${VO.studio ? VO.studio + ' is made with ElevenLabs, the others with TTS_ka' : 'All are made with TTS_ka'}. Variety trains your ear better than one voice.`;
  $('l1').append(...Object.keys(L1).map(k => make('option', { value: k, textContent: k }))); $('l1').value = L1[db.l1] ? db.l1 : '';
  $('l1').onchange = e => { db.l1 = e.target.value; save(); paintRail(); paintPairs(); };
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /SELECT|INPUT/.test(e.target.tagName) || $('cal').open || $('who').open) return;
    const k = e.key.toLowerCase();
    if (k === 'r') { if (!$('sounds').hidden) $('rec').click(); else if (!$('speak').hidden) $('lineRec').click(); else if (!$('stories').hidden) $('taleRec').click(); }
    if (!$('listen').hidden) { if (k === 'p') $('earPlay').click(); if ((k === '1' || k === '2') && !$('choices').children[k - 1].disabled) answer(k - 1); }
  });
  let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (!$('sounds').hidden && !active) idleMap(); }, 150); });
  paintTune(); paintPlay(); pick(CONTRASTS.find(c => focus().includes(c.a)) || CONTRASTS[0]); read(LINES[0]); choose(SOUNDS.find(s => s.ipa === focus()[0]) || SOUNDS[0]); requestAnimationFrame(loop);
  if (tale) tale.open(LANG.STORIES.LIST[0], 0);
  window.LAB = { tale, handle, choose, calMeasure, show, mic, match, norm, sounds: SOUNDS };
})();
