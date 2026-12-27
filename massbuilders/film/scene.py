"""Renders the opening film.  python scene.py wide|tall WORK OUT FRAMES [scale] [samples]
FRAMES is `all`, or like 0-20 or 0,40,80. i12 is the 12th picture before the film: the opening shot that plays when the page opens (i12 to i1).
Finished frames are skipped, so it can be stopped and started again.
`all` renders the frames people stop on at full size and the ones in between, which are only seen moving, at 70%.
Coordinates in house.mjs and cam.json are x right, y up, z towards you. Blender's z is up: (x, y, z) -> (x, -z, y)."""
import json, math, os, struct, sys, time
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import land

FMT, WORK, OUT, WANT = sys.argv[1:5]; SCALE = float(sys.argv[5]) if len(sys.argv) > 5 else 1; SPP = int(sys.argv[6]) if len(sys.argv) > 6 else 48
LAST, LEAD = 120, 12; W, H = {'wide': (1600, 900), 'tall': (900, 1200)}[FMT]
cam = json.load(open(os.path.join(HERE, 'cam.json')))
B = lambda p: (p[0], -p[2], p[1])
clamp = lambda x, a=0.0, b=1.0: min(b, max(a, x)); span = lambda x, a, b: clamp((x - a) / (b - a)); smooth = lambda x: x * x * (3 - 2 * x)

bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'
C = S.cycles; C.device = 'CPU'; C.samples = SPP; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.02; C.adaptive_min_samples = 12
C.use_denoising = True; C.denoiser = 'OPENIMAGEDENOISE'; C.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; C.denoising_prefilter = 'ACCURATE'
C.max_bounces = 5; C.diffuse_bounces = 2; C.glossy_bounces = 2; C.transmission_bounces = 3; C.transparent_max_bounces = 8; C.sample_clamp_indirect = 4; C.sample_clamp_direct = 0
C.caustics_reflective = C.caustics_refractive = False; C.use_light_tree = True; C.seed = 7
R = S.render; R.resolution_x, R.resolution_y, R.resolution_percentage = W, H, int(SCALE * 100); R.use_persistent_data = True; R.image_settings.file_format = 'PNG'; R.image_settings.color_depth = '16'; R.film_transparent = False
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'


def lin(h):
    v = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return np.array([x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in v])


# ---- materials ------------------------------------------------------------------------------------------------
class Nodes:
    """Small helper: n('Math', 'MULTIPLY', a, b) makes a node, wires its inputs and returns its first output."""
    def __init__(s, tree): s.t = tree
    def raw(s, kind, **kw):
        k = s.t.nodes.new('ShaderNode' + kind)
        for a, v in kw.items(): setattr(k, a, v)
        return k
    def put(s, k, **inp):
        for a, v in inp.items():
            a = k.inputs[int(a[1:])] if a[0] == '_' and a[1:].isdigit() else k.inputs[a.replace('_', ' ')]
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, a)
            elif v is not None: a.default_value = (*v, 1) if hasattr(v, '__len__') and len(v) == 3 and a.type == 'RGBA' else v
        return k
    def m(s, op, a, b=None, c=None): return s.put(s.raw('Math', operation=op), _0=a, **({'_1': b} if b is not None else {}), **({'_2': c} if c is not None else {})).outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        k = s.raw('Mix', data_type='RGBA', blend_type=mode); k.inputs[0].default_value = 0 if isinstance(f, bpy.types.NodeSocket) else f
        if isinstance(f, bpy.types.NodeSocket): s.t.links.new(f, k.inputs[0])
        for v, q in ((a, 6), (b, 7)):
            if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, k.inputs[q])
            else: k.inputs[q].default_value = (*v, 1)
        return k.outputs[2]
    def range(s, v, a, b, c=0.0, d=1.0, kind='SMOOTHSTEP'): return s.put(s.raw('MapRange', interpolation_type=kind), Value=v, From_Min=a, From_Max=b, To_Min=c, To_Max=d).outputs[0]
    def noise(s, vec, scale, detail=4, rough=0.55, out=0): return s.put(s.raw('TexNoise'), Vector=vec, Scale=scale, Detail=detail, Roughness=rough).outputs[out]
    def map(s, vec, scale): return s.put(s.raw('Mapping'), Vector=vec, Scale=scale).outputs[0]
    def bump(s, h, strength, dist, normal=None): return s.put(s.raw('Bump'), Height=h, Strength=strength, Distance=dist, **({'Normal': normal} if normal else {})).outputs[0]


HAZE = []  # every distant material fades into the same air


