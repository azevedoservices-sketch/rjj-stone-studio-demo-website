"""Flat wood and brick from the film set, evenly lit, for the page backgrounds. tex.py wood|brick out W H samples"""

import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import sys

A = sys.argv[:]
sys.path.insert(0, ROOT + "/v2/render")
from stage import load

g = load()
globals().update({k: v for k, v in g.items() if not k.startswith("__")})
import bpy, math
from mathutils import Vector

k, out, W, H, smp = A[1], A[2], int(A[3]), int(A[4]), int(A[5])
for o in list(bpy.data.objects):
    if o is not cam:
        bpy.data.objects.remove(o)
cam.animation_data_clear()
cd.animation_data_clear()
cd.type = "ORTHO"
cd.dof.use_dof = False
cd.shift_x = cd.shift_y = 0
cd.sensor_fit = "HORIZONTAL"
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0.05
if k == "wood":
    w = 0.86
    cd.ortho_scale = w
    h = w * H / W
    o = ob("w", [(-w, -h, 0), (w, -h, 0), (w, h, 0), (-w, h, 0)], [(0, 1, 2, 3)], M["butcher"])
    cam.location = (0.05, 0.02, 3)
    cam.rotation_euler = (0, 0, 0)
    l = area("s", (-1.2, 0.5 + h / 2, 2.2), (0, 0, 0), 2.2, 230, (255, 224, 188), h * 1.6)
    l.rotation_euler = (Vector((0, 0, 0)) - l.location).to_track_quat("-Z", "Y").to_euler()
    l.visible_glossy = False
else:
    w = 2.1
    cd.ortho_scale = w
    h = w * H / W
    bricks("wall", Vector((-1.3, 0, 0)), Vector((1, 0, 0)), Vector((0, -1, 0)), 2.6, h + 0.3)
    cam.location = (0, -4, h / 2 + 0.1)
    cam.rotation_euler = (math.radians(90), 0, 0)
    l = area("s", (-0.6, -1.5, h + 1.1), (0, 0, 0), 2.6, 150, (255, 214, 170), 0.5)
    l.rotation_euler = (Vector((0, 0, h * 0.45)) - l.location).to_track_quat("-Z", "Y").to_euler()
    l = area("s2", (0.3, -2.6, h * 0.3), (0, 0, 0), 3.2, 70, (255, 206, 160), h)
    l.rotation_euler = (math.radians(90), 0, 0)
for m in bpy.data.materials:
    m.cycles.emission_sampling = "NONE"
r = sc.render
r.engine = "CYCLES"
cy = sc.cycles
cy.device = "CPU"
cy.samples = smp
cy.use_denoising = True
cy.denoiser = "OPENIMAGEDENOISE"
cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
cy.max_bounces = 3
r.resolution_x, r.resolution_y, r.resolution_percentage = W, H, 100
r.use_motion_blur = False
sc.view_settings.view_transform = "Khronos PBR Neutral"
r.image_settings.file_format = "PNG"
r.filepath = out
bpy.ops.render.render(write_still=True)
print("DONE", k)
