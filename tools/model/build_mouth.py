"""Build the 3D head and mouth in Blender from the MakeHuman base mesh (CC0) plus sculpted anatomy.

    blender -b --factory-startup -P tools/model/build_mouth.py -- [pose] [view] [out.png]

With the view "export" it writes lab/mouth-model.js instead of a picture (see export_lab.py).

Axes: X forward, Y to the side, Z up. 0.1 is about 1 cm. Side-view points from lab/tract.js map in through L().
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
import openvdb
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
ARG = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
POSE, VIEW, OUT, FINE = (ARG + ["ɑ", "side", str(HERE / "preview.png"), "draft"][len(ARG):])[:4]
POSES = json.loads(subprocess.run(["node", "-e", "const w={};const f=new Function('self',require('fs').readFileSync('lab/tract.js','utf8'));f(w);console.log(JSON.stringify(w.Tract.POSES))"], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", check=True).stdout)
EXPORT = VIEW == "export"  # the lab moves a mouth at rest, so nothing is posed here
P = {**POSES["rest"], **dict.fromkeys(["jaw", "round", "close", "dental", "velum", "groove", "sides"], 0)} if EXPORT else POSES[POSE]
K = 0.00295
rng = np.random.default_rng(4)


def L(p):
    """Side-view point -> (forward, up). The throat leans back to follow the neck."""
    x, y = p
    s = max(0.0, (y - 240) / 230)
    return 1.6 - K * (x + 85 * s ** 1.3 - 100), 6.605 - K * (y - 247)


def tint(m, attr, colour, lo=0.35, hi=0.65, rough=None):
    """Blend a material towards another colour where a per-point value is high."""
    t, b = m.node_tree, m.node_tree.nodes["Principled BSDF"]
    a, ramp, mix = t.nodes.new("ShaderNodeAttribute"), t.nodes.new("ShaderNodeMapRange"), t.nodes.new("ShaderNodeMix")
    a.attribute_name, ramp.interpolation_type, mix.data_type = attr, "SMOOTHSTEP", "RGBA"
    ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = lo, hi
    old = b.inputs["Base Color"]
    if old.is_linked:
        t.links.new(old.links[0].from_socket, mix.inputs["A"])
    else:
        mix.inputs["A"].default_value = old.default_value
    mix.inputs["B"].default_value = (*colour, 1)
    t.links.new(a.outputs["Fac"], ramp.inputs["Value"])
    t.links.new(ramp.outputs["Result"], mix.inputs["Factor"])
    t.links.new(mix.outputs["Result"], old)
    if rough is not None:
        k = t.nodes.new("ShaderNodeMix")
        k.inputs["A"].default_value, k.inputs["B"].default_value = b.inputs["Roughness"].default_value, rough
        t.links.new(ramp.outputs["Result"], k.inputs["Factor"])
        t.links.new(k.outputs["Result"], b.inputs["Roughness"])


def value(o, name, data):
    o.data.attributes.new(name, "FLOAT", "POINT").data.foreach_set("value", np.asarray(data, np.float32))


def smooth(points, n=12):
    p = [np.array(q, float) for q in points]
    out = []
    for i in range(len(p) - 1):
        a, b, c, e = p[max(0, i - 1)], p[i], p[i + 1], p[min(len(p) - 1, i + 2)]
        for t in np.arange(n) / n:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - e) * t * t + (3 * b - a - 3 * c + e) * t ** 3))
    return np.array(out + [p[-1]])


# ---------- signed distance helpers (negative is inside) ----------
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def smax(a, b, k):
    return -smin(-a, -b, k)


def poly(px, py, pts):
    pts = np.asarray(pts, float)
    d, sign = np.full(px.shape, 1e9), np.ones(px.shape)
    for a, b in zip(pts, np.roll(pts, -1, 0)):
        ex, ey = b - a
        wx, wy = px - a[0], py - a[1]
        t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        c1, c2, c3 = py >= a[1], py < b[1], ex * wy > ey * wx
        sign = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -sign, sign)
    return sign * np.sqrt(d)


def tube(X, Y, Z, pts, rad):
    """Capsule chain through 3D points with a radius at each."""
    d = np.full(X.shape, 1e9)
    for a, b, ra, rb in zip(pts, pts[1:], rad, rad[1:]):
        a, b = np.array(a, float), np.array(b, float)
        e = b - a
        t = np.clip(((X - a[0]) * e[0] + (Y - a[1]) * e[1] + (Z - a[2]) * e[2]) / (e @ e), 0, 1)
        q = np.sqrt((X - a[0] - e[0] * t) ** 2 + (Y - a[1] - e[1] * t) ** 2 + (Z - a[2] - e[2] * t) ** 2) - (ra + (rb - ra) * t)
        d = smin(d, q, 0.02)
    return d


def mesh_sdf(name, lo, hi, fn, mat, step=0.011, flip=False, cut=None):
    hi = (hi[0], 0.05 if HALF else hi[1], hi[2])
    ax = [np.arange(a, b, step) for a, b in zip(lo, hi)]
    d = fn(*np.meshgrid(*ax, indexing="ij")).astype(np.float32)
    g = openvdb.FloatGrid(1.0)
    g.copyFromArray(np.clip(d, -0.9, 0.9))
    v, q = g.convertToQuads(isovalue=0.0)
    o = add(name, v * step + np.array(lo), [tuple(f) if flip else tuple(f[::-1]) for f in q], mat)
    if HALF:
        halve(o, cut)
    return o


def add(name, verts, faces, mat, smooth_shade=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    me.polygons.foreach_set("use_smooth", [smooth_shade] * len(me.polygons))
    me.materials.append(mat)
    return o


def material(name, colour, rough=0.45, sss=0.0, coat=0.0, bump=0.0, scale=40, blotch=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t, b = m.node_tree, m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Subsurface Weight"].default_value = sss
    b.inputs["Subsurface Radius"].default_value = (0.06, 0.02, 0.012)
    b.inputs["Subsurface Scale"].default_value = 0.5
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.18
    b.inputs["Alpha"].default_value = alpha
    if bump or blotch:
        co, n = t.nodes.new("ShaderNodeTexCoord"), t.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = scale, 4
        t.links.new(co.outputs["Object"], n.inputs["Vector"])
        if bump:
            u = t.nodes.new("ShaderNodeBump")
            u.inputs["Strength"].default_value, u.inputs["Distance"].default_value = bump, 0.01
            t.links.new(n.outputs["Fac"], u.inputs["Height"])
            t.links.new(u.outputs["Normal"], b.inputs["Normal"])
        if blotch:
            n2, r = t.nodes.new("ShaderNodeTexNoise"), t.nodes.new("ShaderNodeMix")
            n2.inputs["Scale"].default_value = 7
            r.data_type = "RGBA"
            r.inputs["A"].default_value = (*[c * (1 - blotch) for c in colour], 1)
            r.inputs["B"].default_value = (*[min(1, c * (1 + blotch)) for c in colour], 1)
            t.links.new(co.outputs["Object"], n2.inputs["Vector"])
            t.links.new(n2.outputs["Fac"], r.inputs["Factor"])
            t.links.new(r.outputs["Result"], b.inputs["Base Color"])
    return m


# ---------- MakeHuman head ----------
def load():
    V, G, g = [], {}, None
    for line in open(HERE / "makehuman/base.obj", encoding="utf-8"):
        p = line.split()
        if not p:
            continue
        if p[0] == "v":
            V.append([float(p[3]), float(p[1]), float(p[2])])
        elif p[0] == "g":
            g = p[1]
            G.setdefault(g, [])
        elif p[0] == "f":
            G[g].append([int(q.split("/")[0]) - 1 for q in p[1:]])
    return np.array(V), G


def target(name, n):
    d = np.zeros((n, 3))
    for line in open(HERE / f"makehuman/mouth-{name}.target", encoding="utf-8"):
        p = line.split()
        if len(p) == 4 and p[0].isdigit():
            d[int(p[0])] = [float(p[3]), float(p[1]), float(p[2])]
    return d


bpy.ops.wm.read_factory_settings(use_empty=True)
V, G = load()
BODY = [f for f in G["body"] if max(V[i][2] for i in f) > 5.72]
near = {}
for f in BODY:
    for a, b in zip(f, f[1:] + f[:1]):
        near.setdefault(a, set()).add(b)
        near.setdefault(b, set()).add(a)
# The mouth bag hangs off the inner lips in clean rings of edges. Drop the ring behind the lips and all beyond it.
RIM = 588  # the last ring to keep: the deep fold between lip and gum


def ring(start):
    """Follow a loop of edges sideways from a point on the middle line."""
    of = {}
    for k, f in enumerate(BODY):
        for a, b in zip(f, f[1:] + f[:1]):
            of.setdefault(frozenset((a, b)), set()).add(k)
    out, a = [start], start
    b = next(j for j in near[a] if V[j][1] < -1e-4)
    while True:
        out.append(b)
        if abs(V[b][1]) < 1e-3:
            return out
        a, b = b, next(j for j in near[b] if not of[frozenset((b, j))] & of[frozenset((a, b))])


half = ring(RIM)
flat = {(round(V[i][0], 3), round(-V[i][1], 3), round(V[i][2], 3)): i for i in near}
wall = set(half) | {flat[tuple(round(c, 3) for c in V[i])] for i in half if V[i][1] < -1e-3 and tuple(round(c, 3) for c in V[i]) in flat}
wall |= {j for i in half if V[i][1] < -1e-3 for j in near if np.abs(V[j] - V[i] * [1, -1, 1]).max() < 2e-3}
seed = next(j for j in near[RIM] if j not in wall and V[j][0] < V[RIM][0] and abs(V[j][1]) < 1e-3)
bag, edge = {seed}, {seed}
while edge:
    edge = {j for i in edge for j in near[i]} - bag - wall
    bag |= edge
TARGETS = {n: target(n, len(V)) for n in ["open", "pursing", "protusion", "part-later", "eversion", "compression"]}
TARGETS["pursing"][:, 2] *= 0.35
TARGETS["open"][:, 0] *= 0.45  # speech opens the jaw with less backward swing than a yawn
print("BAG", len(bag))
assert len(bag) < 600, "the walk leaked out through the lips"
if VIEW == "info":
    sys.exit()

W = {"open": 0.42 * P["jaw"] + 0.06 * (1 - P["close"]) * (1 - P["dental"]) * (1 - P["round"]), "pursing": 0.95 * P["round"], "protusion": 0.9 * P["round"], "part-later": 0.12 * (1 - P["close"]) * (1 - P["round"]), "compression": 0.5 * P["dental"]}
if EXPORT:
    W = dict.fromkeys(W, 0)
MOVE = sum(w * TARGETS[k] for k, w in W.items())
JAW = P["jaw"] * 44 * K
# The jaw swings on its hinge. Fit that turn from how MakeHuman moves the lower teeth.
_i = sorted({i for f in G["helper-lower-teeth"] for i in f})
_a, _b = V[_i][:, [0, 2]], (V + W["open"] * TARGETS["open"])[_i][:, [0, 2]]
_ca, _cb = _a.mean(0), _b.mean(0)
_h = (_a - _ca).T @ (_b - _cb)
_t = math.atan2(_h[0, 1] - _h[1, 0], _h[0, 0] + _h[1, 1])
TURN = np.array([[math.cos(_t), -math.sin(_t)], [math.sin(_t), math.cos(_t)]])


def swing(x, z):
    """Resting jaw -> open jaw."""
    x, z = x - _ca[0], z - _ca[1]
    return TURN[0, 0] * x + TURN[0, 1] * z + _cb[0], TURN[1, 0] * x + TURN[1, 1] * z + _cb[1]


def unswing(x, z):
    x, z = x - _cb[0], z - _cb[1]
    return TURN[0, 0] * x + TURN[1, 0] * z + _ca[0], TURN[0, 1] * x + TURN[1, 1] * z + _ca[1]


print("JAW turn", round(math.degrees(_t), 1), "front teeth drop", round(6.6 - swing(1.46, 6.6)[1], 3), "back", round(1.46 - swing(1.46, 6.6)[0], 3), "lab drop", round(JAW, 3))
HALF = VIEW in ("side", "export")

M_SKIN = material("skin", (0.74, 0.50, 0.40), 0.48, sss=0.25, bump=0.12, scale=160, blotch=0.06)
M_LIP = material("lip", (0.66, 0.27, 0.24), 0.32, sss=0.3, coat=0.25, bump=0.15, scale=90)
M_GUM = material("gum", (0.72, 0.30, 0.29), 0.3, sss=0.3, coat=0.5, blotch=0.12, bump=0.08, scale=60)
M_WET = material("throat", (0.58, 0.17, 0.16), 0.3, sss=0.25, coat=0.5, blotch=0.18, bump=0.12, scale=30)
M_TONGUE = material("tongue", (0.72, 0.28, 0.27), 0.42, sss=0.35, coat=0.3, bump=0.55, scale=130, blotch=0.1)
M_TOOTH = material("tooth", (0.88, 0.83, 0.72), 0.16, sss=0.15, coat=0.6, blotch=0.03)
M_FOLD = material("folds", (0.93, 0.80, 0.74), 0.25, sss=0.3, coat=0.6)
M_EYE = material("eye", (0.85, 0.85, 0.82), 0.08, coat=1)

# ---------- skin ----------
faces = [f for f in BODY if not any(i in bag for i in f)]
used = sorted({i for f in faces for i in f})
renum = {i: k for k, i in enumerate(used)}
skin = add("skin", (V + MOVE)[used], [[renum[i] for i in f] for f in faces], M_SKIN)
# Lips: the red border, found by its place on the resting face. Above 0.5 is lip.
rest = V[used]
arc = np.clip(1 - (np.abs(rest[:, 1]) / 0.262) ** 2.2, 0, 1)
bow = 0.012 * np.exp(-(rest[:, 1] / 0.03) ** 2)
up, down = 0.092 * arc ** 0.55 - bow, 0.098 * arc ** 0.6
dz = rest[:, 2] - 6.606
lip = np.where(dz > 0, (up - dz) / 0.05, (down + dz) / 0.05) + 0.5
value(skin, "lip", np.clip(np.where((rest[:, 0] > 1.33) & (np.abs(rest[:, 1]) < 0.27), lip, 0), 0, 1))
tint(M_SKIN, "lip", (0.60, 0.22, 0.20), 0.3, 0.7, 0.3)
sub = skin.modifiers.new("s", "SUBSURF")
sub.levels = sub.render_levels = 1 if EXPORT else 2
ei = {i: k for k, i in enumerate(sorted({i for g in ("helper-l-eye", "helper-r-eye") for f in G[g] for i in f}))}
eyes = add("eyes", V[list(ei)], [[ei[i] for i in f] for g in ("helper-l-eye", "helper-r-eye") for f in G[g]], M_EYE)
ev = V[list(ei)]
mid = np.array([1.246, 0.308, 7.284])
d = ev - mid * np.stack([np.ones(len(ev)), np.sign(ev[:, 1]), np.ones(len(ev))], 1)
value(eyes, "iris", d[:, 0] / np.linalg.norm(d, axis=1))
eyes.modifiers.new("s", "SUBSURF").levels = 1 if EXPORT else 3
tint(M_EYE, "iris", (0.16, 0.10, 0.06), 0.885, 0.90)
tint(M_EYE, "iris", (0.01, 0.01, 0.01), 0.975, 0.98)


def bake(o):
    """Apply the modifiers."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = me