def material(name, build, haze=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n = Nodes(t); out = n.raw('OutputMaterial'); sh = build(n)
    if haze:
        d = n.raw('CameraData').outputs['View Distance']; em = n.raw('Emission'); f = n.raw('Value'); HAZE.append((em, f))
        amt = n.m('SUBTRACT', 1.0, n.m('EXPONENT', n.m('MULTIPLY', n.m('MULTIPLY', d, f.outputs[0]), -1.0)))
        z = n.put(n.raw('SeparateXYZ'), Vector=n.raw('NewGeometry').outputs['Position']).outputs[2]
        amt = n.m('MULTIPLY', amt, n.range(z, 0, 130, 1.0, 0.42, 'LINEAR')); sh = n.put(n.raw('MixShader'), _0=amt, _1=sh, _2=em.outputs[0]).outputs[0]
    t.links.new(sh, out.inputs[0]); return m


def bsdf(n, color, rough=0.8, normal=None, **kw): return n.put(n.raw('BsdfPrincipled'), Base_Color=color, Roughness=rough, **({'Normal': normal} if normal else {}), **kw).outputs[0]


def grain(n, strong, base=None, scale=(1, 1, 1)):
    uv = n.raw('UVMap').outputs[0]; col = n.raw('VertexColor', layer_name='Col').outputs[0]
    warp = n.noise(n.map(uv, (3 * scale[0], 1.2 * scale[1], 1)), 1, 2); bend = n.put(n.raw('VectorMath', operation='ADD'), _0=uv, _1=n.put(n.raw('VectorMath', operation='SCALE'), _0=n.put(n.raw('CombineXYZ'), X=warp).outputs[0], Scale=0.05).outputs[0]).outputs[0]
    rings = n.noise(n.map(bend, (26 * scale[0], 0.9 * scale[1], 1)), 1, 5, 0.62); fine = n.noise(n.map(uv, (210 * scale[0], 5 * scale[1], 1)), 1, 3, 0.6)
    k = n.m('ADD', n.m('MULTIPLY', n.range(rings, 0.34, 0.66), 0.72), n.m('MULTIPLY', fine, 0.28)); shade = n.range(k, 0.1, 0.9, 1 - strong, 1 + strong * 0.34, 'LINEAR')
    return n.mix(1.0, col, n.put(n.raw('CombineXYZ'), X=shade, Y=n.m('POWER', shade, 1.25), Z=n.m('POWER', shade, 1.6)).outputs[0], 'MULTIPLY'), k


def m_lumber(n): c, k = grain(n, 0.38); return bsdf(n, c, 0.72, n.bump(k, 0.12, 0.004))
def m_cedar(n):
    c, k = grain(n, 0.55); blot = n.noise(n.map(n.raw('UVMap').outputs[0], (2.2, 0.5, 1)), 1, 3); c = n.mix(n.range(blot, 0.42, 0.72, 0, 0.45), c, lin('#b98c66'))
    return bsdf(n, c, n.range(k, 0.2, 0.9, 0.62, 0.42), n.bump(k, 0.16, 0.003), Specular_IOR_Level=0.42)
def m_osb(n):
    im = n.raw('TexImage', image=bpy.data.images.load(os.path.join(WORK, 'osb.png'))); n.put(im, Vector=n.raw('UVMap').outputs[0]); c = n.mix(1.0, im.outputs[0], n.raw('VertexColor', layer_name='Col').outputs[0], 'MULTIPLY'); return bsdf(n, c, 0.75, n.bump(im.outputs[0], 0.15, 0.002))
def m_wrap(n):
    im = n.raw('TexImage', image=bpy.data.images.load(os.path.join(WORK, 'wrap.png')), interpolation='Cubic'); uv = n.raw('UVMap').outputs[0]; n.put(im, Vector=uv); pos = n.raw('NewGeometry').outputs['Position']
    folds = n.m('ADD', n.noise(n.map(pos, (0.8, 0.8, 2.6)), 1.9, 4, 0.62), n.m('MULTIPLY', n.noise(pos, 7, 3), 0.3)); return bsdf(n, im.outputs[0], 0.44, n.bump(folds, 0.75, 0.05), Specular_IOR_Level=0.35)
def flat(rough, metal=0.0, spec=0.5, vary=0.0): return lambda n: bsdf(n, n.raw('VertexColor', layer_name='Col').outputs[0], n.range(n.noise(n.raw('NewGeometry').outputs['Position'], 3, 4), 0.3, 0.7, rough - vary, rough + vary, 'LINEAR') if vary else rough, Metallic=metal, Specular_IOR_Level=spec)
def m_concrete(n):
    p = n.raw('NewGeometry').outputs['Position']; k = n.noise(p, 2.4, 7, 0.62); return bsdf(n, n.mix(n.range(k, 0.3, 0.7), lin('#8d9396'), lin('#b9bdbe')), 0.86, n.bump(n.noise(p, 38, 4), 0.2, 0.004))
def m_glass(n):
    f = n.put(n.raw('Fresnel'), IOR=1.62).outputs[0]; front = n.m('SUBTRACT', 1.0, n.raw('NewGeometry').outputs['Backfacing']); return n.put(n.raw('MixShader'), _0=n.m('MULTIPLY', n.m('ADD', n.m('MULTIPLY', f, 1.25), 0.02), front), _1=n.put(n.raw('BsdfTransparent'), Color=(0.86, 0.90, 0.89, 1)).outputs[0], _2=n.put(n.raw('BsdfAnisotropic'), Color=(0.95, 0.97, 1, 1), Roughness=0.015).outputs[0]).outputs[0]
def m_snow(n):
    p = n.raw('NewGeometry').outputs['Position']; big = n.noise(p, 1.3, 2, 0.55); small = n.noise(p, 19, 3, 0.7); nb = n.bump(small, 0.5, 0.022, n.bump(big, 0.35, 0.1))
    return bsdf(n, n.mix(n.range(big, 0.3, 0.7), lin('#e6edf4'), lin('#f7fafc')), n.range(small, 0.3, 0.7, 0.42, 0.7), nb, Specular_IOR_Level=0.32)
def m_needle(n):
    r = n.raw('ObjectInfo').outputs['Random']; p = n.raw('NewGeometry').outputs['Position']; c = n.mix(r, lin('#16301f'), lin('#2b4428')); c = n.mix(n.range(n.noise(p, 1.7, 2), 0.35, 0.7, 0, 0.5), c, lin('#41532f')); return bsdf(n, c, 0.7, Specular_IOR_Level=0.25)
def m_treesnow(n): p = n.raw('NewGeometry').outputs['Position']; return bsdf(n, lin('#eef4f9'), 0.6, n.bump(n.noise(p, 11, 4, 0.65), 0.5, 0.05), Specular_IOR_Level=0.25)
def m_bark(n): return bsdf(n, lin('#3a2e26'), 0.9)
def m_rock(n):
    # snow lies wherever the slope can hold it; bare ribs show through where it can't
    g = n.raw('NewGeometry'); p = g.outputs['Position']; fine = n.noise(p, 0.11, 5, 0.62); micro = n.noise(p, 0.7, 3, 0.7)
    up = n.put(n.raw('SeparateXYZ'), Vector=g.outputs['Normal']).outputs[2]; z = n.put(n.raw('SeparateXYZ'), Vector=p).outputs[2]
    hold = n.m('ADD', up, n.m('ADD', n.m('MULTIPLY', n.m('SUBTRACT', fine, 0.5), 0.5), n.m('ADD', n.m('MULTIPLY', n.m('SUBTRACT', micro, 0.5), 0.42), n.range(z, 5, 110, -0.03, 0.07, 'LINEAR')))); snow = n.range(hold, 0.53, 0.60)
    strata = n.noise(n.map(p, (0.05, 0.05, 0.42)), 1, 3, 0.6); rock = n.mix(n.range(strata, 0.3, 0.7), lin('#20242c'), lin('#55524f'))
    nb = n.put(n.raw('Bump'), Height=n.m('ADD', n.m('MULTIPLY', fine, 0.55), n.m('MULTIPLY', micro, n.range(snow, 0, 1, 0.34, 0.07, 'LINEAR'))), Strength=0.6, Distance=4.5).outputs[0]
    return bsdf(n, n.mix(snow, rock, lin('#f6f9fc')), 0.85, nb, Specular_IOR_Level=0.2)
def m_straw(n): return bsdf(n, n.mix(n.raw('ObjectInfo').outputs['Random'], lin('#8a7350'), lin('#b99c6b')), 0.8)
def m_boulder(n):
    g = n.raw('NewGeometry'); p = g.outputs['Position']; k = n.noise(p, 2.2, 5, 0.65); nb = n.bump(k, 0.8, 0.12); up = n.put(n.raw('SeparateXYZ'), Vector=g.outputs['Normal']).outputs[2]
    return bsdf(n, n.mix(n.range(n.m('ADD', up, n.m('MULTIPLY', n.m('SUBTRACT', k, 0.5), 0.7)), 0.35, 0.5), n.mix(k, lin('#3a3c40'), lin('#77736c')), lin('#f1f6fa')), 0.8, nb)
def m_glow(n): e = n.raw('Emission'); e.inputs[0].default_value = (*lin('#ffcf95'), 1); n.t['is_bulb'] = True; e.name = 'glow'; return e.outputs[0]


M = {k: material(k, f, h) for k, f, h in [('lumber', m_lumber, 0), ('cedar', m_cedar, 0), ('osb', m_osb, 0), ('wrap', m_wrap, 0), ('concrete', m_concrete, 0), ('glass', m_glass, 0), ('flash', flat(0.35, 0.0, 0.6), 0), ('black', flat(0.38, 0.0, 0.5), 0), ('metal', flat(0.42, 0.55, 0.5, 0.06), 0), ('trim', flat(0.6), 0), ('gap', flat(0.95, 0, 0.1), 0),
     ('snow', m_snow, 1), ('needle', m_needle, 1), ('treesnow', m_treesnow, 1), ('bark', m_bark, 0), ('rock', m_rock, 1), ('straw', m_straw, 0), ('boulder', m_boulder, 0), ('glow', m_glow, 0)]}


# ---- things ---------------------------------------------------------------------------------------------------
def mesh(name, v, f, mats, smooth_=False, mi=None):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); k = f.shape[1]
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32))
    if mi is not None: me.polygons.foreach_set('material_index', np.asarray(mi, np.int32))
    me.polygons.foreach_set('use_smooth', np.full(len(f), smooth_)); me.update()
    for m in mats: me.materials.append(M[m])
    return me


