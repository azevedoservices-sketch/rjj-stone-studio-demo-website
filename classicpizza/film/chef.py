# Runs inside scene.py: brings in the simulated chef and finishes his uniform.
CH = HERE + "cache/"
with bpy.data.libraries.load(CH + "chef_meshes.blend") as (a, b):
    b.objects = list(a.objects)
C = {o.name.split(".")[0]: o for o in b.objects}
apr = mat("apron", (207, 205, 200), 0.82, bump=0.0003, bscale=900)
trs = mat("trousers", (7, 7, 8), 1)
trs.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0
plain = mat("chefplain", (203, 201, 196), 0.84, bump=0.0003, bscale=1100)


def jacketmat():
    m = mat("chefwhite", (203, 201, 196), 0.84)
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "rest"
    sx = N.new("ShaderNodeSeparateXYZ")
    L.new(at.outputs["Vector"], sx.inputs[0])
    X, Y, Z = sx.outputs

    def op(k, a, b_=None, c=None):
        n = N.new("ShaderNodeMath")
        n.operation = k
        for i, v in enumerate((a, b_, c)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]

    def sm(v, a, b_):
        n = N.new("ShaderNodeMapRange")
        n.interpolation_type = "SMOOTHSTEP"
        n.inputs[1].default_value = a
        n.inputs[2].default_value = b_
        L.new(v, n.inputs[0])
        return n.outputs[0]

    ax = op("ABSOLUTE", X)
    front = sm(Y, 0.0, -0.02)
    dpl = op("SUBTRACT", X, 0.066)
    over = op("MULTIPLY", sm(dpl, 0.0009, -0.0009), front)  # the front panel laps over
    ln = lambda d, w: sm(op("ABSOLUTE", d), w, w * 0.25)
    st = op("MULTIPLY", ln(op("ADD", dpl, 0.0075), 0.0011), front)  # stitching beside the edge
    ah = op(
        "MULTIPLY",
        ln(
            op(
                "ADD",
                op(
                    "ADD",
                    op("MULTIPLY", op("SUBTRACT", ax, 0.194), 0.658),
                    op("MULTIPLY", op("SUBTRACT", Z, 1.42), -0.753),
                ),
                -0.012,
            ),
            0.0016,
        ),
        sm(ax, 0.15, 0.172),
    )  # armhole seam
    cs = ln(
        op(
            "SUBTRACT",
            op(
                "SQRT",
                op(
                    "ADD",
                    op("POWER", op("DIVIDE", X, 0.082), 2),
                    op("POWER", op("DIVIDE", op("ADD", Y, 0.022), 0.076), 2),
                ),
            ),
            1,
        ),
        0.016,
    )
    cs = op("MULTIPLY", cs, sm(Z, 1.45, 1.47))  # where the collar meets the body
    hem = ln(op("SUBTRACT", Z, 0.985), 0.0012)
    seam = op("MAXIMUM", op("MAXIMUM", ah, cs), op("MAXIMUM", op("MULTIPLY", st, 0.6), hem))
    edge = op("MULTIPLY", ln(op("ADD", dpl, -0.001), 0.0016), front)
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 11
    nz.inputs["Detail"].default_value = 3
    nz.inputs["Roughness"].default_value = 0.45
    nz.inputs["Distortion"].default_value = 1.4
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1, 1, 0.62)
    L.new(at.outputs["Vector"], mp.inputs[0])
    L.new(mp.outputs[0], nz.inputs[0])
    h = op(
        "ADD",
        op("MULTIPLY", over, 0.0016),
        op("ADD", op("MULTIPLY", seam, -0.0011), op("MULTIPLY", nz.outputs[0], 0.0085)),
    )
    bp = N.new("ShaderNodeBump")
    bp.inputs["Distance"].default_value = 1
    bp.inputs["Strength"].default_value = 1
    L.new(h, bp.inputs["Height"])
    L.new(bp.outputs[0], b.inputs["Normal"])
    dk = op("SUBTRACT", 1, op("MAXIMUM", op("MULTIPLY", seam, 0.32), op("MULTIPLY", edge, 0.3)))
    sc_ = N.new("ShaderNodeVectorMath")
    sc_.operation = "SCALE"
    sc_.inputs[0].default_value = lin(203, 201, 196)[:3]
    L.new(dk, sc_.inputs["Scale"])
    L.new(sc_.outputs[0], b.inputs["Base Color"])
    b.inputs["Sheen Weight"].default_value = 0.12
    return m


