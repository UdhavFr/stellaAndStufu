# Architecture

## Layout
```
src/shared/config.ts      every tunable number
src/shared/types.ts       settings, manifest and IPC types
src/main/index.ts         window, tray, cursor feed, settings file
src/preload/index.ts      typed bridge
src/renderer/loop.ts      fixed-step update and draw
src/renderer/assets.ts    load manifests and frames, fallbacks
src/renderer/cat.ts       one cat: position, velocity, facing
src/renderer/stateMachine.ts
src/renderer/pairDirector.ts
src/renderer/physics.ts
src/renderer/particles.ts hearts, z, sparkle (drawn in code)
src/renderer/hitTest.ts
assets/<name>/            output of the slicing script
tests/
```

## Window (macOS)
- `BrowserWindow` with the bounds of `screen.getPrimaryDisplay().workArea`
- `type: 'panel'`, `transparent`, `frame: false`, `hasShadow: false`,
  `resizable: false`, `movable: false`, `focusable: false`, `skipTaskbar: true`,
  `acceptFirstMouse: true`
- `setAlwaysOnTop(true, 'screen-saver')`
- `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })`, then `app.dock?.hide()`
- The floor is the bottom of this window, which is the top of the Dock. If the Dock
  is hidden or on a side, the work area already accounts for it.
- On `display-metrics-changed`, resize the window and clamp the cats.

## Click-through
One mechanism, driven by the cursor feed, so it does not depend on the window
receiving mouse events while it is ignoring them.
1. Create the window with `setIgnoreMouseEvents(true)`.
2. Main sends `screen.getCursorScreenPoint()` to the renderer at 30 Hz, converted to
   window coordinates.
3. The renderer reads the alpha of the current frame under that point (use per-frame
   alpha masks cached at load, not `getImageData` on the live canvas).
4. When the answer changes, send `set-interactive`; main calls
   `setIgnoreMouseEvents(!interactive)`.
5. Stay interactive for the whole of a drag. No accessibility permission is needed.

## IPC
| Channel | Direction | Payload |
|---|---|---|
| `cursor` | main to renderer | `{x, y}` |
| `settings` | main to renderer | settings object |
| `command` | main to renderer | behaviour name from the menu |
| `set-interactive` | renderer to main | boolean |

## Loop and rendering
- Update at a fixed 60 Hz step; clamp long gaps after sleep or wake.
- Redraw only when a frame, position or particle changes. Slow to about 10 Hz when
  all cats sleep.
- Size the canvas by `devicePixelRatio`. Use high-quality smoothing.
- Canvas side on screen: small 150 pt, medium 190 pt, large 240 pt. Scale the
  `anchor` to match. Mirror the frame when facing left.

## Assets
Each `assets/<name>/manifest.json`:
```json
{ "name": "stella", "canvas": [512, 512], "anchor": [256, 480], "facing": "right",
  "animations": { "walk": { "frames": ["walk_0.png"], "fps": 8, "loop": true } } }
```
`look` frames are ordered: left, up-left, up, up-right, right. Never mirror them;
pick by pointer angle. `jump` frames are: crouch, rising, falling, landing, chosen
by phase and vertical speed. `assets/pair/` is optional.

Fallbacks when an animation is missing: run → walk → idle; jump → run; look, greet,
held, startled, swat, stretch → idle; groom → idle; loaf → sleep → idle; walk → idle.
Without `idle`, use the first frame found. Cuddle without pair art: draw the two
`sleep` frames facing each other, slightly overlapping.

## Solo state machine
| State | Seconds | Next (weight) |
|---|---|---|
| idle | 3–8 | walk 35, groom 20, loaf 15, stretch 10, run 10, jump 10 |
| walk | 3–10 | idle 70, run 15, jump 15 |
| run | 1–3 | walk 50, jump 30, idle 20 |
| jump | until landing | idle 60, walk 40 |
| groom | 3–6 | idle 60, loaf 40 |
| loaf | 10–30 | sleep 50, idle 50 |
| sleep | 30–120 | stretch 100 |
| stretch | 2 | idle 100 |
| petted | 1.5 | idle 100 |
| watch | while pointer is within 300 pt and moving | idle |
| held | while dragged | fall |
| fall | until landing | idle |

Only idle may enter watch, with a cooldown so it does not dominate.
Speeds: walk 60 pt/s, run 260 pt/s. Gravity 1800 pt/s². Jump velocity 650 pt/s.

## Pair director
Controls both cats during a joint behaviour. Each behaviour is a list of steps
(approach, face, act, part), and every step has a timeout.
- Start only when both are visible and in idle, walk, loaf or groom.
- Cooldown 20–60 s (calm doubles it; lively uses this range).
- Weights: greet 25, chase 25, pounce 20, groom together 10, cuddle 10, follow 10,
  adjusted by personality.
- Dragging, petting, hiding or pausing aborts it and returns both to the solo machine.
- Keep about 0.6 canvas-widths between cat centres at contact so they do not merge.
- The cat further back draws first.

## Settings
JSON in `app.getPath('userData')`, falling back to defaults if damaged.
Start at login uses `app.setLoginItemSettings` (test it in the packaged app).

## Packaging
electron-builder, `.app` and `.dmg`, `LSUIElement: true`, assets included.
Ad-hoc sign (`identity: "-"`) so it launches on Apple silicon; check with
`codesign -dv`. If macOS blocks a copied build, allow it under
System Settings → Privacy & Security.
