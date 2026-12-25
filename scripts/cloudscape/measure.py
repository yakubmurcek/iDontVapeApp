"""Prints the darkest and lightest spot of each sky picture, for `picture` in constants/Air.ts.

    uv run --with pillow --with numpy --with scipy python scripts/cloudscape/measure.py
"""
import os

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SKY = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'images', 'sky')
for light in ('dawn', 'day', 'dusk', 'night'):
    a = np.asarray(Image.open(f'{SKY}/air-{light}.webp').convert('RGB'), float)
    for part, top, foot, blur in (('sky', 0, 0.36, 12), ('field', 0.38, 1, 4), ('blurred', 0.38, 1, 28)):
        b = a[int(top * len(a)) : int(foot * len(a))]
        b = np.dstack([gaussian_filter(b[..., i], blur) for i in range(3)])[::4, ::4].reshape(-1, 3)
        order = np.argsort(b @ [0.21, 0.72, 0.07])
        spots = [b[order[int(len(order) * q)]] for q in (0.01, 0.99)]
        print(light, part, *('#%02X%02X%02X' % tuple(int(v) for v in s) for s in spots))
