/* The 39 sounds of General American English, the contrasts that carry meaning, and practice sentences. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DATA = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const S = [];
  /* add(ipa, group, kind, word, prompt, spellings, [shape, sound, check], common slip, practice words, extra) */
  const add = (ipa, group, kind, word, say, spell, steps, slip, words, x = {}) => S.push({ ipa, group, kind, word, say, spell, steps, slip, words, voice: true, ...x });

  add('i', 'Vowels', 'vowel', 'see', 'Hold “eeee”', 'ee, ea, y, ie', ['Lift the front of your tongue high, close to the roof. Spread your lips.', 'Turn your voice on and hold it steady.', 'You should feel the sides of your tongue against your upper side teeth.'], 'Too relaxed, so “sheep” sounds like “ship”.', ['see', 'team', 'people', 'believe', 'machine']);
  add('ɪ', 'Vowels', 'vowel', 'sit', 'Hold the vowel in “sit”', 'i, y, ui', ['Start from “ee”, then let your tongue drop slightly and relax.', 'Voice on. Keep it short and loose in real words.', 'Your lips and cheeks should feel relaxed, not smiling.'], 'Too tense, so “ship” sounds like “sheep”.', ['sit', 'busy', 'women', 'gym', 'minute']);
  add('ɛ', 'Vowels', 'vowel', 'bed', 'Hold the vowel in “bed”', 'e, ea, ai', ['Open your jaw about one finger wide. Keep your tongue forward, at middle height.', 'Voice on, with relaxed lips.', 'Your tongue tip rests behind your lower teeth.'], 'Too open, so “bed” sounds like “bad”.', ['bed', 'head', 'said', 'friend', 'many']);
  add('æ', 'Vowels', 'vowel', 'cat', 'Hold the vowel in “cat”', 'a, au', ['Drop your jaw about two fingers wide. Keep your tongue low and forward.', 'Voice on. Pull your lip corners slightly wide.', 'Your jaw should drop clearly further than for “bed”.'], 'Too closed, so “bad” sounds like “bed”.', ['cat', 'laugh', 'plan', 'happen', 'back']);
  add('ɑ', 'Vowels', 'vowel', 'hot', 'Hold “aaah”', 'o, a', ['Open wide, as for a doctor. Lay your tongue low and back.', 'Voice on, with unrounded lips.', 'It should feel like the most open vowel you make.'], 'Rounded lips, or not open enough.', ['hot', 'father', 'watch', 'problem', 'honest']);
  add('ɔ', 'Vowels', 'vowel', 'law', 'Hold the vowel in “law”', 'aw, au, ough', ['Keep your tongue low and back. Round your lips a little.', 'Voice on, without moving your lips.', 'Your lips push slightly forward.'], 'Many Americans use the “hot” vowel here. Both are standard.', ['law', 'thought', 'caught', 'daughter', 'all']);
  add('ʊ', 'Vowels', 'vowel', 'book', 'Hold the vowel in “book”', 'oo, u, ou', ['Raise the back of your tongue partway. Round your lips loosely.', 'Voice on, short and relaxed.', 'Your lips should feel softer than for “too”.'], 'Too tight, so “full” sounds like “fool”.', ['book', 'could', 'put', 'woman', 'sugar']);
  add('u', 'Vowels', 'vowel', 'too', 'Hold “oooo”', 'oo, ew, ue, o', ['Raise the back of your tongue high. Push your lips into a small circle.', 'Voice on, and hold it steady.', 'Your lips should be tight enough to whistle.'], 'Lips too loose, so “fool” sounds like “full”.', ['too', 'blue', 'move', 'juice', 'through']);
  add('ʌ', 'Vowels', 'vowel', 'cup', 'Hold the vowel in “cup”', 'u, o, ou', ['Let everything relax. Open your jaw a little and rest your tongue in the middle.', 'Voice on. It should take almost no effort.', 'Weak syllables use a lighter version of this sound: the schwa, as in “about”.'], 'Too open, so “cup” sounds like “cop”.', ['cup', 'love', 'enough', 'money', 'blood']);
  add('ɝ', 'Vowels', 'vowel', 'bird', 'Hold “errrr”', 'ir, ur, er, or', ['Pull your tongue up and back into a bunch. The tip touches nothing.', 'Voice on. The R colour lasts for the whole vowel.', 'The sides of your tongue press your upper back teeth.'], 'A plain vowel, followed by a separate or missing R.', ['bird', 'work', 'learn', 'nurse', 'world']);
  add('eɪ', 'Gliding vowels', 'glide', 'day', 'Say a long “ay”', 'ay, ai, a_e, ei', ['Start near the vowel of “bed”, slightly higher.', 'Glide up toward “ee” while your voice stays on.', 'Your jaw should close a little by the end.'], 'No glide, so “late” sounds like “let”.', ['day', 'rain', 'great', 'eight', 'they'], { pose: 'e', pose2: 'ɪ' });
  add('aɪ', 'Gliding vowels', 'glide', 'my', 'Say a long “eye”', 'y, i_e, igh', ['Start with an open jaw and a low tongue.', 'Glide up and forward toward “ee”.', 'Your jaw makes a big move, from open to nearly closed.'], 'Stopping early, so “light” sounds like “lot”.', ['my', 'time', 'high', 'buy', 'island'], { pose: 'a', pose2: 'ɪ' });
  add('ɔɪ', 'Gliding vowels', 'glide', 'boy', 'Say a long “oy”', 'oy, oi', ['Start with a low, back tongue and rounded lips.', 'Glide forward and spread your lips.', 'Your lips change from round to flat.'], 'Lips that do not round at the start.', ['boy', 'coin', 'voice', 'enjoy', 'noise'], { pose: 'ɔ', pose2: 'ɪ' });
  add('aʊ', 'Gliding vowels', 'glide', 'now', 'Say a long “ow!”', 'ow, ou', ['Start with an open jaw and a low tongue.', 'Glide back while your lips close into a circle.', 'Your lips change from open to round.'], 'No rounding, so “down” sounds like “Don”.', ['now', 'house', 'about', 'down', 'crowd'], { pose: 'a', pose2: 'ʊ' });
  add('oʊ', 'Gliding vowels', 'glide', 'go', 'Say a long “oh”', 'o, oa, ow, o_e', ['Start in the middle of your mouth with loosely rounded lips.', 'Glide up and back while the lips tighten.', 'The circle of your lips gets smaller.'], 'No glide, so “coat” sounds like “caught”.', ['go', 'boat', 'know', 'home', 'though'], { pose: 'o', pose2: 'u' });

  const stop = (ipa, word, spell, steps, slip, words, x) => add(ipa, 'Stops', 'stop', word, `Say “${word}” once`, spell, steps, slip, words, { air: 'block', ...x });
  stop('p', 'pie', 'p, pp', ['Press your lips together.', 'Build up air behind them, with your voice off.', 'Open with a puff. A paper strip at your lips should jump.'], 'No puff, so “pie” sounds like “buy”.', ['pie', 'happy', 'stop', 'people', 'open'], { voice: false, after: 'a' });
  stop('b', 'buy', 'b, bb', ['Press your lips together.', 'Hold the air for a moment, with your voice ready.', 'Open and voice at once, with no puff.'], 'A puff of air, so “buy” sounds like “pie”.', ['buy', 'baby', 'job', 'about', 'rubber'], { after: 'a' });
  stop('t', 'tie', 't, tt, ed', ['Press your tongue tip on the ridge behind your upper teeth.', 'Build up air behind it, with your voice off.', 'Release with a puff of air.'], 'Tongue on the teeth, or no puff.', ['tie', 'time', 'attack', 'water', 'worked'], { voice: false, after: 'a' });
  stop('d', 'die', 'd, dd, ed', ['Press your tongue tip on the ridge behind your upper teeth.', 'Hold the air for a moment, with your voice ready.', 'Release and voice at once.'], 'Tongue on the teeth. At the end of words, losing the voice.', ['die', 'day', 'ladder', 'food', 'played'], { after: 'a' });
  stop('k', 'key', 'k, c, ck, ch', ['Press the back of your tongue against the soft palate.', 'Build up air behind it, with your voice off.', 'Release with a puff. The tip stays down.'], 'No puff, so “came” sounds like “game”.', ['key', 'cat', 'school', 'back', 'quick'], { voice: false, after: 'i' });
  stop('g', 'guy', 'g, gg, gu', ['Press the back of your tongue against the soft palate.', 'Hold the air for a moment, with your voice ready.', 'Release and voice at once.'], 'A rough throat sound, or losing the voice at the end.', ['guy', 'go', 'bigger', 'bag', 'guest'], { after: 'a' });

  const hiss = (ipa, h, word, say, spell, steps, slip, words, x) => add(ipa, 'Hisses', 'hiss', word, say, spell, steps, slip, words, { hiss: h, air: 'oral', ...x });
  hiss('f', 'soft', 'fan', 'Hold “ffff”', 'f, ff, ph, gh', ['Rest your upper teeth lightly on your lower lip.', 'Blow gently through the gap, with your voice off.', 'You should feel air on your lower lip.'], 'Using both lips, so “fan” sounds like “pan”.', ['fan', 'coffee', 'phone', 'laugh', 'off'], { voice: false });
  hiss('v', 'soft', 'van', 'Hold “vvvv”', 'v, f', ['Rest your upper teeth lightly on your lower lip.', 'Blow and hum at the same time.', 'Your lower lip should tickle.'], 'Using both lips, so “vest” sounds like “west” or “best”.', ['van', 'very', 'seven', 'of', 'love']);
  hiss('θ', 'soft', 'think', 'Hold “th”, as in “think”', 'th', ['Put your tongue tip lightly between your front teeth.', 'Blow air over it, with your voice off.', 'In a mirror you should see the tip of your tongue.'], 'Tongue behind the teeth, so “think” sounds like “sink” or “tink”.', ['think', 'three', 'nothing', 'month', 'both'], { voice: false, dental: true });
  hiss('ð', 'soft', 'this', 'Hold “th”, as in “this”', 'th', ['Put your tongue tip lightly between your front teeth.', 'Blow and hum at the same time.', 'Your tongue tip should buzz.'], 'Stopping the air, so “they” sounds like “day”.', ['this', 'mother', 'other', 'breathe', 'the'], { dental: true });
  hiss('s', 's', 'see', 'Hold “ssss”', 's, ss, c, ce', ['Bring your teeth nearly together. Lift your tongue close to the ridge without touching.', 'Send a thin jet of air down the middle, with your voice off.', 'The hiss should be high and sharp.'], 'Tongue too far back, so “see” sounds like “she”.', ['see', 'city', 'lesson', 'rice', 'science'], { voice: false });
  hiss('z', 's', 'zoo', 'Hold “zzzz”', 'z, s, se', ['Use exactly the same shape as S.', 'Add your voice.', 'Touch your throat. It should buzz the whole time.'], 'No voice, so “eyes” sounds like “ice”.', ['zoo', 'music', 'is', 'easy', 'please']);
  hiss('ʃ', 'ʃ', 'she', 'Hold “shhh”', 'sh, ti, ci, ch', ['Pull your tongue slightly back from S. Round your lips.', 'Blow a wide stream of air, with your voice off.', 'The hiss should be lower and darker than S.'], 'Flat lips, which make it sound like S.', ['she', 'nation', 'sugar', 'machine', 'wash'], { voice: false });
  hiss('ʒ', 'ʃ', 'measure', 'Hold the middle of “measure”', 'su, si, ge', ['Use exactly the same shape as SH.', 'Add your voice.', 'Both your lips and your throat should buzz.'], 'Adding a D first, or losing the voice.', ['measure', 'vision', 'usually', 'beige', 'garage']);
  add('h', 'Hisses', 'breath', 'he', 'Say “he” once', 'h, wh', ['Shape your mouth for the next vowel. The tongue does nothing special.', 'Let out a soft breath, with your voice off.', 'It should feel like fogging a mirror.'], 'Scraping the throat, or dropping it entirely.', ['he', 'who', 'behind', 'whole', 'ahead'], { voice: false, air: 'oral', pose: 'ʌ' });
  add('tʃ', 'Stop + hiss', 'affricate', 'chew', 'Say “chew” once', 'ch, tch, tu', ['Press your tongue on the ridge, as for T, with rounded lips.', 'Release slowly into SH, with your voice off.', 'It should start sharply, then hiss.'], 'No stop at the start, so “chair” sounds like “share”.', ['chew', 'watch', 'nature', 'teacher', 'question'], { voice: false, pose: 't', pose2: 'ʃ', air: 'block' });
  add('dʒ', 'Stop + hiss', 'affricate', 'june', 'Say “June” once', 'j, g, dge', ['Press your tongue on the ridge, as for D, with rounded lips.', 'Release slowly into the middle sound of “measure”.', 'Your throat should buzz from the start.'], 'No stop at the start, or saying “y” instead.', ['June', 'job', 'age', 'bridge', 'schedule'], { pose: 't', pose2: 'ʃ', air: 'block' });

  const nasal = (ipa, word, say, spell, steps, slip, words) => add(ipa, 'Hums', 'nasal', word, say, spell, steps, slip, words, { air: 'nasal' });
  nasal('m', 'me', 'Hold “mmmm”', 'm, mm, mb', ['Close your lips.', 'Hum through your nose.', 'Pinch your nose. The sound should stop.'], 'Opening the lips too early at the end of words.', ['me', 'summer', 'climb', 'home', 'time']);
  nasal('n', 'no', 'Hold “nnnn”', 'n, nn, kn', ['Press your tongue tip on the ridge behind your upper teeth.', 'Hum through your nose.', 'At the end of a word, keep the tip up until the sound finishes.'], 'Not touching at the end, so “ten” loses its N.', ['no', 'know', 'dinner', 'sun', 'open']);
  nasal('ŋ', 'sing', 'Hold “ng”, as in “sing”', 'ng, n before k', ['Raise the back of your tongue to the soft palate. Keep the tip down.', 'Hum through your nose.', 'Stop there. Do not add a G.'], 'Adding a hard G, or using N, so “sing” sounds like “sin”.', ['sing', 'long', 'thinking', 'bank', 'morning']);
  add('l', 'Flowing', 'lateral', 'light', 'Hold “llll”', 'l, ll', ['Press your tongue tip on the ridge behind your upper teeth.', 'Let your voice flow around the sides.', 'Keep the tip pressed for the whole sound.'], 'Tip not touching, so “light” sounds like “right”.', ['light', 'yellow', 'feel', 'people', 'hello'], { air: 'oral' });
  add('ɹ', 'Flowing', 'rhotic', 'red', 'Hold “rrrr”', 'r, rr, wr', ['Bunch your tongue up and back. Round your lips a little.', 'Voice on. The tip touches nothing.', 'The sides of your tongue press your upper back teeth.'], 'Tapping or rolling the tongue tip.', ['red', 'sorry', 'write', 'around', 'car'], { air: 'oral' });
  add('w', 'Flowing', 'glideword', 'we', 'Say “we” slowly', 'w, wh, o', ['Round your lips tightly. Raise the back of your tongue.', 'Voice on, then open quickly into the vowel.', 'Your teeth never touch your lip.'], 'Teeth on the lip, so “west” sounds like “vest”.', ['we', 'one', 'quick', 'away', 'what'], { pose: 'u', pose2: 'i', air: 'oral' });
  add('j', 'Flowing', 'glideword', 'you', 'Say “you” slowly', 'y, u, eu', ['Lift the front of your tongue high, as for “ee”.', 'Voice on, then move quickly into the vowel.', 'The tongue comes very close but never touches.'], 'Touching the roof, so “yet” sounds like “jet”.', ['you', 'yes', 'music', 'few', 'beyond'], { pose: 'i', pose2: 'u', air: 'oral' });

  const C = [
    ['i', 'ɪ', 'sheep/ship least/list seat/sit feel/fill peel/pill heat/hit'], ['ɛ', 'æ', 'bed/bad men/man pen/pan said/sad send/sand met/mat'],
    ['ʌ', 'ɑ', 'cup/cop luck/lock nut/not hut/hot duck/dock color/collar'], ['ʊ', 'u', 'full/fool pull/pool look/Luke could/cooed wood/wooed'],
    ['ɛ', 'eɪ', 'let/late pen/pain wet/wait sell/sale met/mate test/taste'], ['ɔ', 'oʊ', 'law/low caught/coat bought/boat called/cold hall/hole'],
    ['θ', 's', 'think/sink thick/sick mouth/mouse path/pass thumb/some worth/worse'], ['θ', 't', 'three/tree thank/tank thin/tin both/boat math/mat'],
    ['θ', 'f', 'three/free thought/fought thin/fin thirst/first death/deaf'], ['ð', 'd', 'they/day then/den those/doze breathe/breed though/dough'],
    ['ð', 'z', 'then/zen breathe/breeze clothing/closing teething/teasing'], ['s', 'ʃ', 'see/she sip/ship same/shame sort/short mess/mesh'],
    ['s', 'z', 'ice/eyes price/prize rice/rise loose/lose peace/peas'], ['v', 'w', 'vest/west vine/wine vet/wet veil/whale verse/worse'],
    ['b', 'v', 'best/vest berry/very boat/vote ban/van curb/curve'], ['p', 'f', 'pan/fan pull/full past/fast cup/cuff pour/four'],
    ['l', 'ɹ', 'light/right long/wrong glass/grass collect/correct play/pray fly/fry'], ['p', 'b', 'pie/buy pack/back pear/bear cap/cab rope/robe'],
    ['t', 'd', 'tie/die town/down seat/seed bet/bed write/ride'], ['k', 'ɡ', 'came/game coat/goat class/glass back/bag pick/pig'],
    ['n', 'ŋ', 'sin/sing thin/thing ran/rang win/wing sun/sung'], ['tʃ', 'ʃ', 'chair/share cheap/sheep watch/wash catch/cash chew/shoe'],
    ['dʒ', 'j', 'jet/yet jam/yam joke/yolk jail/Yale'], ['tʃ', 'dʒ', 'cheap/jeep choke/joke rich/ridge chin/gin']
  ].map(([a, b, p]) => { const x = a.replace('ɡ', 'g'), y = b.replace('ɡ', 'g'); return { id: x + '-' + y, a: x, b: y, pairs: p.split(' ').map(w => w.split('/')) }; });

  /* Sounds that speakers of each language most often need to work on. Starting points, not rules. */
  const L1 = {
    'Arabic': 'p v ɪ ɛ ʌ oʊ tʃ ŋ ɹ', 'Chinese (Mandarin)': 'θ ð v ɪ æ ʊ ɹ l z ŋ ʃ', 'French': 'θ ð h ɪ ʌ ʊ ɹ ŋ æ p', 'Georgian': 'θ ð f w v æ ɪ ʊ ɝ ŋ ɹ',
    'German': 'θ ð w v æ ʌ ɹ z dʒ', 'Hindi': 'θ ð v w z ʒ æ p t', 'Italian': 'θ ð h ɪ æ ʌ ʊ ŋ z', 'Japanese': 'ɹ l θ ð f v æ ʌ ɝ w s', 'Korean': 'ɹ l f v θ ð z ɪ ʊ dʒ',
    'Polish': 'θ ð w ɪ æ ʌ ŋ ɹ h', 'Portuguese': 'θ ð h ɪ æ ʊ ɹ ŋ t', 'Russian': 'θ ð w ɪ æ ʊ ɝ ŋ ɹ h', 'Spanish': 'v z θ ð ɪ æ ʌ ʃ dʒ h ʊ', 'Turkish': 'θ ð w v ɪ æ ɝ ŋ ɹ', 'Ukrainian': 'θ ð w ɪ æ ʊ ɝ ŋ ɹ', 'Vietnamese': 'θ ð p z ʃ dʒ ɪ æ ɹ l'
  };
  for (const k in L1) L1[k] = L1[k].split(' ');
  const COMMON = 'θ ð ɪ i æ ɹ v w ʌ ŋ ɝ'.split(' ');

  const LINES = [
    ['θ ð', 'I think this is the third time they said thank you.'], ['i ɪ', 'She will leave the big ship and live by the sea.'], ['æ ɛ', 'My best friend had a bad headache after the exam.'],
    ['ɹ l', 'Turn right at the yellow light and drive really slowly.'], ['v w', 'We were very well when we visited the west village.'], ['s ʃ', 'She sells fresh fish in a small shop near the station.'],
    ['ʌ ɑ', 'My brother got lucky and won a lot of money.'], ['ʊ u', 'You should put your good shoes in the blue room.'], ['ɝ ɹ', 'The first nurse at work learned thirty new words.'],
    ['ŋ n', 'He is singing a long song in the morning sun.'], ['tʃ dʒ', 'George chose a cheap jacket and a large orange chair.'], ['p t k', 'Peter took ten cups of coffee to the party.'],
    ['oʊ aʊ', 'Go home now, or you will be alone in the cold house.'], ['z s', 'These prices are easy to miss, so please use your eyes.'], ['h f', 'Half of her family left the hotel before four.']
  ].map(([f, t]) => ({ focus: f.split(' '), text: t }));

  return { SOUNDS: S, CONTRASTS: C, L1, COMMON, LINES };
});
