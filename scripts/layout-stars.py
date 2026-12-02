#!/usr/bin/env python3
"""
Lay out the Today sky's earned-star slots (utils/dailyLoop.ts STAR_SLOTS).

Stars sit in the sky beside and above the cloud, never on it at any pose the
cloud reaches, and never on each other. The layout is worked out in points on
the narrowest hero (375 pt wide, the scene picture's 852 x 478 shape); the app
stores percent, so wider screens only spread the stars further apart.

How it works:
  1. The cloud's outline (cloud-body.png alpha above 5%) is drawn at rest and
     at the far ends of its motion (utils/cloudArt.ts CLOUD_REACH: lifted
     10 pt, 6% taller, 7% wider, from the contact point) and merged. A star's
     tips stay STAR_CLOUD_CLEARANCE_PT clear of that.
  2. Each slot has a fixed kind and size (days take the even slots, cravings
     the odd ones; the first FULL_PER_KIND of each kind are full size, later
     ones smaller). All of them start at random open spots and push apart
     until every pair is at least its two radii plus STAR_GAP_PT apart, like
     soap bubbles, so the sky looks scattered rather than gridded.
  3. Slots are then numbered so the first stars land spread out: the first
     one near the cloud's left shoulder, each next one the most open spot
     left (full-size stars before the smaller ones).

Prints the TypeScript table to paste into utils/dailyLoop.ts. tests/dailyLoop.test.ts
checks the table against the same rules and the real cloud-body.png.

  /tmp/cutenv/bin/python scripts/layout-stars.py assets/images/cloud/cloud-body.png
(needs numpy and opencv-python-headless; see scripts/cut-cloud-layers.py)
"""

from __future__ import annotations

import argparse

import cv2
import numpy as np

# Keep in step with utils/dailyLoop.ts and utils/cloudArt.ts.
WIDTH_PT = 375.0
HEIGHT_PT = WIDTH_PT * 478 / 852
SIZES = {"day": (15, 11), "craving": (18, 13)}  # (full, later) points across
PER_KIND = 20
FULL_PER_KIND = 10
GAP_PT = 5.0
CLEARANCE_PT = 4.0
SKY = {"left": 4.0, "right": 96.0, "top": 6.0, "bottom": 40.0}  # star centres, percent
EDGE_PT = 3.0  # star tips stay this far inside the hero's left and right edges
REACH = {"lift": 10.0, "stretch": 1.06, "widen": 1.07}
CONTACT = (0.489, 0.742)
SAFETY_PT = 0.4  # slack for rounding positions to 0.1%
PX = 4  # raster pixels per point


