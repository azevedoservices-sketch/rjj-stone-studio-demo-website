# Runs inside scene.py with --fly: one unbroken flight from the street to the oven mouth, then out with the pizza.
# It leaves the first camera path at scene time T0 and rejoins it exactly at T1, so frames outside that span can be reused.
T0, T1 = 1.5, 5.93
cam_old = cam_state


def seg(P, t):
    # piecewise linear film frame -> scene frame, corners rounded so speed changes are felt, never seen
    x = [p[0] for p in P]
    y = [p[1] for p in P]
    g = lambda u: float(np.interp(u, x, y))
    w = 5
    return sum(g(t + w * k / 8) for k in range(-8, 9)) / 17


# film frame, scene frame. The oven moment runs slow; everything before and after runs at natural speed
TM = [(-20, 1), (1, 22), (26, 47), (50, 66), (80, 85), (121, 126), (141, 146), (181, 186)]


def scene_frame(ff):
    return float(ff + 21) if ff <= 18 else float(ff + 5) if ff >= 127 else seg(TM, ff)


K_ = [  # scene time, camera x, y, z, lens, where the pizza (or oven mouth) sits: right of centre, above centre, in half heights
    (1.80, 0.0, -3.02, 1.525, 27.4, None, None),
    (2.10, -0.02, -0.78, 1.545, 28.4, None, None),
    (2.40, -0.09, 1.72, 1.54, 30.5, -0.04, 0.02),
    (2.68, -0.27, 3.88, 1.36, 34, 0.13, 0.16),
    (2.90, -0.25, 4.50, 1.35, 38, 0.0, 0.06),
    (3.20, -0.26, 4.50, 1.38, 40, -0.04, 0.04),
    (3.50, -0.27, 4.20, 1.44, 40, -0.02, 0.04),
    (3.85, -0.24, 3.80, 1.56, 38, 0.0, -0.02),
    (4.25, -0.11, 3.40, 1.78, 36, -0.03, 0.04),
    (4.70, -0.01, 3.12, 1.95, 36, None, -0.10),
    (5.05, 0.0, 3.18, 2.03, 36, None, -0.17),
    (5.42, 0.0, 3.28, 2.085, 36, None, -0.25),
]
if WIDE:
    K_ = [
        (1.80, 0.0, -2.72, 1.525, 27.4, None, None),
        (2.10, -0.02, -0.60, 1.545, 28.4, None, None),
        (2.40, -0.09, 1.80, 1.54, 29.5, -0.05, 0.0),
        (2.68, -0.29, 3.88, 1.33, 32, 0.10, 0.10),
        (2.90, -0.29, 4.52, 1.33, 33, 0.10, 0.0),
        (3.20, -0.30, 4.50, 1.34, 34, 0.20, 0.02),
        (3.50, -0.30, 4.20, 1.41, 34, 0.40, 0.02),
        (3.85, -0.31, 3.80, 1.55, 34, 0.66, 0.04),
        (4.25, -0.28, 3.38, 1.77, 33, None, 0.04),
        (4.70, -0.13, 3.16, 1.90, 33, None, 0.02),
        (5.05, -0.05, 3.23, 1.95, 33, None, -0.01),
        (5.42, -0.01, 3.31, 1.98, 33, None, 0.0),
    ]
FH = 20.25 if WIDE else 36


def aim(P, T, f, sx, sy, u, v):
    # turn the camera until target T lands at (u,v) in half frame heights from the centre
    if v is None:
        return 0.0, 0.0
    b = ((v * FH / 2) + sy * 36) / f
    d = (Vector(T) - Vector(P)).normalized()
    yaw, p = math.atan2(-d.x, d.y), math.asin(d.z)
    if u is None:
        return 0.0, math.atan2(d.z, d.y) - math.atan(
            b
        )  # looking straight ahead: the sideways place comes from where the camera stands
    a = ((u * FH / 2) - sx * 36) / f

    def err(yaw, p):
        q = Euler((math.radians(90) + p, 0, yaw)).to_matrix().transposed() @ d
        return q.x / -q.z - a, q.y / -q.z - b

    for _ in range(12):
        e = err(yaw, p)
        h = 1e-4
        ex, ep = err(yaw + h, p), err(yaw, p + h)
        J = np.array([[(ex[0] - e[0]) / h, (ep[0] - e[0]) / h], [(ex[1] - e[1]) / h, (ep[1] - e[1]) / h]])
        s = np.linalg.solve(J, -np.array(e))
        yaw += s[0]
        p += s[1]
    return yaw, p


