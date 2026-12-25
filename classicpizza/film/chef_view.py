import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
import bpy, sys, math

sys.path.insert(0, ROOT + "/film")
from motion import *
from mathutils import Vector, Matrix

B = ROOT + "/film/3d/"
bpy.ops.wm.open_mainfile(filepath=B + sys.argv[1])
sc = bpy.context.scene
H = bpy.data.objects["Human"]
import bmesh

if "posed" in sys.argv[1]:
    bm = bmesh.new()
    bm.from_mesh(H.data)
    d = bm.verts.layers.deform.active
    bi = H.vertex_groups["body"].index
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if bi not in v[d]], context="VERTS")
    bm.to_mesh(H.data)
    bm.free()
    H.data.shade_smooth()
m = bpy.data.materials.new("s")
m.use_nodes = True
m.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (0.6, 0.36, 0.25, 1)
if "posed" in sys.argv[1]:
    H.data.materials.clear()
    H.data.materials.append(m)
w = bpy.data.materials.new("w")
w.use_nodes = True
w.node_tree.nodes["Principled BSDF"].inputs[0].default_value = (0.5, 0.28, 0.1, 1)
bpy.ops.mesh.primitive_cylinder_add(radius=0.21, depth=0.02)
D = bpy.context.object
D.data.materials.append(w)
bpy.ops.mesh.primitive_cylinder_add(radius=0.0165, depth=0.3)
G = bpy.context.object
G.data.materials.append(w)
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 3.39, 0.95))
C = bpy.context.object
C.scale = (5, 0.78, 1)
C.data.materials.append(w)
W = bpy.data.worlds.new("q")
sc.world = W
W.use_nodes = True
W.node_tree.nodes["Background"].inputs[0].default_value = (0.5, 0.5, 0.55, 1)
l = bpy.data.lights.new("l", "AREA")
l.energy = 90
l.size = 1
L = bpy.data.objects.new("l", l)
L.location = (-1.5, 2.2, 3)
L.rotation_euler = (math.radians(35), 0, math.radians(-35))
sc.collection.objects.link(L)
cd = bpy.data.cameras.new("c")
cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam)
sc.camera = cam
cd.clip_start = 0.01
r = sc.render
r.engine = "CYCLES"
sc.cycles.samples = 12
sc.cycles.use_denoising = True
r.resolution_x, r.resolution_y = 400, 400
sc.view_settings.view_transform = "Standard"


def look(p, q, f):
    cam.location = p
    cam.rotation_euler = (Vector(q) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    cd.lens = f


for f in map(int, sys.argv[2].split(",")):
    sc.frame_set(f)
    x, y, z, ha, ti = peel_state((f - 1) / 24)
    d = Vector((math.cos(ha), math.sin(ha), 0))
    D.location = (x, y, z)
    G.location = Vector((x, y, z - 0.0045)) + d * 0.4
    G.rotation_euler = (0, math.radians(90), ha)
    g = G.location
    for n, (p, q, k) in dict(
        a=((0, 1.6, 1.7), (0.05, 4.2, 1.2), 34),
        b=(g + Vector((-0.45, -0.35, 0.3)), g, 50),
        c=(g + Vector((0.35, -0.4, 0.35)), g, 50),
    ).items():
        look(p, q, k)
        r.filepath = f"{B}t/v_{f}_{n}.png"
        bpy.ops.render.render(write_still=True)
