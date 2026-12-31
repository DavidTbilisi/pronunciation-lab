/* Standard Southern British English. It shares the consonants of the American course; the vowels, some words and some pairs are its own. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js')); else root.GB = factory(root.DATA);
})(typeof self !== 'undefined' ? self : this, function (US) {
  'use strict';
  const vowel = (ipa, word, say, spell, steps, slip, words, x = {}) => ({ ipa, group: 'Vowels', kind: 'vowel', word, say, spell, steps, slip, words, voice: true, ...x });
  const glide = (ipa, word, say, spell, steps, slip, words, x) => vowel(ipa, word, say, spell, steps, slip, words, { group: 'Gliding vowels', kind: 'glide', ...x });
  const NEW = {
    'ɑ': [vowel('ɑ', 'car', 'Hold “aaah”, as in “car”', 'ar, a, al', ['Open wide, as for a doctor. Lay your tongue low and back.', 'Voice on and keep it long, with unrounded lips.', 'The R in “car” is silent. Your tongue stays down to the end.'], 'Adding an R, or saying “bath” and “glass” with the vowel of “cat”.', ['car', 'father', 'glass', 'half', 'park']),
      vowel('ɒ', 'hot', 'Hold the vowel in “hot”', 'o, a after w', ['Open wide with your tongue low and back, then round your lips a little.', 'Voice on. Keep it short in real words.', 'Your lips should form a loose, open circle.'], 'Unrounded lips, which sounds American.', ['hot', 'watch', 'problem', 'honest', 'sorry'])],
    'ɔ': [vowel('ɔ', 'law', 'Hold the vowel in “law”', 'aw, au, ough, or', ['Lift the back of your tongue halfway. Push your lips into a clear circle.', 'Voice on. Keep it long and steady.', 'Your lips should be much rounder than for “hot”.'], 'Too open, so “caught” sounds like “cot”.', ['law', 'thought', 'daughter', 'all', 'north'], { pose: 'ɔː', rec: 'none' })],
    'ɝ': [vowel('ɜ', 'bird', 'Hold the vowel in “bird”', 'ir, ur, er, or', ['Rest your tongue in the middle of your mouth, with your jaw nearly closed.', 'Voice on. Keep it long and steady, with relaxed lips.', 'There is no R. Your tongue must not curl or bunch.'], 'Adding an American R, or rounding the lips.', ['bird', 'work', 'learn', 'nurse', 'world'])],
    'oʊ': [glide('əʊ', 'go', 'Say a long “oh”', 'o, oa, ow, o_e', ['Start in the middle of your mouth with relaxed lips, as at the start of “about”.', 'Glide up and back while your lips round.', 'Your lips should be flat at the start and round at the end.'], 'Rounding from the start, or no glide, so “coat” sounds like “caught”.', ['go', 'boat', 'know', 'home', 'though'], { pose: 'ə', pose2: 'ʊ' }),
      glide('ɪə', 'near', 'Say “ear” slowly', 'ear, eer, ere', ['Start with the vowel of “sit”.', 'Relax toward the middle of your mouth, or simply hold it long.', 'There is no R at the end.'], 'Adding an R at the end.', ['near', 'here', 'ear', 'beer', 'clear'], { pose: 'ɪ', pose2: 'ə', flat: true }),
      glide('ɛə', 'hair', 'Say “air” slowly', 'air, are, ear', ['Start with the vowel of “bed”.', 'Hold it long. Some speakers relax a little at the end.', 'There is no R at the end.'], 'Adding an R, or starting too high, so “hair” sounds like “here”.', ['hair', 'care', 'share', 'pear', 'where'], { pose: 'ɛ', pose2: 'ə', flat: true })]
  };
  /* Words that Americans and Britons say with different sounds. */
  const WORDS = { 'æ': ['cat', 'man', 'plan', 'happen', 'back'], 'ʒ': ['measure', 'vision', 'usually', 'beige', 'treasure'], 'dʒ': ['June', 'job', 'age', 'bridge', 'large'], 'ɹ': ['red', 'sorry', 'write', 'around', 'very'] };
  const SPELL = { 'æ': 'a' };
  const TIP = { 'ɹ': { steps: ['Lift your tongue tip toward the ridge without touching it. Round your lips a little.', 'Voice on. Nothing touches and nothing taps.', 'Say R only before a vowel: “red” and “very”, but not “car”.'], slip: 'Tapping or rolling the tongue tip, or saying the R in “car”.' } };
  const SOUNDS = US.SOUNDS.flatMap(s => NEW[s.ipa] || [{ ...s, words: WORDS[s.ipa] || s.words, spell: SPELL[s.ipa] || s.spell, ...TIP[s.ipa] }]);

  const pairs = (a, b, p) => ({ id: a + '-' + b, a, b, pairs: p.split(' ').map(w => w.split('/')) });
  const PAIRS = {
    'ʌ-ɑ': [pairs('ʌ', 'ɒ', 'cup/cop luck/lock nut/not hut/hot duck/dock colour/collar'), pairs('ʌ', 'ɑ', 'cut/cart hut/heart bun/barn come/calm duck/dark much/march'), pairs('ɒ', 'ɔ', 'cot/caught pot/port shot/short spot/sport stock/stork fox/forks')],
    'ɔ-oʊ': [pairs('ɔ', 'əʊ', 'law/low caught/coat bought/boat called/cold hall/hole'), pairs('ɜ', 'ɔ', 'work/walk bird/board shirt/short first/forced burn/born'), pairs('ɪə', 'ɛə', 'ear/air beer/bear here/hair fear/fair cheer/chair')],
    'b-v': [pairs('b', 'v', 'best/vest berry/very boat/vote ban/van kerb/curve')]
  };
  const CONTRASTS = US.CONTRASTS.flatMap(c => PAIRS[c.id] || [c]);
  const SWAP = { 'ɝ': 'ɜ', 'oʊ': 'əʊ' }, swap = l => l.map(k => SWAP[k] || k);
  const L1 = Object.fromEntries(Object.entries(US.L1).map(([k, l]) => [k, swap(l)])), COMMON = swap(US.COMMON);
  const LINES = [...US.LINES.map(l => (l.focus.includes('ɝ') ? { ...l, focus: ['ɜ'] } : l.focus.includes('ɑ') ? { ...l, focus: ['ʌ', 'ɒ'] } : { ...l, focus: swap(l.focus) })),
    { focus: ['ɑ', 'ɒ'], text: 'Pass the large glass of hot chocolate to my father.' }, { focus: ['ɪə', 'ɛə'], text: 'Come over here and share the pears near the stairs.' }];
  return { SOUNDS, CONTRASTS, L1, COMMON, LINES };
});
