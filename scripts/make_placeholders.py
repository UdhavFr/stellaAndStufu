#!/usr/bin/env python3
"""Draw stand-in cats so the app can be built before the real art exists.

Writes strips to art/placeholder/ and slices them into assets/.
Running slice.py on real art later overwrites the placeholders.
"""
import subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from slice import ANIMS, PAIR

ROOT = Path(__file__).resolve().parent.parent
KEY = (255, 0, 255)
COLOURS = {"stella": (222, 196, 160), "stufu": (120, 125, 135)}
LINE = (50, 35, 30)


def cat(d, ox, colour, anim, i):
    lying = anim in ("sleep", "loaf")
    top = 170 if lying else 110
    lift = [0, 30, 45, 10][i % 4] if anim == "jump" else 0
    y = -lift
    step = [-18, -8, 8, 18, 8, -8][i % 6] if anim in ("walk", "run") else 0
    d.ellipse((ox + 30, top + y, ox + 250, 260 + y), fill=colour, outline=LINE, width=5)
    if not lying:
        for x, s in ((60, step), (100, -step), (170, step), (215, -step)):
            d.line((ox + x, 240 + y, ox + x + s, 300 + y), fill=LINE, width=16)
    hx, hy = 225, top + y - 5
    if anim == "look":
        hx += [-30, -20, 0, 20, 30][i % 5]
        hy -= [0, 15, 25, 15, 0][i % 5]
    d.polygon([(ox + hx - 45, hy), (ox + hx - 35, hy - 65), (ox + hx - 5, hy - 30)], fill=colour, outline=LINE)
    d.polygon([(ox + hx + 45, hy), (ox + hx + 35, hy - 65), (ox + hx + 5, hy - 30)], fill=colour, outline=LINE)
    d.ellipse((ox + hx - 50, hy - 45, ox + hx + 50, hy + 45), fill=colour, outline=LINE, width=5)
    d.text((ox + hx - 30, hy - 5), f"{anim} {i}", fill=LINE)


for name, colour in COLOURS.items():
    real = ROOT / "art/raw" / name
    if any((real / f"{anim}.png").exists() for anim in ANIMS):
        print(f"{name}: real art found, keeping it (run slice.py {name})")
        continue
    out = ROOT / "art/placeholder" / name
    out.mkdir(parents=True, exist_ok=True)
    for anim, (n, _, _) in ANIMS.items():
        if anim in PAIR:
            continue
        im = Image.new("RGB", (360 * n, 400), KEY)
        d = ImageDraw.Draw(im)
        for i in range(n):
            cat(d, 360 * i + 30, colour, anim, i)
        im.save(out / f"{anim}.png")
    subprocess.run([sys.executable, str(ROOT / "scripts/slice.py"), name,
                    "--raw", str(ROOT / "art/placeholder"), "--out", str(ROOT / "assets")], check=True)

if any((ROOT / "art/raw/pair" / f"{a}.png").exists() for a in PAIR):
    print("pair: real art found, keeping it (run slice.py pair)")
else:
    out = ROOT / "art/placeholder/pair"
    out.mkdir(parents=True, exist_ok=True)
    for anim in PAIR:
        n = ANIMS[anim][0]
        im = Image.new("RGB", (560 * n, 400), KEY)
        d = ImageDraw.Draw(im)
        for i in range(n):
            cat(d, 560 * i + 30, COLOURS["stella"], "sleep" if anim == "cuddle" else "loaf", i)
            cat(d, 560 * i + 200, COLOURS["stufu"], "sleep" if anim == "cuddle" else "loaf", i)
        im.save(out / f"{anim}.png")
    subprocess.run([sys.executable, str(ROOT / "scripts/slice.py"), "pair",
                    "--raw", str(ROOT / "art/placeholder"), "--out", str(ROOT / "assets")], check=True)