def halve(o, cap=None):  # used by mesh_sdf too
    """Keep the far half of an object, closing the cut with a material if one is given."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), dist=1e-4, clear_outer=True)
    if EXPORT:  # weld what the cut doubled, or the seam shades badly
        for v in bm.verts:
            if abs(v.co.y) < 1e-3:
                v.co.y = 0
        bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.co.y == 0], dist=1e-3)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(abs(v.co.y) < 1e-6 for v in f.verts)], context="FACES")
    if cap:
        o.data.materials.append(cap)
        e = [x for x in r["geom_cut"] if isinstance(x, bmesh.types.BMEdge)]
        for f in bmesh.ops.triangle_fill(bm, edges=e, use_beauty=True)["geom"]:
            if isinstance(f, bmesh.types.BMFace):
                f.material_index = len(o.data.materials) - 1
                f.smooth = False
    bm.to_mesh(o.data)
    bm.free()


bake(skin)
bake(eyes)

# ---------- airway: the space inside the head ----------
PAL = smooth([[128, 236], [140, 222], [152, 213], [168, 209], [190, 192], [225, 173], [265, 164], [300, 166], [345, 180]])
PALH = np.array([L(q) for q in PAL])[::-1]
ORAL = np.array([(1.505, 6.66)] + [L(q) for q in [[150, 150], [345, 150], [395, 165], [428, 190], [428, 330], [418, 400]]] + [swing(*q) for q in [(1.02, 6.27), (1.30, 6.31), (1.41, 6.41), (1.492, 6.56)]])
NOSE = np.array([L(q) for q in smooth([[122, 186], [106, 172], [112, 150], [150, 118], [220, 98], [300, 94], [370, 108], [412, 140], [430, 190], [430, 250], [392, 250], [384, 170], [330, 142], [200, 150], [128, 172]], 6)])
THROAT = np.array([L(q) for q in smooth([[388, 170], [430, 170], [430, 300], [428, 400], [424, 470], [424, 640], [376, 640], [374, 480], [366, 440], [380, 360], [388, 250]], 6)])
ARCH_F = 1.482


def half_arch(f, front=0.0):
    """Sideways distance of the tooth row at each depth."""
    u = np.clip((ARCH_F - f) / 0.47, 0, 1)
    return (0.285 + front) * np.sqrt(np.clip(1 - (1 - u) ** 2.5, 0, 1))


def airway(X, Y, Z):
    s = np.abs(Y)
    side = (0.325 - 0.17 * np.clip((6.52 - Z) / 0.25, 0, 1)) * np.clip((1.60 - X) / 0.5, 0.05, 1) ** 0.5
    mouth = smax(poly(X, Z, ORAL), s - side, 0.06)
    behind = np.clip((1.06 - X) / 0.12, 0, 1)
    inner, mid = np.maximum(half_arch(X) - 0.035, 0.01) * (1 - behind) + 0.42 * behind, np.interp(X, PALH[:, 0], PALH[:, 1])
    gum = 6.708
    vault = gum + np.maximum(mid - gum, 0) * np.clip(1 - (s / inner) ** 2.6, 0, 1)
    outer = half_arch(X, 0.05) + 0.03
    roof = np.where(s < inner, vault, gum + np.clip(s - outer, 0, 0.1) * 1.6)
    roof = roof - 0.007 * np.exp(-((X - 1.33) / 0.1) ** 2) * np.sin((X + 0.35 * s) * 105) * np.exp(-(s / 0.15) ** 4) + 0.006 * np.exp(-(s / 0.012) ** 2) * (s < inner)
    roof = np.where(X > ARCH_F - 0.02, np.minimum(roof, 6.70 + (X - ARCH_F) * 0.6), roof)
    mouth = smax(mouth, (Z - roof) * 0.75, 0.02)
    nose = smax(poly(X, Z, NOSE), s - 0.125 * np.clip((1.66 - X) / 0.2, 0.35, 1), 0.04)
    for z, r, a, b in ((6.90, 0.034, 1.30, 0.82), (6.975, 0.03, 1.22, 0.80), (7.035, 0.02, 1.08, 0.82)):
        nose = smax(nose, -tube(X, s, Z, [(a, 0.105, z - 0.01), ((a + b) / 2, 0.088, z + 0.012), (b, 0.108, z - 0.02)], (r * 0.8, r, r * 0.8)), 0.008)
    wide = 0.135 - 0.05 * np.clip((6.25 - Z) / 0.25, 0, 1) - 0.028 * np.exp(-((Z - L((400, 470))[1]) / 0.022) ** 2) + 0.012 * np.exp(-((Z - L((400, 456))[1]) / 0.018) ** 2)
    throat = smax(poly(X, Z, THROAT), s - wide, 0.05)
    d = smin(smin(mouth, nose, 0.03), throat, 0.03)
    return d


walls = mesh_sdf("walls", (0.35, -0.42, 5.72), (1.72, 0.42, 7.16), airway, M_WET, 0.0145 if EXPORT else 0.0105, flip=True)
bm = bmesh.new()
bm.from_mesh(walls.data)
lip_lo = swing(1.5, 6.56)[1] - 0.02
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().x > 1.475 and lip_lo < f.calc_center_median().z < 6.70 and f.normal.x < -0.3], context="FACES")
bm.to_mesh(walls.data)
bm.free()
sm = walls.modifiers.new("m", "SMOOTH")
sm.iterations = 10
bake(walls)
c = np.array([v.co for v in walls.data.vertices])
value(walls, "gum", np.clip((c[:, 0] - 0.80) / 0.3, 0, 1) * np.clip((6.90 - c[:, 2]) / 0.03, 0, 1))
tint(M_WET, "gum", (0.72, 0.30, 0.29), 0.0, 1.0)

# ---------- teeth ----------
UP = [(0.085, 0.066, 0.108, "i"), (0.066, 0.058, 0.094, "i"), (0.076, 0.078, 0.108, "c"), (0.070, 0.088, 0.086, "p"), (0.068, 0.088, 0.082, "p"), (0.100, 0.108, 0.078, "m"), (0.095, 0.105, 0.074, "m")]
LOW = [(0.054, 0.056, 0.092, "i"), (0.059, 0.060, 0.094, "i"), (0.068, 0.074, 0.106, "c"), (0.070, 0.078, 0.086, "p"), (0.071, 0.082, 0.082, "p"), (0.108, 0.102, 0.076, "m"), (0.104, 0.100, 0.072, "m")]


def tooth(w, d, h, kind, n=18 if EXPORT else 26, m=12 if EXPORT else 16):
    """A crown standing on z=0, biting edge at z=h. x runs along the row, y points to the tongue."""
    vs, fs = [], []
    for j in range(m + 1):
        t = j / m
        for i in range(n):
            a = 2 * math.pi * i / n
            c, s = math.cos(a), math.sin(a)
            e = 0.72 if kind in "ic" else 0.62
            x, y = math.copysign(abs(c) ** e, c), math.copysign(abs(s) ** e, s)
            if kind in "ic":
                wide = 0.74 + 0.30 * math.sin(min(1, t * 1.15) * math.pi / 2) - (0.45 * max(0, t - 0.55) ** 1.3 if kind == "c" else 0)
                deep = (1 - t) ** 0.62 * 0.86 + 0.17
                px, py = x * w / 2 * wide, y * d / 2 * deep + d * (0.10 * t - 0.16 * t * t)
                top = h * (1 - (0.0 if kind == "i" else 0.24) * abs(x) ** 1.2 * t ** 3)
            else:
                bulge = 0.80 + 0.27 * math.sin(min(1, t * 1.2) * math.pi * 0.62)
                px, py, top = x * w / 2 * bulge, y * d / 2 * bulge, h
            if t > 0.86:
                k = math.sqrt(max(0, 1 - ((t - 0.86) / 0.14) ** 2)) if j < m else 0
                k = 0.0 if j == m else 0.25 + 0.75 * k
                px, py = px * k, (py - d * (0.10 * t - 0.16 * t * t)) * k + d * (0.10 * t - 0.16 * t * t) if kind in "ic" else py * k
                z = top * (0.86 + 0.14 * math.sin((t - 0.86) / 0.14 * math.pi / 2))
            else:
                z = top * t
            if kind in "pm" and t > 0.6:
                qx, qy = px / (w / 2), py / (d / 2)
                cusp = math.cos(qx * math.pi * (1.0 if kind == "m" else 0.4)) * (-1 if kind == "m" else 0.4)
                z += (t - 0.6) / 0.4 * 0.011 * (cusp + 1.5 * min(1, abs(qy) * 1.8) - 1.1)
            vs.append((px, py, z))
    for j in range(m):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            fs.append((a, b, b + n, a + n))
    fs.append(tuple(range(m * n, m * n + n)))
    return np.array(vs), fs


def row(spec, shrink, base, up, drop=0.0):
    """Stand the crowns side by side along the arch."""
    f = np.linspace(ARCH_F - shrink, ARCH_F - 0.50, 900)
    y = half_arch(f + shrink) - (0.02 + shrink * 0.35) * np.clip((ARCH_F - shrink - f) / 0.05, 0, 1)
    pts = np.stack([f, np.maximum(y, 0)], 1)
    dist = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    vs, fs, at, spots = [], [], 0.0, []
    for w, d, h, k in spec:
        s = at + w / 2
        at += w * 0.985
        p = np.array([np.interp(s, dist, pts[:, 0]), np.interp(s, dist, pts[:, 1])])
        q = np.array([np.interp(s + 0.02, dist, pts[:, 0]), np.interp(s + 0.02, dist, pts[:, 1])])
        t = (q - p) / np.linalg.norm(q - p)
        inward = np.array([-t[1], t[0]])
        if inward @ (np.array([1.0, 0]) - p) < 0:
            inward = -inward
        spots.append((p, w, h))
        v0, f0 = tooth(w, d, h, k)
        for side in (1, -1):
            if HALF and side == 1:
                continue
            v = np.zeros_like(v0)
            lean = 0.12 if k in "ic" else 0.0
            depth = v0[:, 1] - lean * v0[:, 2]
            v[:, 0] = p[0] + t[0] * v0[:, 0] + inward[0] * depth
            v[:, 1] = side * (p[1] + t[1] * v0[:, 0] + inward[1] * depth)
            v[:, 2] = base + (1 if up else -1) * v0[:, 2] - drop
            n0 = sum(len(x) for x in vs)
            flip = (side == 1) ^ up
            fs += [tuple(i + n0 for i in (fc if flip else fc[::-1])) for fc in f0]
            vs.append(v)
    return np.concatenate(vs), fs, spots, pts


uv, uf, _, _ = row(UP, 0.0, 6.722, False)
lv, lf, spots, lowrow = row(LOW, 0.045, 6.515, True)
lv[:, 0], lv[:, 2] = swing(lv[:, 0], lv[:, 2])
for n, a, b in (("upper teeth", uv, uf), ("lower teeth", lv, lf)):
    t = add(n, a, b, M_TOOTH)
    if not EXPORT:
        s = t.modifiers.new("s", "SUBSURF")
        s.levels = s.render_levels = 1
        bake(t)
    bm = bmesh.new()
    bm.from_mesh(t.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(t.data)
    bm.free()


# ---------- lower jaw: gum and floor of the mouth ----------
def lower(X, Y, Z):
    X, Z = unswing(X, Z)
    s = np.abs(Y)
    u = np.interp(X, lowrow[::-1, 0], lowrow[::-1, 1])
    front = np.maximum(X - (ARCH_F - 0.045), 0)
    d = np.sqrt(np.minimum(np.abs(s - u), 9) ** 2 + front ** 2)
    near_row = np.min([np.sqrt((X - p[0]) ** 2 + (s - p[1]) ** 2) for p in lowrow[::40]], axis=0)
    crest = 6.532 - 0.010 * np.cos(np.arctan2(s, X - 1.0) * 26)
    gum = smax(near_row - 0.036, Z - crest, 0.035)
    inside = s - u
    floor = smax(smax(Z - 6.36 - 0.05 * np.clip(s / 0.25, 0, 1) ** 2, inside, 0.03), X - (ARCH_F - 0.06), 0.02)
    d = smin(gum, floor, 0.05)
    return smax(smax(d, 6.37 - Z, 0.03), 0.93 - X, 0.05)


mesh_sdf("lower gum", (0.85, -0.42, 6.02), (1.56, 0.42, 6.60), lower, M_GUM, 0.0135 if EXPORT else 0.0105)

# ---------- tongue ----------
def even(p, n):
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, p[:, k]) for k in range(p.shape[1])], 1)


j44, tip = P["jaw"] * 44, P["t"][5]
TOP = even(np.array([L(q) for q in smooth([[388, 446], *P["t"]])]), 60)
UNDER = even(np.array([L(q) for q in smooth([[374, 448], [340, 402 + j44 * 0.2], [252, 342 + j44 * 0.6], [max(196, tip[0] + 38), 306 + j44 * 0.8], [tip[0] + 10, tip[1] + 13], [tip[0], tip[1]]])]), 60)


def tongue():
    n, vs, fs = 48, [], []
    for i in range(60):
        u = i / 59
        a, b = TOP[i], UNDER[i]
        c, h = (a + b) / 2, (a - b) / 2
        room = float(half_arch(np.array(c[0]), 0)) - 0.045 if c[0] > 1.0 else 0.25
        w = min(0.105 + 0.135 * min(1, u / 0.45), max(room, 0.03))
        w = min(w, 0.245 * math.sqrt(max(0.0, 1 - max(0, (u - 0.72) / 0.285) ** 2.2)) + 0.004)
        if i == 59:
            w = 0.004
        for k in range(n):
            t = 2 * math.pi * k / n
            s, z = math.cos(t), math.sin(t)
            s, z = math.copysign(abs(s) ** 0.85, s), math.copysign(abs(z) ** 0.8, z)
            q = c + h * z
            lift = 0.0
            if z > 0:
                mid = math.exp(-(s / 0.13) ** 2)
                lift = -(0.011 + 0.035 * P["groove"]) * mid * min(1, (1 - u) * 6, u * 5) + 0.05 * P["sides"] * s * s * min(1, (1 - u) * 3) * z
            vs.append((q[0], s * w, q[1] + lift))
    for i in range(59):
        for k in range(n):
            a, b = i * n + k, i * n + (k + 1) % n
            fs.append((a, b, b + n, a + n))
    fs += [tuple(range(n))[::-1], tuple(range(59 * n, 60 * n))]
    return vs, fs


M_CUT = material("tongue cut", (0.60, 0.19, 0.18), 0.4, sss=0.2, coat=0.25, bump=0.3, scale=26, blotch=0.22)
tg = add("tongue", *tongue(), M_TONGUE)
bm = bmesh.new()
bm.from_mesh(tg.data)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
bm.to_mesh(tg.data)
bm.free()
s = tg.modifiers.new("s", "SUBSURF")
s.levels = s.render_levels = 1
bake(tg)
if HALF:
    halve(tg)

# ---------- soft palate, epiglottis, vocal folds ----------
VUP = [[322, 150], [370, 156], [412, 172], [417, 194], [400, 226], [386, 210], [360, 190], [326, 177]]
VDN = [[322, 150], [360, 170], [385, 208], [388, 246], [376, 264], [365, 238], [350, 206], [326, 177]]
VEL = np.array([L(q) for q in smooth([[a + (c - a) * P["velum"], b + (d - b) * P["velum"]] for (a, b), (c, d) in zip(VUP, VDN)], 8)])
low = VEL[:, 1].min()


def velum(X, Y, Z):
    wide = 0.02 + 0.16 * np.clip((Z - low - 0.06) / 0.07, 0, 1) ** 0.6
    return smax(poly(X, Z, VEL), np.abs(Y) - wide, 0.025)


def larynx(X, Y, Z):
    s = np.abs(Y)
    (x0, z0), (x1, z1) = L((368, 446)), L((388, 372))
    t = np.clip((Z - z0) / (z1 - z0), 0, 1)
    leaf = smax(np.abs(X - x0 - (x1 - x0) * t - 0.5 * s ** 2 * 6) - 0.011, s - 0.075 * np.sqrt(np.clip(1 - (2 * t - 0.95) ** 2, 0.03, 1)), 0.012)
    leaf = smax(leaf, np.abs(Z - (z0 + z1) / 2) - (z1 - z0) / 2, 0.01)
    return leaf


def folds(X, Y, Z):
    a, b = L((368, 470)), L((421, 466))
    d = tube(X, np.abs(Y), Z, [(a[0], 0.018, a[1]), (b[0], 0.055, b[1])], (0.016, 0.02))
    return d


mesh_sdf("velum", (0.55, -0.24, 6.45), (1.05, 0.24, 7.0), velum, M_GUM, 0.008)
mesh_sdf("epiglottis", (0.4, -0.12, 5.85), (0.95, 0.12, 6.4), larynx, M_FOLD, 0.006)
mesh_sdf("folds", (0.35, -0.12, 5.8), (0.9, 0.12, 6.1), folds, M_FOLD, 0.006)


# ---------- the cut face, painted as an anatomical section ----------
def noise(shape, cells, seed):
    r = np.random.default_rng(seed).random((int(shape[0] / shape[1] * cells) + 3, cells + 3))
    y, x = np.linspace(0, r.shape[0] - 2.001, shape[0]), np.linspace(0, r.shape[1] - 2.001, shape[1])
    i, j, fy, fx = y.astype(int), x.astype(int), y % 1, x % 1
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None]
    g = lambda a, b: r[np.ix_(i + a, j + b)]
    return (g(0, 0) * (1 - fy) + g(1, 0) * fy) * (1 - fx) + (g(0, 1) * (1 - fy) + g(1, 1) * fy) * fx


def outline():
    """The skin's edge on the middle plane, from the back of the neck over the head and down to the front of the neck."""
    bm = bmesh.new()
    bm.from_mesh(skin.data)
    r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), dist=1e-4)
    link = {}
    for e in r["geom_cut"]:
        if isinstance(e, bmesh.types.BMEdge):
            for v, w in (tuple(e.verts), tuple(e.verts)[::-1]):
                link.setdefault(v, []).append(w)
    paths, seen = [], set()
    for v in [v for v in link if len(link[v]) == 1] + list(link):
        if v in seen:
            continue
        path = [v]
        seen.add(v)
        while nxt := [w for w in link[path[-1]] if w not in seen]:
            path.append(nxt[0])
            seen.add(nxt[0])
        if len(path) > 5:
            paths.append(np.array([(p.co.x, p.co.z) for p in path]))
    bm.free()
    return paths