cloth = jacketmat()


def skinmat():
    m = mat("skin", (205, 148, 118), 0.45, sss=0.12)
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    b.inputs["Subsurface Radius"].default_value = (0.010, 0.0035, 0.0018)
    t = N.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(HERE + "skin.png")
    t.interpolation = "Cubic"
    at = N.new("ShaderNodeVertexColor")
    at.layer_name = "Col"
    mu = N.new("ShaderNodeVectorMath")
    mu.operation = "MULTIPLY"
    L.new(t.outputs[0], mu.inputs[0])
    L.new(at.outputs[0], mu.inputs[1])
    L.new(mu.outputs[0], b.inputs["Base Color"])
    bw = N.new("ShaderNodeRGBToBW")
    L.new(t.outputs[0], bw.inputs[0])
    bp = N.new("ShaderNodeBump")
    bp.inputs["Distance"].default_value = 0.0012
    bp.inputs["Strength"].default_value = 0.6
    L.new(bw.outputs[0], bp.inputs["Height"])
    L.new(bp.outputs[0], b.inputs["Normal"])
    return m


def cache(o, n, sub=1):
    for m_ in list(o.modifiers):
        o.modifiers.remove(m_)
    q = o.modifiers.new("c", "MESH_CACHE")
    q.cache_format = "PC2"
    q.filepath = CH + n + ".pc2"
    q.interpolation = "LINEAR"
    q.frame_start = 0
    q.play_mode = "SCENE"
    q.forward_axis = "POS_Y"
    q.up_axis = "POS_Z"
    if sub:
        s = o.modifiers.new("s", "SUBSURF")
        s.levels = s.render_levels = sub


for n in ("jacket", "trousers", "apron", "skin", "eyes"):
    o = C[n]
    col.objects.link(o)
    o.data.materials.clear()
rest = {n: np.load(CH + n + "_rest.npz")["co"] for n in ("jacket", "apron", "skin", "eyes")}
# skin, with cropped hair, brows and stubble painted by position on the resting body
sk = C["skin"]
c = rest["skin"]
base = np.array([0.76, 0.79, 0.83])
hair = np.array([0.16, 0.13, 0.12])
K = np.tile(base, (len(c), 1))
x, y, z = c.T
st = lambda a, b_, v: np.clip((v - a) / (b_ - a), 0, 1)
top_ = z.max()
head = (np.abs(x) < 0.13) & (z > top_ - 0.32)
hz = top_ - z
scalp = np.where(
    head, np.maximum(st(0.075, 0.045, hz) * st(-0.115, -0.085, y + 0 * x), st(0.0, 0.02, y) * st(0.205, 0.165, hz)), 0
)
K = K * (1 - scalp[:, None] * 0.94) + hair * scalp[:, None] * 0.94
face = np.where(head & (y < -0.02), st(0.155, 0.18, hz) * st(0.26, 0.23, hz), 0) * 0.34
K = K * (1 - face[:, None]) + hair * face[:, None]
red = np.where(head & (y < -0.05), np.exp(-(((hz - 0.135) / 0.03) ** 2)), 0) * 0.3
K = K * (1 - red[:, None]) + np.array([0.95, 0.72, 0.68]) * red[:, None]
ca = sk.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
ca.data.foreach_set("color", np.c_[K, np.ones(len(K))].astype(np.float32).ravel())
sk.data.materials.append(skinmat())
cache(sk, "skin", 0)
wr_ = np.array([0.5002, -0.2108, 1.0957])
el_ = np.array([0.3645, -0.0172, 1.2253])
ax_ = (el_ - wr_) / np.linalg.norm(el_ - wr_)
al_ = (np.c_[np.abs(x), y, z] - wr_) @ ax_
seen_ = ((z > 1.455) & (np.abs(x) < 0.2)) | ((np.abs(x) > 0.3) & (al_ < 0.06))
vg = sk.vertex_groups.new(name="seen")
vg.add([int(i) for i in np.nonzero(seen_)[0]], 1, "REPLACE")
k_ = sk.modifiers.new("m", "MASK")
k_.vertex_group = "seen"
s_ = sk.modifiers.new("s", "SUBSURF")
s_.levels = s_.render_levels = 1
ey = C["eyes"]
er = rest["eyes"]
gz = np.zeros((len(er), 3), np.float32)
for sd in (-1, 1):
    k = np.sign(er[:, 0]) == sd
    ce = (er[k].min(0) + er[k].max(0)) / 2
    gz[k] = er[k] - ce
