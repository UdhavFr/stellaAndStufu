# Stella & Stufu

A macOS desktop-pet app where two cats, **Stella** and **Stufu**, walk above the Dock, run, jump, sleep, groom, watch the pointer, and mirror, cuddle, and playfully swat each other—without ever blocking clicks or stealing focus.

## Run in development

Requires **Node.js (LTS)** and **Python 3** (only needed when slicing art).

```bash
npm install
npm run dev
```

Run type-checking and unit tests:

```bash
npm run check
```

## Rebuild art

1. Create a Python virtual environment and install the slicer dependencies (one-time):

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .\.venv\Scripts\activate
pip install -r scripts/requirements.txt
```

2. Place animation strips in `art/raw/stella/`, `art/raw/stufu/`, and `art/raw/pair/`, then slice them into `assets/`:

```bash
python3 scripts/slice.py stella
python3 scripts/slice.py stufu
python3 scripts/slice.py pair
```

- Optional per-animation scale tweaks can be added in `art/raw/<name>/adjust.json` (e.g., `{"idle": 0.9}`).
- To generate stand-in placeholder sprites instead, run `python3 scripts/make_placeholders.py`.
- Open **🐈 → Animation preview** in the app to inspect every frame on light and dark backgrounds.

## Package for macOS

Run on a Mac to build the `.app` and `.dmg` for that Mac's architecture (`uname -m`) with `LSUIElement: true` and ad-hoc signing (`identity: "-"`):

```bash
npm run dist
```

Verify the ad-hoc signature:

```bash
codesign -dv "dist/mac-arm64/Stella & Stufu.app"
```

If macOS blocks a copied build on first launch, allow it under **System Settings → Privacy & Security**.

## Uninstall

1. Click the **🐈** icon in the menu bar, uncheck **Start at login** (if enabled), and click **Quit**.
2. Move `Stella & Stufu.app` from `/Applications` to the Trash.
3. (Optional) Remove saved settings:

```bash
rm -rf ~/Library/Application\ Support/stella-and-stufu
```

## Documentation

- [Architecture Deep Dive](docs/ARCHITECTURE_DEEP_DIVE.md) — Electron process model, macOS `panel` overlay, 30 Hz click-through & alpha-mask hit-testing, and `pet-asset://` security.
- [Behaviour, Pair Director & Physics](docs/BEHAVIOUR_AND_PHYSICS.md) — 60 Hz simulation loop, solo FSM, pair behaviours (`mirror`, `copycat`, `cuddle`, `slapFight`, `driveByBap`, `chase`, `pounce`, `greet`, `follow`), physics, springs, and particles.
- [Assets, Fallbacks & Configuration Tuning](docs/ASSETS_AND_TUNING.md) — `slice.py` pipeline, `manifest.json` schema, fallback chains, Animation Preview, and `CONFIG` reference.
- [Testing & Packaging](docs/TESTING_AND_PACKAGING.md) — Deterministic Vitest suite, npm scripts, `electron-builder` macOS `.app`/`.dmg` packaging, ad-hoc signing, and GitHub Actions CI.
