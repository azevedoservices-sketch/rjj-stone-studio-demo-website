"""Jacket, apron, trousers, hat and hair for the posed chef. Cloth is simulated against the body, then baked to point caches."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import bpy, sys, math, os, struct, time, numpy as np, bmesh

sys.path.insert(0, ROOT + "/film")
from motion import *
from mathutils import Vector, Matrix

B = ROOT + "/film/3d/"
OUT = ROOT + "/film/cache/"
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=B + "posed.blend")
sc = bpy.context.scene
H = bpy.data.objects["Human"]
R = bpy.data.objects["Human.rig"]
col = sc.collection
gi = {g.name: g.index for g in H.vertex_groups}


def part(name, keep, offset=None, sub=0, ease_chest=False):
    me = H.data.copy()
    o = H.copy()
    o.data = me
    o.name = name
    col.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(me)
    d = bm.verts.layers.deform.active
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v, v[d])], context="VERTS")
    bm.normal_update()
    if offset:
        n = {v: v.normal.copy() for v in bm.verts}
        for v in bm.verts:
            v.co += n[v] * offset(v.co)
    if ease_chest:
        q = [v for v in bm.verts if abs(v.co.x) < 0.215 and 1.04 < v.co.z < 1.42]
        for _ in range(14):
            bmesh.ops.smooth_vert(bm, verts=q, factor=0.5, use_axis_x=False, use_axis_y=True, use_axis_z=False)
        for v in q:
            v.co.y += -0.007 if v.co.y < -0.01 else 0.004
    if sub:
        for _ in range(sub):
            bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True, smooth=0.6)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    return o


T = gi["helper-tights"]
BD = gi["body"]
arm = lambda c: abs(c.x) > 0.19
wristx = 0.0
wl = R.data.bones["wrist.R"].head_local
el = R.data.bones["lowerarm01.R"].head_local
print("wrist", wl, "elbow", el)


def along(c):  # distance from the wrist up the forearm
    w = Vector((-abs(wl.x), wl.y, wl.z))
    e = Vector((-abs(el.x), el.y, el.z))
    p = Vector((-abs(c.x), c.y, c.z))
    return (p - w).dot((e - w).normalized())


def jk(v, d):
    if T not in d:
        return False
    c = v.co
    if abs(c.x) > 0.24 and along(c) < 0.012:
        return False
    return (
        c.z > 0.955 if abs(c.x) < 0.24 else True
    )  # runs up the neck, so the stand collar is one piece with the jacket


def fit(c):
    s = lambda a, b, v: max(0, min(1, (v - a) / (b - a)))
    q = lambda u: u * u * (3 - 2 * u)
    if abs(c.x) > 0.26:
        return 0.0125 + 0.0045 * q(s(0.02, 0.2, along(c)))
    b = 0.0185 + 0.004 * s(1.2, 1.0, c.z)
    k = q(s(1.455, 1.525, c.z)) * q(s(0.135, 0.085, abs(c.x)))
    return b * (1 - k) + 0.0075 * k


JK = part("jacket", jk, fit, int(os.environ.get("FINE", "1")), True)
TRS = part("trousers", lambda v, d: T in d and v.co.z < 0.93 and abs(v.co.x) < 0.4, lambda c: 0.006)
SG = gi["helper-skirt"]
zs = [v.co.z for v in H.data.vertices if SG in {q.group for q in v.groups}]
print("skirt z", min(zs), max(zs))
AP = part(
    "apron",
    lambda v, d: SG in d and 0.5 < v.co.z < 1.075,
    lambda c: 0.019 + 0.012 * max(0, min(1, (1.0 - c.z) / 0.3)),
    1,
)
SK = part("skin", lambda v, d: BD in d)
EY = part("eyes", lambda v, d: gi["helper-l-eye"] in d or gi["helper-r-eye"] in d)
print("jacket verts", len(JK.data.vertices))
# body as collider
c = SK.modifiers.new("col", "COLLISION")
SK.collision.thickness_outer = 0.0035
SK.collision.thickness_inner = 0.01
SK.collision.cloth_friction = 6
# cloth
g = JK.vertex_groups.new(name="pin")
zmax = max(v.co.z for v in JK.data.vertices if abs(v.co.x) < 0.1)
for v in JK.data.vertices:
    c = v.co
    w = 0.0
    if abs(c.x) < 0.14:
        w = max(0, min(1, (c.z - 1.47) / 0.035))
    if abs(c.x) > 0.22:
        w = max(
            w, max(0.07, min(1, 1 - (along(c) - 0.13) / 0.16))
        )  # the forearm sleeve stays on the arm; folds live at the elbow and shoulder
    if abs(c.x) < 0.24 and 1.36 < c.z:
        w = max(w, 0.12)
    if abs(c.x) < 0.24 and c.z < 1.03:
        w = max(w, min(1, (1.03 - c.z) / 0.03))
    if w > 0:
        g.add([v.index], w, "REPLACE")
m = JK.modifiers.new("cloth", "CLOTH")
s = m.settings
s.quality = 8
s.mass = 0.26
s.tension_stiffness = 24
s.compression_stiffness = 12
s.shear_stiffness = 7
s.bending_stiffness = 0.32 if os.environ.get("FINE", "1") == "1" else 0.14
s.tension_damping = 8
s.compression_damping = 8
s.air_damping = 1.5
s.vertex_group_mass = "pin"
s.pin_stiffness = 1
m.collision_settings.collision_quality = 3
m.collision_settings.distance_min = 0.003
m.collision_settings.use_self_collision = os.environ.get("SELF", "1") == "1"
m.collision_settings.self_distance_min = 0.003
m.collision_settings.self_friction = 5
ga = AP.vertex_groups.new(name="pin")
zt = max(v.co.z for v in AP.data.vertices)
for v in AP.data.vertices:
    w = max(0, min(1, (v.co.z - (zt - 0.085)) / 0.03))
    if w > 0:
        ga.add([v.index], w, "REPLACE")
ma = AP.modifiers.new("cloth", "CLOTH")
for k in (
    "quality",
    "mass",
    "tension_stiffness",
    "compression_stiffness",
    "shear_stiffness",
    "bending_stiffness",
    "tension_damping",
    "compression_damping",
    "air_damping",
    "vertex_group_mass",
    "pin_stiffness",
):
    setattr(ma.settings, k, getattr(s, k))
ma.settings.quality = 6
ma.settings.bending_stiffness = 1.2
ma.collision_settings.collision_quality = 2
ma.collision_settings.distance_min = 0.004
ma.collision_settings.use_self_collision = False
ma.point_cache.frame_start = -50
ma.point_cache.frame_end = END + 3
F0 = -50
m.point_cache.frame_start = F0
m.point_cache.frame_end = END + 3
sc.frame_start = F0
sc.frame_end = END + 3
fr = list(range(0, END + 4))
D = {o.name: [] for o in (JK, TRS, AP, SK, EY)}
HM = []
t0 = time.time()


def grab(o, dg):
    e = o.evaluated_get(dg)
    me = e.to_mesh()
    a = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get("co", a)
    e.to_mesh_clear()
    mw = np.array(e.matrix_world)
    a = a.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    return a.astype(np.float32)


for f in range(F0, END + 4):
    sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    if f >= 0:
        for o in (JK, TRS, AP, SK, EY):
            D[o.name].append(grab(o, dg))
        e = R.evaluated_get(dg)
        b = e.pose.bones["head"]
        HM.append(np.array(e.matrix_world @ b.matrix @ R.data.bones["head"].matrix_local.inverted()))
    if f % 10 == 0:
        print("f", f, round(time.time() - t0), flush=True)
print("sim s", round(time.time() - t0))
np.save(OUT + "head.npy", np.array(HM))
rest = {o.name: np.array([v.co[:] for v in o.data.vertices], np.float32) for o in (JK, TRS, AP, SK, EY)}
for n, a in D.items():
    a = np.array(a, np.float32)
    if n in ("jacket", "apron"):  # calm any frame-to-frame jitter in the simulated cloth
        k = np.array([0.25, 0.5, 0.25], np.float32)
        p = np.concatenate([a[:1], a, a[-1:]])
        a = p[:-2] * k[0] + p[1:-1] * k[1] + p[2:] * k[2]
    print(n, a.shape, "max move/frame", float(np.abs(np.diff(a, axis=0)).max()))
    with open(OUT + n + ".pc2", "wb") as fh:
        fh.write(struct.pack("<12siiffi", b"POINTCACHE2\0", 1, a.shape[1], 0.0, 1.0, a.shape[0]))
        fh.write(a.astype("<f4").tobytes())
    np.savez(OUT + n + "_rest.npz", co=rest[n])
# keep clean static meshes for the render scene
for o in (JK, TRS, AP, SK, EY):
    o.modifiers.clear()
    o.parent = None
    o.matrix_world = Matrix()
    o.vertex_groups.clear()
bpy.data.libraries.write(OUT + "chef_meshes.blend", {JK, TRS, AP, SK, EY})
