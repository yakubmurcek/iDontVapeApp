#!/usr/bin/env python3
"""
Relights the cloud scene for the time of day (utils/daylight.ts).

The painted art is dusk. Dawn, day and night are made from it: every pixel's
brightness is mapped onto that light's own colours and mixed with the painting,
so shapes, edges and transparency stay exactly the same and the layers still
fit together.

  uv run --with numpy --with pillow python scripts/make-daylight-art.py
writes scene-backdrop-{dawn,day,dusk,night}.png and cloud-body-{dawn,day,night}.png
into assets/images/cloud/.
"""
import os

import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.join(os.path.dirname(__file__), "../assets/images/cloud")
AT = [0.0, 0.35, 0.65, 1.0]  # brightness the four colours belong to
# source: {light: (colours dark to bright, how much of them, the rest is the painting)}
LIGHTS = {
    "scene-backdrop": {
        "dawn": (["#33306A", "#7468B4", "#F2A9B4", "#FFE9CE"], 0.6),
        # As painted, only without the specks.
        "dusk": (["#000000"] * 4, 0),
        "day": (["#24407F", "#3F7CD0", "#A3CBF6", "#FFFFFF"], 0.85),
        "night": (["#040818", "#101C48", "#2E3F7E", "#9FB2F0"], 0.92),
    },
    "cloud-body-blank": {
        "dawn": (["#7E78C8", "#BBA8E4", "#FFD0D2", "#FFF3E0"], 0.55),
        "day": (["#6E96DC", "#A9C8F6", "#E2EEFF", "#FFFFFF"], 0.82),
        "night": (["#1D2860", "#3F4F9C", "#7C8CD4", "#E6ECFF"], 0.8),
    },
}


def rgb(h: str) -> list[float]:
    return [int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)]


for name, lights in LIGHTS.items():
    picture = Image.open(f"{HERE}/{name}.png").convert("RGBA")
    art = np.asarray(picture).astype(np.float64) / 255
    if name == "scene-backdrop":
        # Without the star specks painted into the sky: the app draws its own.
        smooth = np.asarray(picture.filter(ImageFilter.MedianFilter(11))).astype(np.float64) / 255
        speck = (art - smooth)[..., :3].max(-1) > 0.05
        speck[int(art.shape[0] * 0.46) :] = False
        grown = Image.fromarray(speck).convert("L").filter(ImageFilter.MaxFilter(5))
        art = np.where((np.asarray(grown) > 0)[..., None], smooth, art)
    col, alpha = art[..., :3], art[..., 3:]
    luma = col @ [0.3, 0.55, 0.15]
    low, high = np.percentile(luma[alpha[..., 0] > 0.9], [1, 99])
    t = np.clip((luma - low) / (high - low), 0, 1)
    for light, (stops, amount) in lights.items():
        ramp = np.stack([np.interp(t, AT, [rgb(s)[c] for s in stops]) for c in range(3)], -1)
        out = np.concatenate([ramp * amount + col * (1 - amount), alpha], -1)
        stem = name.replace("-blank", "")
        img = Image.fromarray((out * 255).round().astype(np.uint8))
        # 256 colours with alpha would band the sky, so it stays a full PNG.
        img.save(f"{HERE}/{stem}-{light}.png", optimize=True)
        print(stem, light)
