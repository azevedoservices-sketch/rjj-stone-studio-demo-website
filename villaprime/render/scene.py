"""Villa Prime: builds the room in 3D. Every lamp belongs to one light circuit, so each circuit can be rendered alone.

An illustration of the concept, not a survey of the real room. Sizes are in metres: x across, y from the door to the stage, z up.
"""

import math
import random

import bpy
from mathutils import Vector

GROUPS = ["neon", "stageA", "stageB", "led", "bar", "house"]
EMIT = {g: [] for g in GROUPS}  # (strength socket, strength when on)
LAMPS = {g: [] for g in GROUPS}  # (light, watts when on)
BEAMS = []  # fixtures whose beams the page draws: group, lens position, aim point
PLAN = {"room": [14, 20], "tables": [], "booths": [], "stools": []}
FONT = "/usr/share/fonts/opentype/inter/Inter-Light.otf"
FONT_SIGN = "/usr/share/fonts/opentype/inter/Inter-Medium.otf"

ROOM_X, ROOM_Y, ROOM_Z = 7.0, 20.0, 4.4
STAGE_Z = 0.7
ARC_R, ARC_Y, ARC_HALF = 7.0, 22.2, math.asin(4.2 / 7.0)  # the stage's curved front

random.seed(7)


# ---------- materials ----------


