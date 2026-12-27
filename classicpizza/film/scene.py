"""Classic Pizza intro film: the set, props, animation and cameras, built entirely in Blender (Cycles).
usage: python scene.py wide|tall  outdir  scale  samples  frame[,frame|a-b]
"""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import bpy, json, sys, math, os, numpy as np
from mathutils import Vector, Matrix, Euler

HERE = ROOT + "/film/"
DL = ROOT + "/film/3d/dl/"
sys.path.insert(0, HERE)
from motion import *

rng = np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection


def lin(r, g, b):
    f = lambda c: (c / 255 / 12.92) if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4
    return (f(r), f(g), f(b), 1)


# ------------------------------------------------------------------ materials
def mat(
    name,
    base=(200, 200, 200),
    rough=0.5,
    metal=0,
    bump=0,
    bscale=60,
    emit=None,
    es=0,
    coat=0,
    var=0,
    vscale=6,
    spec=0.5,
    sss=0,
    aniso=0,
    rvar=0,
    stretch=None,
):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N.get("Principled BSDF")
    b.inputs["Base Color"].default_value = lin(*base)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Specular IOR Level"].default_value = spec
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.08
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.01, 0.004, 0.002)
        b.inputs["Subsurface Scale"].default_value = 1
    if emit:
        b.inputs["Emission Color"].default_value = lin(*emit)
        b.inputs["Emission Strength"].default_value = es
    if bump or var or rvar:
        tc = N.new("ShaderNodeTexCoord")
        src = tc.outputs["Object"]
        if stretch:
            mp = N.new("ShaderNodeMapping")
            mp.inputs["Scale"].default_value = stretch
            L.new(src, mp.inputs[0])
            src = mp.outputs[0]

        def nz(s, d=2):
            n = N.new("ShaderNodeTexNoise")
            n.inputs["Scale"].default_value = s
            n.inputs["Detail"].default_value = d
            L.new(src, n.inputs["Vector"])
            return n.outputs[0]

        if bump:
            bp = N.new("ShaderNodeBump")
            bp.inputs["Strength"].default_value = 1
            bp.inputs["Distance"].default_value = bump
            L.new(nz(bscale), bp.inputs["Height"])
            L.new(bp.outputs[0], b.inputs["Normal"])
        if var:
            mx = N.new("ShaderNodeMix")
            mx.data_type = "RGBA"
            d = [max(0, c * (1 - var)) for c in base]
            u = [min(255, c * (1 + var)) for c in base]
            mx.inputs[6].default_value = lin(*d)
            mx.inputs[7].default_value = lin(*u)
            r = N.new("ShaderNodeMapRange")
            r.inputs[1].default_value = 0.32
            r.inputs[2].default_value = 0.68
            L.new(nz(vscale), r.inputs[0])
            L.new(r.outputs[0], mx.inputs[0])
            L.new(mx.outputs[2], b.inputs["Base Color"])
        if rvar:
            r = N.new("ShaderNodeMapRange")
            r.inputs[1].default_value = 0.3
            r.inputs[2].default_value = 0.7
            r.inputs[3].default_value = max(0.03, rough - rvar)
            r.inputs[4].default_value = rough + rvar
            L.new(nz(vscale * 2.3), r.inputs[0])
            L.new(r.outputs[0], b.inputs["Roughness"])
    return m


def emi(name, c, s):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = lin(*c)
    e.inputs[1].default_value = s
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def imgmat(name, path, rough=0.4, emit=0, alpha=False, uv=True):
    m = mat(name, rough=rough)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(path)
    t.interpolation = "Cubic"
    nt.links.new(t.outputs[0], b.inputs["Base Color"])
    if emit:
        nt.links.new(t.outputs[0], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emit
    if alpha:
        nt.links.new(t.outputs[1], b.inputs["Alpha"])
    return m


def brushed(name, c, rough, an=0.65):
    m = mat(name, c, rough, 1, rvar=0.025, vscale=1.3)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Anisotropic"].default_value = an
    t = nt.nodes.new("ShaderNodeTangent")
    t.direction_type = "RADIAL"
    t.axis = "Z"
    nt.links.new(t.outputs[0], b.inputs["Tangent"])
    return m


M = dict(
    mortar=mat("mortar", (186, 172, 152), 0.95, bump=0.004, bscale=90, var=0.12, vscale=14),
    steel=brushed("steel", (204, 204, 203), 0.27),
    steelh=brushed("steelh", (200, 200, 199), 0.31),
    bronze=mat("bronze", (34, 28, 25), 0.36, 0.85, rvar=0.08),
    brass=mat("brass", (206, 158, 84), 0.27, 1, rvar=0.015),
    black=mat("blackmetal", (16, 15, 15), 0.3, 0.2, coat=0.5),
    green=mat("vinyl", (12, 52, 44), 0.34, coat=0.3, bump=0.0006, bscale=120),
    cream=mat("laminate", (226, 205, 180), 0.3, coat=0.2, var=0.03),
    walnut=mat("walnut", (92, 52, 32), 0.36, coat=0.2, var=0.28, vscale=7, bump=0.0004, bscale=22, stretch=(1, 20, 20)),
    ebony=mat("ebony", (38, 24, 18), 0.34, coat=0.35, var=0.3, vscale=7, bump=0.0004, bscale=22, stretch=(20, 20, 1)),
    butcher=mat("butcher", (98, 64, 44), 0.44, coat=0.1),
    plaster=mat("plaster", (212, 190, 160), 0.9, bump=0.0012, bscale=40, var=0.05),
    ceiling=mat("ceiling", (52, 42, 36), 0.9),
    conc=mat("concrete", (112, 107, 102), 0.74, bump=0.003, bscale=60, var=0.09, vscale=11, rvar=0.1),
    kraft=mat("kraft", (186, 140, 92), 0.82, var=0.07, vscale=9),
    white=mat("chinawhite", (236, 232, 224), 0.2, coat=0.4),
    paper=mat("paper", (240, 238, 232), 0.8),
    rubber=mat("rubber", (20, 18, 17), 0.8, bump=0.003, bscale=160),
    stone=mat("ovenstone", (158, 136, 112), 0.85, bump=0.0012, bscale=70, var=0.07, vscale=16),
    soot=mat("soot", (46, 34, 28), 0.75, 0.3, var=0.3),
    board=mat("board", (20, 20, 20), 0.6),
    leaf=mat("leaf", (44, 78, 34), 0.5, var=0.35, vscale=30, sss=0.0),
    pot=mat("pot", (30, 28, 27), 0.45, var=0.1),
    bulb=emi("bulb", (255, 222, 176), 30),
    lamp=emi("lampshade", (255, 206, 140), 9),
    spark=emi("element", (255, 120, 26), 7),
    chalk=emi("chalk", (255, 226, 180), 0.75),
)


# ------------------------------------------------------------------ geometry helpers
def ob(name, verts, faces, m, smooth=False, parent=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    if m:
        me.materials.append(m)
    if smooth:
        me.shade_smooth()
    if parent:
        o.parent = parent
    return o


def box(name, x0, x1, y0, y1, z0, z1, m, bev=0.004, parent=None, seg=2):
    v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = ob(name, v, f, m, parent=parent)
    if bev:
        b = o.modifiers.new("b", "BEVEL")
        b.width = bev
        b.segments = seg
        b.limit_method = "NONE"
        o.data.shade_smooth()
        w = o.modifiers.new("n", "WEIGHTED_NORMAL")
    return o


def lathe(name, prof, m, n=72, loc=(0, 0, 0), parent=None, smooth=True):
    v = []
    f = []
    k = len(prof)
    for i in range(n):
        a = 2 * math.pi * i / n
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in prof]
    for i in range(n):
        for j in range(k - 1):
            a, b = i * k + j, ((i + 1) % n) * k + j
            f.append((a, b, b + 1, a + 1))
    o = ob(name, v, f, m, smooth, parent)
    o.location = loc
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def tube(name, pts, r, m, parent=None, cyc=False, res=3):
    c = bpy.data.curves.new(name, "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = r
    c.bevel_resolution = res
    s = c.splines.new("NURBS" if len(pts) > 2 else "POLY")
    s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts):
        p.co = (*q, 1)
    s.use_cyclic_u = cyc
    s.use_endpoint_u = True
    s.order_u = 3
    c.materials.append(m)
    o = bpy.data.objects.new(name, c)
    col.objects.link(o)
    if parent:
        o.parent = parent
    return o


GAIN = 0.62


def warm(c):
    q = lin(*c)[:3]
    return tuple(0.52 + 0.48 * v**0.55 if i else 1 for i, v in enumerate(q))


def area(name, loc, rot, size, power, c=(255, 200, 140), sy=None, parent=None, spread=None, raw=False):
    l = bpy.data.lights.new(name, "AREA")
    l.energy = power * GAIN
    l.color = lin(*c)[:3] if raw else warm(c)
    l.size = size
    l.shape = "RECTANGLE" if sy else "DISK"
    if sy:
        l.shape = "RECTANGLE"
        l.size_y = sy
    if spread:
        l.spread = spread
    o = bpy.data.objects.new(name, l)
    o.location = loc
    o.rotation_euler = rot
    col.objects.link(o)
    o.visible_camera = False
    o.visible_glossy = size > 1
    if parent:
        o.parent = parent
    return o


def text(s, size, loc, rot, m, align="CENTER", ext=0):
    c = bpy.data.curves.new("t", "FONT")
    c.body = s
    c.size = size
    c.align_x = align
    c.extrude = ext
    c.materials.append(m)
    o = bpy.data.objects.new("t", c)
    o.location = loc
    o.rotation_euler = rot
    col.objects.link(o)
    return o


# --- real, individual bricks merged into one mesh. plane: origin + u*U + v*Z, normal n points at the viewer
BL, BH, MO = 0.2, 0.062, 0.0115


def brick_variants(k=9):
    out = []
    for i in range(k):
        import bmesh

        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        for v in bm.verts:
            v.co = Vector((v.co.x * BL, v.co.y * 0.05, v.co.z * BH))
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.0042, segments=2, affect="EDGES")
        bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > 0.04], cuts=2, use_grid_fill=True)
        for v in bm.verts:
            q = v.co * 38 + Vector((i * 7, 0, 0))
            from mathutils import noise as nn

            d = nn.noise_vector(q) * 0.0019 + nn.noise_vector(v.co * 120 + Vector((i, 3, 0))) * 0.0008
            v.co += d
        bm.verts.ensure_lookup_table()
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        out.append((np.array([v.co[:] for v in bm.verts]), np.array([[v.index for v in f.verts] for f in bm.faces])))
        bm.free()
    return out


