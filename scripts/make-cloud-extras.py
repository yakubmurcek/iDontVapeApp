#!/usr/bin/env python3
"""
Make the small pictures that go with the live cloud (components/cloud/), all
from the faceless cloud art, so they match it:

  cloud-light.png  a soft light that drifts over the body (faded at the rim),
                   the size of the art
  cloud-glow.png   a blurred halo behind the cloud, a quarter of the size, with
                   GLOW_PAD art pixels of room around the art on every side
  cloud-puff.png   a tiny pale cloud, the one it blows
  cloud-vapor.png  a soft round puff, for what it kicks up when it lands
  cloud-far.png    a blurred cloud in the colours of the painted sky, far behind

  python3 -m venv /tmp/cutenv && /tmp/cutenv/bin/pip install numpy opencv-python-headless pillow
  /tmp/cutenv/bin/python scripts/make-cloud-extras.py

Re-run when the cloud art changes.
"""

from __future__ import annotations

import argparse

import cv2
import numpy as np
from PIL import Image

# Keep in step with components/cloud/CloudBody.tsx GLOW_PAD.
GLOW_PAD = 120
PUFF_WIDTH = 168


def smoothstep(t: np.ndarray) -> np.ndarray:
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def save(path: str, rgb: np.ndarray, a: np.ndarray) -> None:
    out = np.concatenate([rgb, a[..., None]], axis=2)
    Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(path, optimize=True)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src', nargs='?', default='assets/images/cloud/cloud-body-blank.png')
    ap.add_argument('--out-dir', default='assets/images/cloud')
    args = ap.parse_args()

    im = np.asarray(Image.open(args.src).convert('RGBA')).astype(np.float64) / 255
    h, w = im.shape[:2]
    alpha = im[..., 3]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float64)

    # Warm light on the shoulder. It fades out well inside the outline, so it
    # never shows past the cloud when the body bends.
    depth = cv2.distanceTransform((alpha > 0.5).astype(np.uint8), cv2.DIST_L2, 5).astype(np.float64)
    spot = np.exp(-(((xx - 350) / 105) ** 2 + ((yy - 165) / 75) ** 2))
    light = smoothstep((depth - 10) / 40) * spot * 0.7
    save(f'{args.out_dir}/cloud-light.png', np.broadcast_to([1.0, 0.88, 0.95], (h, w, 3)), light)

    big = cv2.copyMakeBorder(alpha, GLOW_PAD, GLOW_PAD, GLOW_PAD, GLOW_PAD, cv2.BORDER_CONSTANT, value=0)
    halo = cv2.GaussianBlur(big, (0, 0), 34)
    halo = cv2.resize(halo, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    # The blur is cut off at the picture's edge: fade it to nothing there.
    gh, gw = halo.shape
    gy, gx = np.mgrid[0:gh, 0:gw]
    halo *= smoothstep(np.minimum.reduce([gx, gw - 1 - gx, gy, gh - 1 - gy]) / 14)
    warm = (gx / gw)[..., None]
    tint = np.array([0.74, 0.68, 1.0]) * (1 - warm) + np.array([1.0, 0.72, 0.82]) * warm
    save(f'{args.out_dir}/cloud-glow.png', tint, halo * 0.85)

    ys, xs = np.nonzero(alpha > 0.02)
    box = np.s_[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
    pre = np.concatenate([im[..., :3] * alpha[..., None], alpha[..., None]], axis=2)[box]
    pre = cv2.resize(pre, (PUFF_WIDTH, round(PUFF_WIDTH * pre.shape[0] / pre.shape[1])), interpolation=cv2.INTER_AREA)
    a = pre[..., 3]
    rgb = pre[..., :3] / np.maximum(a[..., None], 1e-3)
    save(f'{args.out_dir}/cloud-puff.png', rgb * 0.55 + np.array([0.93, 0.91, 1.0]) * 0.45, a)

    # Lit from the upper left like the cloud: pale pink there, lilac below.
    n = 96
    py, px = (np.mgrid[0:n, 0:n] + 0.5) / n * 2 - 1
    lit = np.clip(0.5 - 0.35 * px - 0.5 * py, 0, 1)[..., None]
    ball = np.array([0.66, 0.64, 0.95]) * (1 - lit) + np.array([1.0, 0.9, 0.97]) * lit
    save(f'{args.out_dir}/cloud-vapor.png', ball, 1 - smoothstep((np.hypot(px, py) - 0.55) / 0.42))

    room = 40
    far = cv2.copyMakeBorder(a, room, room, room, room, cv2.BORDER_CONSTANT, value=0)
    far = cv2.GaussianBlur(far, (0, 0), 9)
    down = np.linspace(0, 1, far.shape[0])[:, None, None]
    sky = np.array([0.93, 0.72, 0.92]) * (1 - down) + np.array([0.62, 0.52, 0.88]) * down
    save(f'{args.out_dir}/cloud-far.png', np.broadcast_to(sky, (*far.shape, 3)), far)


if __name__ == '__main__':
    main()
