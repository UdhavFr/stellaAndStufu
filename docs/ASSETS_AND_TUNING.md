# Assets, Fallbacks & Configuration Tuning

This document covers the sprite slicing pipeline, animation fallback chains, the Animation Preview & debug tools, and the complete [`CONFIG`](../src/shared/config.ts) reference.

---

## 1. Asset Pipeline

### Raw Art Layout
- **`art/raw/<name>/`** (`stella`, `stufu`): Horizontal animation strips named `<animation>.png` (e.g., `walk.png`, `idle.png`) on a flat solid key background (`#FF00FF` or `#00FF00`), plus optional `master.png` (reference only, never sliced).
- **`art/raw/pair/`**: Combined two-cat drawings (`cuddle.png`, `snuggle.png`), never mirrored at runtime so each cat keeps its own markings.
- **`art/raw/<name>/adjust.json`**: Optional JSON map of per-animation scale multipliers (e.g., `{"walk": 0.9, "idle": 0.9}`).
- Never commit `photos/` or `art/raw/`, and never hand-edit [`scripts/slice.py`](../scripts/slice.py) output in `assets/`.

### Slicer ([`scripts/slice.py`](../scripts/slice.py))
Run inside a Python 3 venv with `pillow`, `numpy`, and `scipy` ([`scripts/requirements.txt`](../scripts/requirements.txt)):

```bash
python3 scripts/slice.py stella
python3 scripts/slice.py stufu
python3 scripts/slice.py pair
```

How `slice.py` processes each strip:
1. **Key-colour removal (`cut_out`)**: If `< 20%` of pixels are already transparent, samples the 8 px border median as the key colour, computes soft alpha from colour distance (`clip((dist - 50) / 60, 0, 1) * 255`), removes colour spill within 3 px of edges, and erodes alpha by a 3×3 kernel to eliminate halos.
2. **Component segmentation (`figures`)**: Dilates `alpha > 128` by 4 iterations, labels connected components, drops specks `< 25%` of the largest area, and sorts left-to-right. Warns if count differs from `ANIMS[anim][0]`.
3. **Normalization & alignment**: Scales each strip toward `TARGET = 225` px (`225 * 1.41` for `pair`) multiplied by `adjust.json[anim]`, then applies a shared `fit` factor so every frame fits inside `(cw - 12) × (base - 8)` (`512×512` with `base = 480` for solo; `768×512` with `base = 480` for `pair`). Centers each frame horizontally by alpha-weighted centroid (`cx`) and aligns its bottom edge to `base` (`480`).
4. **Output**: Writes `<out>/<name>/<anim>_<i>.png` and `<out>/<name>/manifest.json`.

### Placeholders ([`scripts/make_placeholders.py`](../scripts/make_placeholders.py))
Generates stand-in capsule-cat strips in `art/placeholder/` and invokes `slice.py` into `assets/` for any cat (`stella`, `stufu`, `pair`) that does not yet have real `.png` strips in `art/raw/<name>/`.

