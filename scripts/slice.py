#!/usr/bin/env python3
"""Turn key-colour animation strips into aligned transparent frames + manifest.json.

Usage:  python3 scripts/slice.py stella [--raw art/raw] [--out assets]
Input:  <raw>/<name>/<animation>.png   one horizontal row of drawings per file
        <raw>/<name>/adjust.json       optional size tweaks, e.g. {"walk": 1.05}
Output: <out>/<name>/<animation>_<i>.png and manifest.json
"""
import argparse, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

# animation: (expected frames, fps, loop)
ANIMS = {
    "walk": (6, 8, True), "run": (4, 12, True), "jump": (4, 8, False),
    "groom": (4, 5, True), "idle": (2, 1, True), "look": (5, 1, False),
    "stretch": (2, 2, False), "sleep": (1, 1, True), "loaf": (1, 1, True),
    "held": (1, 1, True), "greet": (2, 3, True), "startled": (1, 1, False),
    "swat": (4, 8, False), "flinch": (1, 1, False),
    "cuddle": (1, 1, True), "snuggle": (2, 1, True),
}
PAIR = {"cuddle", "snuggle"}   # drawings with both cats, in art/raw/pair
TARGET = 225          # typical sqrt(silhouette area) of one cat, in output pixels


def cut_out(path):
    """Return an RGBA float array with the flat background removed."""
    a = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    rgb, alpha = a[..., :3], a[..., 3]
    if (alpha < 10).mean() > 0.2:          # already transparent
        return a
    border = np.concatenate([rgb[:8].reshape(-1, 3), rgb[-8:].reshape(-1, 3),
                             rgb[:, :8].reshape(-1, 3), rgb[:, -8:].reshape(-1, 3)])
    key = np.median(border, axis=0)        # generators rarely hit the exact colour
    dist = np.linalg.norm(rgb - key, axis=-1)
    alpha = np.clip((dist - 50) / 60, 0, 1) * 255
    # remove colour spill, only near the background so pink noses survive
    edge = ndimage.binary_dilation(alpha < 250, iterations=3)
    hi = [i for i in range(3) if key[i] > 150]
    lo = [i for i in range(3) if key[i] <= 150]
    if hi and lo:
        spill = np.clip(rgb[..., hi].min(-1) - rgb[..., lo].max(-1), 0, None) * edge
        for i in hi:
            rgb[..., i] -= spill
    # trim one pixel of halo
    alpha = ndimage.grey_erosion(alpha, size=(3, 3))
    return np.dstack([rgb, alpha])


def figures(img):
    """Find each drawing, left to right. Specks are dropped."""
    mask = img[..., 3] > 128
    labels, n = ndimage.label(ndimage.binary_dilation(mask, iterations=4))
    if n == 0:
        return []
    areas = ndimage.sum(mask, labels, range(1, n + 1))
    keep = [i + 1 for i, v in enumerate(areas) if v > 0.25 * areas.max()]
    out = []
    for lab in keep:
        own = labels == lab
        ys, xs = np.nonzero(own & (img[..., 3] > 8))
        box = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        crop = img[box].copy()
        crop[..., 3] *= own[box]
        out.append((xs.min(), crop, float((crop[..., 3] > 128).sum())))
    return [(c, area) for _, c, area in sorted(out, key=lambda t: t[0])]


def main():
    p = argparse.ArgumentParser()
    p.add_argument("name", help="stella, stufu or pair")
    p.add_argument("--raw", default="art/raw")
    p.add_argument("--out", default="assets")
    args = p.parse_args()

    src, dst = Path(args.raw) / args.name, Path(args.out) / args.name
    adjust_file = src / "adjust.json"
    adjust = json.loads(adjust_file.read_text()) if adjust_file.exists() else {}
    cw, ch = (768, 512) if args.name == "pair" else (512, 512)
    base = ch - 32
    target = TARGET * (1.41 if args.name == "pair" else 1.0)

    strips = {}
    for anim, (expected, _, _) in ANIMS.items():
        f = src / f"{anim}.png"
        if not f.exists():
            continue
        found = figures(cut_out(f))
        if not found:
            sys.exit(f"{f}: no drawings found. Is the background one flat colour?")
        if len(found) != expected:
            print(f"warning: {f.name}: expected {expected} drawings, found {len(found)}. "
                  "Check that none are touching.")
        scale = target / np.sqrt(np.median([a for _, a in found])) * adjust.get(anim, 1.0)
        strips[anim] = (scale, [c for c, _ in found])
    if not strips:
        sys.exit(f"No animation strips in {src}")

    # one shared factor so that the widest or tallest frame still fits
    fit = min([1.0] + [min((cw - 12) / (c.shape[1] * s), (base - 8) / (c.shape[0] * s))
                       for s, crops in strips.values() for c in crops])

    dst.mkdir(parents=True, exist_ok=True)
    for old in dst.glob("*.png"):
        old.unlink()
    manifest = {"name": args.name, "canvas": [cw, ch], "anchor": [cw // 2, base],
                "facing": "right", "animations": {}}
    for anim, (s, crops) in strips.items():
        names = []
        for i, c in enumerate(crops):
            im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8), "RGBA")
            w, h = max(1, round(im.width * s * fit)), max(1, round(im.height * s * fit))
            im = im.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")
            weights = np.asarray(im)[..., 3].astype(float)
            cx = (weights.sum(0) * np.arange(w)).sum() / weights.sum()   # steadier than box centre
            x = int(min(max(round(cw / 2 - cx), 0), cw - w))
            canvas = Image.new("RGBA", (cw, ch))
            canvas.paste(im, (x, base - h))
            names.append(f"{anim}_{i}.png")
            canvas.save(dst / names[-1])
        _, fps, loop = ANIMS[anim]
        manifest["animations"][anim] = {"frames": names, "fps": fps, "loop": loop}
    (dst / "manifest.json").write_text(json.dumps(manifest, indent=2))
    print(f"{args.name}: {sum(len(c) for _, c in strips.values())} frames -> {dst}")
    missing = [a for a in ANIMS if a not in strips and (a in PAIR) == (args.name == "pair")]
    if missing:
        print("not drawn yet (app will use fallbacks):", ", ".join(missing))


if __name__ == "__main__":
    main()
