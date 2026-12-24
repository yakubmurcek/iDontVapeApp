#!/usr/bin/env python3
"""
Split a cloud render into the layers Today animates (components/today/CloudHero.tsx):

  cloud-body.png      the cloud alone, with a clean anti-aliased edge
  scene-backdrop.png  the sky and rock with the cloud removed and filled in
  cloud-shadow.png    the cloud's contact shadow, drawn on the rock only

All three are the same size as the scene crop, so they stack pixel for pixel. The
backdrop gets the same alpha fades (top and bottom) as the flat scene picture;
the cloud body gets none, so it never dims as it floats.

How it works:
  1. Crop the scene band from the render (default: y=512, h=478, full width,
     the framing of docs/design/2026-11-looks/cloud-smooth-owner.webp).
  2. GrabCut inside --rect (the cloud's bounding box in the crop) finds the cloud.
  3. The bottom edge is taken from the dark crease where the cloud sits on the
     rock, fitted to a smooth curve, so no rock or grass rides along.
  4. The outline is smoothed and re-rendered at 4x, then averaged down, for an
     anti-aliased edge without jaggies. Edge pixels take the colour of the cloud
     just inside them, so no sky or rock fringe moves with the cloud.
  5. The backdrop hole is sky down to the rock's top edge (the top of the
     crease under the cloud, the rock's own silhouette past it), so a lifted
     cloud shows sky over a clean rock edge rather than invented rock. The low
     sky is bridged row by row from the sky on both sides of the cloud (the
     horizon glow), higher up it is inpainted and pyramid-filled. The rock's
     edge is redrawn there, anti-aliased, with no steps or copied crease.
  6. The contact shadow is an ellipse under the contact point, masked to the
     rock, so it never darkens the sky a lifted cloud uncovers.

Check the result at the poses the app reaches (lifted up to 10 pt, narrowed
about 2.5%), zoomed 3x at both feet, before shipping a new cut.

Re-run for a new stage render (needs numpy, opencv-python-headless, pillow;
a throwaway venv is enough, they are not app dependencies):

  python3 -m venv /tmp/cutenv && /tmp/cutenv/bin/pip install numpy opencv-python-headless pillow
  /tmp/cutenv/bin/python scripts/cut-cloud-layers.py SRC.webp --rect 165,60,505,320 \\
      --out-dir assets/images/cloud --suffix ''    # or --suffix -stage2

--rect is x,y,w,h of the cloud in the crop; look at the crop once to set it.
Use --debug DIR to write an overlay of the outline for a visual check.
"""

from __future__ import annotations

import argparse
import os

import cv2
import numpy as np
from PIL import Image

# Alpha fades of the flat scene picture (assets/images/cloud/scene-interim.png):
# smoothstep over the first 120 rows and the last 80 rows.
FADE_TOP = 120
FADE_BOTTOM = 80
# Contact shadow: an ellipse this share of the crop wide and tall, its centre
# this many pixels below the rock line, in this colour (CloudHero's night blue).
SHADOW_W = 0.5
SHADOW_H = 0.075
SHADOW_DROP = 4.0
SHADOW_RGB = (0x0B, 0x0F, 0x2E)
# A foot of the cloud closer to the rock than this (px) has the sliver between
# them refilled as sky.
FOOT_GAP = 12
# Height (px) of the low-sky band above the rock bridged across behind the cloud.
HORIZON_PX = 60
# How much darker the rock's top rim is than the rock below it.
RIM_DARKEN = 0.2
# How far (px) the rock edge sits above the cloud's bottom edge under the cloud.
TUCK_PX = 2.0


def smoothstep(t: np.ndarray) -> np.ndarray:
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def fade_column(h: int) -> np.ndarray:
    rows = np.arange(h, dtype=np.float64)
    top = smoothstep(rows / FADE_TOP)
    bottom = smoothstep((h - rows) / FADE_BOTTOM)
    return np.minimum(top, bottom)


def largest_component(mask: np.ndarray) -> np.ndarray:
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    if n <= 1:
        return mask
    keep = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
    out = (labels == keep).astype(np.uint8) * 255
    # Fill any holes (the eyes and mouth are dark and may drop out).
    inv = cv2.bitwise_not(out)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(inv, connectivity=4)
    for i in range(1, n):
        x, y, w, h, _ = stats[i]
        touches = x == 0 or y == 0 or x + w == out.shape[1] or y + h == out.shape[0]
        if not touches:
            out[labels == i] = 255
    return out