ga_ = ey.data.attributes.new("gaze", "FLOAT_VECTOR", "POINT")
ga_.data.foreach_set("vector", gz.ravel())


def eyemat():
    m = mat("eye", (222, 212, 202), 0.1, coat=0.8)
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "gaze"
    no = N.new("ShaderNodeVectorMath")
    no.operation = "NORMALIZE"
    L.new(at.outputs["Vector"], no.inputs[0])
    dt = N.new("ShaderNodeVectorMath")
    dt.operation = "DOT_PRODUCT"
    a = math.radians(GAZE)
    dt.inputs[1].default_value = Vector((-0.2, -math.cos(a), -math.sin(a))).normalized()
    L.new(no.outputs[0], dt.inputs[0])
    ac = N.new("ShaderNodeMath")
    ac.operation = "ARCCOSINE"
    L.new(dt.outputs["Value"], ac.inputs[0])
    mr = N.new("ShaderNodeMapRange")
    mr.inputs[1].default_value = 0
    mr.inputs[2].default_value = math.radians(60)
    L.new(ac.outputs[0], mr.inputs[0])
    cr = N.new("ShaderNodeValToRGB")
    e = cr.color_ramp.elements
    e[0].position = 0
    e[0].color = (0.004, 0.004, 0.004, 1)
    e[1].position = 1
    e[1].color = lin(214, 200, 190)
    for p, c in (
        (0.155, (6, 5, 5)),
        (0.185, (70, 42, 24)),
        (0.36, (88, 54, 30)),
        (0.41, (34, 22, 16)),
        (0.46, (216, 204, 196)),
    ):
        q = e.new(p)
        q.color = lin(*c)
    L.new(mr.outputs[0], cr.inputs[0])
    L.new(cr.outputs[0], b.inputs["Base Color"])
    return m


GAZE = 32
ey.data.materials.append(eyemat())
cache(ey, "eyes")
C["trousers"].data.materials.append(trs)
vg = C["trousers"].vertex_groups.new(name="low")
vg.add([int(i) for i in np.nonzero(np.load(CH + "trousers_rest.npz")["co"][:, 2] < 0.6)[0]], 1, "REPLACE")
cache(C["trousers"], "trousers", 0)
k_ = C["trousers"].modifiers.new("m", "MASK")
k_.vertex_group = "low"
jk = C["jacket"]
ra_ = jk.data.attributes.new("rest", "FLOAT_VECTOR", "POINT")
ra_.data.foreach_set("vector", rest["jacket"].astype(np.float32).ravel())
jk.data.materials.append(cloth)
cache(jk, "jacket", 0)
g_ = jk.vertex_groups.new(name="vis")
g_.add(
    [int(i) for i in np.nonzero((rest["jacket"][:, 2] > 1.045) | (np.abs(rest["jacket"][:, 0]) > 0.24))[0]],
    1,
    "REPLACE",
)
k_ = jk.modifiers.new("m", "MASK")
k_.vertex_group = "vis"
s = jk.modifiers.new("s", "SUBSURF")
s.levels = s.render_levels = 1
s = jk.modifiers.new("so", "SOLIDIFY")
s.thickness = 0.0026
s.offset = -1
# the apron follows the same folds, one layer further out
import bmesh


def layer(name, keep, off, thick, m):
    o = jk.copy()
    o.data = jk.data.copy()
    o.name = name
    col.objects.link(o)
    o.data.materials.clear()
    o.data.materials.append(m)
    g = o.vertex_groups.new(name="k")
    idx = [int(i) for i in np.nonzero(keep(rest["jacket"]))[0]]
    g.add(idx, 1, "REPLACE")
    o.modifiers.clear()
    cache(o, "jacket", 0)
    k = o.modifiers.new("m", "MASK")
    k.vertex_group = "k"
    d = o.modifiers.new("d", "DISPLACE")
    d.strength = off
    d.mid_level = 0
    w = o.modifiers.new("cs", "CORRECTIVE_SMOOTH") if 0 else None
    su = o.modifiers.new("s", "SUBSURF")
    su.levels = su.render_levels = 1
    q = o.modifiers.new("so", "SOLIDIFY")
    q.thickness = thick
    q.offset = 1
    return o


