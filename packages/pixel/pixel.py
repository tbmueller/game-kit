# From game-kit, packages/pixel.
"""A small pixel painter for Python (numpy, Pillow). Shapes are smooth curves in real pixel units,
cut to hard pixels; every surface is a ramp of flat tones with speckled seams. Nothing is blurred,
so what you see is what a doll editor would save.

The size of the picture is set before the import: PIXEL=150,228,18 is its width, its height, and the
headroom that is added to every y."""

import math
import os
import random

import numpy as np
from PIL import Image, ImageDraw

W, H, OY = (int(v) for v in os.environ.get("PIXEL", "150,228,18").split(","))
S = 6  # shapes are cut from a picture this many times as large
MID = 71.5  # what mirror() turns around

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0 + 1 / 32
DITH = np.tile(BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W]


class Bend:
    """Set Bend.at = f(x, y) -> (x, y), and everything drawn after it is bent that way: one drawing
    fits several figures."""

    at = None


def warp(x, y):
    return Bend.at(x, y) if Bend.at else (x, y)


def hexa(color):
    return tuple(int(color[i : i + 2], 16) for i in (1, 3, 5))


def lerp(p, q, t):
    return tuple(a + (b - a) * t for a, b in zip(p, q))


def spline(pts, closed=True, step=8):
    """A smooth line through the points (Catmull-Rom), as many short pieces."""
    n = len(pts)

    def point(k):
        return pts[k % n] if closed else pts[max(0, min(n - 1, k))]

    def between(p0, p1, p2, p3, t):
        return 0.5 * (
            2 * p1
            + (p2 - p0) * t
            + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
            + (3 * p1 - p0 - 3 * p2 + p3) * t**3
        )

    out = []
    for i in range(n if closed else n - 1):
        four = [point(i + k) for k in (-1, 0, 1, 2)]
        for s in range(step):
            out.append(tuple(between(*(p[axis] for p in four), s / step) for axis in (0, 1)))
    if not closed:
        out.append(pts[-1])
    return out


def _large():
    image = Image.new("L", (W * S, H * S))
    return image, ImageDraw.Draw(image)


def _shrunk(image):
    return np.asarray(image.resize((W, H), Image.BOX))


def mask(pts, smooth=True):
    """The pixels inside a shape."""
    image, draw = _large()
    corners = [warp(*p) for p in (spline(pts) if smooth else pts)]
    draw.polygon([(x * S, (y + OY) * S) for x, y in corners], fill=255)
    return _shrunk(image) > 127


def stroke(pts, w):
    """How much of each pixel a line covers, 0 to 1. w is its width, or (start, middle, end)."""
    image, draw = _large()
    dots = [warp(*p) for p in spline(pts, False, 14)]
    start, middle, end = w if isinstance(w, tuple) else (w, w, w)
    for i, (x, y) in enumerate(dots):
        t = i / (len(dots) - 1)
        width = (
            start + (middle - start) * t * 2 if t < 0.5 else middle + (end - middle) * (t * 2 - 1)
        )
        r = width * S / 2
        draw.ellipse([x * S - r, (y + OY) * S - r, x * S + r, (y + OY) * S + r], fill=255)
    return _shrunk(image) / 255.0


def shift(m, dx, dy):
    out = np.zeros_like(m)
    h, w = m.shape
    to = slice(max(0, dy), h + min(0, dy)), slice(max(0, dx), w + min(0, dx))
    source = slice(max(0, -dy), h + min(0, -dy)), slice(max(0, -dx), w + min(0, -dx))
    out[to] = m[source]
    return out


def edge(m):
    """The outermost pixels of a mask."""
    return m & ~(shift(m, 1, 0) & shift(m, -1, 0) & shift(m, 0, 1) & shift(m, 0, -1))


def mirror(m, c=MID):
    out = np.zeros_like(m)
    k = int(c * 2)
    out[:, : k + 1] = m[:, k::-1]
    return out


class Layer:
    def __init__(self):
        self.a = np.zeros((H, W, 4), np.uint8)

    def put(self, m, c):
        self.a[m] = (*hexa(c), 255) if isinstance(c, str) else c

    def paint(
        self, m, ramp, folds=(), base=0.62, round_=3, dith=0.55, line=None, lit=True, extra=None
    ):
        """ramp: dark to light. folds: (points, width, strength), minus for shadow.
        line: outline color, or None"""
        n = len(ramp)
        tone = np.full((H, W), base)
        # bands that hug the outline: shade low and right, light high and left
        for k in range(1, round_ + 1):
            tone[m & ~shift(m, -k, 0)] -= 0.30 / round_
            tone[m & ~shift(m, 0, -k)] -= 0.14 / round_
            if lit:
                tone[m & ~shift(m, k, 0)] += 0.10 / round_
                tone[m & ~shift(m, 0, k)] += 0.12 / round_
        for pts, width, strength in folds:
            tone += stroke(pts, width) * strength
        if extra is not None:
            tone += extra
        step = np.clip(np.floor(tone * n + (DITH - 0.5) * dith), 0, n - 1).astype(int)
        colors = np.array([(*hexa(c), 255) for c in ramp], np.uint8)
        self.a[m] = colors[step][m]
        if line:
            self.put(edge(m), line)
        return self

    def under(self, other):
        below = other.a.copy()
        painted = self.a[..., 3] > 0
        below[painted] = self.a[painted]
        self.a = below
        return self

    def over(self, other):
        painted = other.a[..., 3] > 0
        self.a[painted] = other.a[painted]
        return self

    def dots(self, rows, x, y, key):
        """Pixels placed by hand: rows of text, and key says which color a letter is."""
        half = len(rows[0]) / 2
        left = round(warp(x + half, y)[0] - half) if Bend.at else x
        for j, row in enumerate(rows):
            for i, letter in enumerate(row):
                if letter in key and 0 <= y + j + OY < H and 0 <= left + i < W:
                    self.a[y + j + OY, left + i] = (*hexa(key[letter]), 255)
        return self

    def img(self):
        return Image.fromarray(self.a)


