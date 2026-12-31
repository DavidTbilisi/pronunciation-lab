/* Short stories for American English. Each one is packed with two sounds that learners mix up. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.STORIES = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  /* How each word is said, sound by sound. It moves the mouth, colours the words and tells the check where to listen. */
  const SAY = {};
  for (const l of `a ə|and ə n d|away ə w eɪ|big b ɪ g|birthday b ɝ θ d eɪ|book b ʊ k|both b oʊ θ|bring b ɹ ɪ ŋ|by b aɪ|cup k ʌ p|day d eɪ|drives d ɹ aɪ v z|eat i t|fast f æ s t|feels f i l z
finds f aɪ n d z|fish f ɪ ʃ|gets g ɛ t s|has h æ z|her h ɝ|ill ɪ l|in ɪ n|is ɪ z|its ɪ t s|leaves l i v z|moon m u n|moth m ɔ θ|mouse m aʊ s|mouth m aʊ θ|my m aɪ|now n aʊ|of ə v|old oʊ l d|on ɑ n|one w ʌ n
opens oʊ p ə n z|rolls ɹ oʊ l z|says s ɛ z|sea s i|sees s i z|she ʃ i|sheep ʃ i p|shines ʃ aɪ n z|ship ʃ ɪ p|sings s ɪ ŋ z|sits s ɪ t s|six s ɪ k s|sleeps s l i p s|small s m ɔ l|so s oʊ|something s ʌ m θ ɪ ŋ|sweet s w i t
tea t i|thank θ æ ŋ k|the ð ə|they ð eɪ|thick θ ɪ k|thin θ ɪ n|thinks θ ɪ ŋ k s|tips t ɪ p s|today t ə d eɪ|van v æ n|vera v ɛ ɹ ə|very v ɛ ɹ i|village v ɪ l ɪ dʒ|visits v ɪ z ɪ t s|wait w eɪ t|waves w eɪ v z
wet w ɛ t|whale w eɪ l|wheel w i l|white w aɪ t|windy w ɪ n d i|wobbles w ɑ b ə l z|you j u`.split(/[|\n]/)) { const [w, ...p] = l.split(' '); SAY[w] = p; }
  /* A star marks a word whose first target sound can be checked in a recording. The rest were too unreliable when measured. */
  const LIST = [
    { id: 'ship', title: 'The Sheep on the Ship', a: 'i', b: 'ɪ', lines: ['A *sheep *sits by the *sea.', 'She *sees a *big *ship.', 'The *sheep gets *in, and the *ship *leaves.', 'The *sea *tips the *ship. The *sheep *feels *ill.', 'Six *fish bring her a cup of *tea.', 'Now the *sheep *sleeps on the *ship, and the moon shines on the *sea.'] },
    { id: 'moth', title: 'The Mouse and the Moth', a: 'θ', b: 's', lines: ['A small *mouse *sits on a *thick book.', 'A *thin *moth *sits on the *mouse.', 'The *mouse opens *its *mouth.', 'The *moth *thinks *fast.', '“Thank you,” *says the *moth. “Today is my *birthday!”', 'So the *mouse *sings, and they *both eat *something *sweet.'] },
    { id: 'van', title: 'Vera’s White Van', a: 'v', b: 'w', lines: ['Vera has a *very old van.', 'One *white wheel wobbles.', 'On a *wet and windy day, the *wheel rolls *away.', '“Wait!” says *Vera. The *wheel visits the *village.', 'A *whale finds the *wheel in the *waves.', 'Now the *whale drives the *van, and *Vera *waves.'] }
  ].map(s => ({ ...s, marked: s.lines, lines: s.lines.map(l => l.replace(/\*/g, '')) }));
  const bare = w => w.toLowerCase().replace(/[^a-z']/g, '');
  const words = t => t.split(' ').map(w => ({ text: w.replace('*', ''), key: bare(w), say: SAY[bare(w)], check: w.includes('*') }));
  return { SAY, LIST, words, bare };
});