ap = C["apron"]
ap.data.materials.append(apr)


def layer_of(src, cn, name, keep, off, thick, m):
    o = src.copy()
    o.data = src.data.copy()
    o.name = name
    col.objects.link(o)
    o.data.materials.clear()
    o.data.materials.append(m)
    g = o.vertex_groups.new(name="k")
    g.add([int(i) for i in np.nonzero(keep(rest[cn]))[0]], 1, "REPLACE")
    o.modifiers.clear()
    cache(o, cn, 0)
    k = o.modifiers.new("m", "MASK")
    k.vertex_group = "k"
    d = o.modifiers.new("d", "DISPLACE")
    d.strength = off
    d.mid_level = 0
    su = o.modifiers.new("s", "SUBSURF")
    su.levels = su.render_levels = 1
    q = o.modifiers.new("so", "SOLIDIFY")
    q.thickness = thick
    q.offset = 1
    return o


# collar and cuffs: clean tailored bands rebuilt each frame from the garment's own open edges
import struct

rz = rest["jacket"]
jd = np.fromfile(CH + "jacket.pc2", dtype="<f4", offset=32).reshape(-1, len(rz), 3)


def loops(me):
    from collections import Counter, defaultdict

    c = Counter(tuple(sorted(k)) for p in me.polygons for k in p.edge_keys)
    adj = defaultdict(list)
    for (a, b_), n in c.items():
        if n == 1:
            adj[a].append(b_)
            adj[b_].append(a)
    seen = set()
    out = []
    for s0 in adj:
        if s0 in seen:
            continue
        l = [s0]
        seen.add(s0)
        while True:
            nx = [q for q in adj[l[-1]] if q not in seen]
            if not nx:
                break
            l.append(nx[0])
            seen.add(nx[0])
        out.append(l)
    return [l for l in out if len(l) > 8]


LP = loops(jk.data)


def band(name, l, up, rows, harm=2, n=72, rz=rz, jd=jd, m=None):
    F_ = len(jd)
    th = np.linspace(0, 2 * np.pi, len(l), endpoint=False)
    d = np.linalg.norm(np.diff(rz[l + l[:1]], axis=0), axis=1)
    th = np.r_[0, np.cumsum(d)[:-1]] / d.sum() * 2 * np.pi
    B = lambda q: np.stack([np.ones_like(q)] + [g(k * q) for k in range(1, harm + 1) for g in (np.cos, np.sin)], 1)
    P_ = np.linalg.pinv(B(th))
    Q = B(np.linspace(0, 2 * np.pi, n, endpoint=False))
    pts = []
    for f in range(F_):
        c_ = Q @ (P_ @ jd[f][l])
        cen = c_.mean(0)
        u_, s_, vt = np.linalg.svd(c_ - cen)
        ax = vt[2]
        ax = ax if np.dot(ax, up(f) - cen) > 0 else -ax
        rd = c_ - cen
        rd -= np.outer(rd @ ax, ax)
        rd /= np.linalg.norm(rd, axis=1, keepdims=True)
        pts.append(np.concatenate([c_ + ax * h + rd * o_ for h, o_ in rows]))
    pts = np.array(pts, np.float32)
    k = len(rows)
    fc = [
        (j_ * n + i_, j_ * n + (i_ + 1) % n, (j_ + 1) * n + (i_ + 1) % n, (j_ + 1) * n + i_)
        for j_ in range(k - 1)
        for i_ in range(n)
    ]
    with open(CH + name + ".pc2", "wb") as fh:
        fh.write(struct.pack("<12siiffi", b"POINTCACHE2\0", 1, pts.shape[1], 0.0, 1.0, F_))
        fh.write(pts.astype("<f4").tobytes())
    o = ob(name, pts[0], fc, m or plain, True)
    cache(o, name, 1)
    return o


