/* The voice box, drawn from the front (cut open) and from above (as a doctor sees it, front of the neck at the top). */
(function (root) {
  'use strict';
  const mix = (a, b, u) => a + (b - a) * u, SAYS = { shut: 'Shut tight: no air passes', on: 'Buzzing: voice on (slowed down)', open: 'Open: voice off' };
  const DEFS = id => `<defs><linearGradient id="${id}t" x1="0" x2="1"><stop offset="0" stop-color="#7d2a2c"/><stop offset=".5" stop-color="#e79a92"/><stop offset="1" stop-color="#7d2a2c"/></linearGradient>
    <linearGradient id="${id}e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efaaa2"/><stop offset=".6" stop-color="#c9665f"/><stop offset="1" stop-color="#6b1f22"/></linearGradient>
    <linearGradient id="${id}c" x1="0" x2="1"><stop offset="0" stop-color="#8d9a9e"/><stop offset=".5" stop-color="#e3eaec"/><stop offset="1" stop-color="#7f8c91"/></linearGradient>
    <radialGradient id="${id}w"><stop offset=".55" stop-color="#df7268"/><stop offset="1" stop-color="#a8433d"/></radialGradient></defs>`;

  root.Larynx = function (small, big) {
    small.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${DEFS('ls')}<clipPath id="lsh"><path data-k="clip"/></clipPath>
      <circle cx="50" cy="50" r="48" fill="url(#lsw)" stroke="#fff" stroke-width="2"/>
      <path d="M22,80Q50,90 78,80Q72,93 50,94Q28,93 22,80Z" fill="#6b1a1c"/>
      <path d="M46,28Q22,34 18,58Q22,74 36,76L46,40ZM54,28Q78,34 82,58Q78,74 64,76L54,40Z" fill="#c4564e"/>
      <path data-k="hole" fill="#4a0f12"/><g clip-path="url(#lsh)" fill="none" stroke="#a5474a" stroke-width="1.6"><path d="M30,44Q50,50 70,44M30,53Q50,59 70,53M30,62Q50,68 70,62M30,71Q50,77 70,71"/></g>
      <path data-k="a" class="s-fold"/><path data-k="b" class="s-fold"/>
      <ellipse data-k="ma" cy="75" rx="9" ry="6.5" fill="#f0a199" stroke="#a8433d"/><ellipse data-k="mb" cy="75" rx="9" ry="6.5" fill="#f0a199" stroke="#a8433d"/>
      <path d="M15,42Q22,9 50,9Q78,9 85,42Q74,22 50,25Q26,22 15,42Z" fill="#f4aea6" stroke="#a8433d"/></svg><b></b><i></i>`;
    const C = 288, two = s => [-1, 1].map(s), X = (s, h) => C + s * h, line = (s, d) => d.replace(/\((-?[\d.e-]+),([\d.]+)\)/g, (m, h, y) => `${X(s, +h).toFixed(1)},${y} `);
    const names = [['Epiglottis', 62, 30, 66], ['Thyroid cartilage', 122, 92, 132], ['False folds', 176, 27, 178], ['Vocal folds', 218, 8, 224], ['Vocal muscle', 250, 26, 231], ['Cricoid cartilage', 300, 66, 304], ['Windpipe', 388, 20, 388]];
    big.innerHTML = `<svg viewBox="0 0 510 450" aria-hidden="true">${DEFS('lb')}
      ${two(s => `<path d="${line(s, 'M(102,44)L(60,96)L(74,140)L(94,104)Z')}" fill="#b8964f" stroke="#6e5524"/><path d="${line(s, 'M(108,28)Q(92,60)(58,92)')}" fill="none" stroke="#7b6a55" stroke-width="13" stroke-linecap="round"/><path d="${line(s, 'M(108,28)Q(92,60)(58,92)')}" fill="none" stroke="#f0e3cd" stroke-width="10" stroke-linecap="round"/>`).join('')}
      <path d="${line(1, 'M(-54,110)L(54,110)L(54,320)L(42,450)L(-42,450)L(-54,320)Z')}" fill="#5a1518"/>
      <path d="M${C},14C${C - 60},4 ${C - 66},70 ${C - 52},126C${C - 40},172 ${C - 20},196 ${C},206C${C + 20},196 ${C + 40},172 ${C + 52},126C${C + 66},70 ${C + 60},4 ${C},14Z" fill="url(#lbe)" stroke="#8c3a37" stroke-width="2"/>
      <path d="${line(1, 'M(-24,254)Q(0,244)(24,254)Q(42,274)(42,310)L(42,450)L(-42,450)L(-42,310)Q(-42,274)(-24,254)Z')}" fill="url(#lbt)"/>
      <g fill="none" stroke="#8c3336" stroke-width="5" opacity=".6">${[330, 358, 386, 414, 442].map(y => `<path d="M${C - 41},${y}Q${C},${y + 12} ${C + 41},${y}"/>`).join('')}</g>
      <g data-k="air"></g>
      ${two(s => `<path data-k="t${s}" fill="#f7dcc4" stroke="#d98379" stroke-width="2.5"/><path d="${line(s, 'M(54,330)L(62,330)L(62,350)L(54,350)ZM(54,362)L(62,362)L(62,382)L(54,382)ZM(54,394)L(62,394)L(62,414)L(54,414)ZM(54,426)L(62,426)L(62,446)L(54,446)Z')}" fill="#c9d3d6" stroke="#6d797d"/>
        <path d="${line(s, 'M(82,94)C(98,88)(104,108)(100,134)L(86,264)C(82,284)(68,286)(67,270)L(73,200)L(76,120)Z')}" fill="url(#lbc)" stroke="#56636a" stroke-width="1.5"/><path d="${line(s, 'M(56,286)C(76,278)(84,300)(74,322)C(66,334)(55,328)(54,318)Z')}" fill="url(#lbc)" stroke="#56636a" stroke-width="1.5"/>
        <g fill="#d6453f" stroke="#8c2320"><ellipse cx="${X(s, 60)}" cy="218" rx="7" ry="24"/><ellipse cx="${X(s, 59)}" cy="264" rx="7" ry="11"/><ellipse data-k="m${s}" cy="230" rx="11" ry="8"/></g><path data-k="f${s}" fill="none" stroke="#fff8e6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
      <g class="l-names">${names.map(([t, y, h, ty]) => { const w = t.split(' '), long = t.length > 13; const id = t === 'Vocal folds'; return `<path ${id ? 'data-k="nl"' : ''} d="M400,${y}L${C + h},${ty}"/><circle ${id ? 'data-k="nc"' : ''} cx="${C + h}" cy="${ty}" r="2.5"/><text x="404" y="${y + (long ? -3 : 5)}">${long ? w[0] : t}</text>${long ? `<text x="404" y="${y + 13}">${w[1]}</text>` : ''}`; }).join('')}</g></svg>`;
    const G = {}; for (const h of [small, big]) for (const n of h.querySelectorAll('[data-k]')) G[n.dataset.k] = n;
    const dots = Array.from({ length: 26 }, () => { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('r', 3.4); c.setAttribute('fill', '#d5fff2'); G.air.append(c); return c; });
    const title = small.querySelector('b'), say = small.querySelector('i'); title.textContent = 'Vocal folds from above';
    let gap = 1, tight = 0, told = '', run = 0;
    /* o is what mouth3d draws: glottis, voice, air, still. `gap` runs from 0 (together) to 1 (open for breath). */
    return function (o, phase, showBig) {
      const state = o.glottis === 'shut' ? 'shut' : o.voice ? 'on' : 'open', on = state === 'on'; if (state !== told) { told = state; small.dataset.state = state; say.textContent = SAYS[state]; }
      gap = mix(gap, state === 'open' ? 1 : 0, 0.25); tight = mix(tight, state === 'shut' ? 1 : 0, 0.25);
      const beat = on ? Math.abs(Math.sin(phase * 0.16)) : 0, w = 13 * gap, b = on ? 0.4 + 5 * beat : 0;
      const edge = s => `M50,27Q${50 + s * (w / 2 + b)},50 ${50 + s * w},73`;
      const fold = s => `${edge(s)}L${50 + s * (w + 9)},73Q${50 + s * (w / 2 + b * 0.6 + 9 + 2 * tight)},48 ${50 + s * 3},27Z`;
      G.a.setAttribute('d', fold(-1)); G.b.setAttribute('d', fold(1)); G.ma.setAttribute('cx', 50 - w - 7.5); G.mb.setAttribute('cx', 50 + w + 7.5);
      const hole = `${edge(-1)}L${50 + w},73Q${50 + w / 2 + b},50 50,27Z`; G.hole.setAttribute('d', hole); G.clip.setAttribute('d', hole);
      if (!showBig) return;
      const g = 19 * gap + (on ? 0.5 + 6 * beat : 0), low = g + (on ? 3 * (1 - beat) : 2), f = 19 - 9 * tight;
      for (const s of [-1, 1]) {
        G['t' + s].setAttribute('d', line(s, `M(50,112)C(48,146)(36,166)(${f},188)C(${f - 3},199)(${f + 7},203)(${f + 13},197)C(${f + 21},186)(47,176)(50,188)C(52,207)(40,215)(${g + 14},215)C(${g + 5},215)(${g},217)(${g},223)L(${low},236)C(${low + 4},258)(40,268)(42,310)L(42,450)L(54,450)L(54,310)C(62,290)(67,270)(68,240)L(73,120)Q(64,104)(50,112)Z`));
        G['f' + s].setAttribute('d', line(s, `M(${g + 15},217)C(${g + 7},216)(${g + 3},218)(${g + 3},223)L(${low + 3},236)L(${low + 7},246)`)); G['m' + s].setAttribute('cx', X(s, g + 21));
      }
      G.nl.setAttribute('d', `M400,218L${C + g + 6},221`); G.nc.setAttribute('cx', C + g + 6); G.nc.setAttribute('cy', 221);
      if (!o.still && (o.air || on) && o.air !== 'block' && state !== 'shut') run += 0.0045;
      const flow = o.air || on || state === 'shut'; G.air.style.display = flow ? '' : 'none';
      if (flow) dots.forEach((c, i) => {
        let u = (i / dots.length + run) % 1; const held = state === 'shut' || o.air === 'block'; if (state === 'shut') u *= 0.44; /* pressed up under the folds */
        const y = 446 - 430 * u, half = y > 300 ? 34 : y > 240 ? mix(Math.max(low, 1), 32, (y - 240) / 60) : y > 212 ? Math.max(g, 1) : y > 180 ? f - 3 : mix(f, 40, Math.min(1, (180 - y) / 90)), side = 2 * ((i * 0.618034) % 1) - 1;
        c.setAttribute('cx', C + side * Math.max(0, half - 4)); c.setAttribute('cy', y + (held ? Math.sin(phase * 0.3 + i) : 0)); c.style.opacity = Math.min(1, (1 - u) * 5);
      });
    };
  };
})(typeof self !== 'undefined' ? self : this);