BV = brick_variants()


def brick_mat():
    m = mat("brick", rough=0.86)
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    at = N.new("ShaderNodeVertexColor")
    at.layer_name = "Col"
    tc = N.new("ShaderNodeTexCoord")
    n = N.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 55
    n.inputs["Detail"].default_value = 3
    L.new(tc.outputs["Object"], n.inputs["Vector"])
    n2 = N.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = 260
    n2.inputs["Detail"].default_value = 0
    L.new(tc.outputs["Object"], n2.inputs["Vector"])
    r = N.new("ShaderNodeMapRange")
    r.inputs[1].default_value = 0.3
    r.inputs[2].default_value = 0.72
    r.inputs[3].default_value = 0.62
    r.inputs[4].default_value = 1.32
    L.new(n.outputs[0], r.inputs[0])
    mx = N.new("ShaderNodeVectorMath")
    mx.operation = "SCALE"
    L.new(at.outputs[0], mx.inputs[0])
    L.new(r.outputs[0], mx.inputs["Scale"])
    L.new(mx.outputs[0], b.inputs["Base Color"])
    ad = N.new("ShaderNodeMath")
    ad.operation = "ADD"
    L.new(n.outputs[0], ad.inputs[0])
    L.new(n2.outputs[0], ad.inputs[1])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Distance"].default_value = 0.0032
    L.new(ad.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs[0], b.inputs["Normal"])
    return m


BM = brick_mat()
PAL = [
    (134, 66, 48),
    (120, 58, 44),
    (148, 78, 56),
    (104, 50, 40),
    (128, 70, 52),
    (94, 46, 40),
    (156, 88, 62),
    (112, 54, 42),
]