for l in LP:
    m_ = rz[l].mean(0)
    if abs(m_[0]) > 0.3:
        side = np.sign(m_[0])
        eb = int(np.argmin(((rz - np.array([side * 0.3645, -0.017, 1.225])) ** 2).sum(1)))
        band(
            "cuffR" if side < 0 else "cuffL",
            l,
            lambda f, eb=eb: jd[f][eb],
            [
                (0.006, -0.0035),
                (-0.002, -0.0015),
                (-0.0035, 0.0012),
                (-0.002, 0.0034),
                (0.02, 0.0042),
                (0.046, 0.0044),
                (0.0485, 0.003),
                (0.044, 0.0002),
            ],
        )
# a flat waistband, rebuilt from the apron's own top edge
ra = rest["apron"]
ad = np.fromfile(CH + "apron.pc2", dtype="<f4", offset=32).reshape(-1, len(ra), 3).copy()
ng = int(np.argmax(rz[:, 2]))


def hug():
    # draws the apron's top edge in until it rests on the jacket, easing out down the skirt
    def gf(a, sg, axis=-1, mode="nearest"):
        n = int(4 * sg + 1)
        k = np.exp(-0.5 * (np.arange(-n, n + 1) / sg) ** 2)
        k /= k.sum()
        a = np.moveaxis(np.asarray(a, float), axis, -1)
        q = np.pad(a, [(0, 0)] * (a.ndim - 1) + [(n, n)], mode="wrap" if mode == "wrap" else "edge")
        return np.moveaxis(np.apply_along_axis(lambda v: np.convolve(v, k, "valid"), -1, q), -1, axis)

    mx = lambda a, n, mode=None: np.max([np.roll(a, j) for j in range(-(n // 2), n // 2 + 1)], 0)
    top = next(l for l in loops(ap.data) if ra[l].mean(0)[2] > 1.0)
    body = (np.abs(rz[:, 0]) < 0.24) & (rz[:, 2] > 0.93) & (rz[:, 2] < 1.25)
    nb = 72
    P = []
    K = []
    for f in range(len(ad)):
        c = ad[f][top]
        cen = c.mean(0)
        u_, s_, vt = np.linalg.svd(c - cen)
        ax = vt[2] * np.sign(vt[2][2])
        e1 = np.cross([0, 1.0, 0], ax)
        e1 /= np.linalg.norm(e1)
        e2 = np.cross(ax, e1)
        K.append((cen, ax, e1, e2))

        def pol(q):
            d = q - cen
            return np.arctan2(d @ e2, d @ e1), np.hypot(d @ e1, d @ e2), d @ ax

        t, rr, h = pol(jd[f][body])
        k = np.abs(h) < 0.022
        bi = ((t[k] + np.pi) / (2 * np.pi) * nb).astype(int) % nb
        J = np.full(nb, np.nan)
        for b_ in range(nb):
            w = rr[k][bi == b_]
            if len(w):
                J[b_] = w.max()
        ok = ~np.isnan(J)
        ii = np.arange(nb)
        J = np.interp(ii, ii[ok], J[ok], period=nb)
        ta, ra2, _ = pol(c)
        o = np.argsort(ta)
        A = np.interp((ii + 0.5) / nb * 2 * np.pi - np.pi, ta[o], ra2[o], period=2 * np.pi)
        P.append(np.clip(A - gf(mx(J, 3, mode="wrap"), 1.5, mode="wrap") - 0.005, 0, 0.07))
    P = gf(gf(np.array(P), 1.6, axis=1, mode="wrap"), 2, axis=0)
    print("waist gap closed mm max %.0f mean %.0f" % (P.max() * 1e3, P.mean() * 1e3), flush=True)
    for f, (cen, ax, e1, e2) in enumerate(K):
        d = ad[f] - cen
        x, y, h = d @ e1, d @ e2, d @ ax
        t = np.arctan2(y, x)
        p = np.interp(t, (np.arange(nb) + 0.5) / nb * 2 * np.pi - np.pi, P[f], period=2 * np.pi)
        w = np.clip(1 + h / 0.17, 0, 1)
        w = w * w * (3 - 2 * w)
        rr = np.hypot(x, y) + 1e-6
        ad[f] -= (((x / rr)[:, None] * e1 + (y / rr)[:, None] * e2) * (p * w)[:, None]).astype(np.float32)
    raw = open(CH + "apron.pc2", "rb").read(32)
    open(CH + "apronf.pc2", "wb").write(raw + ad.astype("<f4").tobytes())


hug()
cache(ap, "apronf")
q_ = ap.modifiers.new("so", "SOLIDIFY")
q_.thickness = 0.0025
q_.offset = 1
for l in loops(ap.data):
    if ra[l].mean(0)[2] > 1.0:
        band(
            "waist",
            l,
            lambda f: jd[f][ng],
            [
                (-0.004, -0.009),
                (0.002, -0.003),
                (0.005, 0.002),
                (0.004, 0.0052),
                (-0.015, 0.0062),
                (-0.038, 0.0078),
                (-0.041, 0.0068),
                (-0.036, 0.002),
            ],
            5,
            144,
            ra,
            ad,
            apr,
        )


def button(p):
    i = int(np.argmin(((rz - np.array(p)) ** 2).sum(1)))
    near = np.argsort(((rz - rz[i]) ** 2).sum(1))[:9]
    o = lathe("btn", [(0, 0.0046), (0.005, 0.0042), (0.0072, 0.0026), (0.0076, 0)], M["black"], 20)
    o.rotation_mode = "QUATERNION"
    last = None
    for f in range(0, END + 3):
        q = jd[f][near]
        cen = q.mean(0)
        u, s_, vt = np.linalg.svd(q - cen)
        n = vt[2]
        bc = jd[f][np.abs(rz[:, 0]) < 0.2].mean(0)
        n = n if np.dot(n, cen - bc) > 0 else -n
        o.location = Vector(cen) + Vector(n) * 0.002
        rq = Vector(n).to_track_quat("Z", "Y")
        if last and rq.dot(last) < 0:
            rq.negate()
        last = rq.copy()
        o.rotation_quaternion = rq
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_quaternion", frame=f)


fy = lambda z_: rz[(np.abs(rz[:, 0]) < 0.06) & (np.abs(rz[:, 2] - z_) < 0.02)][:, 1].min()
for z_ in (1.43, 1.36, 1.29, 1.22, 1.15):
    for x_ in (-0.048, 0.048):
        button((x_, fy(z_), z_))


# toque
def toque():
    HM = np.load(CH + "head.npy")
    sc_ = rest["skin"]
    hd = sc_[(np.abs(sc_[:, 0]) < 0.1) & (sc_[:, 2] > top_ - 0.06)]
    cx, cy = 0, float((hd[:, 1].min() + hd[:, 1].max()) / 2) + 0.004
    zb = top_ - 0.072
    n = 240
    V = []
    F = []
    ring = [
        (0.0, 1.0, 0),
        (0.004, 1.02, 0),
        (0.062, 1.03, 0),
        (0.066, 1.0, 0),
        (0.072, 1.02, 0.3),
        (0.1, 1.12, 0.8),
        (0.135, 1.24, 1),
        (0.165, 1.27, 1),
        (0.19, 1.18, 0.9),
        (0.205, 0.96, 0.7),
        (0.21, 0.6, 0.5),
        (0.206, 0.25, 0.2),
        (0.204, 0.02, 0),
    ]
    rx, ry = 0.086, 0.109
    for h, q, p in ring:
        for i in range(n):
            a = 2 * math.pi * i / n
            w = 1 + 0.030 * p * math.sin(a * 30) + 0.05 * p * math.sin(a * 3 + 1) + 0.03 * p * math.sin(a * 5 + 2)
            V.append(
                (
                    cx + rx * q * w * math.cos(a) + 0.012 * p * h / 0.2,
                    cy + ry * q * w * math.sin(a) + 0.02 * p * h / 0.2,
                    zb + h * (1 + 0.06 * p * math.sin(a * 2 + 0.5)),
                )
            )
    for j in range(len(ring) - 1):
        F += [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for i in range(n)]
    o = ob("toque", V, F, plain, True)
    s = o.modifiers.new("s", "SUBSURF")
    s.levels = s.render_levels = 1
    o.rotation_mode = "QUATERNION"
    last = None
    for f in range(0, END + 3):
        mw = Matrix(HM[f].tolist())
        l_, rq, _ = mw.decompose()
        if last and rq.dot(last) < 0:
            rq.negate()
        last = rq.copy()
        o.location = l_
        o.rotation_quaternion = rq
        o.keyframe_insert("location", frame=f)
        o.keyframe_insert("rotation_quaternion", frame=f)


toque()
C["trousers"].hide_render = True  # always behind the counter; only ever caught by the overhead shot