def add(me, name=None, loc=(0, 0, 0), rot=0.0, scale=1.0, coll=None):
    o = bpy.data.objects.new(name or me.name, me); o.location = loc; o.rotation_euler = (0, 0, rot); o.scale = (scale,) * 3 if np.isscalar(scale) else scale; (coll or S.collection).objects.link(o); return o


raw = open(os.path.join(WORK, 'house.bin'), 'rb').read(); hl = struct.unpack('<I', raw[:4])[0]; head = json.loads(raw[4:4 + hl]); data = np.frombuffer(raw[4 + hl:], np.float32)
arr = lambda k, n: data[head[k][n][0]:head[k][n][0] + head[k][n][1]].reshape(-1, head[k][n][2])


class Layer:
    """One layer of the building. at(u) puts every piece where it is when the layer is `u` done."""
    def __init__(s, key, mat):
        s.p, s.pv, s.fr, s.s0, s.t = (arr(key, n).astype(np.float64) for n in ('p', 'pv', 'fr', 's0', 't')); n = len(s.p); s.last = None
        s.me = mesh(key, s.p[:, [0, 2, 1]] * [1, -1, 1], np.arange(n).reshape(-1, 3), [mat]); s.me.uv_layers.new(name='UVMap').data.foreach_set('uv', arr(key, 'u').ravel())
        s.me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.c_[arr(key, 'c'), np.ones(n)].astype(np.float32).ravel()); s.o = add(s.me)
    def at(s, u):
        u = round(u, 5)
        if u == s.last: return
        s.last = u; s.o.hide_render = u <= 0
        if u <= 0: return
        e = np.clip((u - s.t[:, :1]) / s.t[:, 1:], 0, 1); e = 1 - (1 - e) ** 3; q = s.pv + (s.p - s.pv) * (s.s0 + (1 - s.s0) * e) + s.fr * (1 - e); q = np.where(u <= s.t[:, :1], s.pv, q)
        s.me.vertices.foreach_set('co', (q[:, [0, 2, 1]] * [1, -1, 1]).astype(np.float32).ravel()); s.me.update()