def knots():
    R = []
    for t in (1.1, 1.25, 1.38, T0):
        c = cam_old(t)
        R.append((t, 0, c["y"], c["z"], c["lens"], 0, c["pitch"]))
    for t, x, y, z, f, u, v in K_:
        c = cam_old(t)
        q = pizza_state(t)
        T = (q[0], q[1], q[2] + 0.01)
        yaw, p = aim((x, y, z), T, f, -c["sx"], c["sy"], u, v)
        R.append((t, x, y, z, f, math.degrees(yaw), math.degrees(p)))
    for t in (T1, 6.0, 6.1, 6.2):
        c = cam_old(t)
        R.append((t, 0, c["y"], c["z"], c["lens"], 0, c["pitch"]))
    return list(zip(*R))


KN = knots()


def cam_state(t):
    c = cam_old(t)
    if t <= T0 or t >= T1:
        return c
    x, y, z, f, yaw, p = [spline(KN[0], KN[i], t) for i in range(1, 7)]
    q = pizza_state(t)
    d = Vector((q[0], q[1], q[2])) - Vector((x, y, z))
    ax = Vector(
        (
            -math.sin(math.radians(yaw)) * math.cos(math.radians(p)),
            math.cos(math.radians(yaw)) * math.cos(math.radians(p)),
            math.sin(math.radians(p)),
        )
    )
    k = ease(2.0, 2.65, t) * (1 - ease(T1 - 0.25, T1, t))
    m = ease(2.55, 2.85, t) * (1 - ease(4.3, 5.0, t))
    near = m * 0.07
    return dict(
        c,
        fstop=4 + m * 3.5,
        x=x,
        y=y,
        z=z,
        yaw=yaw,
        pitch=p,
        lens=f,
        focus=c["focus"] * (1 - k) + (d.dot(ax) - near) * k,
    )


