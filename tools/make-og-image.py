#!/usr/bin/env python3
"""
McDonaldOhioWater - make-og-image.py

Draws the link-preview picture, react-app/public/og-image.png (1200x630): the app's
name beside a dot map of the service locations, cyan inside McDonald and magenta outside.
The picture carries no numbers, so it only needs redrawing when locations.json is rebuilt
or the design changes.

    PowerShell:
    cd C:\\projects\\McDonaldOhioWater; python tools\\make-og-image.py

Needs Pillow (pip install pillow).
"""
import json
import math
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
DATA = os.path.join(ROOT, "react-app", "public", "data", "locations.json")
OUT = os.path.join(ROOT, "react-app", "public", "og-image.png")

W, H, S = 1200, 630, 2          # drawn at 2x and reduced, for smooth dots
BG = (26, 42, 58)               # the fleet's theme colour, #1a2a3a
PANEL = (13, 33, 55)            # this app's header navy, #0d2137
ACCENT = (91, 196, 245)         # this app's cyan, #5bc4f5
SOFT = (200, 214, 232)
DIM = (138, 180, 204)
OUTSIDE = (224, 64, 251)        # the map's outside-city magenta, #E040FB
HOME = "McDonald"


def font(size, bold=False):
    names = (["segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"] if bold
             else ["segoeui.ttf", "arial.ttf", "DejaVuSans.ttf"])
    for n in names:
        try:
            return ImageFont.truetype(n, size * S)
        except OSError:
            pass
    return ImageFont.load_default()


def main():
    with open(DATA, encoding="utf-8") as f:
        locs = json.load(f)

    img = Image.new("RGB", (W * S, H * S), BG)
    d = ImageDraw.Draw(img)

    # Right-hand map panel.
    px0, py0, px1, py1 = 560 * S, 40 * S, (W - 40) * S, (H - 40) * S
    d.rounded_rectangle([px0, py0, px1, py1], radius=18 * S, fill=PANEL, outline=(46, 125, 190), width=2 * S)

    # Frame on the middle 98% of the points so a stray far-off pin does not shrink the map.
    lats = sorted(l["lat"] for l in locs)
    lons = sorted(l["lon"] for l in locs)
    k = max(1, len(locs) // 100)
    lat0, lat1 = lats[k], lats[-k - 1]
    lon0, lon1 = lons[k], lons[-k - 1]
    kx = math.cos(math.radians((lat0 + lat1) / 2))  # shrink longitude to keep the shape true
    pad = 26 * S
    sx = (px1 - px0 - 2 * pad) / ((lon1 - lon0) * kx)
    sy = (py1 - py0 - 2 * pad) / (lat1 - lat0)
    sc = min(sx, sy)
    ox = (px0 + px1) / 2 - (lon0 + lon1) / 2 * kx * sc
    oy = (py0 + py1) / 2 + (lat0 + lat1) / 2 * sc

    r = 2.2 * S
    for home_pass in (True, False):          # outside-city dots drawn on top
        for l in locs:
            inside = l.get("jurisdiction") == HOME
            if inside != home_pass:
                continue
            x = ox + l["lon"] * kx * sc
            y = oy - l["lat"] * sc
            if not (px0 + r < x < px1 - r and py0 + r < y < py1 - r):
                continue
            d.ellipse([x - r, y - r, x + r, y + r], fill=ACCENT if inside else OUTSIDE)

    # Left-hand words.
    x = 56 * S
    d.text((x, 78 * S), "McDonald Ohio", font=font(52, True), fill=ACCENT)
    d.text((x, 144 * S), "Water Accounts", font=font(52, True), fill=ACCENT)
    y = 258 * S
    for line in ("Where the village's water", "system serves, mapped", "location by location"):
        d.text((x, y), line, font=font(34), fill=SOFT)
        y += 46 * S

    y = 440 * S
    for colour, label in ((ACCENT, "Inside McDonald village limits"), (OUTSIDE, "Outside the village limits")):
        d.ellipse([x, y + 6 * S, x + 20 * S, y + 26 * S], fill=colour)
        d.text((x + 34 * S, y), label, font=font(26), fill=SOFT)
        y += 42 * S

    d.text((x, 560 * S), "From Village of McDonald water account records", font=font(20), fill=DIM)

    img = img.resize((W, H), Image.LANCZOS)
    img.save(OUT, optimize=True)
    print("wrote", OUT, img.size)


if __name__ == "__main__":
    main()