def contact_curve(lum: np.ndarray, mask: np.ndarray, rect: tuple[int, int, int, int]):
    """Rows of the dark crease under the cloud, per column, as a smooth curve.

    Returns (x0, x1, curve) where curve[x - x0] is the crease row, or None.
    """
    x, y, w, h = rect
    cols, rows = [], []
    for cx in range(x, x + w):
        ys = np.nonzero(mask[:, cx])[0]
        if len(ys) == 0:
            continue
        bottom = int(ys.max())
        lo, hi = max(8, bottom - 40), min(lum.shape[0] - 1, bottom + 4)
        window = lum[lo : hi + 1, cx]
        cy = lo + int(np.argmin(window))
        # A real crease: dark, with lit cloud a few rows above it.
        if lum[cy, cx] < 80 and lum[cy - 6, cx] > lum[cy, cx] + 35:
            cols.append(cx)
            rows.append(cy)
    if len(cols) < 20:
        return None
    cols_a, rows_a = np.array(cols, float), np.array(rows, float)
    keep = np.ones(len(cols_a), bool)
    for _ in range(6):
        coef = np.polyfit(cols_a[keep], rows_a[keep], 2)
        resid = rows_a - np.polyval(coef, cols_a)
        keep = np.abs(resid) < 2.5
    x0, x1 = int(cols_a[keep].min()), int(cols_a[keep].max())
    xs = np.arange(x0, x1 + 1, dtype=float)
    return x0, x1, np.polyval(coef, xs)


def rock_edge(lum: np.ndarray, floor: np.ndarray, band: np.ndarray) -> np.ndarray:
    """The rock's top edge per column (rows at and below it are rock).

    In each column it is the sharpest darkening near the crease's line: the top
    of the contact crease under the cloud, the rock's own silhouette against
    the sky past it. Stray picks (grass, low contrast) are dropped against a
    running median and filled in, then the line is smoothed along x."""
    smooth_lum = cv2.GaussianBlur(lum.astype(np.float32), (0, 0), sigmaX=2.0, sigmaY=0.6)
    found = floor - 0.5
    cols = np.nonzero(band)[0]
    for cx in cols:
        ys = np.arange(max(1, int(floor[cx]) - 8), min(lum.shape[0] - 1, int(floor[cx]) + 13))
        drop = smooth_lum[ys - 1, cx] - smooth_lum[ys + 1, cx]
        found[cx] = ys[int(np.argmax(drop))]
    seg = found[cols]
    med = np.array([np.median(seg[max(0, i - 10) : i + 11]) for i in range(len(seg))])
    ok = np.abs(seg - med) <= 1.5
    seg = np.interp(np.arange(len(seg)), np.nonzero(ok)[0], seg[ok])
    seg = cv2.GaussianBlur(seg.astype(np.float32)[None, :], (0, 0), 3.0)[0]
    line = floor - 0.5
    line[cols] = seg
    return line


def row_bridge(img: np.ndarray, unknown: np.ndarray, side: int = 7) -> np.ndarray:
    """Fill each unknown run in a row by blending linearly between the median
    colour of the known pixels just left and right of it (the sky at the same
    height on both sides of the cloud). Rows with no known pixel on a side keep
    the input."""
    out = img.astype(np.float64).copy()
    h, w = unknown.shape
    for y in range(h):
        row = unknown[y]
        x = 0
        while x < w:
            if not row[x]:
                x += 1
                continue
            start = x
            while x < w and row[x]:
                x += 1
            left = [c for c in range(start - 1, max(-1, start - 1 - 3 * side), -1) if not row[c]][:side]
            right = [c for c in range(x, min(w, x + 3 * side)) if not row[c]][:side]
            if not left or not right:
                continue
            a = np.median(img[y, left], axis=0)
            b = np.median(img[y, right], axis=0)
            t = (np.arange(start, x) - (start - 0.5)) / (x - start)
            out[y, start:x] = a[None, :] * (1 - t[:, None]) + b[None, :] * t[:, None]
    return out