def bricks(name, O, U, Nn, w, h, holes=(), soldier=()):
    O, U, Nn = map(lambda q: np.array(q, float), (O, U, Nn))
    Z = np.array([0, 0, 1.0])
    V = []
    F = []
    C = []
    nv = 0

    def put(cu, cv, lu, lv, turn=False):
        nonlocal nv
        P, T = BV[rng.integers(len(BV))]
        p = P.copy()
        sx, sz = (lu / BL, lv / BH) if not turn else (lv / BL, lu / BH)
        p[:, 0] *= sx
        p[:, 2] *= sz
        if rng.random() < 0.5:
            p[:, 0] *= -1
            T = T[:, ::-1]
        if turn:
            p = p[:, [2, 1, 0]]
            T = T[:, ::-1]
        a = rng.normal(0, 0.0035)
        p[:, 2] += p[:, 0] * a
        dep = rng.normal(0, 0.0022)
        V.append(O + np.outer(cu + p[:, 0], U) + np.outer(cv + p[:, 2], Z) + np.outer(-p[:, 1] - 0.012 + dep, Nn))
        F.append(T + nv)
        c = np.array(lin(*PAL[rng.integers(len(PAL))])) * np.clip(rng.normal(1, 0.14), 0.6, 1.4)
        C.append(np.tile(c, (len(P), 1)))
        nv += len(P)

    px, pz = BL + MO, BH + MO
    for r in range(int(h / pz) + 1):
        z = r * pz + pz / 2
        if z > h:
            break
        for i in range(-1, int(w / px) + 2):
            a = i * px + (r % 2) * px / 2 + MO / 2
            b_ = a + BL
            segs = [(max(a, 0), min(b_, w))]
            for hx0, hx1, hz0, hz1 in holes:
                if hz0 < z < hz1:
                    segs = [s for q in segs for s in ((q[0], min(q[1], hx0)), (max(q[0], hx1), q[1]))]
            for s0, s1 in segs:
                if s1 - s0 > 0.022:
                    put((s0 + s1) / 2, z, s1 - s0, BH)
    for x0, x1, z in soldier:
        k = int((x1 - x0) / pz)
        for i in range(k):
            put(x0 + (i + 0.5) * (x1 - x0) / k, z + BL / 2, (x1 - x0) / k - MO, BL, True)
    V = np.concatenate(V)
    F = np.concatenate(F)
    C = np.concatenate(C)
    if np.dot(np.cross(U, Z), Nn) > 0:
        F = F[:, ::-1]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.ravel().astype(np.int32))
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.validate()
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    C[:, 3] = 1
    ca.data.foreach_set("color", C.ravel())
    me.materials.append(BM)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    # mortar bed with the same holes
    xs = sorted({0, w, *[q for hh in holes for q in hh[:2]]})
    zs = sorted({0, h, *[q for hh in holes for q in hh[2:]]})
    v = []
    f = []
    for i in range(len(xs) - 1):
        for j in range(len(zs) - 1):
            mx, mz = (xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2
            if any(q[0] < mx < q[1] and q[2] < mz < q[3] for q in holes) or mx < 0 or mx > w or mz > h:
                continue
            k = len(v)
            v += [
                O + U * x + Z * z - Nn * 0.0
                for x, z in ((xs[i], zs[j]), (xs[i + 1], zs[j]), (xs[i + 1], zs[j + 1]), (xs[i], zs[j + 1]))
            ]
            f.append((k, k + 1, k + 2, k + 3))
    ob(name + "_m", v, f, M["mortar"])


# ------------------------------------------------------------------ exterior
RX_ = 3.75
DW, DH = 0.98, 2.28  # door leaf width, height
SILL, HEAD = 0.72, 2.28
W = 4.6
bricks(
    "front",
    (-W, 0, 0),
    (1, 0, 0),
    (0, -1, 0),
    2 * W,
    5.1,
    holes=[
        (W - DW - 0.09, W + DW + 0.09, -0.1, DH + 0.09),
        (W - 3.55, W - 1.75, SILL, HEAD),
        (W + 1.75, W + 3.55, SILL, HEAD),
    ],
    soldier=[],
)
box("corn", -W - 0.1, W + 0.1, -0.16, 0.2, 5.1, 5.2, M["conc"], 0.01)
box("corn2", -W - 0.1, W + 0.1, -0.26, 0.25, 5.2, 5.34, M["conc"], 0.02)
box("lintel", -DW - 0.2, DW + 0.2, -0.06, 0.12, DH + 0.09, DH + 0.25, M["bronze"], 0.006)
for s in (-1, 1):
    xa, xb = (1.75, 3.55) if s > 0 else (-3.55, -1.75)
    box("sill", xa - 0.08, xb + 0.08, -0.1, 0.1, SILL - 0.07, SILL, M["conc"], 0.008)
    box("wl", xa - 0.06, xb + 0.06, -0.05, 0.1, HEAD, HEAD + 0.12, M["bronze"], 0.006)
    for x in (xa, xb - 0.05):
        box("mul", x, x + 0.05, 0.0, 0.07, SILL, HEAD, M["bronze"], 0.004)
    for z in (SILL, HEAD - 0.05):
        box("rail", xa, xb, 0.0, 0.07, z, z + 0.05, M["bronze"], 0.004)
    # reveals
for x in (-DW - 0.09, DW + 0.04):
    box("jamb", x, x + 0.05, -0.02, 0.16, 0, DH + 0.09, M["bronze"], 0.004)
box("head", -DW - 0.09, DW + 0.09, -0.02, 0.16, DH + 0.03, DH + 0.09, M["bronze"], 0.004)


def glass():
    m = bpy.data.materials.new("glass")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N = nt.nodes
    t = N.new("ShaderNodeBsdfTransparent")
    t.inputs[0].default_value = (0.93, 0.95, 0.93, 1)
    g = N.new("ShaderNodeBsdfGlossy")
    g.inputs["Roughness"].default_value = 0.015
    f = N.new("ShaderNodeFresnel")
    f.inputs[0].default_value = 1.55
    mu = N.new("ShaderNodeMath")
    mu.operation = "MULTIPLY"
    mu.inputs[1].default_value = 2.4
    mx = N.new("ShaderNodeMixShader")
    o = N.new("ShaderNodeOutputMaterial")
    nt.links.new(f.outputs[0], mu.inputs[0])
    nt.links.new(mu.outputs[0], mx.inputs[0])
    nt.links.new(t.outputs[0], mx.inputs[1])
    nt.links.new(g.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs[0])
    return m


GL = glass()


def pane(n, x0, x1, z0, z1, y, parent=None):
    return ob(n, [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], GL, parent=parent)


pane("gl", -3.55, -1.75, SILL, HEAD, 0.03)
pane("gr", 1.75, 3.55, SILL, HEAD, 0.03)
doors = []
for s in (-1, 1):
    h = bpy.data.objects.new("hinge", None)
    h.location = (s * (DW + 0.035), 0.06, 0)
    col.objects.link(h)
    doors.append((h, s))
    X = lambda a, b: (sorted((-s * a, -s * b)))
    st = 0.085
    T0, T1 = -0.022, 0.022
    for a, b, z0, z1 in (
        (0, st, 0.012, DH + 0.02),
        (DW - st + 0.03, DW + 0.03, 0.012, DH + 0.02),
        (st, DW - st + 0.03, 0.012, 0.26),
        (st, DW - st + 0.03, DH - 0.1, DH + 0.02),
        (st, DW - st + 0.03, 0.98, 1.05),
    ):
        x = X(a, b)
        box("dr", x[0], x[1], T0, T1, z0, z1, M["ebony"], 0.005, parent=h)
    x = X(st, DW - st + 0.03)
    pane("dg", x[0], x[1], 0.26, DH - 0.1, 0, h)
    box("kick", x[0] + 0.03, x[1] - 0.03, -0.026, 0.026, 0.05, 0.22, M["brass"], 0.002, parent=h)
    hx = -s * (DW - 0.045)
    for yy in (-0.075, 0.075):
        tube("handle", [(hx, yy, 0.82), (hx, yy, 1.36)], 0.0125, M["brass"], h)
        for z in (0.86, 1.32):
            tube("hs", [(hx, yy, z), (hx, 0, z)], 0.008, M["brass"], h)


# neon in the windows: things they really sell
def neon(s_, size, x, z, c, es, frame=None):
    cu = bpy.data.curves.new("neon", "FONT")
    cu.body = s_
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.fill_mode = "NONE"
    cu.bevel_depth = 0.0062
    cu.bevel_resolution = 3
    cu.space_character = 1.12
    cu.materials.append(emi("neon" + s_, c, es))
    o = bpy.data.objects.new("neon", cu)
    o.location = (x, 0.17, z)
    o.rotation_euler = (math.radians(90), 0, 0)
    col.objects.link(o)
    o.visible_glossy = False
    if frame:
        w, h, c2, e2 = frame
        q = 0.09
        pts = []
        for cx_, cz_, a0 in ((w - q, h - q, 0), (-w + q, h - q, 90), (-w + q, -h + q, 180), (w - q, -h + q, 270)):
            pts += [
                (x + cx_ + q * math.cos(math.radians(a0 + k)), 0.175, z + cz_ + q * math.sin(math.radians(a0 + k)))
                for k in (0, 30, 60, 90)
            ]
        tube("nf", pts, 0.0068, emi("nf" + s_, c2, e2), cyc=True).visible_glossy = False
    a = area("nglow", (x, 0.14, z), (math.radians(-90), 0, 0), 0.9, 5, c, 0.3, raw=True)


neon("PIZZA", 0.36, -2.65, 1.74, (255, 58, 40), 5.2, (0.66, 0.27, (70, 120, 255), 4.2))
neon("CALZONES", 0.25, 2.65, 1.74, (255, 58, 40), 5.2, (0.76, 0.27, (70, 120, 255), 4.2))
# sign: a lit white cabinet with the real logo, like the one over their door
sg = box("cab", -1.36, 1.36, -0.26, -0.02, 2.72, 3.98, M["bronze"], 0.012)


def signface():
    im = imgmat("logo", HERE + "logo_big.png", 0.35, alpha=True)
    nt = im.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Emission Strength"].default_value = 1.15
    tx = [n for n in nt.nodes if n.type == "TEX_IMAGE"][0]
    nt.links.new(tx.outputs[0], b.inputs["Emission Color"])
    [nt.links.remove(k) for k in list(b.inputs["Base Color"].links)]
    b.inputs["Base Color"].default_value = (0.02, 0.02, 0.02, 1)
    return im


fm = mat("face", (250, 244, 230), 0.4, emit=(255, 244, 226), es=0.78)
ob("face", [(-1.3, -0.262, 2.78), (1.3, -0.262, 2.78), (1.3, -0.262, 3.92), (-1.3, -0.262, 3.92)], [(0, 1, 2, 3)], fm)


def quad_uv(name, vs, m, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    o = ob(name, vs, [(0, 1, 2, 3)], m)
    l = o.data.uv_layers.new()
    [setattr(l.data[i], "uv", uv[i]) for i in range(4)]
    return o


lw = 1.13
lh = lw * 600 / 1300
quad_uv(
    "logo",
    [(-lw, -0.268, 3.35 - lh), (lw, -0.268, 3.35 - lh), (lw, -0.268, 3.35 + lh), (-lw, -0.268, 3.35 + lh)],
    signface(),
)
area("signspill", (0, -0.45, 2.7), (math.radians(20), 0, 0), 2.4, 14, (255, 226, 190), 0.2)
area("pool", (0, -0.35, 2.15), (math.radians(-24), 0, 0), 1.7, 46, (255, 186, 112), 0.3)
# gooseneck lamps over the sign and wall lanterns beside the door
for x in (-0.95, 0.95):
    tube("goose", [(x, -0.02, 4.12), (x, -0.3, 4.42), (x, -0.62, 4.42), (x, -0.72, 4.22)], 0.014, M["bronze"])
    lathe(
        "shade",
        [(0.02, 0.1), (0.04, 0.09), (0.13, 0), (0.134, 0), (0.05, 0.1), (0.02, 0.11)],
        M["bronze"],
        40,
        (x, -0.72, 4.1),
    )
    l = lathe(
        "gb", [(0, -0.03), (0.03, -0.02), (0.036, 0.01), (0.02, 0.05), (0, 0.06)], M["bulb"], 24, (x, -0.72, 4.12)
    )
    area("gl", (x, -0.74, 4.09), (math.radians(-28), 0, 0), 0.12, 16, (255, 206, 150))
for s in (-1, 1):
    x = s * 1.42
    box("lb", x - 0.05, x + 0.05, -0.03, 0.0, 1.72, 2.02, M["bronze"], 0.006)
    tube("la", [(x, -0.02, 1.98), (x, -0.09, 2.06), (x, -0.15, 2.03)], 0.01, M["bronze"])
    lathe("lt", [(0, 0.13), (0.03, 0.11), (0.085, 0.03), (0.085, 0.02)], M["bronze"], 6, (x, -0.15, 1.92), smooth=False)
    lathe("lbt", [(0.0, -0.02), (0.06, -0.02), (0.06, 0), (0, 0)], M["bronze"], 6, (x, -0.15, 1.68), smooth=False)
    for i in range(6):
        a = i * math.pi / 3
        tube(
            "lr",
            [
                (x + 0.075 * math.cos(a), -0.15 + 0.075 * math.sin(a), 1.94),
                (x + 0.056 * math.cos(a), -0.15 + 0.056 * math.sin(a), 1.68),
            ],
            0.005,
            M["bronze"],
        )
    lathe(
        "lbu", [(0, 0), (0.02, 0.015), (0.026, 0.05), (0.012, 0.1), (0, 0.11)], M["bulb"], 20, (x, -0.15, 1.74)
    ).visible_glossy = False
    p = bpy.data.lights.new("lp", "POINT")
    p.energy = 11
    p.color = warm((255, 186, 112))
    p.shadow_soft_size = 0.05
    o = bpy.data.objects.new("lp", p)
    o.location = (x, -0.17, 1.8)
    col.objects.link(o)
    o.visible_glossy = False


# planters with clipped boxwood
def shrub(x, y):
    lathe(
        "pot",
        [(0, 0), (0.19, 0), (0.235, 0.44), (0.25, 0.44), (0.25, 0.5), (0.215, 0.5), (0.2, 0.42), (0, 0.42)],
        M["pot"],
        48,
        (x, y, 0),
    )
    n = 5200
    g = rng.normal(size=(n, 3))
    g /= np.linalg.norm(g, axis=1, keepdims=True)
    r = 0.31 * (1 + 0.1 * np.sin(g[:, 0] * 7 + x) * np.sin(g[:, 2] * 6)) * rng.uniform(0.82, 1.03, n)
    P = g * r[:, None] + [x, y, 0.78]
    V = []
    F = []
    for i in range(n):
        d = Vector(g[i] + rng.normal(0, 0.55, 3)).normalized()
        t = d.orthogonal().normalized()
        t.rotate(Matrix.Rotation(rng.uniform(0, 6.28), 3, d))
        b = d.cross(t)
        s = rng.uniform(0.013, 0.021)
        p = Vector(P[i])
        k = len(V)
        V += [p - t * s, p + b * s * 0.55, p + t * s, p - b * s * 0.55]
        F.append((k, k + 1, k + 2, k + 3))
    ob("shrub", V, F, M["leaf"])


shrub(-1.42, -0.42)
shrub(1.42, -0.42)
box("walk", -7, 7, -9, -0.0, -0.2, -0.02, M["conc"], 0)
box("step", -1.35, 1.35, -0.75, 0.12, -0.1, 0, M["conc"], 0.012)
box("apron", -W, W, -0.02, 0.2, -0.1, 0, M["conc"], 0.004)
for x in np.arange(-6, 6.1, 1.5):
    box("joint", x - 0.005, x + 0.005, -9, -0.75, -0.021, -0.0195, M["rubber"], 0)
for y in (-2.4, -4.2, -6):
    box("joint", -7, 7, y - 0.005, y + 0.005, -0.021, -0.0195, M["rubber"], 0)
# ------------------------------------------------------------------ interior
RX, RY, RZ = 3.75, 6.4, 3.05


def checker():
    m = mat("checker", rough=0.2, coat=0.25)
    nt = m.node_tree
    N = nt.nodes
    b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    c = N.new("ShaderNodeTexChecker")
    c.inputs["Scale"].default_value = 1 / 0.305
    c.inputs[1].default_value = lin(222, 208, 184)
    c.inputs[2].default_value = lin(24, 22, 22)
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (0.1525, 0.02, 0.05)
    nt.links.new(tc.outputs["Object"], mp.inputs[0])
    nt.links.new(mp.outputs[0], c.inputs[0])
    nt.links.new(c.outputs[0], b.inputs["Base Color"])
    n = N.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = 5
    n.inputs["Detail"].default_value = 6
    nt.links.new(tc.outputs["Object"], n.inputs[0])
    r = N.new("ShaderNodeMapRange")
    r.inputs[1].default_value = 0.3
    r.inputs[2].default_value = 0.7
    r.inputs[3].default_value = 0.1
    r.inputs[4].default_value = 0.34
    nt.links.new(n.outputs[0], r.inputs[0])
    nt.links.new(r.outputs[0], b.inputs["Roughness"])
    return m


ob("floor", [(-RX, 0.1, 0), (RX, 0.1, 0), (RX, RY, 0), (-RX, RY, 0)], [(0, 1, 2, 3)], checker())
ob("ceil", [(-RX, 0.05, RZ), (-RX, RY, RZ), (RX, RY, RZ), (RX, 0.05, RZ)], [(0, 1, 2, 3)], M["ceiling"])
bricks("left", (-RX, 0, 0), (0, 1, 0), (1, 0, 0), RY, RZ)
bricks("right", (RX, 0, 0), (0, 1, 0), (-1, 0, 0), RY, RZ)
bricks("back", (-RX, RY, 0), (1, 0, 0), (0, -1, 0), 2 * RX, RZ)
ob(
    "inner",
    [(-W, 0.13, HEAD + 0.1), (W, 0.13, HEAD + 0.1), (W, 0.13, 4.6), (-W, 0.13, 4.6)],
    [(0, 1, 2, 3)],
    M["plaster"],
)
for y in (1.2, 2.6, 4.0, 5.4):
    box("beam", -RX, RX, y - 0.08, y + 0.08, RZ - 0.17, RZ - 0.01, M["walnut"], 0.008)
box("mat", -0.8, 0.8, 0.35, 1.15, 0, 0.012, M["rubber"], 0.004)


def chair(x, y, a):
    e = bpy.data.objects.new("chair", None)
    e.location = (x, y, 0)
    e.rotation_euler = (0, 0, a)
    col.objects.link(e)
    r = 0.0105
    lathe(
        "seat",
        [(0, 0.485), (0.12, 0.483), (0.185, 0.47), (0.2, 0.45), (0.185, 0.435), (0, 0.435)],
        M["green"],
        40,
        parent=e,
    )
    tube(
        "hoop",
        [
            (-0.17, -0.15, 0.44),
            (-0.19, -0.2, 0.66),
            (-0.16, -0.235, 0.9),
            (0, -0.25, 0.96),
            (0.16, -0.235, 0.9),
            (0.19, -0.2, 0.66),
            (0.17, -0.15, 0.44),
        ],
        r,
        M["black"],
        e,
    )
    for i in range(5):
        u = (i - 2) * 0.062
        tube(
            "sp",
            [(u * 0.8, -0.165, 0.44), (u, -0.215, 0.7), (u * 1.15, -0.243, 0.94 - abs(u) * 0.35)],
            0.0062,
            M["black"],
            e,
        )
    for sx in (-1, 1):
        tube("lf", [(sx * 0.15, 0.12, 0.44), (sx * 0.19, 0.17, 0.2), (sx * 0.2, 0.2, 0)], r, M["black"], e)
        tube("lbk", [(sx * 0.15, -0.12, 0.44), (sx * 0.19, -0.18, 0.2), (sx * 0.2, -0.22, 0)], r, M["black"], e)
    tube(
        "ring",
        [(0.155 * math.cos(t), 0.15 * math.sin(t), 0.24) for t in np.linspace(0, 2 * math.pi, 13)[:-1]],
        0.007,
        M["black"],
        e,
        True,
    )


def table(x, y):
    box("tt", x - 0.38, x + 0.38, y - 0.38, y + 0.38, 0.725, 0.76, M["green"], 0.012)
    box("tc", x - 0.33, x + 0.33, y - 0.33, y + 0.33, 0.757, 0.7625, M["cream"], 0.001)
    lathe("tp", [(0.045, 0.03), (0.045, 0.72)], M["black"], 24, (x, y, 0))
    lathe("tb", [(0, 0.035), (0.06, 0.035), (0.25, 0.015), (0.26, 0)], M["black"], 40, (x, y, 0))
    box("nap", x - 0.06, x + 0.06, y - 0.045, y + 0.045, 0.763, 0.88, M["steel"], 0.006)
    box("nap2", x - 0.05, x + 0.05, y - 0.04, y + 0.04, 0.87, 0.9, M["paper"], 0.004)
    lathe("shk", [(0, 0), (0.03, 0), (0.032, 0.07), (0.024, 0.09)], M["white"], 24, (x + 0.13, y + 0.02, 0.763))
    lathe(
        "shkc", [(0.026, 0.088), (0.026, 0.1), (0.012, 0.114), (0, 0.115)], M["steel"], 24, (x + 0.13, y + 0.02, 0.763)
    )


for sx in (-1, 1):
    for y in (1.25,):
        table(sx * 2.35, y + 0.0)
        chair(sx * 2.35, y + 0.62, math.pi)
        chair(sx * 2.35 - sx * 0.66, y - 0.02, -sx * math.pi / 2 * -1)
        chair(sx * 2.35, y - 0.6, 0)
# counter
CY0, CY1 = 2.9, 3.78
box("cbody", -2.5, 2.5, CY0 + 0.06, CY1 - 0.06, 0.08, CZ - 0.05, M["walnut"], 0.004)
box("ctop", -2.56, 2.56, CY0, CY1, CZ - 0.055, CZ, M["butcher"], 0.01, seg=3)
box("ckick", -2.48, 2.48, CY0 + 0.1, CY1 - 0.1, 0, 0.09, M["black"], 0)
for i in range(6):
    x = -2.42 + i * 0.815
    box("pan", x, x + 0.74, CY0 + 0.045, CY0 + 0.062, 0.16, 0.82, M["walnut"], 0.012)
    box("pan2", x + 0.09, x + 0.65, CY0 + 0.036, CY0 + 0.05, 0.25, 0.73, M["walnut"], 0.01)
tube("rail", [(-2.5, CY0 - 0.07, 0.2), (2.5, CY0 - 0.07, 0.2)], 0.02, M["brass"])


def staves():
    m = M["butcher"]
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    tc = N.new("ShaderNodeTexCoord")
    wn = N.new("ShaderNodeTexWhiteNoise")

    def grain(sc_, st, dt, ds=0):
        mp = N.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = st
        L.new(tc.outputs["Object"], mp.inputs[0])
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = sc_
        n.inputs["Detail"].default_value = dt
        n.inputs["Roughness"].default_value = 0.62
        n.inputs["Distortion"].default_value = ds
        L.new(mp.outputs[0], n.inputs[0])
        return n.outputs[0]

    g1 = grain(5, (1, 13, 13), 5, 0.9)
    g2 = grain(26, (1, 34, 34), 3)
    rp = N.new("ShaderNodeValToRGB")
    e0 = rp.color_ramp.elements
    e0[0].position = 0.3
    e0[0].color = lin(58, 34, 22)
    e0[1].position = 0.72
    e0[1].color = lin(132, 88, 58)
    e1 = e0.new(0.5)
    e1.color = lin(98, 62, 41)
    L.new(g1, rp.inputs[0])
    pr_ = N.new("ShaderNodeMapRange")
    pr_.inputs[1].default_value = 0.32
    pr_.inputs[2].default_value = 0.5
    pr_.inputs[3].default_value = 0.62
    pr_.inputs[4].default_value = 1.04
    L.new(g2, pr_.inputs[0])
    sc2 = N.new("ShaderNodeVectorMath")
    sc2.operation = "SCALE"
    L.new(rp.outputs[0], sc2.inputs[0])
    L.new(pr_.outputs[0], sc2.inputs["Scale"])
    old = sc2.outputs[0]
    bp = N.new("ShaderNodeBump")
    bp.inputs["Distance"].default_value = 0.00035
    L.new(g2, bp.inputs["Height"])
    L.new(bp.outputs[0], b.inputs["Normal"])
    br = N.new("ShaderNodeTexBrick")
    br.inputs["Scale"].default_value = 1
    br.inputs["Brick Width"].default_value = 0.62
    br.inputs["Row Height"].default_value = 0.048
    br.inputs["Mortar Size"].default_value = 0.0009
    br.inputs["Color1"].default_value = (0.62, 0.6, 0.58, 1)
    br.inputs["Color2"].default_value = (1.06, 1.0, 0.95, 1)
    br.inputs["Mortar"].default_value = (0.12, 0.1, 0.09, 1)
    br.offset = 0.37
    L.new(tc.outputs["Object"], br.inputs[0])
    mu = N.new("ShaderNodeMix")
    mu.data_type = "RGBA"
    mu.blend_type = "MULTIPLY"
    mu.inputs[0].default_value = 1
    L.new(old, mu.inputs[6])
    L.new(br.outputs[0], mu.inputs[7])
    L.new(mu.outputs[2], b.inputs["Base Color"])


staves()
box("kmat", -1.75, 1.75, 3.84, 4.93, 0, 0.016, M["rubber"], 0.006)
[box("kr", -1.74, 1.74, y - 0.004, y + 0.004, 0.014, 0.0185, M["rubber"], 0) for y in np.arange(3.88, 4.92, 0.05)]


# stacks on the counter
def boxes(x, y, z, n, s=0.41):
    for i in range(n):
        box(
            "kb",
            x - s / 2 + rng.normal(0, 0.004),
            x + s / 2 + rng.normal(0, 0.004),
            y - s / 2 + rng.normal(0, 0.004),
            y + s / 2 + rng.normal(0, 0.004),
            z + i * 0.045,
            z + i * 0.045 + 0.042,
            M["kraft"],
            0.003,
        )


boxes(-1.72, 3.42, CZ, 11)
boxes(1.98, 3.4, CZ, 7)
for i in range(14):
    lathe(
        "plate",
        [(0, 0.004), (0.075, 0.004), (0.125, 0.018), (0.127, 0.015), (0.078, 0), (0, 0)],
        M["white"],
        48,
        (1.32, 3.46, CZ + i * 0.0075),
    )
# oven: stainless deck oven, the kind New England pizzerias bake in
OY = 4.95
ox = 0.92


def oven():
    z0, z1 = 0.98, 1.22
    box("o1", -ox, ox, OY, 6.2, 0.62, z0 - 0.02, M["steelh"], 0.006)
    box("o2", -ox, ox, OY, 6.2, z1 + 0.02, 1.46, M["steelh"], 0.006)
    box("o3", -ox, -0.74, OY + 0.001, 6.2, z0 - 0.03, z1 + 0.03, M["steel"], 0.004)
    box("o4", 0.74, ox, OY + 0.001, 6.2, z0 - 0.03, z1 + 0.03, M["steel"], 0.004)
    box("o5", -ox, ox, OY, 6.2, 1.47, 1.98, M["steelh"], 0.008)
    for x0, x1, z in ((-ox + 0.05, -ox + 0.11, 0), (ox - 0.11, ox - 0.05, 0)):
        box("leg", x0, x1, OY + 0.06, OY + 0.12, 0, 0.62, M["steel"], 0.004)
    box("shelfu", -ox, ox, OY + 0.05, 6.1, 0.3, 0.325, M["steelh"], 0.004)
    ob("ofl", [(-0.74, OY, z0), (0.74, OY, z0), (0.74, 6.1, z0), (-0.74, 6.1, z0)], [(0, 1, 2, 3)], M["stone"])
    ob("oce", [(-0.74, OY, z1), (0.74, OY, z1), (0.74, 6.1, z1), (-0.74, 6.1, z1)], [(0, 3, 2, 1)], M["soot"])
    ob("obk", [(-0.74, 6.1, z0), (0.74, 6.1, z0), (0.74, 6.1, z1), (-0.74, 6.1, z1)], [(0, 1, 2, 3)], M["soot"])
    for x in (-0.735, 0.735):
        ob("osd", [(x, OY, z0), (x, 6.1, z0), (x, 6.1, z1), (x, OY, z1)], [(0, 1, 2, 3)], M["soot"])
    for y in (5.35, 5.6, 5.85):
        tube("el", [(-0.7, y, z1 - 0.02), (0.7, y, z1 - 0.02)], 0.007, M["spark"])
    tube("fl", [(-0.7, 6.05, z0 + 0.03), (0.7, 6.05, z0 + 0.03)], 0.012, M["spark"])
    area("og", (0, 5.55, z1 - 0.03), (0, 0, 0), 1.3, 34, (255, 158, 72), 0.8, raw=True)
    area("og2", (0, OY + 0.06, (z0 + z1) / 2), (math.radians(-90), 0, 0), 1.3, 8, (255, 150, 66), 0.18, raw=True)
    # open deck door, folded down
    box("dopen", -0.76, 0.76, OY - 0.27, OY - 0.005, z0 - 0.035, z0 - 0.012, M["steelh"], 0.004)
    tube("dhd", [(-0.55, OY - 0.295, z0 - 0.04), (0.55, OY - 0.295, z0 - 0.04)], 0.011, M["black"])
    box("d2", -0.76, 0.76, OY - 0.02, OY, 1.53, 1.77, M["steelh"], 0.006)
    tube("dh2", [(-0.55, OY - 0.07, 1.72), (0.55, OY - 0.07, 1.72)], 0.012, M["black"])
    [tube("dh3", [(x, OY - 0.07, 1.72), (x, OY, 1.72)], 0.008, M["steel"]) for x in (-0.5, 0.5)]
    for i, z in enumerate((1.34, 1.88)):
        for x in (0.55, 0.68, 0.81):
            o = lathe(
                "knob", [(0, 0.028), (0.018, 0.028), (0.024, 0.02), (0.026, 0)], M["black"], 24, (x, OY - 0.001, z)
            )
            o.rotation_euler = (math.radians(90), 0, 0)
        o = lathe("dial", [(0, 0.006), (0.024, 0.006), (0.028, 0.0)], M["steel"], 32, (-0.72, OY - 0.001, z))
        o.rotation_euler = (math.radians(90), 0, 0)


oven()
# hood
v = [
    (-1.25, 4.62, 2.2),
    (1.25, 4.62, 2.2),
    (1.25, 6.38, 2.2),
    (-1.25, 6.38, 2.2),
    (-1.05, 5.5, 2.95),
    (1.05, 5.5, 2.95),
    (1.05, 6.38, 2.95),
    (-1.05, 6.38, 2.95),
]
ob("hood", v, [(0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 6, 7)], M["steel"])
box("hlip", -1.27, 1.27, 4.6, 4.64, 2.1, 2.22, M["steelh"], 0.004)
[box("hls", x - 0.02, x + 0.02, 4.6, 6.38, 2.1, 2.22, M["steel"], 0.004) for x in (-1.25, 1.25)]
area("hoodlight", (0, 4.8, 2.12), (0, 0, 0), 1.8, 40, (255, 222, 180), 0.25)
# steel tables, shelves, pans and boxes at the sides
for s in (-1, 1):
    xa, xb = (1.3, 3.5) if s > 0 else (-3.5, -1.3)
    box("st", xa, xb, 5.55, 6.3, 0.88, 0.92, M["steelh"], 0.006)
    box("st2", xa, xb, 5.6, 6.3, 0.3, 0.325, M["steelh"], 0.004)
    for x in (xa + 0.05, xb - 0.05):
        for y in (5.6, 6.25):
            tube("sl", [(x, y, 0), (x, y, 0.88)], 0.02, M["steel"])
    for z in (1.5, 1.92):
        box("sh", xa + 0.05, xb - 0.05, 6.02, 6.36, z, z + 0.022, M["steelh"], 0.004)
    for i in range(5):
        x = xa + 0.22 + i * 0.44
        k = rng.integers(0, 3)
        if k == 0:
            [
                lathe(
                    "dp",
                    [(0, 0), (0.13, 0), (0.145, 0.035), (0.15, 0.035), (0.15, 0.03), (0.135, 0)],
                    M["black"],
                    40,
                    (x, 6.18, 1.522 + j * 0.012),
                )
                for j in range(9)
            ]
        elif k == 1:
            lathe(
                "can",
                [(0, 0), (0.075, 0), (0.075, 0.18), (0.07, 0.18), (0.07, 0.185), (0, 0.185)],
                M["steel"],
                40,
                (x, 6.18, 1.522),
            )
        else:
            lathe(
                "bowl",
                [(0, 0), (0.06, 0), (0.13, 0.1), (0.135, 0.1), (0.066, -0.004)],
                M["steel"],
                40,
                (x, 6.18, 1.525),
            )
    boxes(xa + 0.45 if s < 0 else xb - 0.45, 6.16, 1.945, 8, 0.34)
    boxes(xa + 1.0 if s < 0 else xb - 1.0, 6.16, 1.945, 6, 0.34)
    for i, c in enumerate(
        [(196, 40, 20), (240, 224, 180), (70, 110, 40), (40, 30, 36), (150, 40, 24), (236, 214, 170)]
    ):
        x = xa + 0.3 + i * 0.3
        box("gn", x - 0.13, x + 0.13, 5.62, 5.86, 0.92, 0.985, M["steel"], 0.006)
        m = mat("ing%d%d" % (s, i), c, 0.55, bump=0.02, bscale=70, var=0.35, vscale=60)
        box("ingr", x - 0.115, x + 0.115, 5.635, 5.845, 0.93, 0.978, m, 0.01)
# menu boards
for s in (-1, 1):
    x = s * 2.78
    box("mb", x - 0.84, x + 0.84, 6.33, 6.36, 2.42, 2.92, M["board"], 0.004)
    box("mbf", x - 0.87, x + 0.87, 6.345, 6.37, 2.39, 2.95, M["walnut"], 0.004)
    IT = (
        [
            ["Classic Special", "Meat Lover", "Hawaiian", "Greek Special"],
            ["Margherita", "Portuguesa", "Chicken Catupiry", "California"],
        ]
        if s < 0
        else [["Steak Bomb", "Italian", "Calzones", "Pastel"], ["Greek Salad", "Antipasto", "Tiramisu", "Mouse Cake"]]
    )
    for c in (0, 1):
        for r_, n in enumerate(IT[c]):
            text(n, 0.08, (x - 0.76 + c * 0.8, 6.328, 2.79 - r_ * 0.105), (math.radians(90), 0, 0), M["chalk"], "LEFT")
# pendants over the counter, kept clear of the camera
for x in (-1.55, -0.95, 0.95, 1.55):
    tube("pc", [(x, 3.4, RZ), (x, 3.4, 2.66)], 0.006, M["black"])
    lathe(
        "ps",
        [(0.03, 0.2), (0.045, 0.18), (0.06, 0.12), (0.165, 0), (0.17, 0), (0.066, 0.13), (0.05, 0.2)],
        M["bronze"],
        48,
        (x, 3.4, 2.47),
    )
    lathe(
        "pb", [(0, -0.02), (0.03, -0.005), (0.036, 0.025), (0.018, 0.07), (0, 0.08)], M["bulb"], 24, (x, 3.4, 2.5)
    ).visible_glossy = False
    area("pl", (x, 3.4, 2.47), (0, 0, 0), 0.24, 34, (255, 204, 142))
for x, y in ((-2.35, 1.25), (2.35, 1.25)):
    tube("pc", [(x, y, RZ), (x, y, 2.1)], 0.006, M["black"])
    lathe(
        "ps",
        [(0.03, 0.2), (0.045, 0.18), (0.06, 0.12), (0.165, 0), (0.17, 0), (0.066, 0.13), (0.05, 0.2)],
        M["bronze"],
        48,
        (x, y, 1.9),
    )
    lathe("pb", [(0, -0.02), (0.03, -0.005), (0.036, 0.025), (0.018, 0.07), (0, 0.08)], M["bulb"], 24, (x, y, 1.93))
    area("pl", (x, y, 1.9), (0, 0, 0), 0.24, 30, (255, 196, 130))
area("fill", (0, 1.7, RZ - 0.2), (0, 0, 0), 3, 52, (255, 206, 150), 2.2)
area("backwash", (0, 5.7, RZ - 0.1), (math.radians(-14), 0, 0), 6.8, 120, (255, 196, 132), 0.12)
k_ = area("key", (-1.9, 2.5, 2.75), (0, 0, 0), 0.95, 84, (255, 228, 196), 1.7)
k_.rotation_euler = (Vector((0.35, 4.2, 1.25)) - k_.location).to_track_quat("-Z", "Y").to_euler()
for s in (-1, 1):
    area("dine", (s * 2.4, 1.7, RZ - 0.1), (0, 0, 0), 1.3, 70, (255, 190, 120), 1.6)
area("kfill", (0, 4.35, RZ - 0.2), (0, 0, 0), 4.4, 62, (255, 226, 190), 0.6)
for s in (-1, 1):
    area("graze", (s * (RX - 0.18), 3.2, RZ - 0.08), (0, math.radians(s * -6), 0), 0.12, 250, (255, 190, 124), 5.6)


# ------------------------------------------------------------------ hero props: pan, pizza, peel
def pan():
    e = bpy.data.objects.new("pan", None)
    e.location = (TX, TY, CZ)
    col.objects.link(e)
    m = mat("panin", (13, 17, 23), 0.45, 0.1, rvar=0.06, vscale=8, spec=0.3)
    lathe("pn", [(0, 0.004), (PR * 1.062, 0.004), (PR * 1.074, 0.009)], m, 160, parent=e)
    lathe(
        "rim",
        [
            (PR * 1.066, 0.0),
            (PR * 1.066, 0.0105),
            (PR * 1.069, 0.0125),
            (PR * 1.098, 0.0125),
            (PR * 1.103, 0.0105),
            (PR * 1.103, 0.0),
        ],
        mat("rim", (72, 71, 70), 0.42, 0.45, var=0.5, vscale=150, rvar=0.1, bump=0.0002, bscale=220),
        160,
        parent=e,
    )
    return e


PAN = pan()
PGAIN = tuple(json.load(open(HERE + "pgain.json"))) if os.path.exists(HERE + "pgain.json") else (0.6, 0.6, 0.6)


def pizza():
    im = bpy.data.images.load(HERE + "pizza_col.png")
    n = im.size[0]
    px = np.empty(n * n * 4, np.float32)
    im.pixels.foreach_get(px)
    px = px.reshape(n, n, 4)[..., :3]
    lum = px @ np.array([0.3, 0.59, 0.11])

    def blur(a, s):
        k = np.fft.fftfreq(n)
        return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * np.pi**2 * s * s * (k[:, None] ** 2 + k[None] ** 2))).real

    l = blur(lum, 5)
    lo = blur(lum, 40)
    H = np.clip(l - lo, -0.3, 0.35)
    nr, na = 150, 420
    rr = np.concatenate([np.linspace(0, 0.94, nr - 34), np.linspace(0.944, 1, 34)])[1:]
    V = [(0, 0, 0.0125)]
    UV = [(0.5, 0.5)]
    for q in rr:
        a = np.arange(na) * 2 * np.pi / na
        x = q * np.cos(a)
        y = q * np.sin(a)
        ix = np.clip(((x + 1) / 2 * (n - 1)).astype(int), 0, n - 1)
        iy = np.clip(((y + 1) / 2 * (n - 1)).astype(int), 0, n - 1)
        wob = 1 + 0.004 * np.sin(a * 7 + 1) + 0.003 * np.sin(a * 13) + 0.002 * np.sin(a * 29 + 2)
        h = H[iy, ix]
        base = 0.0125 + 0.0085 * math.exp(-(((q - 0.945) / 0.045) ** 2))
        z = base * (1 - np.clip((q - 0.965) / 0.035, 0, 1) ** 2.2 * 0.86) + h * 0.012 * np.clip((1 - q) / 0.05, 0, 1)
        z *= 1 + 0.05 * np.sin(a * 3 + 0.6) * np.exp(-(((q - 0.94) / 0.06) ** 2))
        V += [(PR * u * w, PR * v * w, t) for u, v, w, t in zip(x, y, wob if q > 0.9 else np.ones(na), z)]
        UV += [(0.5 + u / 2 * 0.992, 0.5 + v / 2 * 0.992) for u, v in zip(x, y)]
    F = [(0, 1 + i, 1 + (i + 1) % na) for i in range(na)]
    for j in range(len(rr) - 1):
        A = 1 + j * na
        F += [(A + i, A + na + i, A + na + (i + 1) % na, A + (i + 1) % na) for i in range(na)]
    A = 1 + (len(rr) - 1) * na
    k = len(V)
    V += [(v[0] * 0.975, v[1] * 0.975, 0) for v in V[A : A + na]]
    UV += UV[A : A + na]
    F += [(A + i, k + i, k + (i + 1) % na, A + (i + 1) % na) for i in range(na)]
    m = mat("pizza", rough=0.38, coat=0.12)
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(HERE + "pizza_fine.png")
    t.interpolation = "Cubic"
    L.new(t.outputs[0], b.inputs["Base Color"])
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "side"
    mc = N.new("ShaderNodeMix")
    mc.data_type = "RGBA"
    cn = N.new("ShaderNodeTexNoise")
    cn.inputs["Scale"].default_value = 48
    cr = N.new("ShaderNodeMix")
    cr.data_type = "RGBA"
    cr.inputs[6].default_value = lin(120, 60, 22)
    cr.inputs[7].default_value = lin(188, 128, 64)
    cm = N.new("ShaderNodeMapRange")
    cm.inputs[1].default_value = 0.35
    cm.inputs[2].default_value = 0.62
    L.new(cn.outputs[0], cm.inputs[0])
    L.new(cm.outputs[0], cr.inputs[0])
    L.new(at.outputs["Fac"], mc.inputs[0])
    gm = N.new("ShaderNodeVectorMath")
    gm.operation = "MULTIPLY"
    gm.inputs[1].default_value = PGAIN
    L.new(t.outputs[0], gm.inputs[0])
    L.new(gm.outputs[0], mc.inputs[6])
    L.new(cr.outputs[2], mc.inputs[7])
    L.new(mc.outputs[2], b.inputs["Base Color"])
    bw = N.new("ShaderNodeRGBToBW")
    L.new(t.outputs[0], bw.inputs[0])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Distance"].default_value = 0.0022
    bp.inputs["Strength"].default_value = 0.7
    L.new(bw.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs[0], b.inputs["Normal"])
    r = N.new("ShaderNodeMapRange")
    r.inputs[1].default_value = 0.2
    r.inputs[2].default_value = 0.85
    r.inputs[3].default_value = 0.5
    r.inputs[4].default_value = 0.27
    L.new(bw.outputs[0], r.inputs[0])
    L.new(r.outputs[0], b.inputs["Roughness"])
    b.inputs["Subsurface Weight"].default_value = 0.12
    b.inputs["Subsurface Radius"].default_value = (0.006, 0.003, 0.0015)
    b.inputs["Subsurface Scale"].default_value = 1
    o = ob("pizza", V, F, m, True)
    sa = o.data.attributes.new("side", "FLOAT", "POINT")
    rv = np.hypot(*np.array(V)[:, :2].T) / PR
    zz_ = np.array(V)[:, 2]
    sa.data.foreach_set("value", np.where(zz_ < 0.001, 1, np.clip((rv - 0.972) / 0.02, 0, 1)).astype(np.float32))
    l = o.data.uv_layers.new()
    li = np.empty(len(o.data.loops), np.int32)
    o.data.loops.foreach_get("vertex_index", li)
    l.data.foreach_set("uv", np.array(UV, np.float32)[li].ravel())
    return o


