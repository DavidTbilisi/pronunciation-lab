/* The languages the lab teaches, with their voices. `studio` is a voice made with ElevenLabs; the others come from TTS_ka.
   `skip` lists words the studio voice says too close to their partner in a pair. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./data.js'), require('./fr.js'), require('./ka.js'), require('./gb.js'), require('./stories.js')); else root.LANGS = factory(root.DATA, root.FR, root.KA, root.GB, root.STORIES);
})(typeof self !== 'undefined' ? self : this, function (EN, FR, KA, GB, STORIES) {
  'use strict';
  return {
    en: { ...EN, STORIES, code: 'en', name: 'English (American)', locale: 'en-US', voices: ['Ava', 'Guy', 'Jenny', 'Steffan', 'Aria'], tune: [['i', 'Hold “eeee”, as in “see”'], ['ɑ', 'Hold “aaah”, as in “hot”'], ['u', 'Hold “oooo”, as in “too”']] },
    gb: { ...GB, code: 'gb', name: 'English (British)', locale: 'en-GB', voices: ['Hollie', 'Oliver'], studio: 'Ellie', tune: [['i', 'Hold “eeee”, as in “see”'], ['ɑ', 'Hold “aaah”, as in “car”'], ['u', 'Hold “oooo”, as in “too”']] },
    fr: { ...FR, code: 'fr', name: 'French', locale: 'fr-FR', voices: ['Denise', 'Henri'], studio: 'Anne-Sophie', skip: ['taie', 'guet', 'teint'], tune: [['i', 'Hold “iiii”, as in “vie”'], ['a', 'Hold “aaaa”, as in “patte”'], ['u', 'Hold “ouou”, as in “roue”']] },
    ka: { ...KA, code: 'ka', name: 'Georgian', locale: 'ka-GE', voices: ['Eka', 'Giorgi'], studio: 'Keto', tune: [['i', 'Hold “იიი”, as in “კი”'], ['a', 'Hold “აააა”, as in “მამა”'], ['u', 'Hold “უუუ”, as in “უნდა”']] }
  };
});
