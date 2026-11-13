"""Generates the app icon, Android foreground, splash mark and favicon.

Original artwork drawn here: a calendar leaf in the primary colour with a white "K". Colours are read
from docs/design-tokens.css so the icon follows the tokens. Run: python scripts/make-icons.py
"""
import glob
import os
import re

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = open(os.path.join(ROOT, "docs", "design-tokens.css"), encoding="utf-8").read()


def token(name: str) -> str:
    return re.search(rf"--{name}:\s*(#[0-9A-Fa-f]{{6}})", CSS).group(1)


PRIMARY = token("color-primary")
PAPER = token("color-paper")
ON_PRIMARY = token("color-on-primary")
FONT = glob.glob(os.path.join(ROOT, "node_modules", "@expo-google-fonts", "encode-sans-condensed", "800ExtraBold", "*.ttf"))[0]
OUT = os.path.join(ROOT, "assets", "images")
os.makedirs(OUT, exist_ok=True)


def mark(size: int, background: str | None, leaf_scale: float) -> Image.Image:
    image = Image.new("RGBA", (size, size), background or (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    leaf = int(size * leaf_scale)
    left = (size - leaf) // 2
    top = (size - leaf) // 2
    radius = int(leaf * 0.2)
    fill = PRIMARY if background != PRIMARY else None
    if fill:
        draw.rounded_rectangle((left, top, left + leaf, top + leaf), radius=radius, fill=fill)
    # Perforation dots along the top edge, like a tear-off calendar pad.
    dot = max(2, int(leaf * 0.035))
    for i in range(5):
        cx = left + int(leaf * (0.22 + i * 0.14))
        cy = top + int(leaf * 0.13)
        draw.ellipse((cx - dot, cy - dot, cx + dot, cy + dot), fill=ON_PRIMARY)
    font = ImageFont.truetype(FONT, int(leaf * 0.66))
    box = draw.textbbox((0, 0), "K", font=font)
    x = left + (leaf - (box[2] - box[0])) // 2 - box[0]
    y = top + int(leaf * 0.56) - (box[3] - box[1]) // 2 - box[1]
    draw.text((x, y), "K", font=font, fill=ON_PRIMARY)
    return image


mark(1024, PAPER, 0.72).convert("RGB").save(os.path.join(OUT, "icon.png"))
mark(1024, PRIMARY, 0.62).save(os.path.join(OUT, "android-icon-foreground.png"))
mark(512, None, 0.9).save(os.path.join(OUT, "splash-icon.png"))
mark(96, None, 0.96).save(os.path.join(OUT, "favicon.png"))
print("icons written to", OUT)
