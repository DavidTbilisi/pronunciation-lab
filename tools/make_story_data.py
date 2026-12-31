"""Write lab/story-data.js: when each word of a story starts, and what each line sounds like, so the page can follow along.

    py -3.12 tools/make_story_data.py    (run it after tools/make_voices.py; needs TTS_ka, node and ffmpeg)

It asks TTS_ka for the story lines again, because word times only come with a new clip. Both narrators are replaced together with their times.
"""
import asyncio
import json
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from TTS_ka.fast_audio import generate_audio_with_subs
from TTS_ka.prosody import ProsodyOpts

ROOT = Path(__file__).resolve().parent.parent
RATE = 16000
JS = """const S=require('./lab/stories.js'),V=require('./lab/voice.js').forLang('en');const L=S.LIST.flatMap(s=>s.lines);
console.log(JSON.stringify({lines:L.flatMap(t=>V.voicesFor(t).map(v=>({text:t,n:S.words(t).length,voice:v,key:v+'/'+V.slug(t),path:V.path(t,v)}))),
words:[...new Set(L.flatMap(t=>S.words(t).map(w=>w.key)))].flatMap(w=>V.voicesFor(w).slice(0,1).map(v=>({key:v+'/'+V.slug(w),path:V.path(w,v)})))}))"""
FEATURES = """const F=require('./lab/follow.js');let b=[];process.stdin.on('data',c=>b.push(c)).on('end',()=>{b=Buffer.concat(b);
const x=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));process.stdout.write(F.pack(F.features(x,16000)))})"""


def pcm(path: Path) -> bytes:
    return subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "pipe:1"], capture_output=True, check=True).stdout


def bounds(path: Path) -> list[int]:
    """Start and length of the speech in a one-word clip, in milliseconds."""
    import array
    x, n = array.array("f", pcm(path)), RATE // 100
    level = [sum(v * v for v in x[i:i + n]) for i in range(0, len(x) - n, n)]
    on = [i for i, v in enumerate(level) if v > max(level) * 0.0008]
    return [on[0] * 10, (on[-1] - on[0] + 1) * 10]


async def main() -> int:
    plan = json.loads(subprocess.run(["node", "-e", JS], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout)
    gate, times = asyncio.Semaphore(6), {}

    async def line(j):
        with tempfile.TemporaryDirectory() as d:
            part = Path(d) / "a.mp3"
            async with gate:
                ev = await generate_audio_with_subs(j["text"], "en", str(part), voice=f"en-US-{j['voice']}Neural", prosody=ProsodyOpts(rate="-15%"))
            assert len(ev) == j["n"], (j["text"], [e.text for e in ev])
            (ROOT / j["path"]).write_bytes(part.read_bytes())
            times[j["key"]] = [[e.start_ms, e.duration_ms] for e in ev]

    await asyncio.gather(*(line(j) for j in plan["lines"]))

    def sound(j):
        return j["key"], subprocess.run(["node", "-e", FEATURES], cwd=ROOT, input=pcm(ROOT / j["path"]), capture_output=True, check=True).stdout.decode()

    with ThreadPoolExecutor(6) as ex:
        shape = dict(ex.map(sound, plan["lines"]))
        words = dict(ex.map(lambda j: (j["key"], bounds(ROOT / j["path"])), plan["words"]))
    data = {"times": {j["key"]: times[j["key"]] for j in plan["lines"]}, "words": words, "shape": {j["key"]: shape[j["key"]] for j in plan["lines"]}}
    (ROOT / "lab/story-data.js").write_text("/* Word times and sound shapes of the story clips. Written by tools/make_story_data.py. */\n(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.STORYDATA = factory(); })(typeof self !== 'undefined' ? self : this, function () { return "
                                            + json.dumps(data, separators=(",", ":")).replace('],"', '],\n"').replace('","', '",\n"') + "; });\n", encoding="utf-8")
    print(len(times), "lines,", len(words), "words")
    return 0


sys.exit(asyncio.run(main()))