# ---- the pizza, with toppings that stand up, a puffed crust and cheese that is still bubbling
def pizza_hi(old):
    RL = np.load(HERE + "relief.npy")
    n = RL.shape[0]
    # the picture has a baked rim now: no toppings standing on it
    g = np.linspace(-1, 1, n)
    RL = RL * np.clip((0.91 - np.hypot(g[:, None], g[None])) / 0.05, 0, 1)
    im = bpy.data.images.load(HERE + "pizza_col.png")
    px = np.empty(n * n * 4, np.float32)
    im.pixels.foreach_get(px)
    px = px.reshape(n, n, 4)[..., :3]
    lum = px @ np.array([0.3, 0.59, 0.11])

    def blur(a, s):
        k = np.fft.fftfreq(n)
        return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * np.pi**2 * s * s * (k[:, None] ** 2 + k[None] ** 2))).real

    H = np.clip(blur(lum, 5) - blur(lum, 40), -0.3, 0.35)
    nr, na = (360, 1000)
    rr = np.concatenate([np.linspace(0, 0.93, nr - 60), np.linspace(0.933, 1, 60)])[1:]
    a = np.arange(na) * 2 * np.pi / na
    q = np.repeat(rr, na)
    A = np.tile(a, len(rr))
    # the crust ends where it ends in the picture: not a perfect circle
    rim = np.load(HERE + "pizza_rim.npy") / 0.992
    edge = np.interp(A / (2 * np.pi), np.arange(len(rim) + 1) / len(rim), np.append(rim, rim[0]))
    p = np.where(q > 0.8, 0.8 + (q - 0.8) / 0.2 * (edge - 0.8), q)
    x, y = p * np.cos(A), p * np.sin(A)

    def samp(M):
        u, v = (x + 1) / 2 * (n - 1), (y + 1) / 2 * (n - 1)
        i, j = np.clip(u.astype(int), 0, n - 2), np.clip(v.astype(int), 0, n - 2)
        fu, fv = u - i, v - j
        return (
            M[j, i] * (1 - fu) * (1 - fv)
            + M[j, i + 1] * fu * (1 - fv)
            + M[j + 1, i] * (1 - fu) * fv
            + M[j + 1, i + 1] * fu * fv
        )

    h = samp(H)
    base = 0.0125 + 0.0085 * np.exp(-(((q - 0.945) / 0.045) ** 2))
    wall = 1 - np.clip((q - 0.965) / 0.035, 0, 1) ** 2.2 * 0.86
    z0 = (base * wall + h * 0.012 * np.clip((1 - q) / 0.05, 0, 1)) * (
        1 + 0.05 * np.sin(A * 3 + 0.6) * np.exp(-(((q - 0.94) / 0.06) ** 2))
    )
    # hand-stretched rim: uneven, blistered
    rg = np.random.default_rng(11)
    lump = sum(rg.uniform(0.4, 1) / k**0.55 * np.sin(A * k + rg.uniform(0, 6.28)) for k in (3, 5, 8, 13, 19, 27, 41))
    lump /= np.abs(lump).max()
    bl = np.zeros_like(q)
    for _ in range(46):
        a0, q0, s, k = rg.uniform(0, 6.28), rg.uniform(0.945, 0.985), rg.uniform(0.02, 0.06), rg.uniform(0.3, 1)
        da = (A - a0 + np.pi) % (2 * np.pi) - np.pi
        bl += k * np.exp(-((da / s) ** 2 + ((q - q0) / (s * 0.55)) ** 2))
    puff = (0.0050 + 0.0040 * lump) * np.exp(-(((q - 0.957) / 0.032) ** 2)) + 0.0030 * np.clip(bl, 0, 1.4) * np.clip(
        (q - 0.92) / 0.03, 0, 1
    ) * np.clip((1.004 - q) / 0.02, 0, 1)
    z1 = (
        (base + puff) * (1 - np.clip((q - 0.950) / 0.050, 0, 1) ** 2.2 * 0.90)
        + samp(RL)
        + h * 0.002 * np.clip((1 - q) / 0.05, 0, 1)
    )
    out = 1 + (0.018 + 0.010 * lump) * np.clip((q - 0.955) / 0.045, 0, 1) ** 1.5
    V0 = np.c_[PR * x, PR * y, z0]
    V1 = np.c_[PR * x * out, PR * y * out, z1]
    last = len(rr) * na - na

    def close(V):
        c = V[:na].mean(0)
        return np.concatenate([[c], V, np.c_[V[last:, :2] * 0.975, np.zeros(na)]])

    V0, V1 = close(V0), close(V1)
    uv = np.concatenate([[(0.5, 0.5)], np.c_[0.5 + x / 2 * 0.992, 0.5 + y / 2 * 0.992]])
    uv = np.concatenate([uv, uv[1 + last :]])
    i = np.arange(na)
    j = (i + 1) % na
    F = []
    for r_ in range(len(rr)):
        s = 1 + r_ * na
        F.append(np.c_[s + i, s + na + i, s + na + j, s + j])
    Q = np.concatenate(F)
    tri = np.c_[np.zeros(na, int), 1 + i, 1 + j]
    me = bpy.data.meshes.new("pizza_hi")
    me.vertices.add(len(V0))
    me.vertices.foreach_set("co", V0.astype(np.float32).ravel())
    li = np.concatenate([tri.ravel(), Q.ravel()]).astype(np.int32)
    me.loops.add(len(li))
    me.loops.foreach_set("vertex_index", li)
    ls = np.concatenate([np.arange(0, 3 * na, 3), 3 * na + np.arange(0, Q.size, 4)]).astype(np.int32)
    me.polygons.add(len(ls))
    me.polygons.foreach_set("loop_start", ls)
    me.update(calc_edges=True)
    me.validate()
    me.shade_smooth()
    l = me.uv_layers.new()
    l.data.foreach_set("uv", uv[li].astype(np.float32).ravel())
    rv = np.r_[0, q, q[last:]]
    sa = me.attributes.new("side", "FLOAT", "POINT")
    zz = V0[:, 2]
    sa.data.foreach_set("value", np.where(zz < 0.001, 1, np.clip((rv - 0.972) / 0.02, 0, 1)).astype(np.float32))
    cv = np.r_[
        0,
        np.clip((q - 0.93) / 0.03, 0, 1)
        * np.clip(0.30 + 0.10 * lump + 0.42 * np.clip(bl, 0, 1.2) + 0.35 * np.clip((q - 0.985) / 0.015, 0, 1), 0, 1),
        np.ones(na),
    ]
    ca = me.attributes.new("bake", "FLOAT", "POINT")
    ca.data.foreach_set("value", cv.astype(np.float32))
    o = bpy.data.objects.new("pizza_hi", me)
    col.objects.link(o)
    m = bpy.data.materials["pizza"]
    me.materials.append(m)
    o.shape_key_add(name="Basis")
    k = o.shape_key_add(name="real")
    k.data.foreach_set("co", V1.astype(np.float32).ravel())
    # bubbles in open cheese near the rim, swelling and sinking out of step
    free = (samp(RL) < 0.002) & (samp(blur(lum, 4)) > 0.55) & (q > 0.45) & (q < 0.9)
    idx = np.nonzero(free)[0]
    BB = []
    for b_ in range(16):
        c = idx[rg.integers(len(idx))]
        s = rg.uniform(0.0030, 0.0062)
        d = np.hypot(PR * (x - x[c]), PR * (y - y[c]))
        w = np.sqrt(np.clip(1 - (d / s) ** 2, 0, 1)) * s * 0.62
        kb = o.shape_key_add(name="b%d" % b_)
        W = V0.copy()
        W[1 : 1 + len(q), 2] += w
        kb.data.foreach_set("co", W.astype(np.float32).ravel())
        BB.append((kb, rg.uniform(0, 1), rg.uniform(0.55, 0.95)))
    for f in range(40, 131):
        t = (f - 1) / FPS
        e = 1 - ease(4.55, 5.3, t)
        k.value = e
        k.keyframe_insert("value", frame=f)
        for kb, ph, per in BB:
            u = (t / per + ph) % 1
            kb.value = (
                e * (u / 0.72 if u < 0.72 else max(0, 1 - (u - 0.72) / 0.1)) ** 1.0 * (1 - 0.7 * ease(3.4, 4.6, t))
            )
            kb.keyframe_insert("value", frame=f)
    # crust colour by how much heat each part took
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    src = b.inputs["Base Color"].links[0].from_socket
    at = N.new("ShaderNodeAttribute")
    at.attribute_name = "bake"
    nz = N.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 42
    nz.inputs["Detail"].default_value = 5
    nz.inputs["Roughness"].default_value = 0.62
    tc_ = N.new("ShaderNodeTexCoord")
    L.new(tc_.outputs["Object"], nz.inputs["Vector"])
    ad = N.new("ShaderNodeMath")
    ad.operation = "MULTIPLY_ADD"
    L.new(nz.outputs[0], ad.inputs[0])
    ad.inputs[1].default_value = 1.7
    ad.inputs[2].default_value = -0.85
    su = N.new("ShaderNodeMath")
    su.operation = "ADD"
    L.new(ad.outputs[0], su.inputs[0])
    L.new(at.outputs["Fac"], su.inputs[1])
    rp = N.new("ShaderNodeValToRGB")
    E = rp.color_ramp.elements
    E[0].position = 0.08
    E[0].color = lin(212, 172, 118)
    E[1].position = 1
    E[1].color = lin(44, 24, 16)
    for p_, c_ in ((0.30, (184, 134, 82)), (0.52, (150, 98, 54)), (0.74, (98, 58, 34))):
        z_ = E.new(p_)
        z_.color = lin(*c_)
    L.new(su.outputs[0], rp.inputs[0])
    rg_ = N.new("ShaderNodeValue")
    rg_.name = "crustmix"
    mk = N.new("ShaderNodeAttribute")
    mk.attribute_name = "rimmix"
    mm = N.new("ShaderNodeMath")
    mm.operation = "MULTIPLY"
    L.new(mk.outputs["Fac"], mm.inputs[0])
    L.new(rg_.outputs[0], mm.inputs[1])
    ra = me.attributes.new("rimmix", "FLOAT", "POINT")
    ra.data.foreach_set(
        "value", np.r_[0, np.clip((q - 0.948 + 0.008 * lump) / 0.03, 0, 1), np.ones(na)].astype(np.float32)
    )
    mx = N.new("ShaderNodeMix")
    mx.data_type = "RGBA"
    L.new(mm.outputs[0], mx.inputs[0])
    L.new(src, mx.inputs[6])
    L.new(rp.outputs[0], mx.inputs[7])
    L.new(mx.outputs[2], b.inputs["Base Color"])
    # bread, not plastic: matte, with a fine uneven skin
    rb = N.new("ShaderNodeBump")
    rb.inputs["Distance"].default_value = 0.0030
    L.new(mm.outputs[0], rb.inputs["Strength"])
    n2 = N.new("ShaderNodeTexNoise")
    n2.inputs["Scale"].default_value = 70
    n2.inputs["Detail"].default_value = 7
    n2.inputs["Roughness"].default_value = 0.66
    n2.inputs["Distortion"].default_value = 0.4
    L.new(tc_.outputs["Object"], n2.inputs["Vector"])
    L.new(n2.outputs[0], rb.inputs["Height"])
    L.new(b.inputs["Normal"].links[0].from_socket, rb.inputs["Normal"])
    L.new(rb.outputs[0], b.inputs["Normal"])
    rr_ = N.new("ShaderNodeMix")
    rr_.data_type = "FLOAT"
    L.new(mm.outputs[0], rr_.inputs[0])
    L.new(b.inputs["Roughness"].links[0].from_socket, rr_.inputs[2])
    rr_.inputs[3].default_value = 0.78
    L.new(rr_.outputs[0], b.inputs["Roughness"])
    for f in (1, 110, 128):
        rg_.outputs[0].default_value = 0 if f == 128 else 1
        rg_.outputs[0].keyframe_insert("default_value", frame=f)
    # up close: the grain of melted cheese, a film of oil and the small sharp glints it makes. Gone again before the pizza meets the page
    g = rg_.outputs[0]

    def noise(sc_, dt, ro):
        n_ = N.new("ShaderNodeTexNoise")
        n_.inputs["Scale"].default_value = sc_
        n_.inputs["Detail"].default_value = dt
        n_.inputs["Roughness"].default_value = ro
        L.new(tc_.outputs["Object"], n_.inputs["Vector"])
        return n_.outputs[0]

    def rng_(v, a, b_, c, d):
        r_ = N.new("ShaderNodeMapRange")
        [setattr(r_.inputs[i + 1], "default_value", q_) for i, q_ in enumerate((a, b_, c, d))]
        L.new(v, r_.inputs[0])
        return r_.outputs[0]

    m1 = rng_(noise(330, 5, 0.72), 0.3, 0.7, 0.92, 1.09)
    mf_ = N.new("ShaderNodeMix")
    mf_.data_type = "FLOAT"
    L.new(g, mf_.inputs[0])
    mf_.inputs[2].default_value = 1
    L.new(m1, mf_.inputs[3])
    sv = N.new("ShaderNodeVectorMath")
    sv.operation = "SCALE"
    L.new(b.inputs["Base Color"].links[0].from_socket, sv.inputs[0])
    L.new(mf_.outputs[0], sv.inputs["Scale"])
    hv = N.new("ShaderNodeHueSaturation")
    hv.inputs["Saturation"].default_value = 1.0
    hv.inputs["Value"].default_value = 1.0
    L.new(g, hv.inputs["Fac"])
    # the photo's own light and shade, a little deeper while the camera is close
    gm = N.new("ShaderNodeGamma")
    L.new(sv.outputs[0], gm.inputs["Color"])
    L.new(rng_(g, 0, 1, 1, 1.22), gm.inputs["Gamma"])
    L.new(gm.outputs[0], hv.inputs["Color"])
    L.new(hv.outputs[0], b.inputs["Base Color"])
    b3 = N.new("ShaderNodeBump")
    b3.inputs["Distance"].default_value = 0.0011
    b3.inputs["Strength"].default_value = 1
    st_ = N.new("ShaderNodeMath")
    st_.operation = "MULTIPLY"
    L.new(g, st_.inputs[0])
    st_.inputs[1].default_value = 0.35
    L.new(st_.outputs[0], b3.inputs["Strength"])
    L.new(noise(410, 4, 0.6), b3.inputs["Height"])
    L.new(b.inputs["Normal"].links[0].from_socket, b3.inputs["Normal"])
    L.new(b3.outputs[0], b.inputs["Normal"])
    ct = N.new("ShaderNodeMath")
    ct.operation = "SUBTRACT"
    L.new(g, ct.inputs[0])
    L.new(mm.outputs[0], ct.inputs[1])
    cl = N.new("ShaderNodeMath")
    cl.operation = "MULTIPLY_ADD"
    cl.use_clamp = True
    L.new(ct.outputs[0], cl.inputs[0])
    cl.inputs[1].default_value = 0.30
    cl.inputs[2].default_value = 0.12
    L.new(cl.outputs[0], b.inputs["Coat Weight"])
    b.inputs["Coat Roughness"].default_value = 0.09
    L.new(b3.outputs[0], b.inputs["Coat Normal"])
    bpy.data.objects.remove(old)
    return o