PZ = pizza()


def peel():
    e = bpy.data.objects.new("peel", None)
    col.objects.link(e)
    V = []
    n = 80
    R = 0.225
    out = []
    # round wooden blade with a short handle along +x, like the one in their kitchen
    for i in range(n + 1):
        a = math.radians(12) + (2 * math.pi - math.radians(24)) * i / n
        out.append((R * math.cos(a), R * math.sin(a)))
    out += [
        (0.245, -0.034),
        (0.275, -0.022),
        (0.33, -0.0165),
        (0.46, -0.0165),
        (0.5, -0.021),
        (0.515, -0.012),
        (0.515, 0.012),
        (0.5, 0.021),
        (0.46, 0.0165),
        (0.33, 0.0165),
        (0.275, 0.022),
        (0.245, 0.034),
    ]
    k = len(out)
    T = 0.009
    V = [(x, y, 0) for x, y in out] + [(x, y, -T) for x, y in out]
    F = [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [
        (i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)
    ]
    o = ob(
        "peelm",
        V,
        F,
        mat(
            "peelwood", (196, 142, 84), 0.52, coat=0.08, var=0.2, vscale=3, bump=0.0005, bscale=16, stretch=(2, 16, 16)
        ),
        parent=e,
    )
    b = o.modifiers.new("b", "BEVEL")
    b.width = 0.003
    b.segments = 2
    b.limit_method = "ANGLE"
    o.data.shade_smooth()
    o.modifiers.new("w", "WEIGHTED_NORMAL")
    # rounded grip
    pr = [
        (0.0, 0.0),
        (0.003, 0.002),
        (0.0062, 0.02),
        (0.0105, 0.045),
        (0.014, 0.07),
        (0.0154, 0.09),
        (0.015, 0.14),
        (0.0175, 0.19),
        (0.0135, 0.205),
        (0, 0.21),
    ]
    g = lathe("grip", pr, o.data.materials[0], 32, parent=e)
    g.rotation_euler = (0, math.radians(90), 0)
    g.location = (0.305, 0, -0.0045)
    return e


PEEL = peel()


# ------------------------------------------------------------------ world
def world():
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    N = nt.nodes
    bg = N["Background"]
    e = N.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(DL + "san_giuseppe_bridge_2k.hdr")
    tc = N.new("ShaderNodeTexCoord")
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Rotation"].default_value = (0, 0, math.radians(40))
    nt.links.new(tc.outputs["Generated"], mp.inputs[0])
    nt.links.new(mp.outputs[0], e.inputs[0])
    hs = N.new("ShaderNodeHueSaturation")
    hs.inputs["Saturation"].default_value = 0.2
    nt.links.new(e.outputs[0], hs.inputs["Color"])
    nt.links.new(hs.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = 0.46
    lp = N.new("ShaderNodeLightPath")
    sx = N.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Generated"], sx.inputs[0])
    rp = N.new("ShaderNodeValToRGB")
    rp.color_ramp.elements[0].position = 0.15
    rp.color_ramp.elements[0].color = lin(132, 104, 100)
    rp.color_ramp.elements[1].position = 0.8
    rp.color_ramp.elements[1].color = lin(30, 32, 48)
    el = rp.color_ramp.elements.new(0.42)
    el.color = lin(74, 70, 90)
    nt.links.new(sx.outputs[2], rp.inputs[0])
    b2 = N.new("ShaderNodeBackground")
    nt.links.new(rp.outputs[0], b2.inputs[0])
    mx = N.new("ShaderNodeMixShader")
    nt.links.new(lp.outputs["Is Camera Ray"], mx.inputs[0])
    nt.links.new(bg.outputs[0], mx.inputs[1])
    nt.links.new(b2.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], N["World Output"].inputs[0])


world()
# ------------------------------------------------------------------ animation
mode = sys.argv[1]
WIDE = mode == "wide"
T4 = [0, 1.3, 2.55, 3.3, 4.1, 4.75, 5.35, 5.9]
if WIDE:
    CK = dict(
        y=[-6.7, -5.0, -0.45, 1.2, 2.05, 2.62, 3.22, TY],
        z=[1.52, 1.52, 1.56, 1.6, 1.68, 1.82, 1.96, 2.0],
        f=[27, 27, 27, 29, 30.5, 32, 33, 33],
        sx=[0, 0, 0, 0, 0.02, 0.12, 0.215, 0.235],
        sy=[0.08, 0.075, 0.03, 0, 0, 0, 0, 0],
        fs=[6.6, 5.1, 4.9, 3.7, 2.2, 1.35, 1.02, 1.03],
        v=[-0.32, -0.32, -0.32, -0.32, -0.33, -0.17, -0.015, 0],
        h=20.25,
    )
else:
    CK = dict(
        y=[-6.9, -5.5, -0.5, 1.1, 1.95, 2.5, 3.18, TY],
        z=[1.5, 1.5, 1.55, 1.6, 1.72, 1.9, 2.07, 2.12],
        f=[27, 27, 28.5, 33, 35, 36, 36, 36],
        sx=[0, 0, 0, 0, 0, 0.02, 0.04, 0.045],
        sy=[0.105, 0.095, 0.035, 0, 0, 0.05, 0.13, 0.15],
        fs=[6.9, 5.5, 4.9, 3.7, 2.3, 1.45, 1.14, 1.15],
        v=[-0.3, -0.3, -0.3, -0.3, -0.29, -0.225, -0.158, -0.15],
        h=36,
    )


def cam_state(t):
    g = lambda k: spline(T4, CK[k], t)
    y = min(g("y"), TY) if t < 5.9 else TY
    z, f, sy, v = g("z"), g("f"), g("sy"), g("v")
    al = math.atan2(z - CZ - 0.01, max(TY - y, 0))
    p = -al - math.atan((v * CK["h"] + sy * 36) / f)
    p *= ease(2.1, 3.6, t)
    q = pizza_state(t)
    P = max(math.degrees(p), -90) * math.pi / 180
    d = (q[1] - y) * math.cos(P) + (q[2] - z) * math.sin(P)
    k = ease(2.8, 3.4, t)
    return dict(
        y=y,
        z=z,
        pitch=max(math.degrees(p), -90) if t < 5.9 else -90,
        lens=f,
        sx=g("sx"),
        sy=sy,
        focus=g("fs") * (1 - k) + d * k,
    )


cd = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cd)
col.objects.link(cam)
sc.camera = cam
cd.sensor_fit = "AUTO"
cd.sensor_width = 36
cd.dof.use_dof = True
cd.dof.aperture_fstop = 4.0
cd.dof.aperture_blades = 8
cd.clip_start = 0.05
if not WIDE:
    cd.sensor_fit = "VERTICAL"
    cd.sensor_height = 36