L = {k: Layer(k, m) for k, m in [('concrete', 'concrete'), ('yard', 'lumber'), ('frame', 'lumber'), ('sheath', 'osb'), ('wrap', 'wrap'), ('flash', 'flash'), ('winframe', 'black'), ('glass', 'glass'), ('roofdeck', 'osb'), ('metal', 'metal'), ('trim', 'trim'), ('siding', 'cedar'), ('gap', 'gap')]}
bw, bd = cam['W'], cam['D']; rng = np.random.default_rng(12); G = land.make(WORK)


def grade(x, z):
    x, z = np.asarray(x, float), np.asarray(z, float); sm = lambda t: t * t * (3 - 2 * t); sp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
    side = sm(sp(x, 0.02, 1.7)) * (1 - 0.35 * sp(z, 2, 12)); n = np.sin(x * 0.55 + 1) * np.cos(z * 0.48) * 0.13 + np.sin(x * 0.19 - z * 0.23) * 0.3 * sp(np.hypot(x + 5, z + 4), 9, 26)
    away = sp(np.hypot(np.maximum(np.maximum(x, -bw - x), 0), np.maximum(np.maximum(z, -bd - z), 0)), 0.2, 4); y = -0.93 + 0.63 * side + n * away - 0.02
    y = y + (land.fbm(x * 0.35, z * 0.35, 2, 4) - 0.5) * 0.34 * away + (land.fbm(x * 1.7, z * 1.7, 6, 4) - 0.5) * 0.09 * away
    # wheel tracks past the front of the house
    c = 5.4 + 1.9 * np.sin(x * 0.16 + 0.6) + 0.02 * x * x * (x < 0) * 0.4
    for k in (-0.85, 0.85): d = (z - c - k) / 0.24; y = y - 0.085 * np.exp(-d ** 4) * (0.8 + 0.4 * land.noise2(x * 2.2, z * 2.2, 4)) + 0.035 * np.exp(-((np.abs(d) - 1.5) / 0.45) ** 2)
    return np.where((x < 0.02) & (x > -bw - 0.02) & (z < 0.02) & (z > -bd - 0.02), -1.05, y)


o_ = 14 + np.cumsum(0.06 * 1.115 ** np.arange(1, 56)); f = np.r_[-o_[::-1], np.arange(-14, 14.001, 0.055), o_]; k = len(f); gx, gz = np.meshgrid(f, f + 4); gy = grade(gx, gz); idx = np.arange(k * k).reshape(k, k)
quad = lambda i: np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4)
add(mesh('ground', np.c_[gx.ravel(), -gz.ravel(), gy.ravel()], quad(idx), ['snow'], True))

va = cam['ry']; cv, sv_ = math.cos(va), math.sin(va); mx, my, mz = G['mx'], G['my'], G['mz']; peaks = bpy.data.collections.new('peaks'); S.collection.children.link(peaks)
wx, wz = mx * cv + mz * sv_, -mx * sv_ + mz * cv; o = add(mesh('mountains', np.c_[wx.ravel(), -wz.ravel(), my.ravel()], quad(np.arange(mx.size).reshape(mx.shape)), ['rock'], True), coll=peaks)

