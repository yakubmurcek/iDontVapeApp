"""Render docs/progress/progress-map.html from template.html with screenshots inlined.

Run from the repo root: python3 docs/progress/build.py
Images come from docs/design; a missing one is reported and left as an empty src.
"""
import base64
import io
import pathlib
import re
import sys

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
D = ROOT / "docs/design"
# key: (path, crop box or None, output width)
IMAGES = {
    "icon": (D / "2026-11-looks/icon-final.png", "square", 120),
}


def data_uri(path, crop, width):
    im = Image.open(path).convert("RGB")
    if crop == "square":
        crop = (0, 0, im.height, im.height)
    if crop:
        im = im.crop(crop)
    im = im.resize((width, int(im.height * width / im.width)), Image.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=75)
    return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()


def main():
    here = pathlib.Path(__file__).parent
    html = (here / "template.html").read_text(encoding="utf-8")
    for key, (path, crop, width) in IMAGES.items():
        if not path.exists():
            print(f"missing image for {key}: {path.relative_to(ROOT)}", file=sys.stderr)
            html = html.replace("{{" + key + "}}", "")
            continue
        html = html.replace("{{" + key + "}}", data_uri(path, crop, width))
    left = re.findall(r"\{\{(\w+)\}\}", html)
    if left:
        sys.exit(f"template placeholders without an image: {left}")
    (here / "progress-map.html").write_text(html, encoding="utf-8")
    print("wrote docs/progress/progress-map.html")


if __name__ == "__main__":
    main()