def animate():
    for f in range(0, END + 3):
        t = (f - 1) / FPS
        c = cam_state(t)
        cam.location = (c.get("x", 0), c["y"], c["z"])
        cam.rotation_euler = (math.radians(90 + c["pitch"]), 0, math.radians(c.get("yaw", 0)))
        cd.lens = c["lens"]
        cd.shift_x = -c["sx"]
        cd.shift_y = c["sy"]
        cd.dof.focus_distance = c["focus"]
        cam.keyframe_insert("location", frame=f)
        cam.keyframe_insert("rotation_euler", frame=f)
        for q in ("lens", "shift_x", "shift_y"):
            cd.keyframe_insert(q, frame=f)
        cd.dof.keyframe_insert("focus_distance", frame=f)
        cd.dof.aperture_fstop = c.get("fstop", 4.0)
        cd.dof.keyframe_insert("aperture_fstop", frame=f)
        for h, s in doors:
            a = ease(1.25, 2.75, t) * math.radians(97) - math.radians(2.2) * math.sin(
                min(max((t - 2.7) / 0.5, 0), 1) * math.pi
            )
            h.rotation_euler = (0, 0, -s * a)
            h.keyframe_insert("rotation_euler", frame=f)
        x, y, z, ha, ti = peel_state(t)
        R = Matrix.Rotation(ha, 4, "Z") @ Matrix.Rotation(-ti, 4, "Y")
        PEEL.location = (x, y, z)
        PEEL.rotation_euler = R.to_euler("XYZ", PEEL.rotation_euler)
        PEEL.keyframe_insert("location", frame=f)
        PEEL.keyframe_insert("rotation_euler", frame=f)
        # the pizza rides the peel, turning with it, and lands exactly as it sits on the website
        x, y, z, ha, ti = pizza_state(t)
        R = Matrix.Rotation(ha, 4, "Z") @ Matrix.Rotation(-ti, 4, "Y") @ Matrix.Rotation(-math.pi / 2, 4, "Z")
        PZ.location = (x, y, z)
        PZ.rotation_euler = R.to_euler("XYZ", PZ.rotation_euler)
        PZ.keyframe_insert("location", frame=f)
        PZ.keyframe_insert("rotation_euler", frame=f)