trees = []
for i in range(4):
    n = G[f't{i}n']; q = np.arange(len(n) * 3).reshape(-1, 3); sv, sf, tv, tf = (G[f't{i}{c}'] for c in ('sv', 'sf', 'tv', 'tf')); tri = np.concatenate([tf[:, :3], tf[:, [0, 2, 3]]]); v = np.concatenate([n.reshape(-1, 3), sv, tv]); fa = np.concatenate([q, sf + len(n) * 3, tri + len(n) * 3 + len(sv)])
    me = mesh(f'spruce{i}', v, fa, ['needle', 'treesnow', 'bark'], False, np.r_[np.zeros(len(q)), np.ones(len(sf)), np.full(len(tri), 2)]); s = np.zeros(len(fa), bool); s[len(q):len(q) + len(sf)] = True; me.polygons.foreach_set('use_smooth', s); trees.append(me)
d2, r2 = (-sv_, -cv), (cv, -sv_); placed = []


def plant(lat, dist, h):
    x, z = d2[0] * dist + r2[0] * lat, d2[1] * dist + r2[1] * lat
    if any((x - a) ** 2 + (z - b) ** 2 < (0.16 * (h + c)) ** 2 for a, b, c in placed): return
    placed.append((x, z, h)); add(trees[rng.integers(4)], 'tree', (x, -z, float(grade(x, z)) - 0.25), rng.uniform(0, 6.3), (h / 10 * rng.uniform(0.92, 1.08),) * 2 + (h / 10,))


for a in [(-13.2, 9, 9.6), (-16.6, 12, 7.2), (-11.8, 15, 7.4), (-19.5, 7, 11.4), (-22.5, 13, 9), (-15, 20, 10), (-26, 18, 13), (-18.2, 2.5, 8.2), (-24, 1, 12), (-29, 9, 12.5), (12.2, 11, 9.8), (15.6, 8, 11.8), (10.6, 18, 7.2), (18.8, 13, 9.6), (21.8, 7, 10.4), (14, 22, 10), (25, 16, 12), (-13.6, 24, 6), (17, 26, 9)]: plant(*a)
for i in range(520):
    s = -1 if i % 9 < 5 else 1; dist = 22 + 100 * rng.random() ** 1.35; lat = s * (11 + dist * 0.05 + (rng.random() ** 1.2) * (60 + dist * 0.5)); plant(lat, dist, rng.uniform(7, 14.5))
for i in range(900): dist = rng.uniform(78, 128); plant(rng.uniform(-175, 175), dist, rng.uniform(8, 15))  # the forest at the foot of the mountains

# dry grass and a few boulders showing through the snow
def tuft(seed):
    r = np.random.default_rng(seed); n_ = 70; a = r.uniform(0, 6.3, n_); d = np.c_[np.cos(a), np.sin(a)]; b = d * r.uniform(0, 0.13, n_)[:, None]; h = r.uniform(0.18, 0.62, n_); w = np.c_[-d[:, 1], d[:, 0]] * 0.0035; out = r.uniform(0.06, 0.4, n_) * h; q = []
    for t0, t1 in ((0, 0.4), (0.4, 0.75), (0.75, 1)):
        P = lambda t, s_: np.c_[b + d * (out * t * t)[:, None] + w * s_ * (1 - t * 0.9), h * t * (1 - 0.18 * t) - 0.05]
        q += [np.stack([P(t0, -1), P(t0, 1), P(t1, 1)], 1), np.stack([P(t0, -1), P(t1, 1), P(t1, -1)], 1)]
    q = np.concatenate(q); return mesh('tuft', q.reshape(-1, 3), np.arange(len(q) * 3).reshape(-1, 3), ['straw'])
tufts = [tuft(i) for i in range(4)]; sphere = land.ico(); rg = np.random.default_rng(5)
for i in range(150):
    x, z = rg.uniform(-26, 16), rg.uniform(-14, 19); inside = -bw - 0.8 < x < 2.4 and -bd - 0.6 < z < 1.6; road = abs(z - (5.4 + 1.9 * math.sin(x * 0.16 + 0.6))) < 1.7
    if inside or road or land.fbm(np.array([x * 0.25]), np.array([z * 0.25]), 77, 2)[0] < 0.5 or math.hypot(x - 12, z - 14) < 2.2: continue
    for _ in range(rg.integers(1, 5)): a_, b_ = x + rg.normal(0, 0.35), z + rg.normal(0, 0.35); add(tufts[rg.integers(4)], 'tuft', (a_, -b_, float(grade(a_, b_))), rg.uniform(0, 6.3), rg.uniform(0.6, 1.2))
for x, z, s_ in ((-13.4, 1.6, 0.9), (-14.6, 2.3, 0.55), (-16.5, 6.5, 1.2), (8.2, -5.6, 0.9), (9.4, -4.9, 0.5), (-9.5, 11.5, 0.6), (11.8, -1.5, 0.7)):
    v_ = sphere[0]; v_ = v_ * (1 + 0.5 * (land.noise2(v_[:, 0] * 1.7 + x, v_[:, 1] * 1.7 + v_[:, 2] * 2.1, 3) - 0.5))[:, None] * [1.15, 0.95, 0.78]; add(mesh('boulder', v_, sphere[1], ['boulder'], True), loc=(x, -z, float(grade(x, z))), rot=x, scale=s_)

