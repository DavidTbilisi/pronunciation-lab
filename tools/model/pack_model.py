"""Pack what build_mouth.py exported into lab/mouth-model.js, so the lab works from a double-click with no server.

    blender -b --factory-startup -P tools/model/build_mouth.py -- rest export out.npz fine
    py -3.12 tools/model/pack_model.py out.npz

Needs numpy and Pillow.
"""
import base64
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

src = Path(sys.argv[1])
model, art = json.loads(Path(str(src) + ".json").read_text(encoding="utf-8")), np.load(src)


def uri(im, kind, **o):
    b = io.BytesIO()
    im.save(b, kind, **o)
    return f"data:image/{kind.lower()};base64," + base64.b64encode(b.getvalue()).decode()


h, w = art["sdf"].shape[:2]
edge = np.concatenate([art["sdf"], np.zeros((h, w, 1), np.uint8)], 2)
model["cut"]["art"] = uri(Image.fromarray(art["rgb"]), "WEBP", quality=84, method=6)
model["cut"]["edge"] = uri(Image.fromarray(edge).resize((w // 2, h // 2), Image.BOX), "PNG", optimize=True)
out = Path(__file__).resolve().parents[2] / "lab/mouth-model.js"
out.write_text("/* Made by tools/model/build_mouth.py. Head from the MakeHuman base mesh (CC0). */\nself.MouthModel=" + json.dumps(model, separators=(",", ":")) + ";\n", encoding="utf-8")
print(round(out.stat().st_size / 1e6, 2), "MB; art", len(model["cut"]["art"]) // 1000, "k; edge", len(model["cut"]["edge"]) // 1000, "k")
