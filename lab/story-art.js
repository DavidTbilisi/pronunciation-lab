/* The pictures of the stories, drawn in code: small parts first, then one scene per line. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.StoryArt = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const INK = '#0f2f2b', CREAM = '#fff6dc', RED = '#dd5b4c', SUN = '#ffb52e', SEA = '#3f8f86', SEA2 = '#2c716a', SKY = '#cfe6e0', SAND = '#ecd6a4', GRASS = '#86b387', NIGHT = '#143a35', PINK = '#f0a99b', GREY = '#93a5a3';
  const g = (x, y, s, inside, o = {}) => `<g transform="translate(${x} ${y}) rotate(${o.turn || 0}) scale(${o.flip ? -s : s} ${s})">${o.move ? `<g class="mv-${o.move}">${inside}</g>` : inside}</g>`;
  const c = (x, y, r, f, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${more}/>`;
  const e = (x, y, a, b, f, more = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${more}/>`;
  const r = (x, y, w, h, f, q = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`;
  const p = (d, f = 'none', s = '', w = 4) => `<path d="${d}" fill="${f}" ${s ? `stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`;

  /* Eyes: open, shut, big or unwell. */
  const eye = (x, y, m, col = INK, q = 4) => m === 'shut' ? p(`M${x - q - 1} ${y}q${q + 1} ${q + 1} ${2 * q + 2} 0`, 'none', col, 2.5) : m === 'ill' ? p(`M${x - q} ${y - q}l${2 * q} ${2 * q}m0 ${-2 * q}l${-2 * q} ${2 * q}`, 'none', col, 2.5) : m === 'big' ? c(x, y, q * 1.9, '#fff', `stroke="${INK}" stroke-width="1.5"`) + c(x, y, q, INK) : c(x, y, q, col);
  /* Each part stands on y = 0. */
  const sheep = (x, y, s, o = {}) => { const face = o.mood === 'ill' ? '#7fa35f' : INK, lines = o.mood === 'ill' ? INK : CREAM;
    return g(x, y, s, (o.sit ? '' : [-26, -12, 14, 28].map(q => r(q - 4, -26, 8, 26, INK, 3)).join('')) + [[-34, -48, 20], [-22, -68, 21], [2, -76, 22], [26, -66, 20], [36, -46, 19], [20, -32, 21], [-6, -30, 22], [-26, -34, 20], [2, -52, 30]].map(q => c(...q, '#fffaf0')).join('')
      + p('M-34 -62q8 -10 18 -8M-4 -44q10 8 20 0M12 -70q10 -2 14 8', 'none', '#d9d3bd', 3) + e(38, -80, 9, 5, face, 'transform="rotate(-24 38 -80)"') + e(70, -80, 9, 5, face, 'transform="rotate(24 70 -80)"') + e(54, -66, 17, 22, face) + c(48, -86, 9, '#fffaf0') + c(60, -87, 9, '#fffaf0') + eye(47, -70, o.mood, lines, 3) + eye(61, -70, o.mood, lines, 3)
      + p(o.mood === 'ill' ? 'M48 -53q6 -6 12 0' : 'M48 -56q6 6 12 0', 'none', lines, 2.5), o); };
  /* Its waterline is y = 0. */
  const ship = (x, y, s, o = {}, on = '') => g(x, y, s, r(20, -112, 26, 40, SUN, 3) + r(20, -104, 26, 9, INK) + r(-16, -82, 84, 36, CREAM, 4) + [2, 26, 50].map(q => c(q, -64, 7, '#6fb0a6')).join('') + on + p('M-110 -46H112L88 22H-82Z', RED) + r(-108, -46, 218, 9, CREAM, 3) + [-52, -14, 24, 62].map(q => c(q, -16, 7, CREAM)).join(''), o);
  const sea = (y, col = SEA, col2 = SEA2) => { const wave = (h, f, a) => { let d = `M-40 ${h}`; for (let q = -40; q < 700; q += 80) d += `q20 ${-a} 40 0t40 0`; return p(d + 'V400H-40Z', f); }; return `<g class="mv-tide">${wave(y, col, 14)}</g><g class="mv-tide2">${wave(y + 34, col2, 12)}</g>`; };
  const lap = (y, col = SEA2) => { let d = `M-40 ${y}`; for (let q = -40; q < 700; q += 80) d += 'q20 -10 40 0t40 0'; return `<g class="mv-tide">${p(d + 'V400H-40Z', col)}</g>`; };
  const sky = (f = SKY, sun = true) => r(0, 0, 640, 360, f) + (sun ? c(548, 70, 34, SUN) : '');
  const cloud = (x, y, s, f = '#f4faf7') => g(x, y, s, c(-24, 0, 18, f) + c(0, -10, 24, f) + c(26, 0, 18, f) + r(-38, -2, 78, 20, f, 10));
  const fish = (x, y, s, col, o = {}) => g(x, y, s, p('M-22 0L-44 -15V15Z', col) + e(0, 0, 28, 17, col) + c(14, -4, 5, '#fff') + c(15, -4, 2.5, INK) + p('M-4 -6q8 6 0 13', 'none', '#0003', 3), o);
  const tea = (x, y, s) => g(x, y, s, p('M18 -26q18 0 14 14q-4 10 -18 8', 'none', '#fff', 6) + p('M-24 -34H22Q22 0 0 0Q-24 0 -24 -34Z', '#fff') + e(-1, -33, 22, 6, '#a5622f') + p('M-10 -46q-7 -9 0 -17M6 -46q-7 -9 0 -17', 'none', '#ffffffcc', 4));
  const mouse = (x, y, s, o = {}) => g(x, y, s, p('M-34 -10q-40 6 -44 -26', 'none', PINK, 6) + e(-6, -28, 36, 28, GREY) + e(-2, -18, 24, 16, '#b9c7c5') + c(8, -80, 17, GREY) + c(8, -80, 10, PINK) + c(44, -78, 17, GREY) + c(44, -78, 10, PINK) + p('M2 -54Q4 -78 28 -78Q62 -74 66 -48Q56 -28 28 -30Q4 -34 2 -54Z', GREY) + eye(30, -58, o.eyes) + eye(48, -58, o.eyes) + c(66, -50, 5, RED)
      + (o.open ? p('M36 -45Q54 -50 62 -40Q60 -16 46 -18Q34 -24 36 -45Z', '#7c2720') + p('M42 -25q8 -8 14 0q-8 9 -14 0Z', PINK) + r(48, -46, 6, 6, '#fff', 1) : p('M42 -42q8 6 16 -1', 'none', INK, 2.5)) + p('M60 -44l20 -5M60 -41l20 3', 'none', INK, 1.5) + e(12, -2, 13, 5, PINK) + e(-16, -2, 13, 5, PINK), o);
  const moth = (x, y, s, o = {}) => g(x, y, s, `<g class="mv-flap">${p('M0 -8C-20 -46 -58 -42 -50 -12Q-46 6 0 2Z', '#e9c987')}${p('M0 -8C20 -46 58 -42 50 -12Q46 6 0 2Z', '#e9c987')}${p('M0 0Q-40 6 -30 28Q-14 34 0 6Z', '#cf9f58')}${p('M0 0Q40 6 30 28Q14 34 0 6Z', '#cf9f58')}${c(-32, -16, 7, '#8a5a2b')}${c(32, -16, 7, '#8a5a2b')}</g>` + e(0, 4, 7, 22, '#6b4a2c') + c(0, -20, 10, '#6b4a2c') + p('M-4 -28q-4 -14 -14 -16M4 -28q4 -14 14 -16', 'none', '#6b4a2c', 3) + c(-4, -21, 3.2, '#fff') + c(4, -21, 3.2, '#fff') + c(-4, -21, 1.6, INK) + c(4, -21, 1.6, INK) + (o.smile ? p('M-3 -15q3 3 6 0', 'none', '#fff', 1.5) : ''), o);
  const book = (x, y, s) => g(x, y, s, r(-118, -68, 236, 68, RED, 7) + r(-106, -58, 226, 48, CREAM, 3) + p('M-104 -46H118M-104 -34H118M-104 -22H118', 'none', '#d8caa0', 2) + r(-118, -68, 16, 68, '#b8433a', 5));
  const cake = (x, y, s) => g(x, y, s, r(-42, -42, 84, 42, '#c98a4b', 5) + p('M-44 -44H44V-26q-7 9 -14 0q-8 9 -15 0q-7 9 -15 0q-8 9 -15 0q-7 9 -14 0q-8 9 -15 0Z', PINK) + [-20, 0, 20].map(q => r(q - 3, -66, 6, 23, '#fff') + `<path class="mv-flame" d="M${q} -84q8 10 0 17q-8 -7 0 -17Z" fill="${SUN}"/>`).join(''));
  const bubble = (x, y, w, h, inside, o = {}) => (o.think ? c(x + (o.dx || -w / 2 - 6), y + h / 2 + 16, 8, '#fff') + c(x + (o.dx || -w / 2 - 6) * 1.12, y + h / 2 + 36, 5, '#fff') : p(`M${x + (o.dx || 0) - 12} ${y + h / 2 - 4}l${o.tip || -16} 30l34 -30Z`, '#fff')) + e(x, y, w / 2, h / 2, '#fff') + inside;
  const note = (x, y, s, col = INK) => g(x, y, s, e(-8, 0, 9, 7, col) + r(-2, -36, 4, 36, col) + p('M0 -36q16 4 14 18', 'none', col, 4), { move: 'bob' });
  const wheel = (x, y, q, o = {}) => g(x, y, q / 30, c(0, 0, 30, INK) + c(0, 0, 20, '#fff') + `<g class="${o.spin ? 'mv-spin' : ''}">${p('M-19 0H19M0 -19V19M-13 -13L13 13M13 -13L-13 13', 'none', '#9fb5af', 3)}</g>` + c(0, 0, 6, RED));
  const face = (o = {}) => p('M-22 -4Q-26 -34 0 -34Q26 -34 22 -4L24 16H-24Z', '#5b3423') + c(0, 0, 21, '#d99a72') + p('M-21 -4Q-10 -22 21 -8Q20 -28 0 -28Q-20 -26 -21 -4Z', '#5b3423') + eye(-7, 0, o.mood, INK, 2.8) + eye(8, 0, o.mood, INK, 2.8) + (o.shout ? e(1, 11, 5, 6, '#7c2720') : p('M-6 9q7 6 13 0', 'none', INK, 2.5));
  const vera = (x, y, s, o = {}) => g(x, y, s, r(-13, -34, 10, 34, INK, 3) + r(4, -34, 10, 34, INK, 3) + p('M-20 -92H20L28 -26H-28Z', RED) + p('M-17 -84L-34 -48', 'none', '#c24c3f', 11) + (o.wave ? `<g class="mv-wave">${p('M17 -86L38 -118', 'none', '#c24c3f', 11)}${c(41, -123, 7, '#d99a72')}</g>` : p('M17 -84L36 -50', 'none', '#c24c3f', 11) + c(38, -46, 6, '#d99a72')) + c(-36, -44, 6, '#d99a72') + g(0, -112, 1, face(o)), o);
  /* Its wheels touch y = 0. `lost` leaves off the front wheel, `driver` sits at the window. */
  const van = (x, y, s, o = {}) => g(x, y, s, p('M-128 -34V-122Q-128 -138 -112 -138H52Q72 -138 84 -118L104 -84Q128 -80 128 -58V-24H-128Z', '#fffdf6') + p('M-128 -56H128V-24H-128Z', '#d8e4df') + p('M36 -122H54Q64 -122 72 -108L88 -80H36Z', '#8fc4ba') + (o.driver || '') + r(-104, -122, 58, 40, '#8fc4ba', 4) + r(-34, -122, 56, 40, '#8fc4ba', 4) + c(118, -56, 7, SUN) + p('M-120 -44l14 5M-86 -104l10 12l-4 8M100 -36h18', 'none', '#b88a5c', 4) + p('M-108 -24a34 34 0 0 1 68 0ZM40 -24a34 34 0 0 1 68 0Z', '#a9bdb6') + wheel(-74, -26, 26, o) + (o.lost ? c(74, -26, 8, INK) : wheel(74 + (o.loose ? 3 : 0), -26, 26, o)), o);
  const whale = (x, y, s, o = {}) => g(x, y, s, `<g class="mv-spout">${p('M-34 -78q-2 -26 -20 -30M-34 -78q2 -26 20 -30M-34 -78V-116', 'none', '#eaf7f3', 6)}</g>` + p('M96 -20Q120 -30 124 -62Q104 -66 98 -50Q92 -72 70 -66Q76 -40 90 -22Z', '#35607d') + p('M-104 -10Q-108 -72 -34 -74Q34 -74 92 -26Q104 -14 92 0Q40 34 -40 30Q-98 26 -104 -10Z', '#35607d') + p('M-103 0Q-60 22 0 14Q-20 32 -44 30Q-96 26 -103 0Z', '#d9e8ea') + eye(-66, -26, o.mood, '#fff', 5) + (o.mood ? '' : c(-67, -26, 2.5, INK)) + p('M-100 -2q18 12 34 4', 'none', '#fff', 3) + p('M-18 4q6 26 -16 32q-8 -18 -2 -32Z', '#2a4f68'), o);
  const house = (x, y, s, col, roof) => g(x, y, s, r(-30, -52, 60, 52, col) + p('M-38 -50L0 -86L38 -50Z', roof) + r(-8, -26, 16, 26, INK, 2) + r(-23, -42, 13, 13, SUN) + r(10, -42, 13, 13, SUN));
  const road = y => r(0, y, 640, 360 - y, '#8c9c97') + p(`M20 ${y + 34}H620`, 'none', '#f4faf7', 5).replace('/>', ' stroke-dasharray="34 26"/>');
  const wind = (x, y, s) => g(x, y, s, p('M0 0H96q22 -2 18 -20q-8 -14 -22 -4M14 18H140q18 2 14 18q-8 12 -20 2M-8 36H70', 'none', '#f4faf7', 5), { move: 'gust' });
  const rain = () => `<g class="mv-rain">${Array.from({ length: 34 }, (_, i) => p(`M${(i * 97) % 700 - 20} ${(i * 61) % 380 - 40}l-10 26`, 'none', '#7fa9b5', 3)).join('')}</g>`;
  const grass = (y, f = GRASS) => p(`M0 ${y}Q160 ${y - 26} 320 ${y}T640 ${y - 6}V360H0Z`, f);

  const SCENES = {
    ship: [
      () => sky() + cloud(130, 70, 1) + sea(196) + p('M0 300Q180 244 420 290T640 330V360H0Z', SAND) + sheep(210, 306, 1.35, { sit: 1 }) + c(470, 330, 9, PINK) + p('M392 322l12 -7l12 7l-5 12h-14Z', '#fff'),
      () => sky() + cloud(420, 66, 0.9) + sea(196) + ship(414, 226, 1.45, { move: 'rock' }) + lap(240) + p('M0 286Q110 260 230 320L250 360H0Z', SAND) + sheep(82, 312, 1),
      () => sky() + cloud(100, 64, 0.9) + sea(214) + ship(330, 244, 1.5, { move: 'rock' }, sheep(-66, -40, 0.72, { sit: 1 })) + lap(258) + p('M560 360V268H640V360Z', '#9a7449') + p('M572 268V228M626 268V228', 'none', '#7a5a37', 9) + p('M142 262q-40 -6 -76 4M150 286q-50 -4 -104 6', 'none', '#eaf7f3', 5),
      () => sky('#a9c6c4', false) + cloud(150, 60, 1.3, '#7f9c9b') + cloud(430, 50, 1.5, '#7f9c9b') + sea(196) + ship(320, 236, 1.5, { turn: -19, move: 'pitch' }, sheep(-66, -40, 0.72, { sit: 1, mood: 'ill' })) + p('M-20 312Q60 210 170 270Q120 262 110 296Q220 330 320 300T660 300V360H-20Z', SEA2) + p('M40 262q50 -34 104 0', 'none', '#eaf7f3', 6),
      () => sky() + sea(216) + ship(214, 250, 1.5, { move: 'rock' }, sheep(-22, -42, 0.8, { sit: 1 })) + lap(264) + tea(458, 176, 1.35) + fish(458, 200, 1, SUN, { turn: -78, move: 'bob' }) + [[404, 262, RED], [548, 246, PINK], [478, 288, SUN], [574, 306, RED], [402, 324, PINK]].map(q => fish(q[0], q[1], 0.95, q[2], { flip: 1, move: 'bob' })).join(''),
      () => sky(NIGHT, false) + c(520, 78, 40, CREAM) + c(504, 68, 7, '#e8dcb4') + c(532, 92, 9, '#e8dcb4') + [[60, 50], [150, 90], [240, 40], [340, 80], [420, 36], [600, 150], [90, 140]].map(q => c(q[0], q[1], 2.6, CREAM)).join('') + sea(216, '#1f5a54', '#17463f') + ship(236, 252, 1.5, { move: 'rock' }, sheep(-66, -40, 0.76, { sit: 1, mood: 'shut' })) + lap(268, '#17463f') + p('M470 246h100M486 268h70M450 292h130M496 316h50', 'none', '#fff6dcaa', 5) + `<g fill="${CREAM}" font-family="sans-serif" font-weight="700" class="mv-bob"><text x="222" y="118" font-size="20">z</text><text x="240" y="96" font-size="27">z</text><text x="262" y="68" font-size="35">z</text></g>`
    ],
    moth: [
      () => r(0, 0, 640, 360, '#e7d9b8') + r(0, 268, 640, 92, '#a9794a') + r(0, 268, 640, 9, '#8d6238') + book(312, 270, 1.6) + mouse(304, 162, 1.15),
      () => r(0, 0, 640, 360, '#e7d9b8') + r(0, 288, 640, 72, '#a9794a') + mouse(286, 292, 2, { eyes: 'big' }) + moth(338, 116, 1.1),
      () => r(0, 0, 640, 360, '#f0c9a8') + r(0, 300, 640, 60, '#a9794a') + mouse(196, 330, 3.1, { open: 1 }) + moth(520, 170, 1, { move: 'bob' }),
      () => r(0, 0, 640, 360, '#e7d9b8') + r(0, 300, 640, 60, '#a9794a') + mouse(70, 306, 1.6, { open: 1 }) + moth(306, 232, 1.25, { move: 'bob' }) + bubble(470, 104, 230, 150, moth(420, 108, 0.62) + p('M456 108h30m-11 -10l12 10l-12 10', 'none', INK, 5) + mouse(512, 134, 0.62, { eyes: 'shut' }) + p('M494 58q10 -14 20 0q0 9 -10 13v4m0 9v1', 'none', RED, 5), { think: 1, dx: -96 }),
      () => r(0, 0, 640, 360, '#e7d9b8') + r(0, 300, 640, 60, '#a9794a') + mouse(110, 306, 1.7, { eyes: 'big' }) + moth(400, 236, 1.6, { smile: 1, move: 'bob' }) + bubble(490, 92, 190, 136, cake(490, 148, 1.15), { dx: -40, tip: -20 }),
      () => r(0, 0, 640, 360, '#f0c9a8') + p('M0 40Q80 96 160 44T320 44T480 44T640 40', 'none', INK, 3) + [[40, 62, RED], [120, 66, SUN], [200, 60, SEA], [280, 66, RED], [360, 62, SUN], [440, 66, SEA], [520, 60, RED], [600, 54, SUN]].map(q => p(`M${q[0] - 13} ${q[1]}h26l-13 26Z`, q[2])).join('') + r(0, 288, 640, 72, '#a9794a') + mouse(120, 296, 1.7, { open: 1, eyes: 'shut' }) + cake(362, 292, 1.5) + moth(508, 214, 1.4, { smile: 1, move: 'bob' }) + note(262, 150, 1.1) + note(306, 122, 0.8, RED)
    ],
    van: [
      () => sky() + cloud(110, 74, 1) + grass(236) + road(262) + van(366, 306, 1.35) + vera(130, 312, 1.4),
      () => sky() + grass(110) + road(262) + g(320, 312, 2.5, `<g class="mv-pitch">${van(-36, 0, 1, { loose: 1 })}</g>`) + p('M446 184q-20 12 -24 30M560 184q20 12 24 30M462 332q-14 -4 -22 -14M546 332q14 -4 22 -14', 'none', RED, 6),
      () => sky('#a3bcbb', false) + cloud(140, 60, 1.4, '#7f9593') + cloud(400, 44, 1.6, '#7f9593') + grass(240, '#6d9a75') + road(266) + van(196, 306, 1.15, { lost: 1, turn: 5 }) + wheel(500, 280, 38, { spin: 1 }) + p('M400 262h42M388 284h50M404 306h38', 'none', '#f4faf7', 5) + wind(330, 120, 1.3) + rain(),
      () => sky() + grass(214) + house(290, 226, 1.05, CREAM, RED) + house(388, 222, 1.25, '#f3cfa0', SEA2) + house(490, 226, 1.1, CREAM, SUN) + house(584, 230, 1.2, '#f0b8a8', INK) + road(262) + vera(92, 322, 1.45, { wave: 1, shout: 1 }) + wheel(456, 288, 34, { spin: 1 }) + p('M352 272h46M338 294h54', 'none', '#f4faf7', 5),
      () => sky() + cloud(110, 66, 1) + sea(196) + whale(290, 250, 1.7, { move: 'rock' }) + g(500, 118, 1, wheel(0, 0, 44), { move: 'bob' }) + p('M-40 300Q100 270 220 298T460 296T680 300V360H-40Z', SEA2),
      () => sky() + cloud(470, 60, 0.9) + grass(236) + road(262) + p('M20 220h60M8 250h64', 'none', '#f4faf7', 6) + van(268, 312, 1.5, { spin: 1, move: 'rattle', driver: g(52, -76, 0.34, whaleHead()) }) + vera(548, 314, 1.4, { wave: 1, flip: 1 })
    ]
  };
  /* The driver: just a big happy head that fills the front window. */
  function whaleHead() { return p('M-52 4V-70Q-44 -124 14 -120Q78 -108 84 -30Q80 -4 60 4Z', '#35607d') + p('M10 4Q60 0 84 -34Q84 0 60 4Z', '#d9e8ea') + c(40, -66, 11, '#fff') + c(43, -66, 5.5, INK) + p('M34 -20q26 6 44 -18', 'none', '#fff', 6); }
  /* A frame for one scene. The words under it already say what it shows. */
  const draw = (id, i) => `<svg viewBox="0 0 640 360" aria-hidden="true">${SCENES[id][i]()}</svg>`;
  return { draw, count: id => SCENES[id].length };
});