# work lights: a string of bulbs under the loft beam, two flood lights and one outside
sph = land.ico(); bulbs = []; glow = M['glow'].node_tree.nodes['glow']


def lamp(x, y, z, watts, r, color='#ffc48a', show=0.0, spot=None):
    l = bpy.data.lights.new('lamp', 'POINT'); l.color = lin(color) / lin(color).max(); l.shadow_soft_size = r; ob = bpy.data.objects.new('lamp', l); ob.location = B((x, y, z)); S.collection.objects.link(ob); bulbs.append((l, watts))
    if show: add(mesh('bulb', sph[0] * show, sph[1], ['glow'], True), loc=B((x, y - r * 0 - show * 0.2, z)))


for x in (-1.6, -3.3, -5.0, -6.7, -8.4, -10.1): lamp(x, 1.12, -4.35, 20, 0.05, show=0.055)
lamp(-3.0, 3.0, -2.4, 65, 0.3); lamp(-8.0, 3.0, -2.6, 65, 0.3); lamp(-5.6, 0.9, -6.6, 40, 0.3); lamp(5.6, 2.9, 1.2, 26, 0.12)


def sunlamp(name, only=None):
    l = bpy.data.lights.new(name, 'SUN'); ob = bpy.data.objects.new(name, l); S.collection.objects.link(ob)
    if only: ob.light_linking.receiver_collection = only
    return ob


SUN, ALP = sunlamp('sun'), sunlamp('alpenglow', peaks)

# ---- sky ------------------------------------------------------------------------------------------------------
world = bpy.data.worlds.new('sky'); S.world = world; world.use_nodes = True; world.node_tree.nodes.clear(); n = Nodes(world.node_tree); SKY = {}
dirv = n.raw('TexCoord').outputs['Generated']; xyz = n.put(n.raw('SeparateXYZ'), Vector=dirv).outputs; y = n.m('MAXIMUM', xyz[2], 0.0)
for k_ in ('top', 'mid', 'low', 'glow', 'cloud'): SKY[k_] = n.raw('RGB')
for k_ in ('ga', 'stars', 'power', 'ca'): SKY[k_] = n.raw('Value')
c = n.mix(n.range(y, 0, 0.24), SKY['low'].outputs[0], SKY['mid'].outputs[0]); c = n.mix(n.range(y, 0.14, 0.72), c, SKY['top'].outputs[0])
sd = n.raw('CombineXYZ'); SKY['dir'] = sd; dot = n.m('MAXIMUM', n.put(n.raw('VectorMath', operation='DOT_PRODUCT'), _0=dirv, _1=sd.outputs[0]).outputs['Value'], 0.0)
halo = n.m('ADD', n.m('MULTIPLY', n.m('POWER', dot, 16.0), 0.5), n.m('MULTIPLY', n.m('POWER', dot, 48.0), 0.8)); c = n.mix(n.m('MINIMUM', n.m('MULTIPLY', halo, SKY['ga'].outputs[0]), 1.0), c, SKY['glow'].outputs[0])
plane = n.put(n.raw('CombineXYZ'), X=n.m('DIVIDE', xyz[0], n.m('ADD', y, 0.12)), Y=n.m('DIVIDE', xyz[1], n.m('ADD', y, 0.12))).outputs[0]
veil = n.noise(n.map(plane, (0.55, 1.5, 1)), 0.8, 8, 0.6); wisps = n.noise(n.map(plane, (1.3, 4.5, 1)), 1.1, 9, 0.66); cl = n.m('MULTIPLY', n.range(n.m('ADD', n.m('MULTIPLY', veil, 0.65), n.m('MULTIPLY', wisps, 0.35)), 0.49, 0.72), n.range(y, 0.03, 0.2)); c = n.mix(n.m('MULTIPLY', cl, SKY['ca'].outputs[0]), c, SKY['cloud'].outputs[0])
vor = n.put(n.raw('TexVoronoi', feature='F1'), Vector=dirv, Scale=95.0).outputs; star = n.m('MULTIPLY', n.range(vor[0], 0.0, 0.055, 1.0, 0.0), n.range(n.put(n.raw('SeparateColor'), Color=vor[1]).outputs[0], 0.62, 1.0)); c = n.mix(1.0, c, n.put(n.raw('CombineXYZ'), X=n.m('MULTIPLY', star, SKY['stars'].outputs[0]), Y=n.m('MULTIPLY', star, SKY['stars'].outputs[0]), Z=n.m('MULTIPLY', star, SKY['stars'].outputs[0])).outputs[0], 'ADD')
bg = n.put(n.raw('Background'), Color=c, Strength=SKY['power'].outputs[0]); n.t.links.new(bg.outputs[0], n.raw('OutputWorld').inputs[0])
world.cycles.sampling_method = 'MANUAL'; world.cycles.sample_map_resolution = 512

