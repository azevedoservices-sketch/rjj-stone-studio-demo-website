# The film's pizza wears the same photographic picture as the homepage (v2/site/media/hero.webp).
# Writes pizza_col.png (heights are read from this one), pizza_fine.png (the picture the camera sees) and
# pizza_rim.npy (how far the crust really reaches in every direction, so the 3D pizza has the same outline).
import os

import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
plate = np.asarray(Image.open(HERE + "/../v2/site/media/hero.webp").convert("RGB")).astype(np.float32)
size = plate.shape[0]
R = size * 440 / 1024  # the pizza's radius in that picture

# from outside inwards, the first warm, light pixel is crust: the pan is dark and grey
A = 1440
turn = np.arange(A) * 2 * np.pi / A  # 0 is right, a quarter turn is up
out = np.linspace(1.03, 0.85, 600)
soft = cv2.GaussianBlur(plate, (0, 0), 1.5)
x = (size / 2 - 0.5 + np.cos(turn)[:, None] * out * R).astype(np.float32)
y = (size / 2 - 0.5 - np.sin(turn)[:, None] * out * R).astype(np.float32)
ray = cv2.remap(soft, x, y, cv2.INTER_LINEAR)
crust = (ray[..., 0] - ray[..., 2] > 45) & (ray[..., 0] > 95)
rim = out[crust.argmax(1)]
wide = np.concatenate([rim, rim, rim])
wide = np.array([np.median(wide[i - 10 : i + 11]) for i in range(A, 2 * A)])
wide = np.concatenate([wide, wide, wide])
k = np.exp(-(np.arange(-24, 25) ** 2) / (2 * 8**2))
rim = np.convolve(wide, k / k.sum(), "same")[A : 2 * A]
np.save(HERE + "/pizza_rim.npy", rim.astype(np.float32))
print("the crust reaches from %.3f to %.3f of the radius" % (rim.min(), rim.max()))


def picture(n):
    yy, xx = np.mgrid[0:n, 0:n]
    u, v = (xx + 0.5) * 2 / n - 1, (yy + 0.5) * 2 / n - 1
    # past the crust, its own colour is carried outward: the 3D rim never shows the pan
    most = np.interp(np.arctan2(-v, u) % (2 * np.pi), np.append(turn, 2 * np.pi), np.append(rim, rim[0])) - 0.016
    k = np.minimum(1, most / np.maximum(np.hypot(u, v), 1e-6))
    x, y = size / 2 + u * k * R - 0.5, size / 2 + v * k * R - 0.5
    return Image.fromarray(
        cv2.remap(plate, x.astype(np.float32), y.astype(np.float32), cv2.INTER_CUBIC).clip(0, 255).astype("uint8")
    )


picture(1000).save(HERE + "/pizza_col.png")  # the same size as the map of the toppings' height, relief.npy
picture(1600).save(HERE + "/pizza_fine.png")