def new_mat(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    for node in list(tree.nodes):
        tree.nodes.remove(node)
    return mat, tree, tree.nodes.new("ShaderNodeOutputMaterial")


def surface(name, color, rough=0.5, metal=0.0, **more):
    mat, tree, out = new_mat(name)
    bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    for key, value in more.items():
        bsdf.inputs[key].default_value = value
    tree.links.new(bsdf.outputs[0], out.inputs["Surface"])
    return mat


def glow(name, color, strength, group):
    """A surface that gives light, switched with its circuit."""
    mat, tree, out = new_mat(name)
    node = tree.nodes.new("ShaderNodeEmission")
    node.inputs["Color"].default_value = (*color, 1)
    node.inputs["Strength"].default_value = strength
    tree.links.new(node.outputs[0], out.inputs["Surface"])
    EMIT[group].append((node.inputs["Strength"], strength))
    return mat


def marble(name):
    """Black stone with pale veins."""
    mat, tree, out = new_mat(name)
    n, link = tree.nodes.new, tree.links.new
    coord = n("ShaderNodeTexCoord")
    bsdf = n("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.07
    bsdf.inputs["Coat Weight"].default_value = 0.4

    def veins(scale, warp, width, seed):
        noise = n("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = scale * 0.7
        noise.inputs["Detail"].default_value = 5
        shift = n("ShaderNodeMapping")
        shift.inputs["Location"].default_value = (seed, seed * 0.37, seed * 1.9)
        shift.inputs["Scale"].default_value = (1.0, 1.0, 0.55)
        link(coord.outputs["Object"], shift.inputs["Vector"])
        link(shift.outputs[0], noise.inputs["Vector"])
        bend = n("ShaderNodeVectorMath")
        bend.operation = "MULTIPLY_ADD"
        bend.inputs[1].default_value = (warp, warp, warp)
        link(noise.outputs["Color"], bend.inputs[0])
        link(shift.outputs[0], bend.inputs[2])
        cells = n("ShaderNodeTexVoronoi")
        cells.feature = "DISTANCE_TO_EDGE"
        cells.inputs["Scale"].default_value = scale
        link(bend.outputs[0], cells.inputs["Vector"])
        line = n("ShaderNodeMapRange")
        line.interpolation_type = "SMOOTHSTEP"
        line.inputs["From Min"].default_value = 0.0
        line.inputs["From Max"].default_value = width
        line.inputs["To Min"].default_value = 1.0
        line.inputs["To Max"].default_value = 0.0
        link(cells.outputs["Distance"], line.inputs["Value"])
        return line.outputs[0]

    patch = n("ShaderNodeTexNoise")
    patch.inputs["Scale"].default_value = 0.55
    link(coord.outputs["Object"], patch.inputs["Vector"])
    fade = n("ShaderNodeMapRange")
    fade.inputs["From Min"].default_value = 0.46
    fade.inputs["From Max"].default_value = 0.6
    link(patch.outputs["Fac"], fade.inputs["Value"])
    big = n("ShaderNodeMath")
    big.operation = "MULTIPLY"
    link(veins(0.8, 1.5, 0.011, 3.1), big.inputs[0])
    link(fade.outputs[0], big.inputs[1])
    fine = n("ShaderNodeMath")
    fine.operation = "MULTIPLY"
    fine.inputs[1].default_value = 0.22
    link(veins(2.2, 1.1, 0.006, 11.7), fine.inputs[0])
    both = n("ShaderNodeMath")
    both.operation = "MAXIMUM"
    link(big.outputs[0], both.inputs[0])
    link(fine.outputs[0], both.inputs[1])
    color = n("ShaderNodeMixRGB")
    color.inputs["Color1"].default_value = (0.006, 0.006, 0.007, 1)
    color.inputs["Color2"].default_value = (0.6, 0.56, 0.5, 1)
    link(both.outputs[0], color.inputs["Fac"])
    link(color.outputs[0], bsdf.inputs["Base Color"])
    link(bsdf.outputs[0], out.inputs["Surface"])
    return mat


def planks(name):
    """Dark wood floor, boards running towards the stage, with a soft sheen."""
    mat, tree, out = new_mat(name)
    n, link = tree.nodes.new, tree.links.new
    coord = n("ShaderNodeTexCoord")
    turn = n("ShaderNodeMapping")
    turn.inputs["Rotation"].default_value = (0, 0, math.pi / 2)
    link(coord.outputs["Object"], turn.inputs["Vector"])
    boards = n("ShaderNodeTexBrick")
    boards.inputs["Scale"].default_value = 1.0
    boards.inputs["Brick Width"].default_value = 1.9
    boards.inputs["Row Height"].default_value = 0.15
    boards.inputs["Mortar Size"].default_value = 0.003
    boards.inputs["Mortar Smooth"].default_value = 0.6
    boards.inputs["Bias"].default_value = -0.15
    boards.offset = 0.37
    boards.inputs["Color1"].default_value = (0.034, 0.02, 0.012, 1)
    boards.inputs["Color2"].default_value = (0.06, 0.036, 0.021, 1)
    boards.inputs["Mortar"].default_value = (0.004, 0.003, 0.002, 1)
    link(turn.outputs[0], boards.inputs["Vector"])
    stretch = n("ShaderNodeMapping")
    stretch.inputs["Scale"].default_value = (1.2, 26, 1)
    link(turn.outputs[0], stretch.inputs["Vector"])
    grain = n("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 3
    grain.inputs["Detail"].default_value = 6
    link(stretch.outputs[0], grain.inputs["Vector"])
    tone = n("ShaderNodeMapRange")
    tone.inputs["To Min"].default_value = 0.6
    tone.inputs["To Max"].default_value = 1.35
    link(grain.outputs["Fac"], tone.inputs["Value"])
    color = n("ShaderNodeMixRGB")
    color.blend_type = "MULTIPLY"
    color.inputs["Fac"].default_value = 1
    link(boards.outputs["Color"], color.inputs["Color1"])
    link(tone.outputs[0], color.inputs["Color2"])
    sheen = n("ShaderNodeMapRange")
    sheen.inputs["To Min"].default_value = 0.2
    sheen.inputs["To Max"].default_value = 0.4
    link(grain.outputs["Fac"], sheen.inputs["Value"])
    bump = n("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.25
    bump.inputs["Distance"].default_value = 0.002
    link(boards.outputs["Fac"], bump.inputs["Height"])
    bsdf = n("ShaderNodeBsdfPrincipled")
    link(color.outputs[0], bsdf.inputs["Base Color"])
    link(sheen.outputs[0], bsdf.inputs["Roughness"])
    link(bump.outputs[0], bsdf.inputs["Normal"])
    bsdf.inputs["Coat Weight"].default_value = 0.12
    bsdf.inputs["Coat Roughness"].default_value = 0.16
    link(bsdf.outputs[0], out.inputs["Surface"])
    return mat


def glass(name, tint):
    """Bottle glass that lets light through to what is behind it."""
    mat, tree, out = new_mat(name)
    n, link = tree.nodes.new, tree.links.new
    bsdf = n("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*tint, 1)
    bsdf.inputs["Roughness"].default_value = 0.03
    bsdf.inputs["Transmission Weight"].default_value = 1.0
    bsdf.inputs["IOR"].default_value = 1.48
    clear = n("ShaderNodeBsdfTransparent")
    clear.inputs["Color"].default_value = (*[0.35 + 0.65 * c for c in tint], 1)
    path = n("ShaderNodeLightPath")
    mix = n("ShaderNodeMixShader")
    link(path.outputs["Is Shadow Ray"], mix.inputs["Fac"])
    link(bsdf.outputs[0], mix.inputs[1])
    link(clear.outputs[0], mix.inputs[2])
    link(mix.outputs[0], out.inputs["Surface"])
    return mat


def onyx(name, group):
    """Backlit stone behind the bottles."""
    mat, tree, out = new_mat(name)
    n, link = tree.nodes.new, tree.links.new
    coord = n("ShaderNodeTexCoord")
    noise = n("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 1.4
    noise.inputs["Detail"].default_value = 7
    noise.inputs["Distortion"].default_value = 1.6
    link(coord.outputs["Object"], noise.inputs["Vector"])
    ramp = n("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = (0.32, 0.09, 0.012, 1)
    ramp.color_ramp.elements[1].position = 0.8
    ramp.color_ramp.elements[1].color = (1.0, 0.52, 0.16, 1)
    link(noise.outputs["Fac"], ramp.inputs["Fac"])
    node = n("ShaderNodeEmission")
    node.inputs["Strength"].default_value = 4.0
    link(ramp.outputs["Color"], node.inputs["Color"])
    link(node.outputs[0], out.inputs["Surface"])
    EMIT[group].append((node.inputs["Strength"], 4.0))
    return mat


# ---------- shapes ----------


def add(name, verts, faces, mat=None, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if mat:
        mesh.materials.append(mat)
    return obj


def copy(obj, loc, rot_z=0.0, scale=None):
    """Another one of the same thing, sharing its shape."""
    twin = obj.copy()
    bpy.context.scene.collection.objects.link(twin)
    twin.location = loc
    twin.rotation_euler = (obj.rotation_euler[0], obj.rotation_euler[1], rot_z)
    if scale:
        twin.scale = scale
    return twin


def box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.0):
    hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2
    verts = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz), (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = add(name, verts, faces, mat)
    obj.location, obj.rotation_euler = loc, rot
    if bevel:
        soft = obj.modifiers.new("soft", "BEVEL")
        soft.width, soft.segments, soft.harden_normals = bevel, 3, True
        obj.data.polygons.foreach_set("use_smooth", [True] * 6)
    return obj


def span(name, lo, hi, mat, bevel=0.0):
    """A box given by two opposite corners."""
    size = [hi[i] - lo[i] for i in range(3)]
    loc = [(hi[i] + lo[i]) / 2 for i in range(3)]
    return box(name, size, loc, mat, bevel=bevel)


def lathe(name, profile, mat, segs=20, loc=(0, 0, 0)):
    """Turns a profile of (radius, height) points around the upright axis. Corners in the profile stay crisp."""
    verts, faces = [], []
    for r, z in profile:
        for i in range(segs):
            a = 2 * math.pi * i / segs
            verts.append((r * math.cos(a), r * math.sin(a), z))
    for ring in range(len(profile) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            a, b = ring * segs + i, ring * segs + j
            faces.append((a, b, b + segs, a + segs))
    obj = add(name, verts, faces, mat, smooth=True)
    obj.location = loc
    corners = set()
    for k in range(1, len(profile) - 1):
        ax, az = profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]
        bx, bz = profile[k + 1][0] - profile[k][0], profile[k + 1][1] - profile[k][1]
        turn = abs(math.atan2(ax * bz - az * bx, ax * bx + az * bz))
        if turn > math.radians(35):
            corners.add(k)
    if corners:
        mesh = obj.data
        for edge in mesh.edges:
            a, b = edge.vertices
            if a // segs == b // segs and a // segs in corners:
                edge.use_edge_sharp = True
    return obj


def cyl(name, r, h, loc, mat, segs=24):
    """An upright cylinder standing on loc, with flat ends."""
    return lathe(name, [(0, 0), (r, 0), (r, h), (0, h)], mat, segs, loc)


ROD = None


def rod(p, q, r, mat):
    """A thin round bar from p to q."""
    global ROD
    if ROD is None:
        ROD = lathe("rod", [(1, 0), (1, 1)], None, 10)
        ROD.data.materials.append(None)
        ROD.hide_render = True
    p, q = Vector(p), Vector(q)
    bar = ROD.copy()
    bar.hide_render = False
    bpy.context.scene.collection.objects.link(bar)
    bar.location = p
    bar.rotation_euler = (q - p).to_track_quat("Z", "Y").to_euler()
    bar.scale = (r, r, (q - p).length)
    bar.material_slots[0].link = "OBJECT"
    bar.material_slots[0].material = mat
    return bar


def prism(name, outline, z0, z1, mat):
    """A flat shape pulled up from z0 to z1."""
    count = len(outline)
    verts = [(x, y, z0) for x, y in outline] + [(x, y, z1) for x, y in outline]
    faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))]
    for i in range(count):
        j = (i + 1) % count
        faces.append((i, j, j + count, i + count))
    return add(name, verts, faces, mat)


def ring(name, big, small, loc, mat):
    verts, faces, around, across = [], [], 36, 10
    for i in range(around):
        a = 2 * math.pi * i / around
        for k in range(across):
            b = 2 * math.pi * k / across
            r = big + small * math.cos(b)
            verts.append((r * math.cos(a), r * math.sin(a), small * math.sin(b)))
    for i in range(around):
        for k in range(across):
            a, b = i * across + k, i * across + (k + 1) % across
            c, d = ((i + 1) % around) * across + (k + 1) % across, ((i + 1) % around) * across + k
            faces.append((a, b, c, d))
    obj = add(name, verts, faces, mat, smooth=True)
    obj.location = loc
    return obj


def arc_point(angle, radius=ARC_R):
    return radius * math.sin(angle), ARC_Y - radius * math.cos(angle)


def lamp(name, kind, group, loc, watts, color=(1, 1, 1), aim=None, size=0.05, cone=None):
    data = bpy.data.lights.new(name, kind)
    data.energy, data.color = watts, color
    if kind == "SPOT":
        data.spot_size, data.spot_blend, data.shadow_soft_size = math.radians(cone or 40), 0.6, size
    elif kind == "POINT":
        data.shadow_soft_size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.visible_camera = False
    if aim is not None:
        obj.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    LAMPS[group].append((data, watts))
    return obj


def text(name, words, size, loc, mat, spacing=1.0, rot=(math.pi / 2, 0, 0), depth=0.012, font=None):
    curve = bpy.data.curves.new(name, "FONT")
    curve.body, curve.size, curve.extrude = words, size, depth
    curve.font = bpy.data.fonts.load(font or FONT, check_existing=True)
    curve.align_x, curve.align_y, curve.space_character = "CENTER", "CENTER", spacing
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.location, obj.rotation_euler = loc, rot
    curve.materials.append(mat)
    return obj


# ---------- the room ----------


def build():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj)

    M = {
        "wall": surface("wall", (0.011, 0.011, 0.012), 0.85),
        "ceiling": surface("ceiling", (0.006, 0.006, 0.006), 0.9),
        "floor": planks("floor"),
        "marble": marble("marble"),
        "stone": surface("stone", (0.012, 0.012, 0.013), 0.22),
        "stage": surface("stage", (0.03, 0.022, 0.018), 0.24, **{"Coat Weight": 0.3, "Coat Roughness": 0.15}),
        "slat": surface("slat", (0.03, 0.019, 0.012), 0.45),
        "wood": surface("wood", (0.022, 0.014, 0.009), 0.4),
        "brass": surface("brass", (0.62, 0.45, 0.21), 0.3, 1.0),
        "iron": surface("iron", (0.012, 0.012, 0.013), 0.38, 1.0),
        "steel": surface("steel", (0.02, 0.02, 0.02), 0.35, 1.0),
        "kit": surface("kit", (0.008, 0.008, 0.008), 0.55),
        "velvet": surface("velvet", (0.008, 0.05, 0.032), 0.85, **{"Sheen Weight": 0.3, "Sheen Roughness": 0.5}),
        "leather": surface("leather", (0.085, 0.03, 0.014), 0.45),
        "shell": surface("shell", (0.78, 0.6, 0.32), 0.3, 0.85),
        "skin": surface("skin", (0.75, 0.72, 0.66), 0.55),
        "chrome": surface("chrome", (0.75, 0.75, 0.75), 0.12, 1.0),
        "spruce": surface("spruce", (0.5, 0.27, 0.09), 0.28, **{"Coat Weight": 0.6}),
        "ebony": surface("ebony", (0.01, 0.008, 0.007), 0.3),
        "grille": surface("grille", (0.03, 0.028, 0.025), 0.75),
        "wax": surface("wax", (0.9, 0.85, 0.75), 0.6),
        "neon": glow("neon", (1, 1, 1), 26.0, "neon"),
        "ledA": glow("ledA", (1, 1, 1), 7.0, "stageA"),
        "ledB": glow("ledB", (1, 1, 1), 7.0, "stageB"),
        "lensA": glow("lensA", (1, 1, 1), 16.0, "stageA"),
        "lensB": glow("lensB", (1, 1, 1), 16.0, "stageB"),
        "strip": glow("strip", (1.0, 0.6, 0.27), 34.0, "led"),
        "line": glow("line", (1.0, 0.6, 0.27), 9.0, "led"),
        "halo": glow("halo", (1.0, 0.62, 0.3), 18.0, "led"),
        "flame": glow("flame", (1.0, 0.55, 0.2), 22.0, "led"),
        "bulb": glow("bulb", (1.0, 0.68, 0.36), 40.0, "bar"),
        "onyx": onyx("onyx", "bar"),
        "down": glow("down", (1.0, 0.78, 0.55), 14.0, "house"),
        "sconce": glow("sconce", (1.0, 0.7, 0.4), 16.0, "house"),
    }
    tints = [(0.75, 0.33, 0.07), (0.1, 0.33, 0.12), (0.92, 0.95, 0.95), (0.3, 0.11, 0.03), (0.85, 0.7, 0.3)]
    M["glass"] = [glass(f"glass{i}", tint) for i, tint in enumerate(tints)]

    # shell
    span("floor", (-ROOM_X, 0, -0.1), (ROOM_X, ROOM_Y, 0), M["floor"])
    span("ceiling", (-ROOM_X, 0, ROOM_Z), (ROOM_X, ROOM_Y, ROOM_Z + 0.1), M["ceiling"])
    span("wall_left", (-ROOM_X - 0.1, 0, 0), (-ROOM_X, ROOM_Y, ROOM_Z), M["wall"])
    span("wall_right", (ROOM_X, 0, 0), (ROOM_X + 0.1, ROOM_Y, ROOM_Z), M["wall"])
    span("wall_door", (-ROOM_X, -0.1, 0), (ROOM_X, 0, ROOM_Z), M["wall"])
    span("wall_stage", (-ROOM_X, ROOM_Y, 0), (ROOM_X, ROOM_Y + 0.1, ROOM_Z), M["wall"])
    for y in (2.2, 4.9, 7.6, 10.3, 13.0):
        span("beam", (-ROOM_X, y - 0.1, ROOM_Z - 0.32), (ROOM_X, y + 0.1, ROOM_Z), M["ceiling"])
    rod((2.6, 0.3, 3.86), (2.6, 14.6, 3.86), 0.24, M["kit"])

    stage(M)
    rig(M)
    for at, radius in (((0.0, 7.4, 3.3), 1.0), ((0.0, 7.4, 3.0), 0.6), ((0.0, 12.9, 3.3), 1.0), ((0.0, 12.9, 3.0), 0.6)):
        chandelier(M, at, radius)
    bar(M)
    lounge(M)
    tables(M)
    house(M)
    return M


def slat_wall(M, lo, hi, axis, face, every=1.25):
    """Upright wooden slats with a line of light let in between them."""
    a0, a1 = (lo[1], hi[1]) if axis == "y" else (lo[0], hi[0])
    z0, z1 = lo[2], hi[2]
    width, gap = 0.045, 0.022
    slat = None
    pos, since = a0 + width / 2, every / 2
    while pos < a1:
        if since >= every:
            since = 0.0
            at = (face - 0.004 * (1 if face > 0 else -1), pos + 0.01, (z0 + z1) / 2) if axis == "y" else (pos + 0.01, face - 0.004, (z0 + z1) / 2)
            size = (0.01, 0.02, z1 - z0) if axis == "y" else (0.02, 0.01, z1 - z0)
            box("led_line", size, at, M["line"])
            pos += 0.04
            continue
        at = (face, pos, (z0 + z1) / 2) if axis == "y" else (pos, face, (z0 + z1) / 2)
        if slat is None:
            size = (0.03, width, z1 - z0) if axis == "y" else (width, 0.03, z1 - z0)
            slat = box("slat", size, at, M["slat"])
        else:
            copy(slat, at)
        pos += width + gap
        since += width + gap


def stage(M):
    steps = 40
    arc = [arc_point(-ARC_HALF + 2 * ARC_HALF * i / steps) for i in range(steps + 1)]
    lip = [arc_point(-ARC_HALF - 0.008 + (2 * ARC_HALF + 0.016) * i / steps, ARC_R + 0.07) for i in range(steps + 1)]
    prism("stage_body", arc + [(4.2, ROOM_Y), (-4.2, ROOM_Y)], 0, STAGE_Z - 0.06, M["kit"])
    prism("stage_top", lip + [(4.27, ROOM_Y), (-4.27, ROOM_Y)], STAGE_Z - 0.06, STAGE_Z, M["stage"])
    # brass edge and the light under it
    edge, light = [], []
    for i in range(steps + 1):
        a = -ARC_HALF + 2 * ARC_HALF * i / steps
        edge.append(arc_point(a, ARC_R + 0.072))
        light.append((arc_point(a, ARC_R + 0.02), arc_point(a, ARC_R + 0.055)))
    verts, faces = [], []
    for i, (x, y) in enumerate(edge):
        inner = arc_point(-ARC_HALF + 2 * ARC_HALF * i / steps, ARC_R + 0.066)
        verts += [(inner[0], inner[1], STAGE_Z - 0.058), (x, y, STAGE_Z - 0.058), (x, y, STAGE_Z + 0.002), (inner[0], inner[1], STAGE_Z + 0.002)]
        if i:
            b = 4 * i
            faces += [(b - 3, b + 1, b + 2, b - 2), (b - 2, b + 2, b + 3, b - 1)]
    add("stage_edge", verts, faces, M["brass"], smooth=True)
    verts, faces = [], []
    for i, (near, far) in enumerate(light):
        verts += [(near[0], near[1], STAGE_Z - 0.065), (far[0], far[1], STAGE_Z - 0.065)]
        if i:
            b = 2 * i
            faces.append((b - 2, b, b + 1, b - 1))
    add("stage_led", verts, faces, M["strip"])
    # fluted front
    rib = None
    count = 96
    for i in range(count):
        a = -ARC_HALF + 2 * ARC_HALF * (i + 0.5) / count
        x, y = arc_point(a, ARC_R + 0.012)
        if rib is None:
            rib = box("rib", (0.055, 0.03, STAGE_Z - 0.08), (x, y, (STAGE_Z - 0.08) / 2), M["slat"], rot=(0, 0, a))
        else:
            twin = copy(rib, (x, y, (STAGE_Z - 0.08) / 2))
            twin.rotation_euler = (0, 0, a)
    # steps at the left
    for i in range(3):
        top = STAGE_Z - 0.175 * (i + 1) + 0.0
        span("step", (-5.4, 17.6 - 0.32 * (i + 1), 0), (-4.25, 17.6 - 0.32 * i, top), M["stage"])
        box("step_led", (1.1, 0.012, 0.012), (-4.825, 17.6 - 0.32 * (i + 1) - 0.004, top - 0.03), M["strip"])
    span("step_land", (-5.4, 17.6, 0), (-4.25, 18.9, STAGE_Z), M["stage"])

    # the wall behind the band
    y = ROOM_Y - 0.06
    span("slab", (-2.9, y - 0.05, STAGE_Z + 0.15), (2.9, y, 4.1), M["marble"])
    for x0, x1, z0, z1 in ((-2.95, 2.95, 4.1, 4.14), (-2.95, 2.95, STAGE_Z + 0.11, STAGE_Z + 0.15), (-2.95, -2.9, STAGE_Z + 0.11, 4.14), (2.9, 2.95, STAGE_Z + 0.11, 4.14)):
        span("slab_trim", (x0, y - 0.07, z0), (x1, y, z1), M["brass"])
    sign(M, (0, y - 0.075, 2.72))
    for side in (-1, 1):
        for k, (x, mat) in enumerate(((3.22, M["ledA"]), (3.5, M["ledB"]), (3.78, M["ledA"]))):
            pixel = None
            for row in range(26):
                at = (side * x, y - 0.03, STAGE_Z + 0.32 + row * 0.118)
                if pixel is None:
                    pixel = box("pixel", (0.07, 0.02, 0.09), at, mat)
                else:
                    copy(pixel, at)
            span("pixel_back", (side * x - 0.055, y - 0.02, STAGE_Z + 0.2), (side * x + 0.055, y, 3.95), M["kit"])
    slat_wall(M, (4.05, 0, 0), (ROOM_X, 0, ROOM_Z - 0.3), "x", y + 0.03, every=0.9)
    slat_wall(M, (-ROOM_X, 0, 0), (-4.05, 0, ROOM_Z - 0.3), "x", y + 0.03, every=0.9)

    # what a band leaves on a stage
    for x, y2, tall in ((0.0, 16.7, 1.5), (-2.3, 17.1, 1.46), (2.35, 17.2, 1.46)):
        cyl("mic_base", 0.13, 0.02, (x, y2, STAGE_Z), M["kit"])
        rod((x, y2, STAGE_Z), (x, y2, STAGE_Z + tall), 0.011, M["chrome"])
        rod((x, y2, STAGE_Z + tall - 0.01), (x, y2 - 0.1, STAGE_Z + tall + 0.08), 0.02, M["kit"])
    drums(M, (0.0, 18.55))
    viola(M, (-1.25, 17.55))
    for x in (-3.1, 3.0):
        span("amp", (x - 0.34, 18.75, STAGE_Z), (x + 0.34, 19.1, STAGE_Z + 0.56), M["kit"], bevel=0.012)
        span("amp_front", (x - 0.3, 18.74, STAGE_Z + 0.04), (x + 0.3, 18.75, STAGE_Z + 0.44), M["grille"])
    span("keys", (1.55, 17.55, STAGE_Z + 0.86), (2.95, 17.93, STAGE_Z + 0.95), M["kit"], bevel=0.008)
    span("keys_white", (1.6, 17.56, STAGE_Z + 0.951), (2.9, 17.7, STAGE_Z + 0.953), M["skin"])
    for a, b in (((1.75, 17.74, STAGE_Z), (2.75, 17.74, STAGE_Z + 0.86)), ((2.75, 17.74, STAGE_Z), (1.75, 17.74, STAGE_Z + 0.86))):
        rod(a, b, 0.014, M["chrome"])
    sx, sy = -0.55, 17.75
    cyl("stage_stool", 0.17, 0.05, (sx, sy, STAGE_Z + 0.72), M["leather"])
    for a in range(4):
        x, y2 = 0.14 * math.cos(a * math.pi / 2 + 0.6), 0.14 * math.sin(a * math.pi / 2 + 0.6)
        rod((sx + x * 1.5, sy + y2 * 1.5, STAGE_Z), (sx + x * 0.8, sy + y2 * 0.8, STAGE_Z + 0.72), 0.012, M["chrome"])
    ring("stool_ring", 0.17, 0.008, (sx, sy, STAGE_Z + 0.3), M["chrome"])
    for x, turn in ((-1.7, 0.25), (1.6, -0.2)):
        wedge = [(-0.3, -0.2, 0), (0.3, -0.2, 0), (0.3, 0.22, 0), (-0.3, 0.22, 0), (-0.3, -0.02, 0.3), (0.3, -0.02, 0.3), (0.3, 0.22, 0.34), (-0.3, 0.22, 0.34)]
        obj = add("wedge", wedge, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], M["kit"])
        obj.location, obj.rotation_euler = (x, 16.25, STAGE_Z), (0, 0, math.pi + turn)
    for side in (-1, 1):
        span("sub", (side * 5.1 - 0.45, 16.9, 0), (side * 5.1 + 0.45, 17.7, 0.62), M["kit"], bevel=0.01)
        for i in range(5):
            box("array", (0.72, 0.42, 0.24), (side * 4.75, 16.25 + i * 0.03, 3.72 - i * 0.255), M["kit"], rot=(math.radians(-3 - 3.5 * i), 0, 0), bevel=0.012)
        rod((side * 4.75, 16.25, 3.84), (side * 4.75, 16.25, ROOM_Z), 0.012, M["steel"])


def drum(M, r, depth, at, lean=(0, 0, 0)):
    """One drum: a shell, two skins and two hoops. It lies along its own upright axis until leaned."""
    parts = [
        lathe("shell", [(r, 0), (r, depth)], M["shell"], 32),
        lathe("skin", [(0, 0), (r, 0)], M["skin"], 32),
        lathe("skin", [(0, depth), (r, depth)], M["skin"], 32),
        ring("hoop", r + 0.004, 0.008, (0, 0, 0), M["chrome"]),
        ring("hoop", r + 0.004, 0.008, (0, 0, depth), M["chrome"]),
    ]
    holder = bpy.data.objects.new("drum", None)
    bpy.context.scene.collection.objects.link(holder)
    for part in parts:
        part.parent = holder
    holder.location, holder.rotation_euler = at, lean
    return holder


def cymbal(M, r, at, tilt=0.0):
    plate = lathe("cymbal", [(0.0, 0.03), (0.04, 0.026), (r, 0.0)], M["brass"], 36)
    plate.location, plate.rotation_euler = at, (tilt, tilt * 0.6, 0)
    rod((at[0], at[1], STAGE_Z + 0.25), (at[0], at[1], at[2] + 0.02), 0.008, M["chrome"])
    for a in range(3):
        b = a * 2.094 + 0.4
        rod((at[0], at[1], STAGE_Z + 0.55), (at[0] + 0.3 * math.cos(b), at[1] + 0.3 * math.sin(b), STAGE_Z + 0.25), 0.007, M["chrome"])


def drums(M, at):
    """A drum kit on a low riser, facing the room."""
    x, y = at
    top = STAGE_Z + 0.25
    span("riser", (x - 1.25, y - 0.95, STAGE_Z), (x + 1.25, y + 0.95, top), M["kit"])
    box("riser_led", (2.4, 0.012, 0.012), (x, y - 0.955, top - 0.04), M["strip"])
    drum(M, 0.29, 0.42, (x, y - 0.5, top + 0.3), (math.pi / 2, 0, 0)).rotation_euler = (-math.pi / 2, 0, 0)
    drum(M, 0.15, 0.2, (x - 0.24, y - 0.42, top + 0.72), (0.5, -0.2, 0))
    drum(M, 0.165, 0.22, (x + 0.2, y - 0.42, top + 0.72), (0.5, 0.2, 0))
    drum(M, 0.18, 0.15, (x - 0.52, y - 0.05, top + 0.56))
    rod((x - 0.52, y - 0.05, top), (x - 0.52, y - 0.05, top + 0.56), 0.012, M["chrome"])
    drum(M, 0.21, 0.38, (x + 0.6, y + 0.02, top + 0.26))
    for a in range(3):
        b = a * 2.094
        rod((x + 0.6 + 0.2 * math.cos(b), y + 0.02 + 0.2 * math.sin(b), top), (x + 0.6 + 0.2 * math.cos(b), y + 0.02 + 0.2 * math.sin(b), top + 0.4), 0.007, M["chrome"])
    cymbal(M, 0.18, (x - 0.85, y - 0.1, top + 0.8))
    cymbal(M, 0.18, (x - 0.85, y - 0.1, top + 0.83))
    cymbal(M, 0.24, (x - 0.55, y - 0.55, top + 1.12), 0.25)
    cymbal(M, 0.27, (x + 0.72, y - 0.45, top + 1.08), -0.22)
    cymbal(M, 0.25, (x + 1.0, y + 0.1, top + 0.95), -0.15)
    cyl("drum_seat", 0.17, 0.07, (x, y + 0.35, top + 0.48), M["leather"])
    cyl("drum_seat_post", 0.02, 0.48, (x, y + 0.35, top), M["chrome"], 10)


def viola(M, at):
    """A guitar waiting on its stand."""
    x, y = at
    outline = []
    steps = 40
    for i in range(steps + 1):  # right side from the bottom up, then the left side back down
        v = -0.27 + 0.56 * i / steps
        low = 0.19 * math.sqrt(max(0.0, 1 - ((v + 0.08) / 0.19) ** 2))
        high = 0.145 * math.sqrt(max(0.0, 1 - ((v - 0.15) / 0.14) ** 2))
        outline.append((max(low, high, 0.085 if -0.05 < v < 0.2 else 0.0), v))
    shape = [(w, v) for w, v in outline] + [(-w, v) for w, v in reversed(outline)]
    body = prism("viola", shape, -0.045, 0.045, M["spruce"])
    hole = lathe("viola_hole", [(0, 0.0465), (0.045, 0.0465)], M["ebony"], 24)
    neck = box("viola_neck", (0.05, 0.6, 0.022), (0, 0.56, 0.04), M["ebony"])
    head = box("viola_head", (0.075, 0.17, 0.02), (0, 0.93, 0.03), M["ebony"])
    bridge = box("viola_bridge", (0.13, 0.025, 0.012), (0, -0.12, 0.05), M["ebony"])
    hole.location = (0, 0.08, 0)
    holder = bpy.data.objects.new("viola", None)
    bpy.context.scene.collection.objects.link(holder)
    for part in (body, hole, neck, head, bridge):
        part.parent = holder
    holder.location = (x, y, STAGE_Z + 0.36)
    holder.rotation_euler = (math.radians(78), 0, math.radians(8))
    rod((x - 0.2, y + 0.16, STAGE_Z), (x, y + 0.12, STAGE_Z + 0.75), 0.008, M["chrome"])
    rod((x + 0.2, y + 0.16, STAGE_Z), (x, y + 0.12, STAGE_Z + 0.75), 0.008, M["chrome"])
    rod((x, y - 0.2, STAGE_Z), (x, y + 0.12, STAGE_Z + 0.75), 0.008, M["chrome"])
    rod((x - 0.14, y - 0.05, STAGE_Z + 0.1), (x + 0.14, y - 0.05, STAGE_Z + 0.1), 0.008, M["chrome"])


def chandelier(M, at, radius):
    """A brass ring that glows on the inside."""
    x, y, z = at
    verts, faces, around = [], [], 64
    for i in range(around):
        a = 2 * math.pi * i / around
        for r, dz in ((radius, -0.035), (radius + 0.02, -0.035), (radius + 0.02, 0.035), (radius, 0.035)):
            verts.append((r * math.cos(a), r * math.sin(a), dz))
    for i in range(around):
        j = (i + 1) % around
        for k in range(4):
            faces.append((i * 4 + k, j * 4 + k, j * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4))
    add("chandelier", verts, faces, M["brass"], smooth=False).location = at
    verts, faces = [], []
    for i in range(around):
        a = 2 * math.pi * i / around
        verts += [((radius - 0.004) * math.cos(a), (radius - 0.004) * math.sin(a), -0.022), ((radius - 0.004) * math.cos(a), (radius - 0.004) * math.sin(a), 0.022)]
    for i in range(around):
        j = (i + 1) % around
        faces.append((i * 2, j * 2, j * 2 + 1, i * 2 + 1))
    add("chandelier_glow", verts, faces, M["halo"]).location = at
    for a in range(3):
        b = a * 2.094 + 0.5
        rod((x + radius * math.cos(b), y + radius * math.sin(b), z + 0.03), (x + 0.05 * math.cos(b), y + 0.05 * math.sin(b), ROOM_Z - 0.32), 0.003, M["brass"])


def sign(M, at):
    """The house name in lit letters."""
    x0, y, z0 = at
    height, thick, gap = 0.7, 0.05, 0.19
    widths = [0.7, thick, 0.39, 0.39, 0.7]
    total = sum(widths) + gap * 4
    cursor = x0 - total / 2

    def stroke(p, q):
        (px, pz), (qx, qz) = p, q
        length = math.hypot(qx - px, qz - pz)
        box("letter", (length + thick * 0.4, 0.025, thick), ((px + qx) / 2, y, (pz + qz) / 2), M["neon"], rot=(0, -math.atan2(qz - pz, qx - px), 0))

    half = thick / 2
    w = widths[0]
    stroke((cursor + half * 0.6, z0 + height), (cursor + w / 2, z0 + half))  # V
    stroke((cursor + w / 2, z0 + half), (cursor + w - half * 0.6, z0 + height))
    cursor += w + gap
    stroke((cursor + half, z0), (cursor + half, z0 + height))  # I
    cursor += thick + gap
    for _ in range(2):  # L L
        stroke((cursor + half, z0), (cursor + half, z0 + height))
        stroke((cursor + half, z0 + half), (cursor + widths[2], z0 + half))
        cursor += widths[2] + gap
    w = widths[4]
    stroke((cursor + half * 0.6, z0), (cursor + w / 2, z0 + height - half))  # A without its bar
    stroke((cursor + w / 2, z0 + height - half), (cursor + w - half * 0.6, z0))
    text("prime", "PRIME", 0.3, (x0, y, z0 - 0.42), M["neon"], spacing=2.1, depth=0.012, font=FONT_SIGN)
    for side in (-1, 1):
        box("rule", (0.42, 0.02, 0.02), (x0 + side * 1.36, y, z0 - 0.42), M["neon"])


def can(M, loc, aim, group, watts, cone, beam=False):
    """One stage lamp: its body, its bright lens and the light it throws."""
    loc, aim = Vector(loc), Vector(aim)
    way = (aim - loc).normalized()
    body = lathe("can", [(0.092, 0), (0.105, 0.05), (0.105, 0.26), (0.07, 0.3), (0, 0.3)], M["kit"], 20)
    body.location = loc - way * 0.02
    body.rotation_euler = (-way).to_track_quat("Z", "Y").to_euler()
    lens = lathe("lens", [(0, 0), (0.088, 0)], M["lensA" if group == "stageA" else "lensB"], 20)
    lens.location = loc - way * 0.035
    lens.rotation_euler = way.to_track_quat("Z", "Y").to_euler()
    rod(loc - way * 0.15 + Vector((0, 0, 0.0)), loc - way * 0.15 + Vector((0, 0, 0.22)), 0.012, M["steel"])
    lamp("stage_lamp", "SPOT", group, loc + way * 0.02, watts, aim=aim, size=0.06, cone=cone)
    if beam:
        BEAMS.append({"group": group, "from": list(loc), "to": list(aim)})


def truss(M, y, z, half):
    for dy in (-0.14, 0.14):
        for dz in (-0.14, 0.14):
            rod((-half, y + dy, z + dz), (half, y + dy, z + dz), 0.024, M["steel"])
    x, flip = -half, 1
    while x < half - 0.01:
        nxt = min(x + 0.28, half)
        for dy in (-0.14, 0.14):
            rod((x, y + dy, z - 0.14 * flip), (nxt, y + dy, z + 0.14 * flip), 0.011, M["steel"])
        for dz in (-0.14, 0.14):
            rod((x, y - 0.14 * flip, z + dz), (nxt, y + 0.14 * flip, z + dz), 0.011, M["steel"])
        x, flip = nxt, -flip
    for side in (-1, 1):
        rod((side * (half - 0.3), y, z + 0.14), (side * (half - 0.3), y, ROOM_Z), 0.014, M["steel"])


def rig(M):
    """Two trusses: the front one lights the band, the back one throws beams over the room."""
    front_y, front_z = 14.9, 3.92
    truss(M, front_y, front_z, 4.6)
    for i in range(8):
        x = -3.85 + i * 1.1
        group = "stageA" if i % 2 == 0 else "stageB"
        can(M, (x, front_y, front_z - 0.3), (x * 0.72, 18.9, STAGE_Z + 1.1), group, 2600, 34, beam=True)
    back_y, back_z = 19.15, 4.0
    truss(M, back_y, back_z, 4.0)
    for i in range(6):
        x = -3.25 + i * 1.3
        group = "stageB" if i % 2 == 0 else "stageA"
        can(M, (x, back_y, back_z - 0.3), (x * 1.5, 13.4, 0.0), group, 2200, 26, beam=True)


def stool_at(M, at, turn=0.0, seat_z=0.76, kind="stools"):
    x, y = at
    lathe("seat", [(0, 0), (0.17, 0), (0.19, 0.02), (0.19, 0.055), (0.17, 0.075), (0, 0.075)], M["leather"], 24, (x, y, seat_z))
    cyl("post", 0.024, seat_z - 0.02, (x, y, 0.02), M["iron"], 12)
    cyl("foot", 0.2, 0.02, (x, y, 0), M["iron"], 28)
    ring("rest", 0.15, 0.009, (x, y, 0.3), M["brass"])
    for a in range(3):
        b = turn + a * 2 * math.pi / 3
        rod((x, y, 0.3), (x + 0.15 * math.cos(b), y + 0.15 * math.sin(b), 0.3), 0.007, M["brass"])
    if kind:
        PLAN[kind].append([round(x, 2), round(y, 2)])


def candle(M, at):
    x, y, z = at
    lathe("holder", [(0, 0), (0.035, 0), (0.04, 0.07), (0.036, 0.07), (0.032, 0.008), (0, 0.008)], M["glass"][4], 16, (x, y, z))
    cyl("wax", 0.026, 0.035, (x, y, z + 0.009), M["wax"], 12)
    lathe("flame", [(0, 0), (0.006, 0.006), (0.004, 0.02), (0, 0.028)], M["flame"], 8, (x, y, z + 0.046))
    lamp("candle", "POINT", "led", (x, y, z + 0.075), 1.6, (1.0, 0.55, 0.22), size=0.02)


def tables(M):
    number = 0
    for row, y in enumerate((7.2, 9.7, 12.2)):
        for x in (-2.75, -1.25, 1.25, 2.75):
            number += 1
            x2, y2 = x + random.uniform(-0.12, 0.12), y + random.uniform(-0.15, 0.15)
            lathe("top", [(0, 0), (0.33, 0), (0.36, 0.012), (0.36, 0.03), (0, 0.03)], M["stone"], 32, (x2, y2, 1.04))
            ring("top_edge", 0.36, 0.008, (x2, y2, 1.055), M["brass"])
            cyl("column", 0.035, 1.02, (x2, y2, 0.02), M["iron"], 14)
            cyl("base", 0.27, 0.02, (x2, y2, 0), M["iron"], 32)
            candle(M, (x2 + 0.05, y2 - 0.04, 1.07))
            start = random.uniform(0, 6.28)
            for k in range(random.choice((2, 2, 3))):
                a = start + k * 2.3 + random.uniform(-0.2, 0.2)
                stool_at(M, (x2 + 0.62 * math.cos(a), y2 + 0.62 * math.sin(a)), a, kind=None)
            PLAN["tables"].append({"id": f"M{number}", "x": round(x2, 2), "y": round(y2, 2), "seats": 4})


def bottle_shapes(M):
    profiles = [
        [(0, 0), (0.037, 0), (0.037, 0.18), (0.03, 0.215), (0.014, 0.245), (0.013, 0.305), (0.016, 0.31), (0.016, 0.32), (0, 0.32)],
        [(0, 0), (0.044, 0), (0.044, 0.15), (0.034, 0.19), (0.016, 0.205), (0.015, 0.26), (0.018, 0.265), (0, 0.27)],
        [(0, 0), (0.03, 0), (0.058, 0.03), (0.062, 0.08), (0.048, 0.125), (0.018, 0.155), (0.016, 0.2), (0.019, 0.205), (0, 0.21)],
        [(0, 0), (0.029, 0), (0.029, 0.23), (0.02, 0.265), (0.012, 0.285), (0.012, 0.35), (0.015, 0.355), (0, 0.36)],
    ]
    shapes = []
    for i, profile in enumerate(profiles):
        for k, mat in enumerate(M["glass"]):
            obj = lathe(f"bottle{i}{k}", profile, mat, 16)
            obj.hide_render = True
            shapes.append(obj)
    return shapes


def bar(M):
    """Along the left wall: marble counter, backlit shelves, lamps over the guests."""
    y0, y1, face = 4.6, 12.4, -4.7
    span("bar_plinth", (-5.3, y0 + 0.06, 0), (face - 0.1, y1 - 0.06, 0.12), M["kit"])
    span("bar_front", (-5.3, y0, 0.12), (face, y1, 1.08), M["marble"])
    span("bar_top", (-5.48, y0 - 0.1, 1.08), (face + 0.16, y1 + 0.1, 1.13), M["stone"], bevel=0.008)
    span("bar_top_edge", (face + 0.158, y0 - 0.1, 1.085), (face + 0.166, y1 + 0.1, 1.125), M["brass"])
    box("bar_led", (0.02, y1 - y0 - 0.1, 0.008), (face + 0.07, (y0 + y1) / 2, 1.076), M["strip"])
    box("bar_led_low", (0.02, y1 - y0 - 0.2, 0.008), (face - 0.04, (y0 + y1) / 2, 0.116), M["strip"])
    rod((face + 0.2, y0 + 0.2, 0.22), (face + 0.2, y1 - 0.2, 0.22), 0.02, M["brass"])
    for y in (y0 + 0.4, (y0 + y1) / 2, y1 - 0.4):
        rod((face + 0.2, y, 0.22), (face, y, 0.22), 0.012, M["brass"])
    for a, b in ((y0, y0 + 0.6), (y1 - 0.6, y1)):  # the counter turns back to the wall at both ends
        span("bar_end", (-ROOM_X, a, 0.12), (-5.3, b, 1.08), M["marble"])
        span("bar_end_top", (-ROOM_X, a - 0.1, 1.08), (-5.3, b + 0.1, 1.13), M["stone"])

    # back bar
    wall = -ROOM_X
    span("back_base", (wall, y0 + 0.5, 0), (wall + 0.55, y1 - 0.5, 0.92), M["wood"])
    span("back_top", (wall, y0 + 0.45, 0.92), (wall + 0.6, y1 - 0.45, 0.96), M["stone"])
    span("back_light", (wall + 0.01, y0 + 0.6, 1.02), (wall + 0.03, y1 - 0.6, 3.05), M["onyx"])
    for x0, x1, z0, z1, a, b in ((0, 0.06, 0.98, 1.02, y0 + 0.55, y1 - 0.55), (0, 0.06, 3.05, 3.1, y0 + 0.55, y1 - 0.55)):
        span("back_frame", (wall + x0, a, z0), (wall + x1, b, z1), M["brass"])
    for y in (y0 + 0.55, y0 + 0.55 + (y1 - y0 - 1.1) / 3, y0 + 0.55 + 2 * (y1 - y0 - 1.1) / 3, y1 - 0.6):
        span("back_post", (wall, y, 0.98), (wall + 0.3, y + 0.05, 3.1), M["brass"])
    shapes = bottle_shapes(M)
    for z in (1.5, 2.02, 2.54):
        span("shelf", (wall + 0.03, y0 + 0.6, z - 0.02), (wall + 0.3, y1 - 0.6, z), M["stone"])
        span("shelf_edge", (wall + 0.3, y0 + 0.6, z - 0.022), (wall + 0.306, y1 - 0.6, z + 0.002), M["brass"])
        y = y0 + 0.72
        while y < y1 - 0.7:
            shape = random.choice(shapes)
            twin = copy(shape, (wall + 0.17 + random.uniform(-0.03, 0.03), y, z), random.uniform(0, 6.28))
            twin.hide_render = False
            y += random.uniform(0.115, 0.17)
    y = y0 + 0.8
    while y < y1 - 0.8:
        if random.random() < 0.7:
            twin = copy(random.choice(shapes), (wall + 0.33 + random.uniform(-0.05, 0.05), y, 0.96), random.uniform(0, 6.28))
            twin.hide_render = False
        y += random.uniform(0.13, 0.3)

    for i in range(6):  # lamps over the counter
        y = y0 + 0.9 + i * (y1 - y0 - 1.8) / 5
        x = face - 0.28
        lathe("shade", [(0.012, 0.3), (0.03, 0.27), (0.075, 0.03), (0.08, 0), (0.073, 0), (0.068, 0.03), (0.026, 0.262)], M["brass"], 24, (x, y, 2.15))
        rod((x, y, 2.44), (x, y, ROOM_Z), 0.004, M["kit"])
        lathe("bulb", [(0, 0.02), (0.022, 0.035), (0.028, 0.06), (0.018, 0.09), (0.012, 0.11)], M["bulb"], 12, (x, y, 2.15))
        lamp("pendant", "POINT", "bar", (x, y, 2.13), 38, (1.0, 0.68, 0.36), size=0.03)
    for i in range(9):
        stool_at(M, (face + 0.52, y0 + 0.5 + i * (y1 - y0 - 1.0) / 8), 0.4 * i)
    PLAN["bar"] = {"x0": -ROOM_X, "x1": face + 0.16, "y0": y0 - 0.1, "y1": y1 + 0.1}


def lounge(M):
    """Along the right wall: a raised floor with three velvet booths."""
    y0, y1, edge = 3.6, 12.0, 3.7
    span("lounge_floor", (edge, y0, 0), (ROOM_X, y1, 0.16), M["floor"])
    span("lounge_nose", (edge - 0.012, y0, 0.12), (edge, y1, 0.165), M["brass"])
    box("lounge_led", (0.01, y1 - y0, 0.012), (edge - 0.02, (y0 + y1) / 2, 0.1), M["strip"])
    slat_wall(M, (0, y0 - 0.6, 0.16), (0, y1 + 0.6, ROOM_Z - 0.3), "y", ROOM_X - 0.03, every=1.4)
    for i, yc in enumerate((5.0, 7.8, 10.6)):
        back = ROOM_X - 0.1
        span("sofa_base", (back - 0.9, yc - 1.25, 0.16), (back, yc + 1.25, 0.34), M["wood"])
        span("sofa_seat", (back - 0.92, yc - 1.25, 0.34), (back - 0.2, yc + 1.25, 0.58), M["velvet"], bevel=0.035)
        for side in (-1, 1):
            span("sofa_arm_base", (back - 2.0, yc + side * 1.25 - (0.75 if side > 0 else 0), 0.16), (back - 0.9, yc + side * 1.25 + (0.75 if side < 0 else 0), 0.34), M["wood"])
            span("sofa_arm", (back - 2.0, yc + side * 1.25 - (0.72 if side > 0 else -0.2), 0.34), (back - 0.9, yc + side * 1.25 - (0.2 if side > 0 else -0.72), 0.58), M["velvet"], bevel=0.035)
            flute = None
            for k in range(6):  # fluted backs along the sides
                at = (back - 1.9 + k * 0.2, yc + side * 1.14, 0.9)
                if flute is None:
                    flute = box("flute_side", (0.19, 0.2, 0.74), at, M["velvet"], bevel=0.07)
                else:
                    copy(flute, at)
        flute = None
        for k in range(12):
            at = (back - 0.1, yc - 1.15 + k * 0.209, 0.9)
            if flute is None:
                flute = box("flute", (0.2, 0.2, 0.74), at, M["velvet"], bevel=0.07)
            else:
                copy(flute, at)
        tx = back - 1.45
        lathe("low_top", [(0, 0), (0.44, 0), (0.47, 0.012), (0.47, 0.035), (0, 0.035)], M["marble"], 36, (tx, yc, 0.58))
        ring("low_edge", 0.47, 0.008, (tx, yc, 0.598), M["brass"])
        cyl("low_post", 0.05, 0.4, (tx, yc, 0.18), M["iron"], 16)
        cyl("low_base", 0.3, 0.02, (tx, yc, 0.16), M["iron"], 32)
        candle(M, (tx - 0.08, yc + 0.06, 0.615))
        PLAN["booths"].append({"id": f"L{i + 1}", "x": round(tx, 2), "y": yc, "seats": 8})
    for yc in (3.7, 6.4, 9.2, 11.9):  # lamps on the wall between the booths
        x = ROOM_X - 0.09
        cyl("sconce_arm", 0.02, 0.5, (x, yc, 1.95), M["brass"], 12)
        lathe("sconce_glow", [(0, 0), (0.035, 0.02), (0.045, 0.08), (0.03, 0.14), (0, 0.16)], M["sconce"], 12, (x, yc, 2.45))
        lamp("sconce", "POINT", "house", (x - 0.06, yc, 2.5), 26, (1.0, 0.7, 0.4), size=0.04)
    PLAN["lounge"] = {"x0": edge, "x1": ROOM_X, "y0": y0, "y1": y1}


def house(M):
    """Working lights in the ceiling, and the door wall."""
    for x in (-5.0, -2.5, 0.0, 2.5, 5.0):
        for y in (1.6, 4.3, 7.0, 9.7, 12.4):
            lathe("downlight", [(0, 0), (0.05, 0)], M["down"], 12, (x, y, ROOM_Z - 0.34))
            cyl("downlight_can", 0.06, 0.3, (x, y, ROOM_Z - 0.335), M["kit"], 12)
            lamp("down", "SPOT", "house", (x, y, ROOM_Z - 0.36), 420, (1.0, 0.78, 0.55), aim=(x, y, 0), size=0.04, cone=62)
    text("tagline", "LIVE MUSIC  ·  COCKTAILS  ·  GOOD VIBES", 0.3, (0, 0.075, 2.85), M["neon"], spacing=1.5, rot=(math.pi / 2, 0, math.pi))
    span("door", (-1.1, 0, 0), (1.1, 0.05, 2.5), M["wood"])
    span("door_frame", (-1.16, 0, 0), (1.16, 0.03, 2.56), M["brass"])
    slat_wall(M, (-ROOM_X, 0, 0), (-1.5, 0, ROOM_Z - 0.3), "x", 0.03, every=1.3)
    slat_wall(M, (1.5, 0, 0), (ROOM_X, 0, ROOM_Z - 0.3), "x", 0.03, every=1.3)
    PLAN["stage"] = {"half": 4.2, "y0": ARC_Y - ARC_R, "side": 16.6, "y1": ROOM_Y, "radius": ARC_R, "centre": ARC_Y}
    PLAN["door"] = {"x0": -1.1, "x1": 1.1}


# Where each picture is taken from: position, what it looks at, lens in mm
VIEWS = {
    "palco": ((0.3, 8.4, 1.5), (0.0, 18.5, 2.3), 23),
    "palcotall": ((0.2, 8.4, 1.5), (0.0, 18.5, 1.45), 42),  # the stage again, upright, for phones
    "bar": ((-2.0, 3.3, 1.45), (-6.3, 9.6, 1.2), 24),
    "lounge": ((0.3, 1.7, 1.5), (5.2, 10.5, 1.0), 24),
    "salao": ((-1.2, 17.3, 2.5), (0.6, 4.0, 0.25), 20),
}


def camera(view):
    eye, look, lens = VIEWS[view]
    data = bpy.data.cameras.get("cam") or bpy.data.cameras.new("cam")
    obj = bpy.data.objects.get("cam")
    if obj is None:
        obj = bpy.data.objects.new("cam", data)
        bpy.context.scene.collection.objects.link(obj)
    data.lens, data.sensor_width, data.clip_start, data.clip_end = lens, 36, 0.05, 60
    obj.location = eye
    obj.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = obj
    return obj


def solo(group):
    """Switch on one light circuit and put out the others. "all" lights everything."""
    for name in GROUPS:
        on = group in (name, "all")
        for socket, strength in EMIT[name]:
            socket.default_value = strength if on else 0.0
        for light, watts in LAMPS[name]:
            light.energy = watts if on else 0.0
