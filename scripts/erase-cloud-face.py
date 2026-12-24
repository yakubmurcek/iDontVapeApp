#!/usr/bin/env python3
"""
Erase the face painted into a cloud cut-out (assets/images/cloud/cloud-body.png),
so the app can draw a live face on top (components/cloud/CloudFace.tsx).

The face is dark strokes on a smooth vinyl gradient. The strokes are found as the
dark pixels in the upper part of the cloud, grown to cover their soft shadow,
and filled with a harmonic (seamless) fill from the clean pixels around them. Writes a new file; the source stays untouched.
Prints the face anchor (eye and mouth centres) as fractions of the image, for
CloudFace's placement.

  python3 -m venv /tmp/cutenv && /tmp/cutenv/bin/pip install numpy opencv-python-headless pillow
  /tmp/cutenv/bin/python scripts/erase-cloud-face.py assets/images/cloud/cloud-body.png \\
      assets/images/cloud/cloud-body-blank.png
"""

from __future__ import annotations

import argparse

import cv2
import numpy as np
from PIL import Image


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('dst')
    ap.add_argument('--dark', type=int, default=95, help='luma below this inside the cloud is face ink')
    ap.add_argument('--grow', type=int, default=9, help='pixels to grow each stroke mask (covers its soft shadow)')
    args = ap.parse_args()

    im = np.asarray(Image.open(args.src).convert('RGBA')).astype(np.float64)
    rgb, alpha = im[..., :3], im[..., 3]
    luma = rgb @ np.array([0.299, 0.587, 0.114])
    h, w = luma.shape
    inside = cv2.erode((alpha > 250).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
    ink = (luma < args.dark) & inside
    n, labels, stats, cents = cv2.connectedComponentsWithStats(ink.astype(np.uint8), 8)
    # Face strokes are small and sit in the upper half of the cloud; the dark
    # crease along the bottom edge (where it rests on the rock) is not face.
    top, bottom = np.nonzero(inside.any(axis=1))[0][[0, -1]]
    face_limit = top + 0.7 * (bottom - top)
    strokes = [
        i
        for i in range(1, n)
        if stats[i, cv2.CC_STAT_AREA] >= 20
        and cents[i][1] < face_limit
        and stats[i, cv2.CC_STAT_WIDTH] < 0.15 * w
    ]
    if not strokes:
        raise SystemExit('no face strokes found')

    out = rgb.copy()
    anchors = []
    face = np.zeros_like(ink)
    for i in strokes:
        x, y, bw, bh = stats[i, :4]
        anchors.append((cents[i][0] / w, cents[i][1] / h, bw / w, bh / h))
        face |= labels == i
    hole = cv2.dilate(face.astype(np.uint8), np.ones((2 * args.grow + 1,) * 2, np.uint8)) > 0
    # Harmonic fill: every hole pixel becomes the average of its neighbours,
    # with the clean pixels around the hole fixed. Smooth gradients (the vinyl
    # shading) come back without seams. Started from a quadratic fit to the
    # ring around the hole, so it converges in a few thousand sweeps.
    ring = (cv2.dilate(hole.astype(np.uint8), np.ones((21, 21), np.uint8)) > 0) & ~hole & inside
    ys, xs = np.nonzero(ring)
    hy, hx = np.nonzero(hole)
    A = np.stack([np.ones_like(xs), xs, ys, xs * xs, xs * ys, ys * ys], 1).astype(np.float64)
    B = np.stack([np.ones_like(hx), hx, hy, hx * hx, hx * hy, hy * hy], 1).astype(np.float64)
    for c in range(3):
        coef, *_ = np.linalg.lstsq(A, rgb[ys, xs, c], rcond=None)
        out[hy, hx, c] = B @ coef
    y0, y1 = hy.min() - 1, hy.max() + 2
    x0, x1 = hx.min() - 1, hx.max() + 2
    sub = out[y0:y1, x0:x1].copy()
    m = hole[y0:y1, x0:x1]
    for _ in range(4000):
        avg = (np.roll(sub, 1, 0) + np.roll(sub, -1, 0) + np.roll(sub, 1, 1) + np.roll(sub, -1, 1)) / 4
        sub[m] = avg[m]
    out[y0:y1, x0:x1] = sub

    res = np.dstack([np.clip(out, 0, 255), alpha]).astype(np.uint8)
    Image.fromarray(res, 'RGBA').save(args.dst, optimize=True)
    for cx, cy, bw, bh in sorted(anchors):
        print(f'stroke centre x={cx:.4f} y={cy:.4f} size w={bw:.4f} h={bh:.4f}')


if __name__ == '__main__':
    main()