FLY = "--fly" in sys.argv
if FLY:
    exec(open(HERE + "fly.py").read())
animate()
if os.path.exists(HERE + "chef.py") and "--nochef" not in sys.argv:
    exec(open(HERE + "chef.py").read())
# ------------------------------------------------------------------ render
for m in bpy.data.materials:
    m.cycles.emission_sampling = "NONE"
print(
    "TRIS",
    sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH"),
    "OBJ",
    len(bpy.data.objects),
    "LIGHTS",
    len(bpy.data.lights),
)
r = sc.render
sc.render.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"
scale = float(sys.argv[3])
cy.samples = int(sys.argv[4])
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
cy.sample_clamp_direct = 0
cy.caustics_reflective = False
cy.caustics_refractive = False
cy.blur_glossy = 0.6
cy.use_light_tree = True
r.resolution_x, r.resolution_y = [round(q * scale / 2) * 2 for q in ((1920, 1080) if WIDE else (1080, 1920))]
r.resolution_percentage = 100
r.use_motion_blur = True
r.motion_blur_shutter = 0.28
r.fps = FPS
r.use_persistent_data = True
sc.frame_start, sc.frame_end = 1, END
sc.view_settings.view_transform = "Khronos PBR Neutral"
sc.view_settings.look = "None"
sc.view_settings.exposure = 0
r.image_settings.file_format = "PNG"
for a in sys.argv:
    if a == "--nomb":
        r.use_motion_blur = False
    if a == "--fast":
        cy.use_fast_gi = True
        cy.ao_bounces_render = 2
        sc.world.light_settings.distance = 2.5
    if a == "--nodof":
        cd.dof.use_dof = False
    if a == "--notree":
        cy.use_light_tree = False
    if a == "--b2":
        cy.diffuse_bounces = 2
        cy.glossy_bounces = 2
        cy.max_bounces = 4
    if a == "--nobump":
        for m in bpy.data.materials:
            if m.node_tree:
                for n in m.node_tree.nodes:
                    if n.type == "BUMP":
                        [m.node_tree.links.remove(k) for o in n.outputs for k in list(o.links)]
    if a == "--nodn":
        cy.use_denoising = False
    if a.startswith("--pre="):
        cy.denoising_prefilter = a[6:]
    if a.startswith("--crop="):
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = map(float, a[7:].split(","))
frames = []
for q in sys.argv[5].split(","):
    if "-" in q:
        a, b = map(int, q.split("-"))
        frames += range(a, b + 1)
    else:
        frames.append(int(q))