paths = outline()
print("PATHS", [(len(p), p[0].round(2).tolist(), p[-1].round(2).tolist()) for p in paths])
over = max(paths, key=lambda p: p[:, 1].max())
under = next((p for p in sorted(paths, key=len, reverse=True) if p is not over), None)
if over[0][0] > over[-1][0]:
    over = over[::-1]
edge_line = over
if under is not None:
    if under[0][1] < under[-1][1]:
        under = under[::-1]
    edge_line = np.concatenate([over, under])
if not EXPORT:
    edge_line = edge_line[::2]

if HALF:
    ST, LO, HI = 0.0018 if FINE == "fine" else 0.0036, (-0.46, 5.74), (1.76, 8.52)
    xs, zs = np.arange(LO[0], HI[0], ST), np.arange(LO[1], HI[1], ST)
    X, Z = np.meshgrid(xs, zs)
    sh = X.shape
    skin_d = poly(X, Z, edge_line)
    air = airway(X, np.zeros(sh), Z)
    gum_low = lower(X, np.full(sh, -0.002), Z)
    below = np.concatenate([UNDER, [swing(1.38, 6.36), swing(1.50, 6.40), (1.45, 5.7), (0.62, 5.7)]])
    under_d = poly(X, Z, below)
    tongue_d = poly(X, Z, np.concatenate([TOP, UNDER[::-1]])[::2])
    zero = np.zeros(sh)
    vel_d, epi_d, fold_d = velum(X, zero, Z), larynx(X, zero, Z), folds(X, zero, Z)
    if EXPORT:  # the lab draws the tongue and soft palate itself
        under_d = tongue_d = vel_d = zero + 9
    solid = np.min([-air, gum_low, under_d - 0.008, tongue_d, vel_d, epi_d], axis=0)
    img = np.zeros((*sh, 4), np.float32)
    n1, n2, n3 = noise(sh, 60, 1), noise(sh, 170, 2), noise(sh, 420, 3)
    fibre = noise(sh, 24, 5)
    grain = 0.86 + 0.12 * n1 + 0.10 * n2 + 0.10 * n3
    img[..., :3] = np.array([0.64, 0.43, 0.38]) * (grain * (0.92 + 0.12 * np.sin((X * 0.6 - Z + 0.12 * fibre) * 190) * 0.5))[..., None]

    def lay(mask_d, colour, soft=0.004, tex=1.0):
        a = np.clip(0.5 - mask_d / soft / 2, 0, 1)[..., None]
        img[..., :3] = img[..., :3] * (1 - a) + a * np.array(colour) * np.broadcast_to(np.asarray(tex)[..., None] if np.ndim(tex) else tex, (*sh, 1))

    def bone(d, spongy=True):
        lay(d, (0.95, 0.89, 0.74), tex=0.95 + 0.06 * n2)
        if spongy:
            lay(d + 0.013, (0.86, 0.66, 0.50), tex=0.74 + 0.42 * (n3 > 0.42) * n3 + 0.16 * n2)

    lipness = np.clip((X - 1.36) / 0.08, 0, 1) * np.clip(1.25 - np.abs(Z - 6.605 + JAW * 0.5) / (0.13 + JAW * 0.6), 0, 1)
    lay(-skin_d - 0.055 - 0.02 * n1 + 0.09 * np.clip(lipness * 2, 0, 1), (0.94, 0.80, 0.52), 0.008, 0.88 + 0.14 * n2 + 0.06 * n3)
    skull = np.maximum(np.maximum(skin_d + 0.055, -(skin_d + 0.125)), 6.98 + 0.35 * np.clip((X - 0.2) / 1.0, 0, 1) - Z)
    inside = np.maximum(skin_d + 0.13, 7.24 + 0.16 * np.clip((X - 0.6) / 0.6, -1, 1) - Z)
    lay(inside, (0.80, 0.62, 0.58), tex=0.88 + 0.12 * noise(sh, 12, 6) + 0.08 * n1)
    bone(skull)
    bone(poly(X, Z, np.array([(0.33, 7.12), (0.42, 7.0), (0.60, 6.97), (0.80, 7.06), (1.10, 7.10), (1.36, 7.09), (1.475, 7.17), (1.46, 7.46), (1.20, 7.44), (0.80, 7.36), (0.52, 7.32)])))
    lay(poly(X, Z, smooth([(0.66, 7.16), (0.80, 7.12), (0.94, 7.20), (0.88, 7.28), (0.72, 7.27), (0.66, 7.16)])), (0.36, 0.13, 0.13))
    bone(poly(X, Z, np.array([L(q) for q in [[120, 176], [200, 154], [322, 145], [336, 160], [302, 156], [265, 154], [225, 163], [190, 182], [170, 198], [142, 206], [128, 196]]])))
    bone(poly(X, Z, np.stack(swing(*smooth([(1.452, 6.50), (1.462, 6.36), (1.445, 6.23), (1.395, 6.21), (1.365, 6.27), (1.39, 6.40), (1.415, 6.51), (1.452, 6.50)]).T), 1)))
    hy = L((316, 432 + 0.2 * j44))
    bone(np.sqrt(((X - hy[0]) / 1.5) ** 2 + (Z - hy[1]) ** 2) - 0.022)
    cord = []
    for i in range(9):
        z = 6.86 - i * 0.128
        yl = 247 - (z - 6.605) / K
        x = L((434, yl))[0] - 0.105
        q = np.maximum(np.abs((X - x) + 0.12 * (Z - z)) - 0.062, np.abs((Z - z) - 0.1 * (X - x)) - 0.046)
        q = smax(np.abs((X - x) + 0.12 * (Z - z)) - 0.062, np.abs((Z - z) - 0.1 * (X - x)) - 0.046, 0.02)
        x2 = L((434, yl + 0.064 / K))[0] - 0.105
        lay(np.maximum(np.abs(X - x2) - 0.058, np.abs(Z - z + 0.064) - 0.024), (0.80, 0.78, 0.72))
        bone(q)
        cord.append((x - 0.125, z))
        bone(smax(np.abs(X - x + 0.235 + 0.25 * (Z - z)) - 0.05, np.abs(Z - z + 0.03) - 0.03, 0.03))
    cord = np.array([(0.33, 7.25), *cord])
    line = np.interp(Z, cord[::-1, 1], cord[::-1, 0])
    lay(np.maximum(np.abs(X - line) - 0.036, Z - 7.25), (0.95, 0.90, 0.72), tex=0.92 + 0.1 * n1)
    lay(np.maximum(np.abs(X - line) - 0.016, Z - 7.25), (0.90, 0.72, 0.62), tex=0.95)
    # Tongue: fibres fan out from the chin, under a paler skin.
    root = swing(1.36, 6.30)
    fan = np.arctan2(Z - root[1], root[0] - X)
    if not EXPORT:
        lay(tongue_d, (0.84, 0.25, 0.22), tex=0.90 + 0.10 * np.sin(fan * 95 + 5 * fibre) + 0.12 * n1 + 0.06 * n3)
        lay(np.maximum(tongue_d, -tongue_d - 0.022), (0.95, 0.42, 0.37), 0.012, 0.95 + 0.1 * n2)
        lay(vel_d, (0.78, 0.36, 0.34), tex=0.92 + 0.14 * n1)
        lay(np.maximum(vel_d, -vel_d - 0.014), (0.90, 0.52, 0.48), 0.008)
    lay(epi_d, (0.95, 0.84, 0.74))
    # Wet lining along the airway, then skin on the outside.
    lay(np.abs(solid) - 0.013, (0.76, 0.46, 0.42), 0.006, 0.95 + 0.1 * n2)
    lay(-skin_d - 0.013, (0.80, 0.55, 0.45), 0.004)
    lip_zone = (X > 1.47) & (np.abs(Z - 6.605 + JAW * 0.4) < 0.10 + JAW * 0.6)
    lay(np.where(lip_zone, -skin_d - 0.016, 9), (0.74, 0.32, 0.30), 0.004)
    img[..., 3] = (np.maximum(skin_d, solid) < 0) & (Z > 5.80)
    if EXPORT:
        exec(compile((HERE / "export_lab.py").read_text(encoding="utf-8"), "export_lab.py", "exec"))
        sys.exit()
    im = bpy.data.images.new("cut", sh[1], sh[0], alpha=True)
    im.pixels.foreach_set(np.clip(img, 0, 1).ravel())
    im.pack()
    m = material("cut", (1, 1, 1), 0.42, sss=0.08, coat=0.35, bump=0.12, scale=120)
    t = m.node_tree
    tex = t.nodes.new("ShaderNodeTexImage")
    tex.image = im
    b = t.nodes["Principled BSDF"]
    t.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    t.links.new(tex.outputs["Alpha"], b.inputs["Alpha"])
    cap = add("cut", [(LO[0], 0, LO[1]), (HI[0], 0, LO[1]), (HI[0], 0, HI[1]), (LO[0], 0, HI[1])], [(3, 2, 1, 0)], m, False)
    uvl = cap.data.uv_layers.new()
    for lp in cap.data.loops:
        v = cap.data.vertices[lp.vertex_index].co
        uvl.data[lp.index].uv = ((v.x - LO[0]) / (sh[1] * ST), (v.z - LO[1]) / (sh[0] * ST))
    for o in (skin, eyes):
        halve(o)

