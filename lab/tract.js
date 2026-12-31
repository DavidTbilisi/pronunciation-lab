/* A side view of the mouth, drawn as SVG and driven by articulator positions. The face looks left. */
(function (root) {
  'use strict';
  /* Tongue points run from the root to the tip. jaw, round, close (lips), dental and velum go from 0 to 1. `at` marks the key spot. */
  const P = (t, o = {}) => ({ t, jaw: 0.25, round: 0, close: 0, dental: 0, velum: 0, groove: 0, sides: 0, ...o });
  const POSES = {
    rest: P([[372, 392], [360, 292], [306, 240], [240, 234], [190, 250], [158, 264]], { jaw: 0.15, velum: 0.7 }),
    i: P([[344, 392], [336, 272], [290, 196], [236, 186], [190, 218], [158, 256]], { jaw: 0.08, sides: 0.7, at: [250, 176] }),
    'ɪ': P([[352, 392], [343, 278], [293, 212], [236, 203], [189, 230], [157, 262]], { jaw: 0.2, at: [250, 190] }),
    e: P([[358, 392], [345, 282], [294, 222], [236, 213], [188, 237], [157, 266]], { jaw: 0.32 }),
    'ɛ': P([[364, 392], [349, 288], [296, 234], [236, 226], [188, 248], [157, 272]], { jaw: 0.45, at: [250, 205] }),
    'æ': P([[372, 394], [353, 300], [298, 257], [236, 250], [188, 268], [158, 286]], { jaw: 0.75, at: [250, 215] }),
    a: P([[380, 394], [364, 300], [308, 260], [244, 258], [192, 276], [161, 290]], { jaw: 0.8 }),
    'ɑ': P([[394, 390], [382, 300], [322, 256], [252, 266], [198, 286], [168, 298]], { jaw: 0.9, at: [396, 330] }),
    'ɔ': P([[393, 388], [380, 286], [326, 236], [257, 252], [202, 278], [172, 292]], { jaw: 0.65, round: 0.6, at: [370, 230] }),
    o: P([[384, 390], [374, 276], [320, 224], [254, 234], [199, 260], [168, 278]], { jaw: 0.45, round: 0.6 }),
    'ʊ': P([[380, 390], [370, 268], [320, 210], [253, 220], [198, 250], [168, 270]], { jaw: 0.28, round: 0.55, at: [328, 192] }),
    u: P([[376, 390], [368, 256], [324, 193], [257, 204], [202, 243], [174, 268]], { jaw: 0.14, round: 1, at: [330, 185] }),
    'ʌ': P([[376, 392], [363, 292], [307, 243], [241, 244], [190, 262], [160, 278]], { jaw: 0.5, at: [300, 205] }),
    'ɝ': P([[390, 388], [364, 280], [306, 212], [246, 187], [206, 212], [186, 246]], { jaw: 0.22, round: 0.35, sides: 0.9, at: [245, 178] }),
    p: P([[374, 392], [360, 292], [306, 242], [240, 240], [190, 256], [158, 270]], { jaw: 0.1, close: 1, at: [104, 248] }),
    t: P([[372, 392], [360, 286], [302, 234], [240, 222], [194, 220], [165, 216]], { jaw: 0.1, at: [165, 212] }),
    k: P([[374, 390], [366, 246], [328, 180], [262, 204], [200, 246], [166, 266]], { jaw: 0.2, at: [328, 178] }),
    'ŋ': P([[374, 390], [370, 262], [338, 192], [266, 208], [200, 246], [166, 266]], { jaw: 0.2, velum: 1, at: [345, 192] }),
    f: P([[372, 392], [360, 290], [304, 240], [240, 236], [190, 252], [158, 266]], { jaw: 0.12, dental: 1, at: [126, 254] }),
    'θ': P([[366, 392], [354, 290], [300, 242], [238, 236], [182, 248], [122, 259]], { jaw: 0.3, at: [130, 257] }),
    s: P([[366, 392], [354, 286], [300, 230], [238, 220], [186, 219], [159, 234]], { jaw: 0.02, sides: 0.6, groove: 0.9, at: [176, 208] }),
    'ʃ': P([[364, 392], [350, 278], [298, 212], [238, 193], [198, 205], [174, 236]], { jaw: 0.06, round: 0.6, sides: 0.6, groove: 0.5, at: [200, 190] }),
    l: P([[384, 390], [372, 286], [304, 242], [240, 242], [190, 232], [163, 215]], { jaw: 0.3, sides: -1.1, at: [163, 212] }),
    /* French and Georgian */
    x: P([[374, 390], [368, 250], [330, 191], [264, 210], [201, 248], [166, 268]], { jaw: 0.25, at: [332, 184] }),
    q: P([[380, 388], [395, 226], [354, 196], [272, 226], [204, 254], [168, 272]], { jaw: 0.3, at: [392, 226] }),
    'ʁ': P([[382, 388], [386, 246], [344, 214], [270, 228], [203, 254], [168, 270]], { jaw: 0.3, at: [388, 228] }),
    'ɲ': P([[352, 392], [342, 262], [292, 176], [238, 178], [194, 222], [162, 262]], { jaw: 0.15, velum: 1, sides: 0.6, at: [265, 166] }),
    r: P([[374, 392], [362, 288], [304, 242], [240, 238], [194, 228], [170, 217]], { jaw: 0.2, at: [170, 212] })
  };
  POSES['ɹ'] = { ...POSES['ɝ'], round: 0.55 };
  POSES.b = POSES.p; POSES.m = { ...POSES.p, velum: 1 }; POSES.d = POSES.t; POSES.n = { ...POSES.t, velum: 1 };
  POSES.g = POSES.k; POSES.v = POSES.f; POSES['ð'] = POSES['θ']; POSES.z = POSES.s; POSES['ʒ'] = POSES['ʃ'];

  POSES.y = { ...POSES.i, round: 1, at: [250, 176] }; POSES['ɥ'] = POSES.y; POSES.j = POSES.i; POSES.w = POSES.u;
  POSES['ø'] = { ...POSES.e, round: 0.85, at: [250, 200] }; POSES['œ'] = { ...POSES['ɛ'], round: 0.6 }; POSES.e.at = [250, 198]; POSES.a.at = [250, 220]; POSES.o.at = [350, 212];
  POSES['ɛ̃'] = { ...POSES['æ'], velum: 1 }; POSES['ɑ̃'] = { ...POSES['ɑ'], round: 0.3, velum: 1 }; POSES['ɔ̃'] = { ...POSES.o, round: 0.85, velum: 1 };
  /* British English */
  POSES['ɒ'] = { ...POSES['ɑ'], jaw: 0.8, round: 0.45 }; POSES['ɔː'] = { ...POSES.o, jaw: 0.4, round: 0.8 };
  POSES['ɜ'] = P([[370, 392], [357, 286], [303, 229], [241, 229], [191, 252], [160, 273]], { jaw: 0.32, at: [300, 200] }); POSES['ə'] = POSES['ɜ'];
  POSES['ɣ'] = POSES.x; POSES['χ'] = POSES['ʁ'];

  const mix = (a, b, u) => a + (b - a) * u;
  const mixPts = (a, b, u) => a.map((p, i) => [mix(p[0], b[i][0], u), mix(p[1], b[i][1], u)]);
  function blend(a, b, u) {
    const o = { t: mixPts(a.t, b.t, u) };
    for (const k of ['jaw', 'round', 'close', 'dental', 'velum', 'groove', 'sides']) o[k] = mix(a[k], b[k], u);
    return o;
  }
  /* Smooth curve through points (Catmull-Rom as Béziers). */
  function curve(p, move = true) {
    let d = move ? `M${p[0]}` : `L${p[0]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += `C${[b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(v => v.toFixed(1))}`;
    }
    return d;
  }
  const PALATE = [[152, 213], [168, 212], [190, 192], [225, 173], [265, 164], [300, 166], [330, 177]];
  const VUP = [[322, 150], [370, 156], [412, 172], [417, 194], [400, 226], [386, 210], [360, 190], [326, 177]];
  const VDN = [[322, 150], [360, 170], [385, 208], [388, 246], [376, 264], [365, 238], [350, 206], [326, 177]];
  const roof = x => { for (let i = 1; i < PALATE.length; i++) if (x <= PALATE[i][0]) { const a = PALATE[i - 1], b = PALATE[i]; return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0])); } return 200; };

  function tongue(p) {
    const j = p.jaw * 44, T = p.t[5];
    return curve([[388, 446], ...p.t]) + curve([[T[0], T[1]], [T[0] + 10, T[1] + 13], [Math.max(196, T[0] + 38), 306 + j * 0.8], [250, 352 + j * 0.6], [330, 420 + j * 0.2], [362, 452]], false) + 'Z';
  }

  root.Tract = function (host) {
    host.innerHTML = `<svg viewBox="0 20 450 490" role="img" aria-label="Side view of the mouth, facing left">
      <path class="t-skin" data-k="skin"/><path class="t-cav" d="M58,178C90,150 130,112 250,96C350,88 420,120 424,190L424,480L356,480L340,440L200,340L132,300L104,250L150,214L190,192L265,164L330,177L322,150L200,152L110,172Z" data-k="cav"/>
      <path class="t-spine" d="M424,150L424,500"/>
      <path class="t-tongue" data-k="tongue"/><path class="t-ghost" data-k="ghost"/>
      <path class="t-tooth" d="M130,204L125,250Q131,257 138,252L153,213Z"/><path class="t-tooth" data-k="low"/>
      <path class="t-bone" d="${curve(PALATE)}"/><path class="t-velum" data-k="velum"/>
      <path class="t-lip" data-k="up"/><path class="t-lip" data-k="dn"/>
      <path class="t-air" data-k="air"/><g data-k="folds"><path class="t-fold" d="M360,470Q376,462 389,470"/><path class="t-fold" d="M421,470Q408,462 393,470"/><path class="t-wave" data-k="wave"/></g>
      <circle class="t-at" r="13" data-k="at"/>
      <g class="t-labels"><path d="M232,82L246,160M352,82L372,166"/><text x="190" y="76">Hard palate</text><text x="318" y="76">Soft palate</text><path d="M112,196L160,208" style="display:none"/><text x="148" y="194" text-anchor="end">Ridge</text><text x="262" y="318" data-k="tl">Tongue</text><text x="346" y="488" text-anchor="end">Vocal folds</text><text x="196" y="140" class="in">Nose</text></g></svg>`;
    const el = {}; host.querySelectorAll('[data-k]').forEach(n => { el[n.dataset.k] = n; });
    let phase = 0;
    function draw(p, o = {}) {
      const j = p.jaw * 44, pr = p.round * 16;
      const gap = Math.max(0, (j + 10) * (1 - 0.6 * p.round) * (1 - p.close));
      const ux = 107 - pr, uy = 234, lx = mix(109 - pr, 121, p.dental), ly = mix(uy + 27 + gap, 270, p.dental);
      el.skin.setAttribute('d', `M96,20C92,60 90,74 82,92C66,124 44,146 38,160C36,174 60,176 80,180C90,184 92,200 ${ux - 8},222L${ux + 10},250L150,250L150,290L${lx + 12},${ly + 4}C${lx - 6},${ly + 22} ${lx + 2},${ly + 34} ${100},${ly + 52}C88,${ly + 82} 104,${386 + j * 0.8} 150,${398 + j * 0.8}C220,${412 + j * 0.6} 292,430 306,510L450,510L450,20Z`);
      el.cav.setAttribute('d', `M58,176C90,150 130,112 250,96C350,88 420,120 424,190L424,482L358,482L346,440L250,${356 + j * 0.6}L160,${312 + j}L${lx + 4},${ly - 8}L${ux + 4},${uy + 10}L128,214L152,213L190,192L225,173L265,164L330,177L322,150L200,152L110,170Z`);
      el.tongue.setAttribute('d', tongue(p));
      el.low.setAttribute('d', `M136,${264 + j}Q142,${258 + j} 148,${264 + j}L158,${308 + j}L134,${308 + j}Z`);
      el.velum.setAttribute('d', curve(mixPts(VUP, VDN, p.velum)) + 'Z');
      const lip = (x, y, s) => `M${x + 20},${y - 9 * s}C${x + 6},${y - 20 * s} ${x - 17},${y - 10 * s} ${x - 15},${y + 3 * s}C${x - 13},${y + 15 * s} ${x + 8},${y + 16 * s} ${x + 19},${y + 9 * s}Z`;
      el.up.setAttribute('d', lip(ux, uy, 1)); el.dn.setAttribute('d', lip(lx, ly, -1));
      el.tl.setAttribute('y', 312 + j * 0.3);
      const t = p.t, m = q => [q[0], (roof(q[0]) + q[1]) / 2];
      const down = [[392, 500], [400, 440], [404, 350], [398, 268]];
      const path = o.air === 'nasal' || o.air === 'both' ? [...down.slice(0, 3), [404, 250], [402, 180], [340, 122], [220, 118], [120, 146], [44, 190]]
        : o.air === 'block' ? [...down, ...(o.at && o.at[0] > 300 ? [[384, 236]] : o.at && o.at[0] > 140 ? [[340, 214], m(t[2]), m(t[3])] : [[340, 214], m(t[2]), m(t[3]), m(t[4]), [140, 256]])]
        : [...down, [346, 216], m(t[2]), m(t[3]), m(t[4]), [mix(140, 118, p.dental), (uy + ly) / 2 + 2], [70, (uy + ly) / 2 + 6], [20, (uy + ly) / 2 + 12]];
      el.air.style.display = o.air ? '' : 'none';
      if (o.air) { el.air.setAttribute('d', curve(path)); el.air.setAttribute('stroke-dashoffset', o.air === 'block' ? 0 : -phase * 1.6); }
      el.air.classList.toggle('blocked', o.air === 'block');
      phase += o.still ? 0 : 1;
      el.folds.classList.toggle('on', !!o.voice);
      if (o.voice) { const a = 5 + 3 * Math.sin(phase * 0.7); let d = 'M362,452'; for (let i = 1; i <= 8; i++) d += `Q${362 + i * 7 - 3.5},${452 + (i % 2 ? -a : a)} ${362 + i * 7},452`; el.wave.setAttribute('d', d); }
      el.at.style.display = o.at ? '' : 'none';
      if (o.at) { el.at.setAttribute('cx', o.at[0]); el.at.setAttribute('cy', o.at[1]); }
      el.ghost.style.display = o.ghost ? '' : 'none';
      if (o.ghost) el.ghost.setAttribute('d', curve(o.ghost.t));
    }
    return { draw };
  };
  /* Estimate a tongue posture from two resonances by blending the known vowels around them. */
  root.Tract.fromFormants = function (F, vowels, dist) {
    let out = null, sum = 0;
    for (const [k, v] of Object.entries(vowels)) {
      if (k === 'ɝ' || !POSES[k]) continue;
      const w = 1 / (dist(F, v) ** 3 + 0.02); sum += w;
      out = out ? blend(out, POSES[k], w / sum) : POSES[k];
    }
    return out;
  };
  /* Georgian vowels sit between the standard points. */
  for (const [k, a, b] of [['ä', 'a', 'ɑ'], ['e̞', 'e', 'ɛ'], ['o̞', 'o', 'ɔ']]) POSES[k] = blend(POSES[a], POSES[b], 0.5);
  /* The highest point of the tongue's body: the thing a vowel chart maps. */
  root.Tract.peak = function ({ t }) {
    let best = [0, 1e9];
    for (let i = 1; i < 4; i++) for (let k = 0; k <= 20; k++) {
      const u = k / 20, [a, b, c, d] = [t[i - 1], t[i], t[i + 1], t[i + 2]];
      const q = [0, 1].map(n => 0.5 * (2 * b[n] + (c[n] - a[n]) * u + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * u * u + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * u ** 3)); if (q[1] < best[1]) best = q;
    }
    return best;
  };
  /* The tongue for any place on the chart (across 0-1, down 0-3), mixed from its four corners. */
  root.Tract.fromChart = function ([x, y], round = 0) {
    const v = Math.max(0, Math.min(1, y / 3)), left = 0.509 * v, u = Math.max(0, Math.min(1, (x - left) / (1 - left)));
    return { ...blend(blend(POSES.i, POSES.u, u), blend(POSES.a, POSES['ɑ'], u), v), round };
  };
  root.Tract.POSES = POSES; root.Tract.blend = blend;
})(typeof self !== 'undefined' ? self : this);