# one morning, chapter by chapter
DAY = [
    dict(top='#071630', mid='#17396b', low='#5f7da6', glow='#ffb07a', cloud='#5d6c92', ga=.7, ca=.22, stars=.9, power=.5, sun='#a9c6f2', si=.55, ang=14, sd=(-.85, .42, .42), alp='#a9c4f0', ai=.75, ad=(-.45,.30,.80), haze='#2c4468', hz=.0011, hp=.34, lamp=1.0, ev=1.15),
    dict(top='#12294f', mid='#3c6397', low='#e0ab8c', glow='#ffb884', cloud='#dba39a', ga=.6, ca=.55, stars=.12, power=.55, sun='#b7cbee', si=.5, ang=14, sd=(-.85, .4, .45), alp='#ff9a70', ai=2.6, ad=(-.40,.20,.90), haze='#7a86a6', hz=.0011, hp=.42, lamp=1.0, ev=.95),
    dict(top='#24508a', mid='#729ac6', low='#f3c3a2', glow='#ffcd9c', cloud='#f5bda2', ga=.6, ca=.6, stars=0, power=.62, sun='#ffb27f', si=1.6, ang=5, sd=(-.9, .19, .5), alp='#ff9d68', ai=2.6, ad=(-.42,.22,.88), haze='#b7adb4', hz=.0011, hp=.6, lamp=1.5, ev=.55),
    dict(top='#275fa2', mid='#7faad6', low='#f5d5b6', glow='#ffdcae', cloud='#fbdcc6', ga=.45, ca=.55, stars=0, power=.6, sun='#ffb780', si=4.2, ang=1.6, sd=(-.86, .27, .62), alp='#ffbf8c', ai=.8, ad=(-.5,.3,.8), haze='#c3c4d0', hz=.0011, hp=.68, lamp=2.8, ev=.2),
    dict(top='#245fae', mid='#73a5da', low='#ecdccb', glow='#ffe6c4', cloud='#fcebdc', ga=.3, ca=.5, stars=0, power=.6, sun='#ffc797', si=5.2, ang=1.2, sd=(-.8, .4, .62), alp='#ffd9b0', ai=.3, ad=(-.6,.45,.7), haze='#bfd0e4', hz=.0010, hp=.72, lamp=3.0, ev=.0),
    dict(top='#1b5cb2', mid='#659fdc', low='#dfe4e8', glow='#fff0d8', cloud='#fdf4ea', ga=.18, ca=.4, stars=0, power=.62, sun='#ffd6ad', si=5.6, ang=.9, sd=(-.72, .55, .66), alp='#fff0dc', ai=.0, ad=(-.6,.6,.6), haze='#bcd4ea', hz=.0010, hp=.74, lamp=2.2, ev=-.05),
    dict(top='#0f55b8', mid='#4a92e0', low='#c4def4', glow='#fff6e4', cloud='#ffffff', ga=.0, ca=.2, stars=0, power=.7, sun='#fff0dc', si=5.2, ang=.7, sd=(-.45, 1.0, .72), alp='#ffffff', ai=.0, ad=(-.5,1,.6), haze='#b6d4f0', hz=.0010, hp=.76, lamp=.0, ev=-.1),
]


def light(p):
    on = 1 - smooth(span(-p * LAST / 6 / LEAD, 0.1, 0.56)); p = max(p, 0.0)  # in the opening shot the work lights are still off, and come on as the camera arrives
    i = min(5, int(p)); t = smooth(p - i); a, b = DAY[i], DAY[i + 1]; col = lambda k: lin(a[k]) * (1 - t) + lin(b[k]) * t; num = lambda k: a[k] * (1 - t) + b[k] * t; vec = lambda k: np.array(a[k]) * (1 - t) + np.array(b[k]) * t
    for k in ('top', 'mid', 'low', 'glow', 'cloud'): SKY[k].outputs[0].default_value = (*col(k), 1)
    for k in ('ga', 'stars', 'power', 'ca'): SKY[k].outputs[0].default_value = num(k)
    g = np.array([d2[0] * 0.95 - r2[0] * 0.16, 0.06 + 0.05 * p, d2[1] * 0.95 - r2[1] * 0.16]); g /= np.linalg.norm(g)
    for q, v in zip('XYZ', B(g)): SKY['dir'].inputs[q].default_value = v
    for ob, c_, i_, d_ in ((SUN, 'sun', 'si', 'sd'), (ALP, 'alp', 'ai', 'ad')): ob.data.color = col(c_); ob.data.energy = num(i_); ob.data.angle = math.radians(num('ang')); ob.rotation_euler = Vector(B(vec(d_))).to_track_quat('Z', 'Y').to_euler()
    for em, f in HAZE: em.inputs[0].default_value = (*col('haze'), 1); em.inputs[1].default_value = num('hp'); f.outputs[0].default_value = num('hz')
    k = num('lamp') * on
    for l, w in bulbs: l.energy = w * k * 2.0
    glow.inputs[1].default_value = 60 * k + 0.02; S.view_settings.exposure = num('ev')


