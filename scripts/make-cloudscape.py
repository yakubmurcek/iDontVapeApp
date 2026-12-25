"""Paints the soft cloud banks that drift behind the glass (assets/images/sky).

Every bank is a heap of soft lit puffs drawn through a warp, so it is as round as
the cloud that lives in the app but has wispy edges. One shape is lit four ways, once per light.

    uv run --with numpy --with pillow --with scipy python scripts/make-cloudscape.py
"""
import os

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'images', 'sky')
# shadow, body, lit edge
LIGHTS = {
    'dawn': ((104, 92, 158), (222, 176, 204), (255, 226, 206)),
    'day': ((108, 148, 214), (206, 226, 250), (255, 255, 255)),
    'dusk': ((74, 72, 150), (160, 146, 214), (255, 196, 214)),
    'night': ((26, 36, 84), (74, 88, 152), (150, 166, 224)),
}


def noise(shape, scale, rng, octaves=4):
    out = np.zeros(shape)
    for o in range(octaves):
        s = max(1.0, scale / 2**o)
        n = gaussian_filter(rng.standard_normal(shape), s, mode='wrap')
        out += n / n.std() / 2**o
    return out / out.std()


def bank(w, h, ridge, seed, balls=170, r=(28, 96), melt=0.45):
    """Light and cover of a heap of soft puffs whose top follows `ridge(x)` (0..1 from the top)."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:h, 0:w].astype(float)
    # Everything is drawn through a gentle warp: it turns round edges into wisps.
    dx = noise((h, w), 26, rng) * 7 + noise((h, w), 7, rng, 3) * 2.4
    dy = noise((h, w), 26, rng) * 7 + noise((h, w), 7, rng, 3) * 2.4
    px, py = xx + dx, yy + dy
    lit, a = np.zeros((h, w)), np.zeros((h, w))
    puffs = []
    for _ in range(balls):
        x = rng.uniform(-0.05, 1.05)
        depth = rng.random()  # 0 = far, on the ridge; 1 = near, down in the heap
        rad = rng.uniform(*r) * (0.7 + 0.6 * depth)
        top = ridge(x) * h
        puffs.append((depth, x * w, top + rad + depth * (h - top) * 0.75, rad))
    for depth, cx, cy, rad in sorted(puffs):
        u, v = (px - cx) / rad, (py - cy) / rad
        d = np.sqrt(u * u + v * v)
        near = d < 1.25
        cover = np.clip((1.12 - d[near]) / 0.42, 0, 1)
        cover = cover * cover * (3 - 2 * cover)
        # A lit ball: bright at the upper left, sinking into shade underneath.
        ball = np.clip(0.66 - 0.36 * v[near] - 0.14 * u[near] - 0.10 * depth, 0, 1)
        lit[near] = lit[near] * (1 - cover) + ball * cover
        a[near] = 1 - (1 - a[near]) * (1 - cover)
    lit = lit / np.clip(a, 0.02, 1)
    lit = np.clip(gaussian_filter(lit, 2.2) + noise((h, w), 9, rng, 3) * 0.012, 0, 1)
    fade = np.clip((1 - yy / h) / melt, 0, 1)
    return lit, a * fade * fade * (3 - 2 * fade)


def paint(lit, a, colors):
    lo, mid, hi = (np.array(c, float) for c in colors)
    t = lit[..., None]
    rgb = np.where(t < 0.5, lo + (mid - lo) * t * 2, mid + (hi - mid) * (t - 0.5) * 2)
    return Image.fromarray(np.dstack([rgb, a * 255]).round().astype(np.uint8), 'RGBA')


BANKS = {
    # A wide low bank, a tall one that climbs at the sides, and one loose puff.
    'bank': (1200, 560, lambda x: 0.34 - 0.2 * np.sin(x * 9.2 + 0.6) * np.cos(x * 4), 11, 190, (34, 104), 0.5),
    'heap': (1200, 760, lambda x: 0.10 + 1.7 * (0.25 - (x - 0.5) ** 2) * 1.4 + 0.05 * np.sin(x * 21), 5, 210, (36, 120), 0.45),
    'puff': (560, 300, lambda x: 0.2 + 2.6 * (x - 0.52) ** 2, 23, 46, (30, 74), 0.55),
}

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for name, (w, h, ridge, seed, balls, r, melt) in BANKS.items():
        lit, a = bank(w, h, ridge, seed, balls, r, melt)
        if name == 'puff':
            xx = np.linspace(0, 1, w)[None, :]
            a = a * np.clip(np.minimum(xx, 1 - xx) / 0.12, 0, 1)
        for light, colors in LIGHTS.items():
            paint(lit, a, colors).save(
                os.path.join(OUT, f'{name}-{light}.webp'), quality=82, method=6)
