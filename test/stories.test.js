const test = require('node:test'), assert = require('node:assert'), path = require('node:path'), { spawnSync } = require('node:child_process');
const T = require('../lab/stories.js'), DATA = require('../lab/story-data.js'), ART = require('../lab/story-art.js'), F = require('../lab/follow.js'), V = require('../lab/voice.js').forLang('en'), EN = require('../lab/data.js');
const ids = new Set([...EN.SOUNDS.map(s => s.ipa), 'ə']), key = (v, t) => v + '/' + V.slug(t), pack = (t, vs = V.voicesFor(t)) => vs.map(v => ({ shape: DATA.shape[key(v, t)], times: DATA.times[key(v, t)] }));
test('every story word has a sound spelling, and every checked word has a target sound', () => {
  for (const s of T.LIST) { assert.ok(ids.has(s.a) && ids.has(s.b)); for (const l of s.marked) { const w = T.words(l); assert.ok(w.filter(q => q.check).length >= 1, l); for (const q of w) { assert.ok(q.say && q.say.every(p => ids.has(p)), q.key); if (q.check) assert.ok(q.say.includes(s.a) || q.say.includes(s.b), q.key); } } }
});
test('every line has a picture, and every clip has word times that fit', () => {
  for (const s of T.LIST) { assert.equal(ART.count(s.id), s.lines.length); s.lines.forEach((l, i) => {
    const svg = ART.draw(s.id, i); assert.ok(!/undefined|NaN/.test(svg)); assert.equal((svg.match(/<g[ >]/g) || []).length, (svg.match(/<\/g>/g) || []).length);
    for (const v of V.voicesFor(l)) { const t = DATA.times[key(v, l)], long = F.unpack(DATA.shape[key(v, l)]).length * F.HOP * 1000; assert.equal(t.length, T.words(l).length); t.forEach((q, k) => { assert.ok(q[1] > 0 && q[0] + q[1] <= long + 60, l); if (k) assert.ok(q[0] >= t[k - 1][0]); }); }
    for (const w of T.words(l)) assert.ok(DATA.words[key(V.voicesFor(w.key)[0], w.key)][1] > 80, w.key);
  }); }
});
const noTool = spawnSync('ffmpeg', ['-version']).error ? 'needs ffmpeg' : false, sr = 48000;
const load = f => { const b = spawnSync('ffmpeg', ['-v', 'error', '-i', path.join(__dirname, f), '-ac', '1', '-ar', '' + sr, '-f', 'f32le', '-'], { maxBuffer: 1e9 }).stdout; return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const ask = (s, i, x, scale) => F.check(s, T.words(s.marked[i]), pack(s.lines[i]), s.lines.filter((_, q) => q !== i).map(q => pack(q)), x, sr, scale);
/* test/clips holds computer voices the check was not set up with. Emma and Brian read the lines rightly. */
for (const s of T.LIST) test(s.id + ': lines said rightly by new voices are heard as right', { skip: noTool }, () => {
  let n = 0, right = 0, wrong = 0;
  s.lines.forEach((l, i) => { const r = ask(s, i, load(`clips/${s.id}${i}-${i % 2 ? 'Brian' : 'Emma'}.mp3`), i % 2 ? 1 : 1.16); assert.ok(!r.error, l + ' ' + r.error); for (const q of r.words.filter(Boolean)) { n++; right += q.state === 'right'; wrong += q.state === 'wrong'; } });
  assert.ok(right / n >= 0.8 && wrong / n <= 0.1, `${right} right and ${wrong} wrong of ${n}`);
});
/* Roger swaps one word: "A ship sits by the sea", "a big sheep", "opens its mouse", "A vale finds the veel". */
for (const [id, i, word, said] of [['ship', 0, 'sheep', 'ship'], ['ship', 1, 'ship', 'sheep'], ['moth', 2, 'mouth', 'mouse'], ['van', 4, 'whale', 'vale']]) test(`${id}: “${said}” said for “${word}” is caught`, { skip: noTool }, () => {
  const s = T.LIST.find(q => q.id === id), r = ask(s, i, load(`clips/${id}${i}-Roger-${said}.mp3`), 1); assert.equal(r.words[T.words(s.marked[i]).findIndex(w => w.key === word)].state, 'wrong');
});
test('another line, silence, noise and nothing at all get no score', { skip: noTool }, () => {
  const s = T.LIST[0];
  for (const x of [load('clips/ship2-Emma.mp3'), new Float32Array(sr * 2), new Float32Array(0), new Float32Array(sr * 3).map(() => (Math.random() - 0.5) * 0.2)]) assert.ok(ask(s, 1, x, 1).error);
});