from bpy_extras.object_utils import world_to_camera_view as wcv

if "--track" in sys.argv:
    import json

    T = []
    for f in range(1, 142 if FLY else END + 1):
        sf = scene_frame(f) if FLY else f
        sc.frame_set(int(sf), subframe=sf - int(sf))
        bpy.context.view_layer.update()
        q = []
        for p in (
            PZ.location,
            PZ.location + Vector((PR, 0, 0)),
            Vector((0, OY, 1.1)),
            Vector((0.74, OY, 1.22)),
            Vector((0, OY, 1.22)),
            Vector((0, TY, CZ)),
            Vector((PR, TY, CZ)),
        ):
            v = wcv(sc, cam, p)
            q.append([round(v.x, 5), round(1 - v.y, 5), round(v.z, 4)])
        T.append(q + [sf] if FLY else q)
    if FLY:
        C = []
        for f in range(1, 142):
            sf = scene_frame(f)
            sc.frame_set(int(sf), subframe=sf - int(sf))
            C.append([*cam.matrix_world.translation, *cam.rotation_euler, cd.lens])
        json.dump(C, open("/tmp/claude-0/s/081203327826/scratchpad/film/cam_%s.json" % mode, "w"))
    json.dump(T, open(HERE + ("trackf_%s.json" if FLY else "track_%s.json") % mode, "w"))
    sys.exit()
