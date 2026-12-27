"""The empty steel pan under the hero pizza. pan.py out.png res samples   (frame: 1 = pizza radius, picture is 2.3272 wide so the pizza is 0.4297 of it)"""

import os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT + "/v2/render")
from lab import *

out, res, smp = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
studio(0.5, 17)
setup(smp)
sc.render.film_transparent = False
camera(1024 / 440, res)
# section of the pan, from the middle outwards: floor, bend, wall, rolled rim
prof = [(0, 0), (0.5, 0), (0.9, 0.0), (1.0, 0.002), (1.03, 0.012), (1.045, 0.04), (1.052, 0.09), (1.058, 0.128)]
c, q = (1.08, 0.13), 0.02
prof += [(c[0] + q * math.cos(a), c[1] + q * math.sin(a)) for a in np.linspace(math.pi, -0.7 * math.pi, 26)]
n = 720
t = np.linspace(0, 2 * math.pi, n, endpoint=False)
g = Noise(4)
V = []
for r, z in prof:
    x, y = np.cos(t), np.sin(t)
    w = 0.0016 * g(np.stack([x, y, x * 0 + z], 1), 2.2) * (r > 0.95)
    V.append(np.stack([(r + w) * x, (r + w) * y, z + w * 0.8], 1))
V = np.concatenate(V)
I = np.arange(len(prof) * n).reshape(len(prof), n)
F = np.stack([I[:-1], I[1:], np.roll(I[1:], -1, 1), np.roll(I[:-1], -1, 1)], -1).reshape(-1, 4)
m = pbr("steel", (38, 33, 31), 0.42, spec=0.6)
nt = m.node_tree
N, L = nt.nodes, nt.links
b = N["Principled BSDF"]
b.inputs["Metallic"].default_value = 0.75
tc = N.new("ShaderNodeTexCoord")


def noise(scale, detail, rough=0.6):
    a = N.new("ShaderNodeTexNoise")
    a.inputs["Scale"].default_value = scale
    a.inputs["Detail"].default_value = detail
    a.inputs["Roughness"].default_value = rough
    L.new(tc.outputs["Object"], a.inputs["Vector"])
    return a.outputs["Fac"]


def ramp(src, a, b_, c0, c1):
    r = N.new("ShaderNodeValToRGB")
    e = r.color_ramp.elements
    e[0].position, e[1].position = a, b_
    e[0].color, e[1].color = c0, c1
    L.new(src, r.inputs[0])
    return r.outputs[0]


geo = N.new("ShaderNodeSeparateXYZ")
L.new(tc.outputs["Object"], geo.inputs[0])
# baked-on seasoning on the floor and wall, bare worn metal on top of the rim
season = ramp(noise(7, 8), 0.35, 0.7, L4((26, 21, 19)), L4((58, 47, 41)))
worn = ramp(noise(26, 10, 0.7), 0.38, 0.62, L4((74, 68, 64)), L4((168, 160, 152)))
top = ramp(geo.outputs["Z"], 0.118, 0.138, (0, 0, 0, 1), (1, 1, 1, 1))
mix = N.new("ShaderNodeMix")
mix.data_type = "RGBA"
L.new(top, mix.inputs["Factor"])
L.new(season, mix.inputs["A"])
L.new(worn, mix.inputs["B"])
L.new(mix.outputs["Result"], b.inputs["Base Color"])
L.new(ramp(noise(40, 8), 0.3, 0.75, (0.3, 0.3, 0.3, 1), (0.62, 0.62, 0.62, 1)), b.inputs["Roughness"])
bp = N.new("ShaderNodeBump")
bp.inputs["Strength"].default_value = 0.25
bp.inputs["Distance"].default_value = 0.004
L.new(noise(55, 6), bp.inputs["Height"])
L.new(bp.outputs[0], b.inputs["Normal"])
mesh("pan", V, F, m)
P = np.array([[-4, -4, -0.004], [4, -4, -0.004], [4, 4, -0.004], [-4, 4, -0.004]])
mesh("table", P, [[0, 1, 2, 3]], pbr("table", (20, 17, 16), 0.6), smooth=False)
save(out)