PZ = pizza_hi(PZ)


# ---- light for the close-up: the oven burns lower and deeper, and a soft key brings out the food's own colours
def key(o, path, vals):
    for f, v in vals:
        setattr(o, path, v)
        o.keyframe_insert(path, frame=f)


for n_, k_ in (("og", 0.17), ("og2", 0.10)):
    l_ = bpy.data.lights[n_]
    e_ = l_.energy
    key(
        l_,
        "color",
        [(48, tuple(l_.color)), (62, lin(255, 205, 150)[:3]), (100, lin(255, 205, 150)[:3]), (124, tuple(l_.color))],
    )
    key(l_, "energy", [(48, e_), (64, e_ * k_), (100, e_ * k_), (124, e_)])
for loc, to, sz, sy_, pw, c_ in (
    ((-0.85, 4.30, 1.85), (-0.10, 4.90, 1.03), 0.42, None, 6.2, (255, 238, 218)),
    ((-0.12, 4.90, 1.52), (-0.18, 4.50, 1.05), 1.0, 0.10, 3.6, (255, 226, 190)),
    ((0.62, 4.55, 1.75), (-0.1, 4.6, 1.05), 0.3, None, 1.8, (255, 206, 150)),
):
    a_ = area("food", loc, (0, 0, 0), sz, pw, c_, sy=sy_, raw=True)
    a_.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    a_.visible_glossy = True
    e_ = a_.data.energy
    key(a_.data, "energy", [(50, 0), (64, e_), (98, e_), (120, 0)])


# the peel reads a shade deeper up close so the crust stands out against it
def peeltone():
    m = bpy.data.materials["peelwood"]
    nt = m.node_tree
    N = nt.nodes
    L = nt.links
    b = N["Principled BSDF"]
    i = b.inputs["Base Color"]
    src = i.links[0].from_socket
    v = N.new("ShaderNodeVectorMath")
    v.operation = "MULTIPLY"
    L.new(src, v.inputs[0])
    L.new(v.outputs[0], i)
    for f, c in ((48, (1, 1, 1)), (62, (0.50, 0.42, 0.34)), (100, (0.50, 0.42, 0.34)), (126, (1, 1, 1))):
        v.inputs[1].default_value = c
        v.inputs[1].keyframe_insert("default_value", frame=f)


peeltone()