def cut(layer, m):
    layer.a[m] = 0
    return layer


def outline(layer, c):
    """A line just outside whatever is painted."""
    m = layer.a[..., 3] > 0
    around = (shift(m, 1, 0) | shift(m, -1, 0) | shift(m, 0, 1) | shift(m, 0, -1)) & ~m
    layer.put(around, c)
    return layer


def stack(*layers):
    whole = Layer()
    for layer in layers:
        whole.over(layer)
    return whole


def pleats(m, n, seed=1, waist=0.12, hem=0.46, wob=0.012):
    """Folds that fan out with the skirt: each goes from light to dark, then a sharp crease."""
    rnd = random.Random(seed)
    creases = [
        0.5 - 0.5 * math.cos(math.pi * (i + rnd.uniform(-0.28, 0.28)) / n) for i in range(1, n)
    ]
    creases = [0, *sorted(creases), 1]
    strength = [rnd.uniform(0.7, 1.15) for _ in creases]
    tone = np.zeros((H, W))
    rows = np.nonzero(m.any(1))[0]
    for y in rows:
        columns = np.nonzero(m[y])[0]
        left, right = columns[0], columns[-1] + 1
        down = (y - rows[0]) / max(1, len(rows) - 1)
        depth = waist + (hem - waist) * min(1, down * 1.25)
        for x in range(left, right):
            u = (x + 0.5 - left) / (right - left)
            u = min(0.9999, max(0, u + wob * math.sin(y / 11 + u * 9)))
            fold = max(i for i in range(n) if creases[i] <= u)
            s = (u - creases[fold]) / max(1e-6, creases[fold + 1] - creases[fold])
            light = 0.35 + s / 0.22 * 0.65 if s < 0.22 else 1 - (s - 0.22) / 0.78 * 2.05
            tone[y, x] = depth * light * strength[fold] * (1 if light < 0 else 0.8)
    return tone


def strands(
    layer,
    guides,
    ramp,
    n=90,
    seed=1,
    shine=((0.3, 0.10, 0.35),),
    clip=None,
    w=1.25,
    dark_tip=0.25,
    base=0.5,
    vary=0.42,
):
    """Hair: many one-pixel strands swept between guide curves.
    shine: (where along, how wide, how strong)"""
    pieces = 40
    rnd = random.Random(seed)

    def evenly(guide):
        points = spline(guide, False, 12)
        return [points[round(i * (len(points) - 1) / pieces)] for i in range(pieces + 1)]

    def lightness(u):
        return 0.5 + 0.5 * math.sin(u * 37 + seed) * 0.6 + 0.5 * math.sin(u * 91 + seed * 2.3) * 0.4

    def pixel(x, y, color):
        column, row = round(x), round(y + OY)
        if 0 <= column < W and 0 <= row < H and (clip is None or clip[row, column]):
            layer.a[row, column] = (*hexa(color), 255)

    curves = [evenly(guide) for guide in guides]
    order = [i / (n - 1) for i in range(n)]
    rnd.shuffle(order)
    for u in order:
        place = u * (len(curves) - 1)
        k = min(len(curves) - 2, int(place))
        strand = [lerp(p, q, place - k) for p, q in zip(curves[k], curves[k + 1])]
        own = (lightness(u) - 0.5) * vary + rnd.uniform(-0.08, 0.08)
        ends = rnd.uniform(0.9, 1)
        off = rnd.uniform(-0.04, 0.04)
        for i in range(pieces):
            t = i / pieces
            if t > ends:
                break
            tone = base + own - dark_tip * max(0, t - 0.7) / 0.3 - 0.16 * max(0, 0.1 - t) / 0.1
            for where, wide, strong in shine:
                tone += strong * max(0, 1 - abs(t + off - where) / wide)
            color = ramp[max(0, min(len(ramp) - 1, int(tone * len(ramp))))]
            (x0, y0), (x1, y1) = strand[i], strand[i + 1]
            steps = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * 2))
            for q in range(steps):
                x = x0 + (x1 - x0) * q / steps
                y = y0 + (y1 - y0) * q / steps
                pixel(x, y, color)
                if w > 1:
                    pixel(x + 0.6, y, color)
    return layer


def show(layers, path, k=4, bg="#efe6f2", cols=4, crop=None):
    """All layers next to each other in one picture, k times as large."""
    images = [layer.img().crop(crop) if crop else layer.img() for layer in layers]
    w, h = images[0].size
    rows = math.ceil(len(images) / cols)
    sheet = Image.new("RGB", (w * k * min(cols, len(images)), h * k * rows), bg)
    for i, image in enumerate(images):
        large = image.resize((w * k, h * k), 0)
        sheet.paste(large, (i % cols * w * k, i // cols * h * k), large)
    sheet.save(path)
