"""Poses the chef for every frame, simulates his jacket and apron as cloth, and writes point caches for the renderer."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import bpy, sys, math, os, numpy as np

sys.path.insert(0, ROOT + "/film")
from motion import *
from mathutils import Vector, Matrix, Quaternion

B = ROOT + "/film/3d/"
bpy.ops.wm.open_mainfile(filepath=B + "human.blend")
sc = bpy.context.scene
H = bpy.data.objects["Human"]
R = bpy.data.objects["Human.rig"]
STILL = "--still" in sys.argv
for m in list(H.modifiers):
    if m.type == "MASK":
        H.modifiers.remove(m)
if H.data.shape_keys:  # freeze the chosen body
    bpy.context.view_layer.objects.active = H
    H.select_set(True)
    bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
rest = {b.name: b.matrix_local.copy() for b in R.data.bones}
J = lambda n: rest[n].translation.copy()
P = R.pose.bones
for b in P:
    b.rotation_mode = "QUATERNION"
kn = {i: J("finger%d-1.R" % i) for i in (2, 3, 4, 5)}
wr = J("wrist.R")
m0 = ((kn[3] + kn[4]) / 2 - wr).normalized()
k0 = kn[2] - kn[5]
k0 = (k0 - m0 * k0.dot(m0)).normalized()
n0 = k0.cross(m0).normalized()
F0 = Matrix((m0, k0, n0)).transposed()
print(
    "hand len",
    ((kn[3] + kn[4]) / 2 - wr).length,
    "arm",
    (J("upperarm01.R") - J("lowerarm01.R")).length,
    (J("lowerarm01.R") - wr).length,
    "shoulder",
    J("upperarm01.R"),
)
ax = m0.cross(n0)


def curl(name, deg, axis=None):
    a = rest[name].to_3x3().inverted() @ (axis or ax)
    P[name].rotation_quaternion = Quaternion(a, math.radians(deg))


for i, (a, b, c) in {2: (48, 72, 38), 3: (56, 80, 42), 4: (62, 82, 44), 5: (66, 80, 44)}.items():
    for j, d in enumerate((a, b, c)):
        curl("finger%d-%d.R" % (i, j + 1), d)
    P["finger%d-1.R" % i].rotation_quaternion = P["finger%d-1.R" % i].rotation_quaternion
# thumb closes over the top of the handle
curl("finger1-1.R", 26, (n0 * 0.35 + m0 * 0.9).normalized())
curl("finger1-2.R", 26, ax * 0.75 + k0 * -0.5)
curl("finger1-3.R", 34, ax * 0.7 + k0 * -0.5)
# relaxed left hand: fingers curled and brought together
SP = 1
kl = {i: J("finger%d-1.L" % i) for i in (2, 5)}
wl = J("wrist.L")
ml = ((kl[2] + kl[5]) / 2 - wl).normalized()
kk = (kl[2] - kl[5]).normalized()
axl = ml.cross((-kk.cross(ml)).normalized())
for i in (2, 3, 4, 5):
    for j, d in enumerate((20 + i * 4, 30, 18)):
        curl("finger%d-%d.L" % (i, j + 1), d, axl)
    nn = kk.cross(ml).normalized()
    P["finger%d-1.L" % i].rotation_quaternion = (
        Quaternion(rest["finger%d-1.L" % i].to_3x3().inverted() @ nn, math.radians({2: -5, 3: -1, 4: 4, 5: 9}[i] * SP))
        @ P["finger%d-1.L" % i].rotation_quaternion
    )


def empty(n):
    e = bpy.data.objects.new(n, None)
    sc.collection.objects.link(e)
    e.rotation_mode = "QUATERNION"
    return e


TR, PRo, TL, PL, HR = map(empty, ("tR", "pR", "tL", "pL", "hR"))


def ik(b, t, p, ang):
    c = P[b].constraints.new("IK")
    c.target = t
    c.pole_target = p
    c.pole_angle = math.radians(ang)
    c.chain_count = 4
    c.use_tail = True
    return c


CR = ik("lowerarm02.R", TR, PRo, 0)
CL = ik("lowerarm02.L", TL, PL, 0)
c = P["wrist.R"].constraints.new("COPY_ROTATION")
c.target = HR


def hand_frame(t):
    x, y, z, ha, ti = peel_state(t)
    d = Vector((math.cos(ha), math.sin(ha), 0))
    f = -d
    g = Vector((x, y, z - 0.0045)) + d * GRIP
    up = Vector((0, 0, 1))
    inw = up.cross(f)  # his left when he faces f
    m = (f * 0.62 - up * 0.62 - inw * 0.28).normalized()
    n = inw + up * -0.18
    n = (n - m * n.dot(m)).normalized()
    k = m.cross(n) * -1
    k = n.cross(m) * -1 if (n.cross(m)).dot(f) < 0 else n.cross(m)
    # keep a right-handed match with the rest frame: n = k x m
    k = m.cross(n)
    if (k.cross(m) - n).length > 0.01:
        k = -k
    return g, m, k, n


def pose(t, w=1.0):
    x, y, ph, le = body_state(t)
    R.location = (x, y, 0)
    R.rotation_euler = (0, 0, ph)

    for s, f in (("spine05", 0.34), ("spine04", 0.26), ("spine03", 0.2), ("spine02", 0.12), ("spine01", 0.08)):
        P[s].rotation_quaternion = Quaternion(rest[s].to_3x3().inverted() @ Vector((1, 0, 0)), le * f * w)
    for s, f in (("neck01", 0.3), ("neck02", 0.25), ("head", 0.35)):
        P[s].rotation_quaternion = Quaternion(rest[s].to_3x3().inverted() @ Vector((1, 0, 0)), math.radians(26) * f * w)
    g, m, k, n = hand_frame(t)
    F1 = Matrix((m, k, n)).transposed()
    Rw = (F1 @ F0.inverted()) @ rest["wrist.R"].to_3x3()
    HR.rotation_quaternion = Rw.to_quaternion()
    Tw = g - m * 0.088 - n * 0.03
    RZ = Matrix.Rotation(ph, 3, "Z")
    A = Vector((x, y, 0)) + RZ @ Vector((-0.62, -0.05, 1.0))
    r0 = Vector((x, y, 0)) + RZ @ wr
    TR.location = r0.lerp(Tw, w)
    PRo.location = Vector((x, y, 0)) + RZ @ Vector((-0.95, 0.55, 0.95))
    # left arm: hangs, then steadies on the counter edge
    q = ease(4.2, 5.0, t)
    l0 = Vector((x, y, 0)) + RZ @ Vector((0.285, -0.10, 0.945))
    l1 = Vector((0.47, 3.92, 1.02))
    TL.location = (Vector((x, y, 0)) + RZ @ wl).lerp(l0.lerp(l1, q * 0), w)
    PL.location = Vector((x, y, 0)) + RZ @ Vector((1.0, 0.6, 0.9))


F0f = -50  # cloth pre-roll


def key(f):
    for e in (TR, PRo, TL, PL):
        e.keyframe_insert("location", frame=f)
    HR.keyframe_insert("rotation_quaternion", frame=f)
    R.keyframe_insert("location", frame=f)
    R.keyframe_insert("rotation_euler", frame=f)
    for s in ("spine05", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "head"):
        P[s].keyframe_insert("rotation_quaternion", frame=f)


prev = None
for f in range(F0f, END + 4):
    w = ease(F0f + 4, F0f + 30, f)
    pose(max(0, (f - 1) / FPS), w)
    if prev and HR.rotation_quaternion.dot(prev) < 0:
        HR.rotation_quaternion.negate()
    prev = HR.rotation_quaternion.copy()
    key(f)


# calibrate the pole angles so the elbows point out and down
def elbow(b):
    return R.matrix_world @ P[b].head


def tune(C, b, pole):
    best = None
    for a in range(-180, 180, 15):
        C.pole_angle = math.radians(a)
        bpy.context.view_layer.update()
        e = R.evaluated_get(bpy.context.evaluated_depsgraph_get())
        p = e.matrix_world @ e.pose.bones[b].head
        d = (p - pole.location).length
        if best is None or d < best[0]:
            best = (d, a)
    C.pole_angle = math.radians(best[1])
    print(b, "pole", best)


sc.frame_set(110)
tune(CR, "lowerarm01.R", PRo)
tune(CL, "lowerarm01.L", PL)
for f in (1, 60, 84, 100, 120, 140):
    sc.frame_set(f)
    e = R.evaluated_get(bpy.context.evaluated_depsgraph_get())
    p = e.matrix_world @ e.pose.bones["wrist.R"].head
    print(f, "reach error mm", round((p - TR.location).length * 1000, 1))
bpy.ops.wm.save_as_mainfile(filepath=B + "posed.blend")
