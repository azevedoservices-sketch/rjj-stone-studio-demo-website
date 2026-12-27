"""The photograph is square, a screen is not: carries its own brick wall and its own table on beyond its edges.

room(photo, "wide" or "tall") gives the larger room at one pixel for each unit (the photograph is 832 units across), and how the photograph itself
is laid over it: mask (1 where it shows) and gain (which takes the glare of a window off the table)."""

import cv2
import numpy as np

UNITS = 832
EDGE = 366  # where the wall ends and the table begins
# x and y of the room's upper left corner, and how dark the room gets away from the pizza
ROOMS = {"wide": (UNITS - 2400, 0), "tall": (24, UNITS - 1760)}
# the outline of the pan where it lies on the table; the glare is only taken off outside of it
PAN = [
    (470, 398),
    (300, 409),
    (285, 411),
    (270, 416),
    (240, 418),
    (215, 420),
    (198, 427),
    (182, 434),
    (160, 444),
    (140, 450),
]
PAN += [
    (122, 458),
    (110, 465),
    (95, 470),
    (84, 471),
    (80, 478),
    (76, 487),
    (65, 494),
    (55, 505),
    (45, 517),
    (38, 527),
    (33, 540),
]
PAN += [
    (30.5, 555),
    (32, 575),
    (38, 590),
    (50, 607),
    (62, 619),
    (70, 630),
    (78, 645),
    (90, 660),
    (110, 678),
    (130, 690),
]
PAN += [(150, 699), (180, 712), (210, 720), (250, 728), (300, 734), (400, 738), (832, 738), (832, 398)]
# a clean piece of wall: two bricks wide, two courses high. Its ends melt into each other, so it repeats without a seam
WALL_X, WALL_Y, BRICKS, MELT = 396, 6, 2, 26

