"""Makes a photo four times larger with Real-ESRGAN x4plus (BSD licence). HERO_ENLARGER is the file RealESRGAN_x4plus.pth."""

import os

import numpy as np
import torch
import torch.nn.functional as F
from torch import nn

from shapes import WORK

WEIGHTS = os.environ.get("HERO_ENLARGER", WORK + "RealESRGAN_x4plus.pth")


class Dense(nn.Module):
    def __init__(self, f=64, g=32):
        super().__init__()
        for i in range(5):
            setattr(self, f"conv{i + 1}", nn.Conv2d(f + i * g, g if i < 4 else f, 3, 1, 1))

    def forward(self, x):
        c = [x]
        for i in range(4):
            c.append(F.leaky_relu(getattr(self, f"conv{i + 1}")(torch.cat(c, 1)), 0.2))
        return self.conv5(torch.cat(c, 1)) * 0.2 + x


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = Dense(), Dense(), Dense()

    def forward(self, x):
        return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x


class Net(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv_first = nn.Conv2d(3, 64, 3, 1, 1)
        self.body = nn.Sequential(*[Block() for _ in range(23)])
        for n in ("conv_body", "conv_up1", "conv_up2", "conv_hr"):
            setattr(self, n, nn.Conv2d(64, 64, 3, 1, 1))
        self.conv_last = nn.Conv2d(64, 3, 3, 1, 1)

    def forward(self, x):
        x = self.conv_first(x)
        x = x + self.conv_body(self.body(x))
        for c in (self.conv_up1, self.conv_up2):
            x = F.leaky_relu(c(F.interpolate(x, scale_factor=2)), 0.2)
        return self.conv_last(F.leaky_relu(self.conv_hr(x), 0.2))


def enlarge(a, tile=256, pad=16):
    net = Net()
    net.load_state_dict(torch.load(WEIGHTS, weights_only=True)["params_ema"])
    net.eval()
    h, w = a.shape[:2]
    x = F.pad(torch.from_numpy(a).permute(2, 0, 1)[None], (pad,) * 4, mode="reflect")
    o = np.zeros((h * 4, w * 4, 3), np.float32)
    with torch.inference_mode(), torch.autocast("cpu", torch.bfloat16):
        for y in range(0, h, tile):
            for z in range(0, w, tile):
                q = net(x[:, :, y : y + tile + 2 * pad, z : z + tile + 2 * pad]).float()[0].permute(1, 2, 0).numpy()
                q = q[pad * 4 : -pad * 4, pad * 4 : -pad * 4]
                o[y * 4 : y * 4 + q.shape[0], z * 4 : z * 4 + q.shape[1]] = q
    return o.clip(0, 1)
