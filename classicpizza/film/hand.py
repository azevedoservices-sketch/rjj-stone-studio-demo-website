"""hand.py view sceneframe out.png | hand.py export : closes the right hand properly round the peel's handle.
Only the finger joints change, so jacket, apron and head stay exactly as simulated."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import bpy, sys, math, struct, numpy as np, bmesh

sys.path.insert(0, ROOT + "/film")
from motion import *
from mathutils import Vector, Matrix, Quaternion

B = ROOT + "/film/3d/"
CH = ROOT + "/film/cache/"
bpy.ops.wm.open_mainfile(filepath=B + "posed.blend")
sc = bpy.context.scene
H = bpy.data.objects["Human"]
R = bpy.data.objects["Human.rig"]
P = R.pose.bones
rest = {b.name: b.matrix_local.copy() for b in R.data.bones}
tail = {b.name: b.tail_local.copy() for b in R.data.bones}
J = lambda n: rest[n].translation.copy()
kn = {i: J("finger%d-1.R" % i) for i in (2, 3, 4, 5)}
wr = J("wrist.R")
m0 = ((kn[3] + kn[4]) / 2 - wr).normalized()
k0 = kn[2] - kn[5]
k0 = (k0 - m0 * k0.dot(m0)).normalized()
n0 = k0.cross(m0).normalized()
ax = m0.cross(n0)
# the handle as the hand feels it: centre, direction towards the blade, and up
f_ = Vector((0, -1, 0))
up_ = Vector((0, 0, 1))
inw = up_.cross(f_)
m = (f_ * 0.62 - up_ * 0.62 - inw * 0.28).normalized()
n = inw + up_ * -0.18
n = (n - m * n.dot(m)).normalized()
k = m.cross(n)
if (k.cross(m) - n).length > 0.01:
    k = -k
toR = lambda v: m0 * v.dot(m) + k0 * v.dot(k) + n0 * v.dot(n)
F, U, S = toR(f_), toR(up_), toR(inw)
C0 = wr + m0 * 0.088 + n0 * 0.03
print("handle in hand frame, right handed", round(F.cross(U).dot(S), 2))


def setw(name, q):  # q: rotation in the resting body's space
    r = rest[name].to_quaternion()
    P[name].rotation_quaternion = r.inverted() @ q @ r


A = dict(a.split("=") for a in sys.argv if "=" in a and not a.startswith("--"))
# thumb: metacarpal, middle and end joints found so it lies along the top of the handle
j = [J("finger1-1.R"), J("finger1-2.R"), J("finger1-3.R"), tail["finger1-3.R"]]
print("thumb bones mm", [round((j[i + 1] - j[i]).length * 1000) for i in range(3)])
RV = lambda v: Quaternion(Vector(v).normalized(), Vector(v).length) if Vector(v).length > 1e-9 else Quaternion()


def fk(p):
    q1, q2, q3 = RV(p[:3]), RV(p[3:6]), RV(p[6:9])
    a = j[0] + q1 @ (j[1] - j[0])
    b = a + (q1 @ q2) @ (j[2] - j[1])
    c = b + (q1 @ q2 @ q3) @ (j[3] - j[2])
    return a, b, c


g = lambda s, u, w: C0 + F * s + U * u + S * w
fl = float
tip = g(fl(A.get("ts", 0.080)), fl(A.get("tu", 0.025)), fl(A.get("tw", 0.007)))
mid = g(fl(A.get("ms", 0.026)), fl(A.get("mu", 0.031)), fl(A.get("mw", 0.0)))
WM = fl(A.get("wm", 0.1))
WB = fl(A.get("wb", 4))


def cost(p):
    a, b, c = fk(p)
    e = (
        ((c - tip).length_squared + WM * (b - mid).length_squared) * 4e4
        + 0.35 * sum(x * x for x in p[:3])
        + WB * sum(x * x for x in p[3:9])
    )
    return e


rng = np.random.default_rng(1)
best = np.zeros(9)
bc = cost(best)
s = 0.4
for i in range(9000):
    q = best + rng.normal(0, s, 9) * (rng.random(9) < 0.5)
    c = cost(q)
    if c < bc:
        best, bc = q, c
    if i % 900 == 899:
        s *= 0.6
a, b, c = fk(best)
print(
    "thumb cost",
    round(bc, 3),
    "tip off mm",
    round((c - tip).length * 1000, 1),
    "joint off mm",
    round((b - mid).length * 1000, 1),
    "deg",
    [round(math.degrees(np.linalg.norm(best[i : i + 3]))) for i in (0, 3, 6)],
)
for i in range(3):
    setw("finger1-%d.R" % (i + 1), RV(best[3 * i : 3 * i + 3]))
# fingers: closed evenly round the handle, the first one a touch tighter so no gap shows from above
CU = {
    2: (fl(A.get("i1", 63)), fl(A.get("i2", 68)), fl(A.get("i3", 29))),
    3: (58, 84, 46),
    4: (62, 84, 46),
    5: (66, 82, 46),
}
for i, (x, y, z) in CU.items():
    for q, d in enumerate((x, y, z)):
        setw("finger%d-%d.R" % (i, q + 1), Quaternion(ax, math.radians(d)))
if H.animation_data is None and False:
    pass
gi = {q.name: q.index for q in H.vertex_groups}
ids = [v.index for v in H.data.vertices if gi["body"] in {q.group for q in v.groups}]


def body(f):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    e = H.evaluated_get(dg)
    me = e.to_mesh()
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", co)
    co = co.reshape(-1, 3)[ids]
    M = np.array(e.matrix_world)
    e.to_mesh_clear()
    return co @ M[:3, :3].T + M[:3, 3]


hd = open(CH + "skin.pc2", "rb").read(32)
old = np.fromfile(CH + "skin.pc2", dtype="<f4", offset=32).reshape(-1, struct.unpack("<12siiffi", hd)[2], 3)
if sys.argv[1] == "export":
    out = old.copy()
    R0 = np.array([H.data.vertices[i].co for i in ids])
    hand = (R0[:, 0] < 0) & (((R0 - np.array(wr)) @ np.array(m0)) > 0.0)
    print("hand points", hand.sum())
    d = []
    for f in range(len(old)):
        q = body(f)
        d.append(abs(q[~hand] - old[f][~hand]).max())
        out[f][hand] = q[hand]
    print("everything else differs by mm", round(max(d) * 1000, 2))
    open(CH + "skin.pc2", "wb").write(hd + out.astype("<f4").tobytes())
    sys.exit()
f = int(sys.argv[2])
q = body(f)
R0 = np.array([H.data.vertices[i].co for i in ids])
oth = R0[:, 0] > 0
print("check: other arm differs mm", round(abs(q[oth] - old[f][oth]).max() * 1000, 2))
for o in list(sc.objects):
    o.hide_render = True
bm = bmesh.new()
bm.from_mesh(H.data)
d = bm.verts.layers.deform.active
bmesh.ops.delete(bm, geom=[v for v in bm.verts if gi["body"] not in v[d]], context="VERTS")
me = bpy.data.meshes.new("h")
bm.to_mesh(me)
bm.free()
me.vertices.foreach_set("co", (old[f] if "old" in sys.argv else q).ravel().astype(np.float32))
me.shade_smooth()
o = bpy.data.objects.new("h", me)
sc.collection.objects.link(o)


def mt(c, r=0.5):
    x = bpy.data.materials.new("s")
    x.use_nodes = True
    p = x.node_tree.nodes["Principled BSDF"]
    p.inputs[0].default_value = (*c, 1)
    p.inputs["Roughness"].default_value = r
    return x


me.materials.clear()
me.materials.append(mt((0.6, 0.33, 0.22)))
s = o.modifiers.new("s", "SUBSURF")
s.render_levels = 1
x, y, z, ha, ti = peel_state((f - 1) / 24)
wd = mt((0.5, 0.28, 0.1))
src = open(ROOT + "/film/scene.py").read()
i0 = src.index("    out+=[(.245")
ol = eval(src[i0 + 9 : src.index("\n", i0)])
kk = len(ol)
V = [(a, b, 0) for a, b in ol] + [(a, b, -0.009) for a, b in ol]
me2 = bpy.data.meshes.new("p")
me2.from_pydata(
    V,
    [],
    [tuple(range(kk)), tuple(range(2 * kk - 1, kk - 1, -1))]
    + [(i, i + kk, (i + 1) % kk + kk, (i + 1) % kk) for i in range(kk)],
)
pl = bpy.data.objects.new("p", me2)
me2.materials.append(wd)
sc.collection.objects.link(pl)
i0 = src.index("    pr=[(.0,.0),")
pr = eval(src[i0 + 7 : src.index(";", i0)])
nn = 32
V = [(r * math.cos(t * 2 * math.pi / nn), r * math.sin(t * 2 * math.pi / nn), h) for r, h in pr for t in range(nn)]
fc = [
    (a * nn + t, a * nn + (t + 1) % nn, (a + 1) * nn + (t + 1) % nn, (a + 1) * nn + t)
    for a in range(len(pr) - 1)
    for t in range(nn)
]
me3 = bpy.data.meshes.new("g")
me3.from_pydata(V, [], fc)
me3.materials.append(wd)
me3.shade_smooth()
gr = bpy.data.objects.new("g", me3)
sc.collection.objects.link(gr)
MW = Matrix.Translation((x, y, z)) @ Matrix.Rotation(ha, 4, "Z")
pl.matrix_world = MW
i1 = src.index("g.location=", i0)
gr.matrix_world = (
    MW @ Matrix.Translation(eval(src[i1 + 11 : src.index(";", i1)])) @ Matrix.Rotation(math.pi / 2, 4, "Y")
)
W = bpy.data.worlds.new("q")
sc.world = W
W.use_nodes = True
W.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.5, 0.55, 1)
l = bpy.data.lights.new("l", "AREA")
l.energy = 30
l.size = 0.8
L = bpy.data.objects.new("l", l)
L.location = (-0.9, 2.6, 2.6)
sc.collection.objects.link(L)
L.rotation_euler = (Vector((x, y + 0.4, 1)) - L.location).to_track_quat("-Z", "Y").to_euler()
cd = bpy.data.cameras.new("c")
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
cd.clip_start = 0.01
r = sc.render
r.engine = "CYCLES"
sc.cycles.samples = 10
sc.cycles.use_denoising = True
r.resolution_x, r.resolution_y = 420, 420
r.resolution_percentage = 100
sc.view_settings.view_transform = "Standard"
dd = Vector((math.cos(ha), math.sin(ha), 0))
G = Vector((x, y, z)) + dd * 0.385
sd = dd.cross(Vector((0, 0, 1)))
for nme, p, t in [
    z
    for z in (
        ("top", G + Vector((0, 0, 1.0)), (0, 0, 0)),
        ("front", G - dd * 0.5 + Vector((0, 0, 0.45)), None),
        ("side", G + sd * 0.55 + Vector((0, 0, 0.25)), None),
    )
    if z[0] in A.get("v", "top,front,side")
]:
    cam.location = p
    cam.rotation_euler = t if t else (G - p).to_track_quat("-Z", "Y").to_euler()
    cd.lens = 130 if t else 85
    r.filepath = sys.argv[3] + "_" + nme + ".png"
    bpy.ops.render.render(write_still=True)
