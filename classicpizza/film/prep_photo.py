# The film's pizza wears the same photographic picture as the homepage (v2/site/media/hero.webp). Writes pizza_col.png.
import os

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
plate = np.asarray(Image.open(HERE + "/../v2/site/media/hero.webp").convert("RGB"))
size = plate.shape[0]
R = size * 440 / 1024  # the pizza's radius in that picture
n = 1000  # the same size as the map of the toppings' height, relief.npy
yy, xx = np.mgrid[0:n, 0:n]
u, v = (xx + 0.5) * 2 / n - 1, (yy + 0.5) * 2 / n - 1
# carry the crust's colour outward, so the 3D rim never shows the pan
k = np.minimum(1, 0.962 / np.maximum(np.hypot(u, v), 1e-6))
x, y = (size / 2 + u * k * R - 0.5), (size / 2 + v * k * R - 0.5)
i, j = x.astype(int), y.astype(int)
fx, fy = (x - i)[..., None], (y - j)[..., None]
at = lambda a, b: plate[b, a].astype(float)
picture = (at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy
Image.fromarray((picture + 0.5).astype("uint8")).save(HERE + "/pizza_col.png")
