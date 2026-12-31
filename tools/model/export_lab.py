"""Write the head at rest, and how each part of it moves, to lab/mouth-model.js. Run by build_mouth.py for the view "export".

Only the half with Y < 0 is stored: the lab mirrors it. Moves are straight-line shifts per point that the lab adds up:
open (jaw), round (lips forward and together), part (lips apart), dent (lower lip to the teeth), seal (closes the gap between the lips).
"""
import base64

import bmesh
from mathutils.bvhtree import BVHTree

NAMES = ["open", "round", "part", "dent", "seal"]
OFF, POS, MOV = np.array([0.6, 0.0, 7.0]), 16000, 40000

# ---------- how the resting face moves ----------
LINE = ring(474)  # the edge of the lips, from the middle of the upper lip round the corner to the middle of the lower one
drop = TARGETS["open"]
unit = {"open": drop, "round": 0.95 * TARGETS["pursing"] + 0.9 * TARGETS["protusion"], "part": TARGETS["part-later"], "dent": TARGETS["compression"]}
n = len(LINE)
rim_y = -V[LINE][:, 1]
gap = drop[LINE[:n // 2]][:, 2] - drop[LINE[::-1][:n // 2]][:, 2]
shape = np.clip(gap / gap[0], 0, 1) ** 0.6  # a little extra towards the corners, so that closed lips really meet
order = np.argsort(rim_y[:n // 2])
seal = np.zeros_like(V)
for i in near:
    x, y, z = V[i]
    if x < 1.33:
        continue
    far = np.sqrt(np.min((V[LINE][:, 2] - z) ** 2 + (rim_y - abs(y)) ** 2))
    fall = 1 - np.clip((far - 0.045) / 0.15, 0, 1)
    fall = fall * fall * (3 - 2 * fall)
    s = np.interp(abs(y), rim_y[:n // 2][order], shape[order], right=0.0)
    # Which lip a point belongs to: the open jaw carries the lower one with it.
    low = np.clip(drop[i][2] / drop[LINE[-1]][2], 0, 1)
    seal[i, 2] = s * fall * (0.66 * low - 0.34 * (1 - low))
unit["seal"] = seal

base = {o.name: o for o in bpy.data.objects if o.type == "MESH"}


def points(o):
    c = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", c)
    return c.reshape(-1, 3)


# Smooth each moved face the same way as the resting one, and keep the difference on the points.
full = add("skin full", V[used], [[renum[i] for i in f] for f in faces], M_SKIN)
full.modifiers.new("s", "SUBSURF").levels = 1
bake(full)
rest0 = points(full)
for k in NAMES:
    o = add("m" + k, (V + unit[k])[used], [[renum[i] for i in f] for f in faces], M_SKIN)
    o.modifiers.new("s", "SUBSURF").levels = 1
    bake(o)
    full.data.attributes.new("m_" + k, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", (points(o) - rest0).ravel())
lipm = np.empty(len(skin.data.vertices))
skin.data.attributes["lip"].data.foreach_get("value", lipm)
value(full, "lip", lipm)
tree_face = BVHTree.FromPolygons([tuple(v) for v in rest0], [tuple(p.vertices) for p in full.data.polygons])
halve(full)
halve(eyes)


def attr(o, name, dim=1):
    a = np.empty(len(o.data.vertices) * dim)
    o.data.attributes[name].data.foreach_get("vector" if dim == 3 else "value", a)
    return a.reshape(-1, 3) if dim == 3 else a


# ---------- the same moves for everything inside ----------
def rigid(p, w=0.4):
    """Where the lower teeth go for a full 'open', from the turn they make at a speaking width."""
    q = (V + w * drop)[_i][:, [0, 2]]
    a, b = _a - _ca, q - q.mean(0)
    m = a.T @ b
    t = math.atan2(m[0, 1] - m[1, 0], m[0, 0] + m[1, 1])
    r = np.array([[math.cos(t), -math.sin(t)], [math.sin(t), math.cos(t)]])
    return ((np.asarray(p) - _ca) @ r.T + q.mean(0) - p) / w


H = 0.02
gx, gz = np.arange(LO[0], HI[0] + H, H), np.arange(LO[1], HI[1] + H, H)
GX, GZ = np.meshgrid(gx, gz)
sk = points(full)
onmid = np.where(np.abs(sk[:, 1]) < 1e-4)[0]
sm3 = {k: attr(full, "m_" + k, 3) for k in NAMES}
isup = sk[onmid][:, 2] > np.interp(sk[onmid][:, 0], [1.3, 1.51, 1.53, 1.6], [6.61, 6.61, 6.607, 6.605])


def spread(low):
    """Fill in the shift between the skin, which moves with the face, and bone, which does not bend."""
    known = np.full(GX.shape, False)
    f = np.zeros((*GX.shape, len(NAMES), 2))
    if low:
        hold = (GX > 1.18) & (GX < 1.47) & (GZ > 6.24) & (GZ < 6.70)
        f[hold, 0] = rigid(np.stack([GX[hold], GZ[hold]], 1))
        still = (GZ < 5.86) | (GX < 0.62)
    else:
        hold = still = (GX < 1.49) & (GZ > 6.0) | (GX < 1.0)
    known |= hold | still
    pts = onmid[isup != low]
    pts = pts[(sk[pts][:, 0] > 0.55)]
    wsum = np.zeros(GX.shape)
    acc = np.zeros_like(f)
    for i in pts:
        x, z = sk[i][0], sk[i][2]
        a, b = int(round((x - LO[0]) / H)), int(round((z - LO[1]) / H))
        for db in range(-1, 2):
            for da in range(-1, 2):
                if 0 <= b + db < len(gz) and 0 <= a + da < len(gx):
                    w = 1 / (((gx[a + da] - x) ** 2 + (gz[b + db] - z) ** 2) / H ** 2 + 0.02) ** 2
                    wsum[b + db, a + da] += w
                    acc[b + db, a + da] += w * np.array([sm3[k][i][[0, 2]] for k in NAMES])
    skinp = (wsum > 0.35) & ~(hold & (GX < 1.45))
    f[skinp] = acc[skinp] / wsum[skinp][:, None, None]
    known |= skinp
    for _ in range(2500):
        g = f.copy()
        p = np.pad(f, ((1, 1), (1, 1), (0, 0), (0, 0)), mode="edge")
        g = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4
        g[known] = f[known]
        f = g
    return f


FL, FU = spread(True), spread(False)


def at(f, x, z):
    u, v = np.clip((x - LO[0]) / H, 0, len(gx) - 1.001), np.clip((z - LO[1]) / H, 0, len(gz) - 1.001)
    i, j = v.astype(int), u.astype(int)
    a, b = (v - i)[:, None, None], (u - j)[:, None, None]
    return (f[i, j] * (1 - b) + f[i, j + 1] * b) * (1 - a) + (f[i + 1, j] * (1 - b) + f[i + 1, j + 1] * b) * a


def inner(c, low):
    """Shifts for points inside the mouth. low says how much each belongs to the lower jaw."""
    m = at(FL, c[:, 0], c[:, 2]) * low[:, None, None] + at(FU, c[:, 0], c[:, 2]) * (1 - low)[:, None, None]
    return {k: np.stack([m[:, q, 0], 0 * low, m[:, q, 1]], 1) for q, k in enumerate(NAMES)}


# ---------- soft shadows, worked out once ----------
def shade(c, nor, trees, reach, rays=56):
    r = np.random.default_rng(1)
    out = np.empty(len(c))
    for i, (p, m) in enumerate(zip(c, nor)):
        d = r.normal(size=(rays, 3))
        d /= np.linalg.norm(d, axis=1)[:, None]
        d += m * 1.02
        d /= np.linalg.norm(d, axis=1)[:, None]
        s, q = 0.0, Vector(p + m * 0.004)
        for e in d:
            hit = min((h[3] for t in trees if (h := t.ray_cast(q, Vector(e), reach))[3] is not None), default=None)
            s += 1 if hit is None else (hit / reach) ** 0.7
        out[i] = s / rays
    return out


def normals(o):
    a = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("normal", a)
    a = a.reshape(-1, 3)
    c = points(o)
    a[np.abs(c[:, 1]) < 1e-4, 1] = 0
    return a / np.maximum(np.linalg.norm(a, axis=1), 1e-9)[:, None]


def face_out(o, fn, sign=1):
    """Turn a surface round if it faces the wrong way. fn grows from the inside of a part to its outside."""
    c, m = points(o), normals(o)
    d = fn(*(c + m * 0.006).T) - fn(*(c - m * 0.006).T)
    good = float(np.mean(d * sign > 0))
    print("FACING", o.name, round(good, 2))
    if good < 0.5:
        o.data.flip_normals()


face_out(base["walls"], airway, -1)
face_out(base["lower gum"], lower)
face_out(base["epiglottis"], larynx)
tree = lambda o: BVHTree.FromPolygons([tuple(v) for v in points(o)], [tuple(p.vertices) for p in o.data.polygons])
insides = [base[k] for k in ("walls", "upper teeth", "lower teeth", "lower gum", "epiglottis")]
trees = [tree(o) for o in insides]
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
i16 = lambda a: b64(np.round(a).astype("<i2"))
model = {"off": OFF.tolist(), "pos": POS, "mov": MOV, "parts": {}}


def save(name, o, mask, moves, ao):
    me = o.data
    me.calc_loop_triangles()
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get("vertices", tri)
    c = points(o)
    assert len(c) < 65536
    part = {"n": len(c), "p": i16((c - OFF) * POS), "i": b64(tri.astype("<u2")), "a": b64(np.stack([ao, mask], 1).clip(0, 1).__mul__(255).round().astype("u1")), "m": {}}
    for k, d in moves.items():
        d = np.where(np.abs(d) < 2e-4, 0, d)
        hit = np.where(np.abs(d).max(1) > 0)[0]
        if len(hit):
            assert np.abs(d).max() * MOV < 32767, (name, k, np.abs(d).max())
            part["m"][k] = [b64(hit.astype("<u2")), i16(d[hit] * MOV)]
    model["parts"][name] = part
    print("PART", name, len(c), len(tri) // 3, {k: round(float(np.abs(d).max()), 3) for k, d in moves.items()})


save("skin", full, attr(full, "lip"), sm3, shade(sk, normals(full), [tree_face], 0.5))
save("eyes", eyes, np.clip((attr(eyes, "iris") - 0.6) / 0.4, 0, 1), {}, shade(points(eyes), normals(eyes), [tree_face], 0.3) * 0.7 + 0.3)
for key, name in (("walls", "walls"), ("upper", "upper teeth"), ("lower", "lower teeth"), ("gum", "lower gum"), ("leaf", "epiglottis")):
    o = base[name]
    c = points(o)
    if key == "walls":
        low = np.clip((6.62 - c[:, 2]) / 0.12, 0, 1)
        mask = attr(o, "gum")
    else:
        low, mask = np.full(len(c), 1.0 if key in ("lower", "gum", "leaf") else 0.0), np.zeros(len(c))
    if key in ("lower", "gum"):
        d = rigid(c[:, [0, 2]])
        moves = {"open": np.stack([d[:, 0], 0 * low, d[:, 1]], 1)}
    else:
        moves = inner(c, low) if key != "upper" else {}
    save(key, o, mask, moves, shade(c, normals(o), trees, 0.42))

# ---------- the cut face ----------
way = np.array([(1.9, 6.6065), (1.53, 6.6065), (1.515, 6.615), (1.49, 6.61), (1.38, 6.60), (1.0, 6.60), (0.80, 6.62)] + [L(q) for q in [[402, 262], [405, 330], [404, 400], [402, 470], [400, 700]]] + [(1.9, 5.0)])
low_d = poly(X, Z, way)
flesh = np.maximum(np.maximum(skin_d, solid), 5.80 - Z)
sdf = np.stack([np.maximum(flesh, -low_d), np.maximum(flesh, low_d)], -1)
sdf = np.round((0.5 - sdf / 0.05).clip(0, 1) * 255).astype(np.uint8)
np.savez_compressed(OUT, rgb=(img[::-1, :, :3].clip(0, 1) * 255).round().astype(np.uint8), sdf=sdf[::-1])
model["cut"] = {"lo": LO, "size": [sh[1] * ST, sh[0] * ST]}
model["warp"] = {"nx": len(gx), "nz": len(gz), "h": H, "low": i16(FL[:, :, :].ravel() * MOV), "up": i16(FU.ravel() * MOV), "names": NAMES}
model["lips"] = {"open": float(gap[0]), "rest": float(V[LINE[0]][2] - V[LINE[-1]][2]), "at": [float(V[LINE[0]][0]), float(V[LINE[0]][2] + V[LINE[-1]][2]) / 2]}
for k in ("round", "part", "dent"):
    model["lips"][k] = float(unit[k][LINE[0]][2] - unit[k][LINE[-1]][2])
model["lips"]["out"] = float((unit["round"][LINE[0]][0] + unit["round"][LINE[-1]][0]) / 2)
model["lips"]["down"] = float((drop[LINE[0]][2] + drop[LINE[-1]][2]) / 2)
print("LIPS", model["lips"])
Path(OUT + ".json").write_text(json.dumps(model), encoding="utf-8")
print("SAVED model")
