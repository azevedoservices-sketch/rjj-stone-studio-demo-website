"""Renders one picture per light circuit for each view, plus how far away everything is.

python3 render.py draft palco        quick look
python3 render.py final all          the pictures the site uses (slow)
"""

import json
import os
import sys
import time

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import scene as S  # noqa: E402

# width, height, samples, noise threshold. The site uses "hero" for the stage and "room" for the other pictures.
QUALITY = {"draft": (720, 480, 40, 0.08), "room": (1200, 800, 80, 0.04), "hero": (1440, 960, 112, 0.03), "tall": (960, 1440, 112, 0.03), "talldraft": (480, 720, 40, 0.08)}
FAR = 26.0  # metres that the depth picture spans
NEAR = 0.6  # beams are cut where they pass behind the camera


def setup(width, height, samples, noise):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device, cy.samples = "CPU", samples
    cy.use_adaptive_sampling, cy.adaptive_threshold = True, noise
    cy.use_denoising, cy.denoiser = True, "OPENIMAGEDENOISE"
    cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces, cy.transmission_bounces = 7, 3, 4, 7
    cy.caustics_reflective = cy.caustics_refractive = False
    cy.sample_clamp_indirect = 8.0
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, height, 100
    sc.render.use_persistent_data = True
    sc.render.threads_mode, sc.render.threads = "FIXED", os.cpu_count()
    sc.render.image_settings.file_format = "OPEN_EXR"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "16"
    world = bpy.data.worlds.new("dark")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.0
    sc.world = world


def shoot(path):
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    image = bpy.data.images.load(path + ".exr")
    width, height = image.size
    pixels = np.empty(width * height * 4, np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    os.remove(path + ".exr")
    return np.flipud(pixels.reshape(height, width, 4)[:, :, :3])


def depth_material():
    mat, tree, out = S.new_mat("depth")
    cam = tree.nodes.new("ShaderNodeCameraData")
    scale = tree.nodes.new("ShaderNodeMath")
    scale.operation = "DIVIDE"
    scale.inputs[1].default_value = FAR
    glow = tree.nodes.new("ShaderNodeEmission")
    tree.links.new(cam.outputs["View Z Depth"], scale.inputs[0])
    tree.links.new(scale.outputs[0], glow.inputs["Color"])
    tree.links.new(glow.outputs[0], out.inputs["Surface"])
    return mat


def main():
    quality = sys.argv[1] if len(sys.argv) > 1 else "draft"
    wanted = sys.argv[2] if len(sys.argv) > 2 else "palco"
    groups = sys.argv[3].split(",") if len(sys.argv) > 3 else S.GROUPS
    width, height, samples, noise = QUALITY[quality]
    S.build()
    setup(width, height, samples, noise)
    sc = bpy.context.scene
    out = f"{HERE}/out/{os.environ.get('OUT', quality)}/"  # OUT=final gathers pictures of different quality in one folder
    os.makedirs(out, exist_ok=True)
    with open(f"{HERE}/out/plan.json", "w") as file:
        json.dump(S.PLAN, file)
    for view in S.VIEWS if wanted == "all" else wanted.split(","):
        cam = S.camera(view)
        bpy.context.view_layer.update()
        beams = []
        for beam in S.BEAMS:
            start, end = Vector(beam["from"]), Vector(beam["to"])
            za, zb = world_to_camera_view(sc, cam, start).z, world_to_camera_view(sc, cam, end).z
            if max(za, zb) < NEAR:
                continue  # the whole beam is behind the camera
            if za < NEAR:
                start = start + (end - start) * ((NEAR - za) / (zb - za))
            if zb < NEAR:
                end = end + (start - end) * ((NEAR - zb) / (za - zb))
            a = world_to_camera_view(sc, cam, start)
            b = world_to_camera_view(sc, cam, end)
            beams.append({"group": beam["group"], "from": [round(a.x, 4), round(1 - a.y, 4), round(a.z, 2)], "to": [round(b.x, 4), round(1 - b.y, 4), round(b.z, 2)]})
        with open(f"{out}{view}.json", "w") as file:
            json.dump({"beams": beams, "far": FAR}, file)
        for group in groups:
            start = time.time()
            S.solo(group)
            np.save(f"{out}{view}-{group}.npy", shoot(f"{out}{view}-{group}").astype(np.float16))
            print(f"== {view} {group}: {time.time() - start:.0f} s", flush=True)
        if len(sys.argv) <= 3:
            layer = bpy.context.view_layer
            layer.material_override = depth_material()
            keep = (sc.cycles.samples, sc.cycles.use_denoising)
            sc.cycles.samples, sc.cycles.use_denoising = 12, False
            np.save(f"{out}{view}-depth.npy", shoot(f"{out}{view}-depth")[:, :, 0].astype(np.float16))
            layer.material_override = None
            sc.cycles.samples, sc.cycles.use_denoising = keep


main()
