"""Fetch recordings of real speakers from Wikimedia Commons, with their credits. Clips you already have are kept.

    py -3.12 tools/get_recordings.py    (needs node and ffmpeg)

Writes lab/audio/real/<language>/*.mp3 and lab/real.js, which holds the speaker, licence and source of every clip.
Only free licences are accepted. Clips are trimmed, set to an even loudness and saved as mono MP3.
"""
import array
import html
import json
import re
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT, MANIFEST = ROOT / "lab/audio/real", ROOT / "lab/real.js"
API, AGENT = "https://commons.wikimedia.org/w/api.php", "articulation-lab-recordings/1.0"
RATE, LOUD = 44100, 0.16
FREE = re.compile(r"^(CC0|CC BY(-SA)? \d|Public domain)", re.I)
JS = """const L=require('./lab/langs.js'),V=require('./lab/voice.js'),o={};for(const c of V.codes.filter(c=>c!=='gb')){const s=new Set();
for(const x of L[c].CONTRASTS)for(const p of x.pairs)p.forEach(w=>s.add(w));for(const x of L[c].SOUNDS){s.add(x.word);x.words.forEach(w=>s.add(w))}
o[c]={words:[...s].map(w=>[w,V.slug(w)]),sounds:L[c].SOUNDS.map(x=>x.rec||x.ipa)}}console.log(JSON.stringify(o))"""
# Preferred speakers come first, so most pairs are read by one person.
FRENCH = ["LoquaxFR", "WikiLucas00", "Lepticed7", "Mathieu Kappler", "Madehub", "Nattes à chat", "Exilexi", "Benoît Prieur"]
# Files that would mislead: too noisy to follow, or a vowel that measures as a different one from the word's.
SKIP = {
    "File:Ka-ლომი.ogg", "File:Ka-ზამთარი.ogg", "File:Ka-გოგო.ogg", "File:Ka-ივნისი.ogg",
    "File:LL-Q150 (fra)-LoquaxFR-main.wav", "File:LL-Q150 (fra)-LoquaxFR-lait.wav", "File:LL-Q150 (fra)-Eihel-guet.wav", "File:LL-Q150 (fra)-VictorDtmtc-guet.wav", "File:LL-Q150 (fra)-Sartus85-des.wav",
}
PACE = {"gap": 2.5}  # seconds between downloads; grows when Commons asks for less
# One sound on its own. Sounds are left out where the general recording would teach the wrong thing, such as P without its English puff.
SOUND = {
    "i": "Close front unrounded vowel", "y": "Close front rounded vowel", "u": "Close back rounded vowel", "e": "Close-mid front unrounded vowel",
    "ɛ": "Open-mid front unrounded vowel", "ɪ": "Near-close near-front unrounded vowel", "ʊ": "Near-close near-back rounded vowel", "æ": "Near-open front unrounded vowel",
    "ɑ": "Open back unrounded vowel", "ɔ": "Open-mid back rounded vowel", "o": "Close-mid back rounded vowel", "ø": "Close-mid front rounded vowel", "œ": "Open-mid front rounded vowel",
    "b": "Voiced bilabial plosive", "d": "Voiced alveolar plosive", "g": "Voiced velar plosive", "f": "Voiceless labiodental fricative", "v": "Voiced labiodental fricative",
    "θ": "Voiceless dental fricative", "ð": "Voiced dental fricative", "s": "Voiceless alveolar sibilant", "z": "Voiced alveolar sibilant",
    "ʃ": "Voiceless palato-alveolar sibilant", "ʒ": "Voiced palato-alveolar sibilant", "h": "Voiceless glottal fricative", "m": "Bilabial nasal", "n": "Alveolar nasal",
    "ŋ": "Velar nasal", "ɲ": "Palatal nasal", "l": "Alveolar lateral approximant", "ɹ": "Alveolar approximant", "w": "Voiced labio-velar approximant", "j": "Palatal approximant",
    "ɥ": "Labial-palatal approximant", "ʁ": "Voiced uvular fricative", "x": "Voiceless velar fricative", "ɣ": "Voiced velar fricative", "r": "Alveolar trill",
    "pʼ": "Bilabial ejective plosive", "tʼ": "Alveolar ejective plosive", "kʼ": "Velar ejective plosive", "qʼ": "Uvular ejective plosive",
    "tsʼ": "Alveolar ejective affricate", "χ": "Voiceless uvular fricative", "ä": "Open central unrounded vowel", "e̞": "Mid front unrounded vowel", "o̞": "Mid back rounded vowel",
    "tʃʼ": "Palato-alveolar ejective affricate", "tʃ": "Voiceless palato-alveolar affricate", "dʒ": "Voiced palato-alveolar affricate", "dz": "Voiced alveolar affricate",
}