# Square off the neck.
for o in [o for o in bpy.data.objects if o.type == "MESH" and o.name != "cut"]:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 5.80), plane_no=(0, 0, -1), clear_outer=True)
    bm.to_mesh(o.data)
    bm.free()

# ---------- light, camera, render ----------
sc = bpy.context.scene
sc.render.engine = "CYCLES"
pref = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA", "HIP", "ONEAPI"):
    try:
        pref.compute_device_type = kind
        pref.get_devices()
        if any(d.type == kind for d in pref.devices):
            for d in pref.devices:
                d.use = d.type == kind
            sc.cycles.device = "GPU"
            break
    except TypeError:
        continue
print("DEVICE", sc.cycles.device)
sc.cycles.samples, sc.cycles.use_denoising = 96 if FINE == "fine" else 32, True
sc.render.resolution_x, sc.render.resolution_y = (1200, 1080) if FINE == "fine" else (800, 720)
sc.view_settings.view_transform = "Standard"
sc.view_settings.exposure = -0.2 if VIEW == "side" else -1.0
world = bpy.data.worlds.new("w")
sc.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.012, 0.05, 0.045, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
aim = {"side": (1.08, 0, 6.55), "head": (0.75, 0, 7.02), "front": (1.45, 0, 6.6)}[VIEW]
eye = {"side": (1.75, 6.2, 6.85), "head": (6.2, 4.6, 7.3), "front": (5.4, 1.1, 6.7)}[VIEW]
size = {"side": 0.172, "head": 0.25, "front": 0.11}[VIEW]


def light(pos, power, area, colour):
    l = bpy.data.lights.new("l", "AREA")
    l.energy, l.size, l.color = power, area, colour
    o = bpy.data.objects.new("l", l)
    o.location = pos
    o.rotation_euler = (Vector(aim) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(o)


light((3.6, 3.2, 9.4), 420, 2.2, (1, 0.96, 0.9))
light((1.2, 5.5, 6.2), 190, 3.0, (0.85, 0.95, 1))
light((3.8, -3.5, 7.4), 260, 1.5, (0.75, 1, 0.92))
cam = bpy.data.cameras.new("c")
cam.angle = 2 * math.atan(size)
co = bpy.data.objects.new("c", cam)
sc.collection.objects.link(co)
co.location = eye
co.rotation_euler = (Vector(aim) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
sc.camera = co
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("TRIS", {o.name: len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"})