def pyramid_fill(img: np.ndarray, known: np.ndarray) -> np.ndarray:
    """Fill unknown pixels smoothly from known ones (push-pull)."""
    img = img.astype(np.float64)
    w = known.astype(np.float64)
    if min(img.shape[:2]) <= 2:
        total = w.sum()
        mean = (img * w[..., None]).sum((0, 1)) / max(total, 1e-6)
        return np.where(w[..., None] > 0, img, mean)
    h2, w2 = (img.shape[0] + 1) // 2, (img.shape[1] + 1) // 2
    pad_img = np.zeros((h2 * 2, w2 * 2, img.shape[2]))
    pad_w = np.zeros((h2 * 2, w2 * 2))
    pad_img[: img.shape[0], : img.shape[1]] = img * w[..., None]
    pad_w[: img.shape[0], : img.shape[1]] = w
    sum_img = pad_img.reshape(h2, 2, w2, 2, -1).sum((1, 3))
    sum_w = pad_w.reshape(h2, 2, w2, 2).sum((1, 3))
    small = sum_img / np.maximum(sum_w, 1e-6)[..., None]
    small = pyramid_fill(small, sum_w > 0)
    up = cv2.resize(small, (w2 * 2, h2 * 2), interpolation=cv2.INTER_LINEAR)
    up = up[: img.shape[0], : img.shape[1]]
    return np.where(w[..., None] > 0, img, up)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("src")
    ap.add_argument("--crop-y", type=int, default=512)
    ap.add_argument("--crop-h", type=int, default=478)
    ap.add_argument("--rect", default="165,60,505,320", help="cloud box in the crop: x,y,w,h")
    ap.add_argument("--out-dir", default="assets/images/cloud")
    ap.add_argument("--suffix", default="", help="appended to the file names, e.g. -stage2")
    ap.add_argument("--debug", help="directory for overlays")
    args = ap.parse_args()

    rgb = np.asarray(Image.open(args.src).convert("RGB"))
    crop = np.ascontiguousarray(rgb[args.crop_y : args.crop_y + args.crop_h])
    h, w = crop.shape[:2]
    bgr = cv2.cvtColor(crop, cv2.COLOR_RGB2BGR)
    lum = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)[..., 0].astype(np.int32)
    rect = tuple(int(v) for v in args.rect.split(","))

    # 1. GrabCut.
    gc = np.zeros((h, w), np.uint8)
    bg_model, fg_model = np.zeros((1, 65)), np.zeros((1, 65))
    cv2.grabCut(bgr, gc, rect, bg_model, fg_model, 8, cv2.GC_INIT_WITH_RECT)
    mask = (((gc == cv2.GC_FGD) | (gc == cv2.GC_PR_FGD)) * 255).astype(np.uint8)
    mask = largest_component(mask)

    # 2. Bottom edge from the crease on the rock. Everything under the crease
    #    (extended past its ends with its end slopes) is rock or grass: GrabCut
    #    runs again with that as certain background, then it is cut off.
    curve = contact_curve(lum, mask, rect)
    if curve is not None:
        x0, x1, rows = curve
        floor = np.full(w, float(h))
        floor[x0 : x1 + 1] = rows
        slope_l = rows[min(10, len(rows) - 1)] - rows[0]
        slope_r = rows[-1] - rows[max(0, len(rows) - 11)]
        for cx in range(0, x0):
            floor[cx] = rows[0] - slope_l / 10 * (x0 - cx)
        for cx in range(x1 + 1, w):
            floor[cx] = rows[-1] + slope_r / 10 * (cx - x1)
        below = np.arange(h)[:, None] >= (floor[None, :] - 0.5)
        hint = np.where(mask > 0, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
        hint[below] = cv2.GC_BGD
        cv2.grabCut(bgr, hint, None, bg_model, fg_model, 5, cv2.GC_INIT_WITH_MASK)
        mask = (((hint == cv2.GC_FGD) | (hint == cv2.GC_PR_FGD)) * 255).astype(np.uint8)
        mask[below] = 0
        mask = largest_component(mask)
        # Past the ends of the crease, the lower lobes meet lit rock with little
        # contrast. Their outline there continues the circle of the lobe edge
        # just above, where it is clear against the sky.
        for side in ("left", "right"):
            end_row = floor[x0] if side == "left" else floor[x1]
            band = range(int(end_row) - 70, int(end_row) - 18)
            pts = []
            for r in band:
                xs = np.nonzero(mask[r])[0]
                if len(xs):
                    pts.append((xs.min() if side == "left" else xs.max(), r))
            if len(pts) < 10:
                continue
            p = np.array(pts, float)
            a = np.c_[2 * p[:, 0], 2 * p[:, 1], np.ones(len(p))]
            b = (p**2).sum(1)
            (cx, cy, c), *_ = np.linalg.lstsq(a, b, rcond=None)
            radius = np.sqrt(c + cx**2 + cy**2)
            yy, xx = np.mgrid[0:h, 0:w]
            corner = yy > end_row - 18
            corner &= (xx < x0 + 40) if side == "left" else (xx > x1 - 40)
            outside = (xx - cx) ** 2 + (yy - cy) ** 2 > radius**2
            # Only trim beyond the lobe's centre line, never its inner side.
            outside &= (xx < cx) if side == "left" else (xx > cx)
            mask[corner & outside] = 0
        mask = largest_component(mask)
        # One smooth underside: the cut along the crease and the lobe circles
        # meet without a step.
        lo_c, hi_c = max(0, x0 - 60), min(w - 1, x1 + 60)
        cols = np.arange(lo_c, hi_c + 1)
        bottoms = np.array([np.nonzero(mask[:, cx])[0].max() if mask[:, cx].any() else -1 for cx in cols], float)
        ok = bottoms >= 0
        smooth_b = bottoms.copy()
        if ok.sum() > 10:
            sb = cv2.GaussianBlur(np.where(ok, bottoms, 0).astype(np.float32)[None, :], (0, 0), 4.0)[0]
            sw = cv2.GaussianBlur(ok.astype(np.float32)[None, :], (0, 0), 4.0)[0]
            smooth_b = np.where(ok, sb / np.maximum(sw, 1e-6), -1)
        for i, cx in enumerate(cols):
            if not ok[i]:
                continue
            target = min(smooth_b[i], floor[cx] - 0.5)
            mask[int(np.floor(target)) + 1 :, cx] = 0
            top = int(np.nonzero(mask[:, cx])[0].min()) if mask[:, cx].any() else int(target)
            mask[top : int(np.floor(target)) + 1, cx] = 255

    # 3. Smooth outline, anti-aliased at 4x. Threshold a little above 0.5 so
    #    the edge sits just inside the cloud's own rim, never on the sky.
    field = cv2.GaussianBlur(mask.astype(np.float32) / 255.0, (0, 0), 2.4)
    big = cv2.resize(field, (w * 4, h * 4), interpolation=cv2.INTER_CUBIC)
    hard = (big > 0.58).astype(np.float32)
    alpha = cv2.resize(hard, (w, h), interpolation=cv2.INTER_AREA)
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.45)
    alpha = np.clip(alpha, 0.0, 1.0)

    # 4. Decontaminate the edge: partly transparent pixels take the colour of
    #    the solid cloud next to them.
    solid = alpha >= 0.98
    body_rgb = pyramid_fill(crop, cv2.erode(solid.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0)
    body_rgb = np.where(solid[..., None], crop, body_rgb)
    body = np.dstack([np.clip(body_rgb, 0, 255), alpha * 255]).astype(np.uint8)
    body[alpha <= 0.0] = 0

    # 5. Backdrop: a hole a few pixels wider than the cloud.
    hole = cv2.dilate((alpha > 0.01).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))) > 0
    filled = crop.astype(np.float64).copy()
    yy = np.arange(h, dtype=np.float64)[:, None]
    rock_line = None
    rock_band = np.zeros(w, bool)
    touch = np.zeros(w, bool)
    if curve is not None:
        cols = np.nonzero(hole.any(0))[0]
        rock_band[max(0, cols.min() - 8) : min(w, cols.max() + 9)] = True
        rock_line = rock_edge(lum, floor, rock_band)
        # Along the underside the rock's edge tucks behind the cloud's
        # anti-aliased bottom edge, so a resting cloud shows no hairline of
        # sky under it. Faded in over a few columns at each end of the crease.
        x0, x1, _ = curve
        cut = alpha >= 0.5
        for cx in range(x0, x1 + 1):
            if not cut[:, cx].any():
                continue
            r = int(np.nonzero(cut[:, cx])[0].max())
            edge = (r - 4) + alpha[r - 4 : r + 5, cx].sum()
            fade = smoothstep(np.clip(min(cx - x0, x1 - cx) / 12.0, 0, 1))
            rock_line[cx] -= fade * max(0.0, rock_line[cx] - (edge - TUCK_PX))
        rock_line = cv2.GaussianBlur(rock_line.astype(np.float32)[None, :], (0, 0), 1.5)[0].astype(np.float64)
        # Where the cloud's feet nearly touch the rock, the sliver between
        # them holds the feet's own contact shading. It would stay behind as a
        # dark smudge under a lifted foot, so it joins the hole down to the
        # rock line and becomes sky like the rest.
        for cx in cols:
            bottom = int(np.nonzero(hole[:, cx])[0].max())
            if rock_line[cx] - bottom < FOOT_GAP:
                hole[bottom : int(np.ceil(rock_line[cx])) + 1, cx] = True
                touch[cx] = True
    # Sky: edge-aware inpainting near the outline (it carries the cloud banks
    # inward), a smooth pyramid fill deeper inside. The rock is hidden from
    # this fill, so no rock colour gets pulled up into the sky.
    sky_hole = hole.copy()
    if rock_line is not None:
        sky_hole |= (yy >= rock_line[None, :] - 1.0) & rock_band[None, :]
    telea = cv2.inpaint(crop, sky_hole.astype(np.uint8), 7, cv2.INPAINT_TELEA).astype(np.float64)
    smooth = pyramid_fill(filled, ~sky_hole)
    smooth = cv2.GaussianBlur(smooth, (0, 0), 3.0)
    depth = cv2.distanceTransform(sky_hole.astype(np.uint8), cv2.DIST_L2, 5)
    deep = smoothstep(np.clip((depth - 14) / 20, 0, 1))[..., None]
    base = telea * (1 - deep) + smooth * deep
    rim_zone = np.zeros((h, w), bool)
    if rock_line is not None:
        # Low sky, just above the rock: the horizon glow runs across behind the
        # cloud, so it is bridged row by row from the sky on both sides of the
        # cloud (softened up and down), fading into the fill above.
        bridge = row_bridge(crop, sky_hole)
        bridge = cv2.GaussianBlur(bridge, (0, 0), sigmaX=1.0, sigmaY=4.0)
        above = rock_line[None, :] - yy
        low = (1 - smoothstep(np.clip((above - HORIZON_PX / 2) / (HORIZON_PX / 2), 0, 1))) * rock_band[None, :]
        base = base * (1 - low[..., None]) + bridge * low[..., None]
        # The rock's top edge where the cloud sat on it: redrawn along the rock
        # line, anti-aliased over one pixel, with the thin darker rim the
        # render's own rock silhouettes have. Its colour is the rock just below
        # (smoothed along the edge), blending back into the untouched rock a
        # few rows down, so the edge has no steps and no copied crease.
        r0 = np.floor(rock_line).astype(int)
        rim = np.stack([np.median(crop[r0[cx] + 3 : r0[cx] + 9, cx], axis=0) for cx in range(w)])
        rim = cv2.GaussianBlur(rim[None, :, :].astype(np.float64), (0, 0), sigmaX=6.0, sigmaY=0.1)[0]
        below = yy - rock_line[None, :]
        into_rock = smoothstep(np.clip((below - 2.0) / 3.0, 0, 1))[..., None]
        rock = rim[None, :, :] * (1 - into_rock) + crop * into_rock
        rock = rock * (1 - RIM_DARKEN * (1 - smoothstep(np.clip(below / 2.0, 0, 1))))[..., None]
        cover = np.clip(below + 0.5, 0.0, 1.0)[..., None]
        edge = base * (1 - cover) + rock * cover
        rim_zone = (below >= -1.5) & (below <= 6.0) & touch[None, :]
        base = np.where(rim_zone[..., None], edge, base)
    filled = np.where((hole | rim_zone)[..., None], base, filled)
    # Soften the seam between the fill and the untouched picture (not along
    # the redrawn rock edge, which must stay crisp).
    seam = cv2.dilate(hole.astype(np.uint8), np.ones((5, 5), np.uint8)) - cv2.erode(
        hole.astype(np.uint8), np.ones((5, 5), np.uint8)
    )
    seam = (seam > 0) & ~cv2.dilate(rim_zone.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
    soft = cv2.GaussianBlur(filled, (0, 0), 1.0)
    filled = np.where(seam[..., None], soft, filled)
    # A whisper of grain so the fill doesn't look smoother than the render.
    rng = np.random.default_rng(7)
    grain = rng.normal(0, 1.1, filled.shape)
    filled = np.where(hole[..., None], filled + grain, filled)
    backdrop = np.dstack([np.clip(filled, 0, 255), fade_column(h)[:, None].repeat(w, 1) * 255]).astype(np.uint8)

    # 6. Contact shadow, drawn on the rock only (never on the sky a lifted
    #    cloud uncovers). The app fades and narrows it as the cloud rises.
    if rock_line is None:
        # Without a rock line there is no shadow, and a stage without all
        # three layers falls back to its flat picture: stop rather than leave
        # a stale cloud-shadow file from an earlier cut next to new layers.
        raise SystemExit("no rock line found under the cloud (check --rect); nothing written")
    x0, x1, _ = curve
    cx_mid = (x0 + x1) / 2
    cy = rock_line[int(round(cx_mid))] + SHADOW_DROP
    rx, ry = SHADOW_W * w / 2, SHADOW_H * h / 2
    xx = np.arange(w, dtype=np.float64)[None, :]
    r = np.sqrt(((xx - cx_mid) / rx) ** 2 + ((yy - cy) / ry) ** 2)
    a_sh = np.interp(r, [0.0, 0.55, 1.0], [0.55, 0.28, 0.0]) * (r < 1.0)
    rock_below = np.clip(yy - rock_line[None, :] + 0.5, 0.0, 1.0)
    a_sh = a_sh * rock_below
    shadow = np.zeros((h, w, 4), np.uint8)
    shadow[..., :3] = SHADOW_RGB
    shadow[..., 3] = np.clip(np.round(a_sh * 255), 0, 255).astype(np.uint8)
    # The stage's `cloud` placement in CloudHero's art list (utils/cloudArt.ts
    # CloudPlacement), as fractions of the crop.
    seen = alpha > 0.05
    cols_c, rows_c = np.nonzero(seen.any(0))[0], np.nonzero(seen.any(1))[0]
    print(
        f"cloud: {{ left: {cols_c.min() / w:.3f}, right: {(cols_c.max() + 1) / w:.3f}, "
        f"top: {rows_c.min() / h:.3f}, contactX: {cx_mid / w:.3f}, "
        f"contactY: {rock_line[int(round(cx_mid))] / h:.3f} }}"
    )

    os.makedirs(args.out_dir, exist_ok=True)
    body_path = os.path.join(args.out_dir, f"cloud-body{args.suffix}.png")
    back_path = os.path.join(args.out_dir, f"scene-backdrop{args.suffix}.png")
    Image.fromarray(body, "RGBA").save(body_path, optimize=True)
    Image.fromarray(backdrop, "RGBA").save(back_path, optimize=True)
    print(f"wrote {body_path} ({os.path.getsize(body_path) // 1024} KB)")
    print(f"wrote {back_path} ({os.path.getsize(back_path) // 1024} KB)")
    shadow_path = os.path.join(args.out_dir, f"cloud-shadow{args.suffix}.png")
    Image.fromarray(shadow, "RGBA").save(shadow_path, optimize=True)
    print(f"wrote {shadow_path} ({os.path.getsize(shadow_path) // 1024} KB)")

    if args.debug:
        os.makedirs(args.debug, exist_ok=True)
        over = bgr.copy()
        cnts, _ = cv2.findContours((alpha > 0.5).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(over, cnts, -1, (0, 255, 0), 1)
        if curve is not None:
            x0, x1, rows = curve
            for i, cx in enumerate(range(x0, x1 + 1)):
                over[int(round(rows[i])), cx] = (0, 0, 255)
        cv2.imwrite(os.path.join(args.debug, "outline.png"), over)


if __name__ == "__main__":
    main()