def fetch(url: str) -> bytes:
    for tries in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENT}), timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503) or tries == 5:
                raise
            wait = e.headers.get("Retry-After", "")
            PACE["gap"] = min(10, PACE["gap"] * 1.4)
            print(f"asked to wait {wait or 'a little'} s; now {PACE['gap']:.1f} s between clips", flush=True)
            time.sleep(max(15 * (tries + 1), int(wait) if wait.isdigit() else 0))
        except OSError:
            if tries == 5:
                raise
            time.sleep(5)
    raise RuntimeError(url)


def ask(**q) -> dict:
    time.sleep(1)
    return json.loads(fetch(API + "?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, "action": "query", **q})))


def category(name: str) -> list[str]:
    out, more = [], {}
    while more is not None:
        j = ask(list="categorymembers", cmtype="file", cmtitle="Category:" + name, cmlimit=500, **more)
        out += [m["title"] for m in j["query"]["categorymembers"]]
        more = j.get("continue")
    return out


def details(titles: list[str]) -> dict:
    """Title -> credit, for the files that exist and are free to reuse."""
    out = {}
    for i in range(0, len(titles), 40):
        j = ask(prop="imageinfo", redirects=1, iiprop="url|user|extmetadata", iiextmetadatafilter="Artist|LicenseShortName|LicenseUrl", titles="|".join(titles[i:i + 40]))["query"]
        old = {r["to"]: r["from"] for r in j.get("redirects", [])}
        for p in j["pages"]:
            if p.get("missing") or not p.get("imageinfo"):
                continue
            info = p["imageinfo"][0]
            meta = {k: v["value"] for k, v in info.get("extmetadata", {}).items()}
            if not FREE.match(meta.get("LicenseShortName", "")):
                continue
            who = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", meta.get("Artist", "")))).strip()
            speaker = re.search(r"Speaker: (.+?)(?: Recorder:|$)", who)
            out[old.get(p["title"], p["title"])] = {"who": (speaker.group(1) if speaker else who)[:60].strip() or info["user"], "lic": meta["LicenseShortName"], "licUrl": meta.get("LicenseUrl", ""), "title": p["title"][5:], "url": info["url"].split("?")[0]}
    return out


def choose(code: str, words: list) -> dict:
    """Slug -> credit for the best recording of each word."""
    if code == "ka":
        options = {}
        for t in category("Lingua Libre pronunciation-kat") + category("Georgian pronunciation"):
            base = re.sub(r"\.\w+$", "", t[5:])
            m = re.match(r"LL-Q\d+ \(\w+\)-(.+?)-(.+)$", base)
            options.setdefault(m.group(2) if m else re.sub(r"^ka-(ge-)?", "", base, flags=re.I), []).append(t)
        wanted = {w: options.get(w, []) for w, _ in words}
    elif code == "fr":
        wanted = {w: [f"File:LL-Q150 (fra)-{s}-{w}.wav" for s in FRENCH] for w, _ in words}
    else:
        wanted = {w: [f"File:En-us-{w}.ogg"] for w, _ in words}
    wanted = {w: [t for t in ts if t not in SKIP] for w, ts in wanted.items()}
    found = details([t for ts in wanted.values() for t in ts])
    if code == "fr":
        for w, _ in words:
            if any(t in found for t in wanted[w]):
                continue
            hits = [h["title"] for h in ask(list="search", srnamespace=6, srlimit=50, srsearch=f'intitle:"LL-Q150 (fra)" intitle:"{w}"').get("query", {}).get("search", [])]
            wanted[w] = [t for t in hits if t.endswith(f"-{w}.wav") and re.match(r"File:LL-Q150 \(fra\)-[^-]+-", t) and t.split("-", 3)[-1] == f"{w}.wav" and t not in SKIP][:5]
            found.update(details(wanted[w]) if wanted[w] else {})
    return {k: next(found[t] for t in wanted[w] if t in found) for w, k in words if any(t in found for t in wanted[w])}


def tidy(raw: bytes, out: Path) -> bool:
    """Trim the silence, even out the loudness, save as MP3."""
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", "pipe:0", "-af", "highpass=f=60", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "pipe:1"], input=raw, capture_output=True, check=True).stdout
    x = array.array("f", pcm[:len(pcm) // 4 * 4])
    n = RATE // 100
    level = [(sum(v * v for v in x[i:i + n]) / n) ** 0.5 for i in range(0, len(x) - n, n)]
    if len(level) < 10 or max(level) < 0.002:
        return False
    floor = max(max(level) * 0.012, sorted(level)[len(level) // 20] * 2.5)
    on = [i for i, v in enumerate(level) if v > min(floor, max(level) * 0.1)]
    x = x[max(0, on[0] - 8) * n:(on[-1] + 16) * n]
    loud = sorted(level)[-max(3, len(level) // 10)]
    gain = min(LOUD / loud, 0.95 / max(abs(v) for v in x))
    fade = RATE // 100
    y = array.array("f", (v * gain * min(1, i / fade, (len(x) - 1 - i) / fade) for i, v in enumerate(x)))
    out.parent.mkdir(parents=True, exist_ok=True)
    part = out.with_suffix(".part")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0", "-b:a", "80k", "-f", "mp3", str(part)], input=y.tobytes(), check=True)
    part.replace(out)
    return True


def save(result: dict) -> None:
    MANIFEST.write_text("/* Recordings of real speakers from Wikimedia Commons. Written by tools/get_recordings.py. */\n(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.REAL = factory(); })(typeof self !== 'undefined' ? self : this, function () { return /*data*/"
                        + json.dumps(result, ensure_ascii=False, separators=(",", ":")).replace("},", "},\n") + "/*end*/; });\n", encoding="utf-8")


def main() -> int:
    plan = json.loads(subprocess.run(["node", "-e", JS], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout)
    before = json.loads(re.search(r"/\*data\*/(.+)/\*end\*/", MANIFEST.read_text("utf-8"), re.S).group(1)) if MANIFEST.exists() else {}
    result, failed = {}, []

    def get(group: str, key: str, credit: dict) -> None:
        out = OUT / group / f"{key}.mp3"
        had = before.get(group, {}).get(key)
        if not (out.exists() and had and had["title"] == credit["title"]):
            time.sleep(PACE["gap"])
            try:
                if not tidy(fetch(credit["url"]), out):
                    raise ValueError("silent")
            except (OSError, ValueError, subprocess.CalledProcessError) as e:
                failed.append(f"{group}/{key}: {e}")
                return
        result.setdefault(group, {})[key] = {k: v for k, v in credit.items() if k != "url"}
        if not (had and had["title"] == credit["title"]) and len(result[group]) % 10 == 0:
            save({**before, **{g: {**before.get(g, {}), **v} for g, v in result.items()}})

    for code, p in plan.items():
        chosen = choose(code, p["words"])
        print(f"{code}: {len(chosen)} of {len(p['words'])} words", flush=True)
        # Commons search does not list every file every time: a clip you have keeps its credit even if it was not found today.
        kept = {k: before[code][k] for _, k in p["words"] if k in before.get(code, {}) and (OUT / code / f"{k}.mp3").exists() and "File:" + before[code][k]["title"] not in SKIP}
        for key, credit in {**kept, **chosen}.items():
            get(code, key, credit)
    used = {s for p in plan.values() for s in p["sounds"]}
    found = details([f"File:{t}.ogg" for s, t in SOUND.items() if s in used])
    for s, t in SOUND.items():
        if credit := found.get(f"File:{t}.ogg"):
            get("sounds", re.sub(r"[^a-z]+", "-", t.lower()), {**credit, "ipa": s})
        elif s in used:
            print("no recording for", s, flush=True)
    save(result)
    print({g: len(v) for g, v in result.items()}, "failed", len(failed), *failed[:20], sep="\n")
    return 1 if failed else 0


sys.exit(main())
