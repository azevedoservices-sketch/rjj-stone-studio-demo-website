"""Tracker shots in the film's kitchen. track.py scene out res samples   scenes: order pan oven box door
Also writes where the pizza sits in the picture, so the page can lay the customer's own pizza into the shot."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sys

A = sys.argv[:]
sys.path.insert(0, ROOT + "/v2/render")
from stage import load

g = load()
globals().update({k: v for k, v in g.items() if not k.startswith("__")})
import bpy, math, json, numpy as np
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view as wcv

S, out, res, smp = A[1], A[2], int(A[3]), int(A[4])
R = math.radians
for a in ("cam", "cd"):
    globals()[a].animation_data_clear()
for o in (PEEL, PZ):
    o.animation_data_clear()
sc.frame_set(150 if S == "door" else 1)


def rm(*n):
    for o in list(bpy.data.objects):
        if o.name.split(".")[0] in n:
            bpy.data.objects.remove(o)


def aim(o, to):
    o.rotation_euler = (Vector(to) - o.location).to_track_quat("-Z", "Y").to_euler()


PZ.rotation_euler = (0, 0, 0)


def shot(loc, to, lens, f=4, fo=None, sx=0, sy=0):
    cam.location = loc
    aim(cam, to)
    cd.lens = lens
    cd.sensor_fit = "HORIZONTAL"
    cd.sensor_width = 36
    cd.shift_x, cd.shift_y = sx, sy
    cd.dof.aperture_fstop = f
    cd.dof.focus_distance = ((Vector(fo) if fo else Vector(to)) - cam.location).length


def light(loc, to, size, pw, c, sy=None, gl=True):
    l = area("tl", loc, (0, 0, 0), size, pw, c, sy)
    aim(l, to)
    l.visible_glossy = gl
    return l


P0 = Vector((0, 3.36, CZ))
disc = None
COUNTER = dict(loc=(0, 2.66, CZ + 0.56), to=(0, 3.55, CZ), lens=37, f=3.6, fo=(0, 3.30, CZ))


def dough():
    # a proofed ball of dough on floured wood
    n = 90
    a = np.arange(n) * 2 * np.pi / n
    V = []
    k = 46
    for j in range(k):
        u = j / (k - 1)
        r = 0.098 * math.sin(u * math.pi / 2) ** 0.62 if u < 1 else 0.098
        ph = u * math.pi / 2
        rr = 0.1 * math.sin(ph) ** 0.85
        z = 0.064 * max(math.cos(ph), 0) ** 0.75
        for q in a:
            V.append(
                (
                    rr * math.cos(q) * (1 + 0.012 * math.sin(3 * q + 1)),
                    rr * math.sin(q) * (1 + 0.012 * math.sin(2 * q)),
                    z * (1 + 0.02 * math.sin(2 * q + u * 3)),
                )
            )
    F = [
        (j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)
        for j in range(k - 1)
        for i in range(n)
    ]
    m = mat("dough", (226, 200, 154), 0.55, sss=0.2, bump=0.0016, bscale=38, var=0.07, vscale=26)
    o = ob("dough", V, F, m, True)
    o.location = (P0.x, P0.y, CZ + 0.0005)
    q = o.modifiers.new("s", "SUBSURF")
    q.levels = q.render_levels = 1
    fl = mat("flour", (246, 240, 226), 0.95)
    rg = np.random.default_rng(3)
    V = []
    F = []
    for i in range(5200):
        t = rg.uniform(0, 6.283)
        r = abs(rg.normal(0.0, 0.115)) + 0.05 * rg.uniform()
        x, y = P0.x + r * math.cos(t) * 1.35, P0.y + r * math.sin(t)
        s = rg.lognormal(math.log(0.0007), 0.45)
        b = len(V)
        V += [
            (x - s, y - s, CZ + 0.0004),
            (x + s, y - s * 0.6, CZ + 0.0004),
            (x + s * 0.7, y + s, CZ + 0.0004),
            (x - s * 0.8, y + s * 0.8, CZ + 0.0004),
            (x, y, CZ + 0.0004 + s * 0.9),
        ]
        F += [(b, b + 1, b + 4), (b + 1, b + 2, b + 4), (b + 2, b + 3, b + 4), (b + 3, b, b + 4)]
    ob("flour", V, F, fl)
    # thin dusting: soft patches
    m = mat("dust", (248, 242, 230), 0.95)
    nt = m.node_tree
    N = nt.nodes
    b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    n1 = N.new("ShaderNodeTexNoise")
    n1.inputs["Scale"].default_value = 22
    n1.inputs["Detail"].default_value = 8
    n1.inputs["Roughness"].default_value = 0.72
    nt.links.new(tc.outputs["Object"], n1.inputs[0])
    ln = N.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    nt.links.new(tc.outputs["Object"], ln.inputs[0])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs[1].default_value = 0.08
    mr.inputs[2].default_value = 0.27
    mr.inputs[3].default_value = 0.30
    mr.inputs[4].default_value = -0.32
    nt.links.new(ln.outputs["Value"], mr.inputs[0])
    ad = N.new("ShaderNodeMath")
    ad.operation = "ADD"
    nt.links.new(n1.outputs[0], ad.inputs[0])
    nt.links.new(mr.outputs[0], ad.inputs[1])
    m2 = N.new("ShaderNodeMapRange")
    m2.inputs[1].default_value = 0.5
    m2.inputs[2].default_value = 0.95
    m2.inputs[4].default_value = 0.82
    nt.links.new(ad.outputs[0], m2.inputs[0])
    nt.links.new(m2.outputs[0], b.inputs["Alpha"])
    o = ob("dust", [(-0.4, -0.3, 0), (0.4, -0.3, 0), (0.4, 0.3, 0), (-0.4, 0.3, 0)], [(0, 1, 2, 3)], m)
    o.location = (P0.x, P0.y, CZ + 0.0003)


def pin():
    w = mat("pinwood", (206, 154, 96), 0.42, coat=0.15, var=0.14, vscale=5, bump=0.0002, bscale=22, stretch=(16, 16, 2))
    pr = [
        (0, -0.26),
        (0.008, -0.258),
        (0.0125, -0.245),
        (0.0115, -0.2),
        (0.0095, -0.172),
        (0.011, -0.165),
        (0.026, -0.163),
        (0.0275, -0.158),
    ]
    pr = pr + [(a, -b) for a, b in reversed(pr)]
    o = lathe("rolling", pr, w, 48)
    o.rotation_euler = (R(90), 0, R(74))
    o.location = (0.10, 3.66, CZ + 0.0275)
    return o


def tins():
    m = mat("tinred", (150, 26, 18), 0.38, 0.0, coat=0.4)


def openbox(z=CZ, lid=112, s=0.225, logo=None):
    k = M["kraft"]
    x, y = P0.x, P0.y
    h = 0.046
    t = 0.0025
    box("bb", x - s, x + s, y - s, y + s, z, z + t, k, 0.0008)
    for a in (
        (x - s, x - s + t, y - s, y + s),
        (x + s - t, x + s, y - s, y + s),
        (x - s, x + s, y - s, y - s + t),
        (x - s, x + s, y + s - t, y + s),
    ):
        box("bw", *a, z, z + h, k, 0.0008)
    e = bpy.data.objects.new("lid", None)
    col.objects.link(e)
    e.location = (x, y + s, z + h)
    b = box("bl", -s, s, -2 * s, 0, 0, t, k, 0.0008, parent=e)
    for a in ((-s, -s + t, -2 * s, 0), (s - t, s, -2 * s, 0), (-s, s, -2 * s, -2 * s + t)):
        box("bf", *a, -h * 0.92, 0, k, 0.0008, parent=e)
    lm = imgmat("lidlogo", FILM_LOGO, 0.7, alpha=True)
    w = 0.30
    hh = w * 120 / 260
    q = quad_uv(
        "ll",
        [
            (-w / 2, -s - hh / 2, t + 0.0006),
            (w / 2, -s - hh / 2, t + 0.0006),
            (w / 2, -s + hh / 2, t + 0.0006),
            (-w / 2, -s + hh / 2, t + 0.0006),
        ],
        lm,
    )
    q.parent = e
    e.rotation_euler = (R(-lid), 0, 0) if lid else (0, 0, 0)
    return e


FILM_LOGO = ROOT + "/film/logo_big.png"


def paperbed():
    m = mat("wax", (236, 228, 208), 0.55, var=0.03)
    ob(
        "wax",
        [
            (P0.x - 0.205, P0.y - 0.205, CZ + 0.0032),
            (P0.x + 0.205, P0.y - 0.205, CZ + 0.0032),
            (P0.x + 0.205, P0.y + 0.205, CZ + 0.0032),
            (P0.x - 0.205, P0.y + 0.205, CZ + 0.0032),
        ],
        [(0, 1, 2, 3)],
        m,
    )


Q = None


def dim(k, oven=0.5):
    for o in bpy.data.objects:
        if o.type != "LIGHT":
            continue
        n = o.name.split(".")[0]
        if n in ("key", "kfill", "fill", "hoodlight", "pl", "dine"):
            o.data.energy *= k
        if n in ("og", "og2"):
            o.data.energy *= oven
    M["spark"].node_tree.nodes["Emission"].inputs[1].default_value = 3.5


if S in ("order", "pan", "box", "lid"):
    shot(**COUNTER)
    dim(0.34)
    light((-0.62, 3.25, CZ + 0.55), P0, 0.22, 3.4, (255, 226, 190))
    light((0.35, 4.05, CZ + 0.42), P0, 0.6, 2.6, (255, 176, 100), 0.12)
if S == "order":
    rm("pan", "pn", "rim", "pizza", "peel", "peelm", "grip")
    dough()
    pin()
if S == "pan":
    PAN.location = P0
    PZ.location = (P0.x, P0.y, P0.z + 0.0045)
    rm("peel", "peelm", "grip")
    Q = (PZ.location + Vector((0, 0, 0.0125)), PR)
if S in ("box", "lid"):
    rm("pan", "pn", "rim", "peel", "peelm", "grip")
    openbox(lid=108 if S == "box" else 0)
    paperbed()
    PZ.location = (P0.x, P0.y, P0.z + 0.004)
    Q = (PZ.location + Vector((0, 0, 0.0125)), PR) if S == "box" else None
if S == "oven":
    rm("pan", "pn", "rim", "peel", "peelm", "grip")
    PZ.location = (0, 5.235, 0.982)
    dim(0.5, 0.42)
    shot((0, 4.22, 1.47), (0, 5.16, 1.07), 56, 5.6, (0, 5.1, 0.99))
    Q = (PZ.location + Vector((0, 0, 0.0125)), PR)
    light((-0.5, 4.5, 1.5), (0, 5.1, 1.0), 0.25, 1.1, (255, 220, 180), None, False)
if S == "door":
    rm("pan", "pn", "rim", "pizza", "peel", "peelm", "grip", "plate")
    P0 = Vector((0, 3.32, CZ))
    openbox(lid=0)
    q = [o for o in bpy.data.objects if o.name == "ll"][0]
    q.location = (0, -0.45, 0)
    q.rotation_euler = (0, 0, math.pi)
    # evening street outside: deep blue sky, lamps and passing headlights far out of focus
    nt = sc.world.node_tree
    for n in nt.nodes:
        if n.type == "VALTORGB":
            for e_, c_ in zip(n.color_ramp.elements, ((44, 46, 72), (20, 26, 52), (8, 12, 28))):
                e_.color = lin(*c_)
        if n.type == "BACKGROUND" and n.inputs[1].default_value < 0.9:
            n.inputs[1].default_value = 0.05
    rg = np.random.default_rng(11)
    cs = [(255, 196, 120), (255, 226, 180), (255, 120, 60), (210, 228, 255), (255, 170, 90), (255, 60, 40)]
    for i in range(26):
        y = -rg.uniform(9, 24)
        x = rg.uniform(-1, 1) * (-y + 3) * 0.42
        z = rg.choice([0.55, 0.7, 1.9, 2.4, 2.9], p=[0.3, 0.2, 0.2, 0.15, 0.15]) + rg.uniform(-0.1, 0.1)
        m = emi("bk%d" % i, cs[rg.integers(0, 6)], rg.uniform(9, 24))
        o = lathe("bk", [(0, -0.035), (0.035, 0), (0, 0.035)], m, 12, (x, y, z))
        o.visible_diffuse = False
    box("road", -30, 30, -40, -3.6, -0.06, -0.04, mat("asphalt", (24, 24, 28), 0.35, rvar=0.1), 0)
    dim(0.6)
    shot((0.0, 4.06, CZ + 0.47), (0.0, 2.75, CZ + 0.02), 31, 1.3, P0)
    light((-0.6, 3.7, CZ + 0.6), P0, 0.25, 3.0, (255, 226, 190))
for m in bpy.data.materials:
    m.cycles.emission_sampling = "NONE"
r = sc.render
r.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"
cy.samples = smp
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.03
cy.use_denoising = True
cy.denoiser = "OPENIMAGEDENOISE"
cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
cy.denoising_prefilter = "ACCURATE"
cy.max_bounces = 7
cy.diffuse_bounces = 3
cy.glossy_bounces = 3
cy.transmission_bounces = 2
cy.transparent_max_bounces = 8
cy.sample_clamp_indirect = 4
cy.caustics_reflective = cy.caustics_refractive = False
cy.use_light_tree = True
r.use_motion_blur = False
r.resolution_x = r.resolution_y = res
r.resolution_percentage = 100
sc.view_settings.view_transform = "Khronos PBR Neutral"
sc.view_settings.look = "None"
r.image_settings.file_format = "PNG"
bpy.context.view_layer.update()
if Q:
    c, rad = Q
    q = []
    for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1)):
        v = wcv(sc, cam, c + Vector((x * rad, y * rad, 0)))
        q.append([round(v.x, 5), round(1 - v.y, 5)])
    json.dump(q, open(out + ".json", "w"))
    print("QUAD", q)
r.filepath = out + ".png"
import time

t0 = time.time()
bpy.ops.render.render(write_still=True)
print("DONE", S, round(time.time() - t0, 1), flush=True)
