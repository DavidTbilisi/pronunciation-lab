"""Generate the lab's voice clips with TTS_ka. The ElevenLabs voice of each language is not made here. Existing clips are kept, so rerun it after editing lab/data.js, fr.js or ka.js.

    py -3.12 tools/make_voices.py    (any Python that has TTS_ka installed)
"""
import asyncio
import json
import subprocess
import sys
from pathlib import Path

from TTS_ka.fast_audio import fast_generate_audio
from TTS_ka.prosody import ProsodyOpts

ROOT = Path(__file__).resolve().parent.parent
JS = """const V=require('./lab/voice.js');console.log(JSON.stringify(V.codes.flatMap(c=>{const L=V.forLang(c);
return Object.values(L.plan).flatMap(p=>p.voices.filter(v=>v!==L.studio).map(v=>({text:p.text,lang:c,voice:`${L.locale}-${v}Neural`,path:L.path(p.text,v)})))})))"""
SLOWER = ProsodyOpts(rate="-15%")


async def main() -> int:
    jobs = json.loads(subprocess.run(["node", "-e", JS], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout)
    todo = [j for j in jobs if not (ROOT / j["path"]).exists()]
    print(f"{len(jobs)} clips, {len(todo)} to make", flush=True)
    gate, failed, done = asyncio.Semaphore(6), [], 0

    async def make(job):
        nonlocal done
        out = ROOT / job["path"]
        part = out.with_suffix(".part")
        out.parent.mkdir(parents=True, exist_ok=True)
        async with gate:
            ok = await fast_generate_audio(job["text"], job["lang"], str(part), quiet=True, voice=job["voice"], prosody=SLOWER, use_cache=False)
        if ok and part.exists() and part.stat().st_size > 1000:
            part.replace(out)
        else:
            part.unlink(missing_ok=True)
            failed.append(job["path"])
        done += 1
        if done % 200 == 0:
            print(done, flush=True)

    await asyncio.gather(*(make(j) for j in todo))
    print(f"made {len(todo) - len(failed)}, failed {len(failed)}", *failed[:10], sep="\n")
    return 1 if failed else 0


sys.exit(asyncio.run(main()))
