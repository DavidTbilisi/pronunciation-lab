# Articulation Lab

Learn how the sounds of American English, British English, French and Georgian are made. See the mouth move in 3D, hear each sound, then say it and get a score.

**Try it:** https://davidtbilisi.github.io/pronunciation-lab/

It runs entirely in the browser. Your voice is never uploaded, and your progress stays on your device. You can also download the project and open `index.html`; nothing needs installing.

## Tests

    node --test

## Where the audio and model come from

- **Real speakers** (`lab/audio/real`): Wikimedia Commons. Each clip keeps its own free licence. The speaker, licence and source of every clip are in `lab/real.js` and under "Recording credits" in the lab. Clips were trimmed, evened out in loudness and converted to MP3.
- **Keto, Anne-Sophie and Ellie**: generated with [ElevenLabs](https://elevenlabs.io).
- **All other voices**: generated Microsoft voices.
- **3D head**: based on MakeHuman's CC0 base mesh and targets (`tools/model/makehuman/LICENSE.ASSETS.md`).