import json
import time

ONLY = (
    "--pizza" in sys.argv
)  # draw only a window round the pizza (and the pan, once it is back in view); paste.py lays it over the frame


def window(f, sf):
    pts = []
    for d in (0, r.motion_blur_shutter if r.use_motion_blur else 0):
        sc.frame_set(int(sf + d), subframe=(sf + d) % 1)
        bpy.context.view_layer.update()
        for o, reach, on in ((PZ, 1.16, True), (PAN, 1.20, f >= 88)):
            for k in range(48):
                for z in (-0.012, 0.035):
                    a = k * math.pi / 24
                    p = o.matrix_world @ Vector((PR * reach * math.cos(a), PR * reach * math.sin(a), z))
                    v = wcv(sc, cam, p)
                    if on and v.z > 0.05:
                        pts.append((v.x, 1 - v.y))
    x, y = np.array(pts).T
    W, H = (1920, 1080) if WIDE else (1080, 1920)
    pad = 26 / W, 26 / H
    x0, x1, y0, y1 = x.min() - pad[0], x.max() + pad[0], y.min() - pad[1], y.max() + pad[1]
    # whole pixels at every size: multiples of 12
    lo = lambda v, n: max(0, int(v * n) // 12 * 12)
    hi = lambda v, n: min(n, -(-int(v * n) // 12) * 12)
    return lo(x0, W), hi(x1, W), lo(y0, H), hi(y1, H), W, H


for f in frames:
    p = f"{sys.argv[2]}/{mode}_{f:04d}.png"
    if os.path.exists(p) and "--force" not in sys.argv:
        continue
    sf = scene_frame(f) if FLY else f  # with --fly the numbers on the command line are film frames
    cy.samples = int(sys.argv[4]) * (2 if sf >= 126 else 1)
    t0 = time.time()
    if ONLY:
        x0, x1, y0, y1, W, H = window(f, sf)
        r.use_border = r.use_crop_to_border = True
        r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / W, x1 / W, 1 - y1 / H, 1 - y0 / H
        json.dump([x0, x1, y0, y1], open(p[:-3] + "json", "w"))
    sc.frame_set(int(sf), subframe=sf - int(sf))
    r.filepath = p
    bpy.ops.render.render(write_still=True)
    print("FRAME", f, round(time.time() - t0, 1), "s", flush=True)
