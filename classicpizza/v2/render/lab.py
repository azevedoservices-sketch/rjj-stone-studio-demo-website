"""Shared studio for the version 2 food renders: straight-down camera, one warm window light, real materials. 1 unit = the radius of a large pizza."""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bpy, math, sys, os, numpy as np
from mathutils import Vector
from scipy.ndimage import gaussian_filter as gf, map_coordinates

HERE = ROOT + "/v2/render/"
DL = ROOT + "/film/3d/dl/"
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
col = sc.collection


def lin(c):
    c = np.asarray(c, float) / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def L4(c):
    return (*lin(c), 1)


def studio(hdr=0.34, key=26, exposure=0):
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    N = nt.nodes
    bg = N["Background"]
    e = N.new("ShaderNodeTexEnvironment")
    e.image = bpy.data.images.load(DL + "san_giuseppe_bridge_2k.hdr")
    h = N.new("ShaderNodeHueSaturation")
    h.inputs["Saturation"].default_value = 0.25
    nt.links.new(e.outputs[0], h.inputs["Color"])
    nt.links.new(h.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = hdr

    def area(loc, size, sy, pw, c, to=(0, 0, 0)):
        l = bpy.data.lights.new("a", "AREA")
        l.shape = "RECTANGLE"
        l.size = size
        l.size_y = sy
        l.energy = pw
        l.color = lin(c)
        o = bpy.data.objects.new("a", l)
        o.location = loc
        o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        col.objects.link(o)
        return o

    area((-2.5, 2.7, 2.2), 0.9, 0.9, key * 5.4, (255, 232, 204))
    area((2.6, -1.6, 1.9), 1.2, 2.2, key * 1.0, (255, 206, 150))
    area((0.2, 3.4, 0.9), 2.6, 0.35, key * 1.0, (255, 240, 220))


def camera(w, res, x=0, y=0):
    c = bpy.data.cameras.new("c")
    o = bpy.data.objects.new("c", c)
    o.location = (x, y, 6)
    c.type = "ORTHO"
    c.ortho_scale = w
    col.objects.link(o)
    sc.camera = o
    sc.render.resolution_x = sc.render.resolution_y = res
    return o


def setup(samples=64, exposure=0):
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device = "CPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    cy.denoising_prefilter = "ACCURATE"
    cy.max_bounces = 8
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 3
    cy.sample_clamp_indirect = 4
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.blur_glossy = 0.4
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.color_depth = "8"
    sc.view_settings.view_transform = "Khronos PBR Neutral"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = exposure


def save(p):
    sc.render.filepath = p
    bpy.ops.render.render(write_still=True)


def image(name, a, srgb=False):
    """a: h x w x 3 linear floats, row 0 = lowest y"""
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, float_buffer=True, is_data=True)
    if a.ndim == 2:
        a = np.repeat(a[..., None], 3, 2)
    im.pixels.foreach_set(np.concatenate([a, np.ones((h, w, 1))], 2).astype(np.float32).ravel())
    im.pack()
    return im


def pbr(name, color=(200, 200, 200), rough=0.5, sss=0, sr=(0.02, 0.008, 0.004), coat=0, coatr=0.08, spec=0.5, sheen=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = L4(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coatr
    b.inputs["Specular IOR Level"].default_value = spec
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = sr
        b.inputs["Subsurface Scale"].default_value = 1
    return m


def attr_mat(name, **k):
    """colour from the mesh attribute 'c', roughness from 'r'"""
    m = pbr(name, **k)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    for a, s in (("c", "Base Color"), ("r", "Roughness")):
        n = nt.nodes.new("ShaderNodeAttribute")
        n.attribute_name = a
        nt.links.new(n.outputs["Color" if a == "c" else "Fac"], b.inputs[s])
    return m


def mesh(name, V, F, m, C=None, R=None, smooth=True):
    me = bpy.data.meshes.new(name)
    V = np.asarray(V, np.float32)
    F = np.asarray(F, np.int32)
    k = F.shape[1]
    me.vertices.add(len(V))
    me.vertices.foreach_set("co", V.ravel())
    me.loops.add(F.size)
    me.loops.foreach_set("vertex_index", F.ravel())
    me.polygons.add(len(F))
    me.polygons.foreach_set("loop_start", np.arange(0, F.size, k))
    me.update(calc_edges=True)
    me.validate()
    if smooth:
        me.shade_smooth()
    if C is not None:
        a = me.attributes.new("c", "FLOAT_COLOR", "POINT")
        a.data.foreach_set("color", np.concatenate([C, np.ones((len(C), 1))], 1).astype(np.float32).ravel())
    if R is not None:
        a = me.attributes.new("r", "FLOAT", "POINT")
        a.data.foreach_set("value", np.broadcast_to(np.asarray(R, np.float32), (len(V),)).copy())
    if m:
        me.materials.append(m)
    o = bpy.data.objects.new(name, me)
    col.objects.link(o)
    return o


class Noise:
    """smooth value noise in 3D, evaluated at points"""

    def __init__(s, seed):
        s.g = np.random.default_rng(seed).normal(0, 1, (32, 32, 32))

    def __call__(s, P, f, oc=1, p=0.5):
        o = 0
        a = 1
        t = 0
        for i in range(oc):
            o = o + a * map_coordinates(
                s.g, (np.asarray(P).T * f * 2**i + i * 7.3), order=3, mode="grid-wrap", prefilter=False
            )
            t += a * a
            a *= p
        return o / math.sqrt(t) / 0.45


def mixc(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