y_, x_ = np.mgrid[0:UNITS, 0:UNITS].astype(np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(a, *size, **more):
    return cv2.GaussianBlur(a, (0, 0), *size, **more)


def repeats_after(a, low, high, axis):
    """How far the wall has to be moved to lie on itself again."""
    best = (-9, 0)
    for d in range(low, high):
        u, v = np.take(a, range(a.shape[axis] - d), axis), np.take(a, range(d, a.shape[axis]), axis)
        u, v = u - u.mean(), v - v.mean()
        best = max(best, ((u * v).sum() / np.sqrt((u * u).sum() * (v * v).sum()), d))
    return best[1]


class Room:
    def __init__(self, photo):
        self.photo = (
            cv2.resize(photo, (UNITS, UNITS), interpolation=cv2.INTER_AREA) if photo.shape[1] != UNITS else photo
        )
        self.rng = np.random.default_rng(4)
        self.learn_wall()
        self.learn_table()

    def learn_wall(self):
        grey = self.photo.mean(2)
        piece = grey[4:356, 390:828]
        piece = piece - blur(piece, 45)
        self.brick, self.courses = repeats_after(piece, 130, 170, 1), repeats_after(piece, 95, 125, 0)
        height, width = self.courses, BRICKS * self.brick
        tile = self.photo[WALL_Y : WALL_Y + height + MELT, WALL_X : WALL_X + width + MELT]
        low = blur(tile, 60, borderType=cv2.BORDER_REPLICATE)
        tile = tile / low * low.mean((0, 1))  # even light
        f = smooth(0, 1, np.linspace(0, 1, MELT))[:, None, None]
        tile = np.concatenate([tile[-MELT:] * (1 - f) + tile[:MELT] * f, tile[MELT:-MELT]], 0)
        f = f.transpose(1, 0, 2)
        self.tile = np.concatenate([tile[:, -MELT:] * (1 - f) + tile[:, :MELT] * f, tile[:, MELT:-MELT]], 1)
        # the upright joints, for even and odd courses: the lightest columns
        self.joint = []
        for course in range(2):
            top = WALL_Y + course * height / 2
            row = (
                grey[int(top + 12) : int(top + height / 2 - 8), WALL_X : WALL_X + width]
                .mean(0)
                .reshape(BRICKS, self.brick)
                .mean(0)
            )
            row = blur(np.tile(row, 3)[None], 3)[0]
            self.joint.append(int(np.argmax(row[self.brick : 2 * self.brick])))

    def wall(self, x0, y0):
        X, Y = np.arange(x0, UNITS), np.arange(y0, EDGE)
        size = (len(Y), len(X))
        out = self.tile[np.ix_((Y - WALL_Y) % self.tile.shape[0], (X - WALL_X) % self.tile.shape[1])].copy()
        # no two bricks are quite the same
        chance = self.rng.normal(0, 1, (400, 400, 2)).astype(np.float32)
        light, red = np.zeros(size, np.float32), np.zeros(size, np.float32)
        for i, course in enumerate(np.floor((Y - WALL_Y) / (self.courses / 2)).astype(int)):
            brick = np.floor((X - WALL_X - self.joint[course % 2]) / self.brick).astype(int)
            light[i], red[i] = chance[course % 400, brick % 400].T
        cloudy = self.rng.normal(0, 1, (max(2, size[0] // 150 + 2), max(2, size[1] // 220 + 2))).astype(np.float32)
        cloudy = cv2.resize(cloudy, size[::-1], interpolation=cv2.INTER_CUBIC)
        out *= np.clip(1 + 0.16 * blur(light, 5) + 0.10 * cloudy, 0.55, 1.5)[..., None]
        out[..., 0] *= np.clip(1 + 0.05 * blur(red, 5), 0.85, 1.15)
        return out

    def learn_table(self):
        P = self.photo
        pan = np.zeros((UNITS, UNITS), np.uint8)
        cv2.fillPoly(pan, [np.round(np.array(PAN) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
        self.pan = pan.astype(np.float32) / 255
        wood = ((y_ >= EDGE + 3) & (cv2.dilate(self.pan, np.ones((9, 9))) < 0.01)).astype(np.float32)
        around = lambda a: blur(a, 14, borderType=cv2.BORDER_REFLECT)
        low = around(P * wood[..., None]) / np.maximum(1e-3, around(wood))[..., None]
        # the wood's own colour, away from the glare of the window: at the back, and in front of the pan
        self.back = np.median(P[EDGE + 6 : 398, 230:330], (0, 1)) * [0.84, 0.95, 1.35]
        self.front = np.median(P[715:750, 120:170], (0, 1)) * [0.88, 1.0, 1.35]
        gain = blur(np.minimum(1, self.wood(y_) / np.maximum(low, 1)), 3)
        off = ((1 - self.pan) * (y_ >= EDGE) * (1 - smooth(150, 330, x_) * (y_ > 560)))[..., None]
        self.gain = 1 - off + gain * off
        self.toned = P * (1 - off) + P * gain * off
        # its grain, mirrored so that it goes on without a seam
        piece = self.toned[752:828, 6:150]
        grain = np.clip((piece / np.maximum(blur(piece, 7, borderType=cv2.BORDER_REFLECT), 1)).mean(2), 0.72, 1.4)
        grain = np.concatenate([grain, grain[::-1]], 0)
        self.grain = np.concatenate([grain, grain[:, ::-1]], 1)

    def wood(self, y):
        t = smooth(395, 720, y)[..., None]
        return self.back * (1 - t) + self.front * t

    def table(self, x0):
        n = UNITS - EDGE
        X, Y = np.arange(x0, UNITS), np.arange(EDGE, UNITS)
        t = (Y - EDGE) / n
        lines = np.cumsum(2.1 - 1.1 * t)  # further away, the grain is finer
        lines -= lines[0]
        high, wide = self.grain.shape
        grain = np.stack(
            [
                self.grain[int(v) % high, ((X * (1.15 - 0.25 * t[i])).astype(int) + int(v) // high * 77) % wide]
                for i, v in enumerate(lines)
            ]
        )
        grain = cv2.GaussianBlur(grain.astype(np.float32), (0, 0), sigmaX=1.2, sigmaY=0.6)
        slow = self.rng.normal(0, 1, (n // 10 + 2, len(X) // 90 + 3)).astype(np.float32)
        slow = cv2.resize(cv2.GaussianBlur(slow, (3, 3), 0), (len(X), n), interpolation=cv2.INTER_CUBIC)
        fine = 1 + (grain - 1) * np.clip(0.25 + t * 1.1, 0, 1)[:, None]
        return self.wood(Y.astype(np.float32))[:, None] * fine[..., None] * (1 + 0.13 * slow)[..., None]

    def make(self, name):
        x0, y0 = ROOMS[name]
        X, Y = np.arange(x0, UNITS)[None, :], np.arange(y0, UNITS)[:, None]
        out = np.concatenate([self.wall(x0, y0), self.table(x0)], 0).astype(np.float32)
        if name == "wide":
            light = 0.62 + 0.38 * smooth(-500, 420, X)
        else:
            light = np.where(Y < EDGE, 0.45 + 0.55 * smooth(-560, 120, Y), 1.0) * (0.9 + 0.1 * smooth(24, 420, X))
        out *= light[..., None]
        edge = EDGE - y0
        # as light as the wall in the photograph
        here = out[max(0, -y0) : edge - 1, 400 - x0 : 826 - x0].mean((0, 1))
        out[:edge] *= self.photo[2 : EDGE - 8, 400:826].mean((0, 1)) / here
        # the photograph takes over: right of the dark corner on the wall; on the table everywhere but at its left edge
        mask = np.where(y_ < EDGE, smooth(385, 470, x_) * (1 - smooth(120, 165, y_)), 0)
        left = 1 - smooth(430, 500, y_)
        mask = np.maximum(
            mask, (y_ >= EDGE) * np.maximum(self.pan, np.clip((x_ - (2 + 148 * left)) / (32 + 118 * left), 0, 1))
        )
        mask = np.where((y_ > EDGE - 5) & (y_ < EDGE + 4) & (x_ < 470), blur(mask.astype(np.float32), 2), mask).astype(
            np.float32
        )
        # the strip of table behind the pan is carried on from the left, up to the pan's back rim
        rim = np.interp(x_, [300, 440, 455, 490, 520, 560, 612, 660], [404, 400, 398, 400, 405, 413, 420, 440])
        behind = (y_ >= EDGE - 6) * (1 - smooth(rim - 5, rim - 1, y_)) * (1 - smooth(500, 690, x_))
        mask = np.minimum(mask, 1 - behind)
        if y0 < 0:
            mask = mask * np.clip((y_ - 2) / 40, 0, 1)
        # the far edge of the table is out of focus, like everything that far away
        near = np.clip(1 - np.abs(np.arange(28) - 14) / 9, 0, 1)[:, None, None]
        strip = out[edge - 14 : edge + 14]
        out[edge - 14 : edge + 14] = strip * (1 - near) + blur(strip, 2.2) * near
        n = min(UNITS, UNITS - x0)
        return {
            "room": out.clip(0, 255),
            "mask": mask[:, -n:].astype(np.float32),
            "gain": self.gain[:, -n:].astype(np.float32),
            "at": (x0, y0),
        }


def room(photo, name):
    return Room(photo).make(name)