### `assets/<name>/manifest.json` Schema
Defined by [`CatManifest`](../src/shared/types.ts#L69-L75):
```json
{
  "name": "stella",
  "canvas": [512, 512],
  "anchor": [256, 480],
  "facing": "right",
  "animations": {
    "walk": { "frames": ["walk_0.png", "walk_1.png"], "fps": 8, "loop": true }
  }
}
```

---

## 2. Animation Fallback Chains ([`src/renderer/assets.ts`](../src/renderer/assets.ts))

[`resolveAnimation()`](../src/renderer/assets.ts#L47-L88) guarantees that missing animations—or even a missing cat—never crash the app:

| Requested | Fallback Chain | Special Behaviour |
|---|---|---|
| `run` | `walk` → `idle` | When `run` uses `walk`, [`selectCatFrame()`](../src/renderer/animator.ts#L54-L59) scales FPS by `runWalkFpsMultiplier` (`1.85`). |
| `jump` | `run` → `walk` → `idle` | — |
| `flinch` | `startled` → `idle` | — |
| `loaf` | `sleep` → `idle` | — |
| `swat` | `idle` | Sets `lungeFallback = true`; [`drawCat()`](../src/renderer/loop.ts#L344-L348) applies a `14` pt sinusoidal forward lunge (`sin(phase * π) * 14`). |
| `look`, `greet`, `held`, `startled`, `stretch`, `groom`, `walk` | `idle` | `look` is never horizontally mirrored. |
| Any missing `idle` | First frame of first available animation | `lungeFallback = (requested === 'swat')`. |
| Missing cat / empty manifest | `null` | `assets.missing = true`; cat is skipped without error. |

For pair art, [`resolvePairAnimation()`](../src/renderer/assets.ts#L94-L115) resolves `snuggle` → `cuddle` → `null`. When `null`, [`drawCuddlePair()`](../src/renderer/loop.ts#L405-L414) draws both cats facing each other in `sleep` or `loaf` separated by `0.28 * canvasSidePt`.

---

## 3. Animation Preview & Debug Overlay

- **Animation Preview** ([`src/renderer/preview.html`](../src/renderer/preview.html), [`src/renderer/preview.ts`](../src/renderer/preview.ts)): Opened from **🐈 → Animation preview**. Loads `stella`, `stufu`, and `pair` via `pet-asset://`, renders every animation in a 300×300 (displayed at 150×150 CSS px) card grid with frame count & FPS, and provides **Switch to Dark/Light** and **Show/Hide Anchor** (red crosshair at `manifest.anchor`) toggles.
- **Debug Overlay** ([`drawDebugOverlay()`](../src/renderer/loop.ts#L444-L477)): Toggled via **🐈 → Debug overlay**. Draws each visible cat's bounding box, floor anchor crosshair, state/animation label (`stella: idle (idle)`), and top-left pair status (`pair: none / approach | cd: 12.3s`).

---

## 4. `CONFIG` Reference ([`src/shared/config.ts`](../src/shared/config.ts))

### Timing, Sizing & Hit-Testing
| Key | Default | Controls | Safe Tuning Range |
|---|---|---|---|
| `cursorPollHz` | `30` | Main-process cursor polling rate (Hz) | `20–60` |
| `stepHz` | `60` | Fixed simulation step rate (Hz) | `60` (keep fixed) |
| `maxFrameDtSec` | `0.1` | Max frame delta clamp on wake/resume (s) | `0.05–0.2` |
| `sleepRenderHz` | `10` | Redraw rate when paused or all cats sleep (Hz) | `5–15` |
| `canvasSizePt` | `{ small: 150, medium: 190, large: 240 }` | Rendered cat canvas side in logical pt | `100–320` |
| `testSquareSizePt` | `100` | Legacy M1 test square size (pt) | `50–150` |
| `hitTestAlphaThreshold` | `10` | Alpha (`0..255`) above which a pixel is clickable | `5–40` |

### `CONFIG.personality`
| Key | Default | Controls | Safe Tuning Range |
|---|---|---|---|
| `stella`, `stufu` | `{ energy: 0.5, affection: 0.5, hitsFirst: 0.5 }` | `energy` scales `run`/`jump` & `slapFight`/`chase`; `affection` scales `cuddle`; `hitsFirst` weights who strikes first | `0.0–1.0` |

### `CONFIG.physics`
| Key | Default | Controls | Safe Tuning Range |
|---|---|---|---|
| `walkSpeedPt` | `60` | Walking speed (pt/s) | `35–100` |
| `runSpeedPt` | `260` | Running speed (pt/s) | `160–360` |
| `gravityPt` | `1800` | Downward acceleration (pt/s²) | `1200–2600` |
| `jumpVelocityPt` | `650` | Initial upward jump velocity (pt/s) | `450–850` |
| `edgeMarginPt` | `12` | Minimum horizontal screen margin (pt) | `4–40` |
| `jumpHorizontalSpeedPt` | `140` | Horizontal speed when jumping from rest (pt/s) | `80–220` |
| `groundAccelPt` | `700` | Ground acceleration toward `targetVx` (pt/s²) | `400–1200` |
| `groundDecelPt` | `900` | Ground deceleration toward `targetVx` (pt/s²) | `500–1500` |
| `airDrag` | `0.6` | Horizontal velocity damping during `fall` (1/s) | `0.1–1.5` |
| `dragTiltFactor` | `0.00045` | Dangle tilt per `dragVx` (rad / (pt/s)) | `0.0002–0.001` |
| `dragMaxTiltRad` | `0.26` | Maximum drag dangle tilt (rad, ~15°) | `0.1–0.45` |
| `throwVelocityScale` | `0.55` | Multiplier on `dragVx`/`dragVy` at release | `0.3–0.9` |
| `maxThrowSpeedPt` | `750` | Cap on release throw velocity (pt/s) | `400–1100` |

### `CONFIG.visual` & `CONFIG.shadow`
| Key | Default | Controls | Safe Tuning Range |
|---|---|---|---|
| `visual.squashStiffness` / `squashDamping` | `260` / `18` | Spring constants for scale & tilt | `150–400` / `12–28` |
| `visual.takeoffSquashY` / `takeoffStretchX` | `0.88` / `1.12` | Initial jump takeoff squash | `0.8–0.95` / `1.05–1.2` |
| `visual.landSquashY` / `landStretchX` | `0.84` / `1.16` | Landing impact squash | `0.75–0.92` / `1.08–1.25` |
| `visual.airStretchFactor` / `maxAirStretch` | `0.00012` / `0.08` | Vertical stretch proportional to `|vy|` | `0.00005–0.0002` / `0.04–0.15` |
| `visual.breathHz` | `0.35` | Breathing frequency (Hz) | `0.2–0.6` |
| `visual.sleepBreathAmpY` / `loafBreathAmpY` | `0.012` / `0.007` | Breathing Y-scale amplitude | `0.005–0.025` / `0.003–0.015` |
| `visual.airborneMinOpacity` / `airborneOpacityHeightPt` | `0.84` / `180` | Minimum alpha at altitude and height where reached | `0.7–1.0` / `100–300` |
| `visual.runWalkFpsMultiplier` | `1.85` | Walk FPS multiplier when `run` falls back to `walk` | `1.4–2.4` |
| `shadow.offsetY` | `2` | Vertical offset below `floorY` (pt) | `0–6` |
| `shadow.umbraOpacity` / `penumbraOpacity` | `0.24` / `0.16` | Inner/outer radial gradient alpha | `0.1–0.4` / `0.05–0.3` |
| `shadow.maxAirHeightPt` / `minAirFactor` | `280` / `0.2` | Height where shadow reaches minimum scale/alpha | `150–400` / `0.1–0.4` |
| `shadow.poseWidthScale` | Map per pose (`0.9–1.45`) | Pose-specific shadow width multiplier | `0.7–1.6` |

### `CONFIG.solo`, `CONFIG.pair` & `CONFIG.particles`
- **`solo`**: State min/max durations (`idle` 3–8 s, `walk` 3–10 s, `run` 1–3 s, `groom` 3–6 s, `loaf` 10–30 s, `sleep` 30–120 s, `stretch` 2 s, `petted` 1.5 s) and pointer-watch thresholds (`watchRadiusPt: 300`, `watchCooldownSec: 8`, `watchMoveThresholdPt: 2`, `watchIdleTimeoutSec: 1.5`).
- **`pair`**: Cooldown (`10–30` s) & liveliness multipliers (`calm: 2.0`, `normal: 1.35`, `lively: 1.0`), behaviour weights, `mirror`/`copycat` cycle (`1.5` s, `copycatChance: 0.6`, `copycatCooldownSec: 20`), `cuddle` (`20–90` s, `50%` asleep), `slapFight` (`2–6` hits, `0.65` s/hit, `contactDistancePt: 88`, `flinchDurationSec: 0.35`, `flinchRecoilPt: 6`), `driveByChance: 0.25`, `spacingCanvasFraction: 0.6`, and `stepTimeoutSec: 8`.
- **`particles`**: `sleepZIntervalSec: 1.1`, `sleepZLifeSec: 2.0`, `heartBurstCount: 5`, `heartLifeSec: 1.3`, `sparkleIntervalSec: 0.7`, `sparkleLifeSec: 0.8`, `dustLifeSec: 0.35`, `swipeLifeSec: 0.22`.