# ---- camera ---------------------------------------------------------------------------------------------------
V = bpy.data.cameras.new('cam'); V.sensor_fit = 'HORIZONTAL'; V.sensor_width = 36; V.clip_end = 3000; V.clip_start = 0.05; VO = bpy.data.objects.new('cam', V); S.collection.objects.link(VO); S.camera = VO
SHOTS = {'wide': [((12.6, 0.7, 14.4), (-3.6, 3.9, -3.4), 45), ((8.8, 1.3, 12.6), (-4.2, 2.3, -2.8), 46), ((8.0, 2.0, 10.4), (-3.9, 2.0, -2.6), 48), ((3.4, 1.7, 10.6), (-5.3, 1.7, -0.6), 48), ((12.2, 10.4, 5.4), (-4.7, 2.3, -4.0), 42), ((7.2, 2.4, 8.2), (-3.2, 2.0, -2.6), 58)],
         'tall': [((14.0, 0.7, 16.0), (-3.6, 3.7, -3.4), 47), ((9.4, 1.4, 13.6), (-4.4, 2.2, -2.8), 46), ((8.4, 2.1, 11.0), (-4.1, 2.0, -2.7), 49), ((2.4, 1.7, 11.0), (-5.7, 1.6, -0.5), 49), ((12.6, 10.8, 5.8), (-4.9, 2.2, -4.1), 44), ((7.4, 2.4, 8.4), (-3.3, 1.9, -2.7), 59)]}[FMT]
# the framed square [centre x, centre y, side] in picture points, and the final photo's place in the picture
FROM, PHOTO = ((1040, 470, 860), (1070, 474, 588)) if FMT == 'wide' else ((450, 640, 930), (450, 600, 900))
END_Q = (Matrix.Rotation(cam['ry'], 3, 'Y') @ Matrix.Rotation(cam['rx'], 3, 'X') @ Matrix.Rotation(cam['rz'], 3, 'Z')).to_quaternion(); END_P = Vector((cam['cx'], cam['cy'], cam['cz'])); END_FOV = 2 * math.degrees(math.atan(600 / cam['f']))
TOB = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
RISE = (34, 3.5) if FMT == 'tall' else (29, 3.5)  # the opening shot: degrees the camera looks up at its start, and metres it stands back


def spline(P, x):
    P = np.array(P, float); i = min(len(P) - 2, int(x)); t = x - i; a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)


def camera(p):
    u = max(0.0, -p * LAST / 6 / LEAD); p = max(p, 0.0)  # u: how far before the film, 1 at the start of the opening shot
    x = min(p, 5.0); i = int(min(x, 4.999)); t = x - i; e = i + t + (smooth(t) - t) * 0.72  # slows at every chapter, never stops dead
    pos, look, fov = Vector(spline([s[0] for s in SHOTS], e)), Vector(spline([s[1] for s in SHOTS], e)), float(spline([[s[2]] for s in SHOTS], e)[0]); go = smooth(span(p, 5.0, 5.72))
    z = (pos - look).normalized(); xa = Vector((0, 1, 0)).cross(z).normalized(); q = Matrix((xa, z.cross(xa), z)).transposed().to_quaternion()
    if go > 0: pos = pos.lerp(END_P, go); q = q.slerp(END_Q, go); fov += (END_FOV - fov) * go
    cx, cy, s = (a + (b - a) * go for a, b in zip(FROM, PHOTO)); fpx = s / 2 / math.tan(math.radians(fov) / 2)
    V.lens = fpx * 36 / W; big = max(W, H); V.shift_x = (W / 2 - cx) / W; V.shift_y = (cy - H / 2) / W
    if u > 0:  # the opening shot: from a little further back the camera looks up at the stars, then comes down to where the film starts
        back = Vector((pos.x - look.x, 0, pos.z - look.z)).normalized(); pos = pos + back * (RISE[1] * u); q = q @ Quaternion((1, 0, 0), math.radians(RISE[0]) * u)
    VO.matrix_world = Matrix.Translation(TOB @ pos) @ (TOB @ q.to_matrix()).to_4x4()


def pose(p):
    light(p); camera(p)
    L['frame'].at(2); L['concrete'].at(2); L['yard'].at(2)
    for ks, a, b, over in ((('sheath',), 1.06, 1.58, 1), (('wrap',), 1.42, 2.0, 1.05), (('flash',), 2.08, 2.6, 1), (('winframe', 'glass'), 2.34, 2.98, 1), (('roofdeck', 'metal', 'trim'), 3.06, 3.98, 1.02), (('siding', 'gap'), 4.06, 4.96, 1)):
        for k in ks: L[k].at(span(p, a, b) * over)


def name(fmt, f): return f'{fmt}_{f:03d}.png' if f >= 0 else f'{fmt}_i{-f:02d}.png'


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); frames = [f for step in (20, 10, 5, 1) for f in range(0, LAST + 1, step)] if WANT == 'all' else []
    for part in WANT.split(',') if WANT != 'all' else []:
        if part[0] == 'i': frames.append(-int(part[1:])); continue
        a, _, b = part.partition('-'); frames += range(int(a), int(b or a) + 1)
    for f in frames:
        out = os.path.join(OUT, name(FMT, f))
        if os.path.exists(out): continue
        if WANT == 'all': rest = min(f % 20, 20 - f % 20) <= 2; R.resolution_percentage = 100 if rest else 70; C.samples = 16 if rest else 13
        t = time.time(); pose(6 * f / LAST); R.filepath = out[:-4] + '.part.png'; bpy.ops.render.render(write_still=True); os.replace(R.filepath, out); print('done', f, round(time.time() - t, 1), 's', flush=True)