def cloud_distance(body_path: str) -> np.ndarray:
    """Distance in points from each raster pixel to the cloud at any pose."""
    alpha = cv2.imread(body_path, cv2.IMREAD_UNCHANGED)[:, :, 3].astype(np.float32) / 255
    w, h = int(WIDTH_PT * PX), int(round(HEIGHT_PT * PX))
    base = cv2.resize(alpha, (w, h), interpolation=cv2.INTER_AREA)
    cx, cy = CONTACT[0] * w, CONTACT[1] * h
    union = np.zeros_like(base)
    for lift in (0.0, REACH["lift"]):
        for sy in (1.0, REACH["stretch"]):
            for sx in (1.0, REACH["widen"]):
                m = np.float32([[sx, 0, cx - sx * cx], [0, sy, cy - sy * cy - lift * PX]])
                union = np.maximum(union, cv2.warpAffine(base, m, (w, h)))
    free = (union <= 0.05).astype(np.uint8)
    return cv2.distanceTransform(free, cv2.DIST_L2, 5) / PX


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("body")
    ap.add_argument("--seed", type=int, default=20261201)
    args = ap.parse_args()

    dist = cloud_distance(args.body)
    grad_y, grad_x = np.gradient(cv2.GaussianBlur(dist, (0, 0), 2.0))

    kinds, radii = [], []
    for i in range(PER_KIND * 2):
        kind = "day" if i % 2 == 0 else "craving"
        index = i // 2
        kinds.append(kind)
        radii.append(SIZES[kind][0 if index < FULL_PER_KIND else 1] / 2)
    radii = np.array(radii)
    n = len(radii)

    lo = np.array([SKY["left"] / 100 * WIDTH_PT, SKY["top"] / 100 * HEIGHT_PT])
    hi = np.array([SKY["right"] / 100 * WIDTH_PT, SKY["bottom"] / 100 * HEIGHT_PT])
    lo_x = np.maximum(lo[0], EDGE_PT + radii)
    hi_x = np.minimum(hi[0], WIDTH_PT - EDGE_PT - radii)
    need_cloud = radii + CLEARANCE_PT + SAFETY_PT
    need_pair = radii[:, None] + radii[None, :] + GAP_PT + SAFETY_PT
    np.fill_diagonal(need_pair, 0)

    def cloud_d(p: np.ndarray) -> np.ndarray:
        ix = np.clip((p[:, 0] * PX).astype(int), 0, dist.shape[1] - 1)
        iy = np.clip((p[:, 1] * PX).astype(int), 0, dist.shape[0] - 1)
        return dist[iy, ix], grad_x[iy, ix], grad_y[iy, ix]

    best = None
    for attempt in range(40):
        rng = np.random.default_rng(args.seed + attempt)
        p = np.zeros((n, 2))
        for i in range(n):
            while True:
                q = np.array([rng.uniform(lo_x[i], hi_x[i]), rng.uniform(lo[1], hi[1])])
                if cloud_d(q[None])[0][0] >= need_cloud[i]:
                    p[i] = q
                    break
        for step in range(4000):
            d = p[:, None, :] - p[None, :, :]
            r = np.linalg.norm(d, axis=2) + np.eye(n)
            over = np.clip(need_pair - r, 0, None)
            np.fill_diagonal(over, 0)
            move = (d / r[..., None] * over[..., None] * 0.5).sum(1)
            cd, gx, gy = cloud_d(p)
            short = np.clip(need_cloud - cd, 0, None)
            g = np.stack([gx, gy], 1)
            g = g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
            move += g * short[:, None]
            # A gentle random jiggle early on shakes stuck clusters loose.
            if step < 2500:
                move += rng.normal(0, 0.15 * (1 - step / 2500), p.shape)
            p += move
            p[:, 0] = np.clip(p[:, 0], lo_x, hi_x)
            p[:, 1] = np.clip(p[:, 1], lo[1], hi[1])
            if over.max() < 1e-3 and short.max() < 1e-3 and step > 2600:
                break
        r = np.linalg.norm(p[:, None] - p[None], axis=2) + np.eye(n) * 1e9
        worst = min((r - need_pair).min(), (cloud_d(p)[0] - need_cloud).min())
        print(f"attempt {attempt}: worst slack {worst:.2f} pt")
        if worst >= 0:
            best = p
            break
    if best is None:
        raise SystemExit("could not fit the stars: shrink them, the gap, or the cap")
    p = best

    # Number the slots: first near the cloud's left shoulder, then most open
    # spot first, full-size before later ones, kinds alternating as assigned.
    start = np.array([0.30 * WIDTH_PT, 0.14 * HEIGHT_PT])
    order: list[int] = []
    for i in range(n):
        same = [j for j in range(n) if j not in order and kinds[j] == kinds[i] and (radii[j] == radii[i])]
        if not order:
            pick = min(same, key=lambda j: np.linalg.norm(p[j] - start))
        else:
            pick = max(same, key=lambda j: min(np.linalg.norm(p[j] - p[k]) for k in order))
        order.append(pick)
    out = [(round(p[j, 0] / WIDTH_PT * 100, 1), round(p[j, 1] / HEIGHT_PT * 100, 1)) for j in order]
    print("export const STAR_SLOTS: readonly { x: number; y: number }[] = [")
    for k in range(0, len(out), 4):
        print("  " + " ".join(f"{{ x: {x}, y: {y} }}," for x, y in out[k : k + 4]))
    print("]")


if __name__ == "__main__":
    main()
