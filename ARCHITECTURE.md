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
- Redraw only when a frame, position, procedural transform, or particle changes. Slow to about 10 Hz when all cats sleep.
- Size the canvas by `devicePixelRatio`. Use high-quality smoothing.
- Canvas side on screen: small 150 pt, medium 190 pt, large 240 pt. Scale the `anchor` to match. Mirror the frame when facing left.
- Render a cached two-layer radial-gradient contact shadow beneath each cat (and combined cuddle drawing), scaled by pose width, `scaleX`, and height above the floor.
- Apply procedural spring transforms (`scaleX`, `scaleY`, `tiltRad`) around the floor anchor for takeoff/landing squash-and-stretch, airborne stretch, drag dangle tilt, and subtle `sleep`/`loaf`/`cuddle` breathing.
- Subtly reduce opacity while airborne (`jump`/`fall`, not `held`) based on height above the floor.

## Assets
Each `assets/<name>/manifest.json`:
```json
{ "name": "stella", "canvas": [512, 512], "anchor": [256, 480], "facing": "right",
  "animations": { "walk": { "frames": ["walk_0.png"], "fps": 8, "loop": true } } }
```
`look` frames are ordered: left, up-left, up, up-right, right. Never mirror them;
pick by pointer angle. `jump` frames are: crouch, rising, falling, landing, chosen
by phase and vertical speed. `assets/pair/` holds the combined cuddle drawings, on a 768×512 canvas.

Fallbacks when an animation is missing: run → walk (with scaled FPS so stride matches run speed) → idle; jump → run; look, greet,
held, startled, stretch → idle; flinch → startled → idle;
swat → idle with a short forward lunge in code; groom → idle; loaf → sleep → idle; walk → idle.
Without `idle`, use the first frame found. Pair art fallbacks: snuggle → cuddle;
without either, draw the two `sleep` (or `loaf`) frames facing each other, slightly
overlapping.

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
Speeds: walk 60 pt/s, run 260 pt/s, with smooth ground acceleration/deceleration. Gravity 1800 pt/s². Jump velocity 650 pt/s. Dragging tracks smoothed pointer velocity for dangle tilt and carries damped throw momentum into `fall` (with light air drag) on release. Landing, `run` takeoff, and `pounce` landing spawn dust puff particles.

## Pair director
Controls both cats during a joint behaviour. Each behaviour is a list of steps
(approach, face, act, part), and every step has a timeout.
- Start only when both are visible and in idle, walk, loaf or groom.
- Cooldown 10–30 s (calm doubles it).
- Weights: mirror 28, cuddle 27, slap fight 25, chase 8, pounce 5, greet 4,
  follow 3. Affection scales cuddle; energy scales fight and chase.
- Dragging, petting, hiding or pausing aborts and returns both to the solo machine.
- Clicking either cat breaks up a fight.

### Synchronised actions
- One shared clock drives both animators. Frame = floor(phase × frame count), so the
  cats stay together even if their strips differ in length.
- Both start on the same tick and end together. The solo machine is suspended.
- Face to face: they face each other, so one is mirrored. Side by side: same facing.
- `look` frames are never mirrored; in a mirrored look, reverse the index of one cat.
- Actions: groom 60, stretch 15, loaf 15, idle blink 10.
- Copycat: when a cat enters groom or stretch alone, the other joins with chance 0.6
  if it is in idle, walk or loaf. It stops where it is, restarts the clock for both
  and need not walk over. This ignores the cooldown, at most once per 20 s.

### Cuddle
- Approach, then switch both cats to one combined `snuggle` or `cuddle` drawing
  centred between them. Lasts 20–90 s; asleep share one "z" trail.
- Split back into two cats on exit or abort, at positions that do not jump.
- A click on the combined drawing wakes both, with hearts.
- Combined drawings are never mirrored, so each cat keeps its own markings.

### Slap fight and drive-by
- Attacker: chosen by `hitsFirst`. Turns alternate, sometimes with a double hit.
- `swat` frames are: paw raised, swinging, contact, drawing back. On the contact
  frame, show an impact mark and paw-swipe arc, and switch the other cat to `flinch` for 0.35 s with a
  6 pt recoil.
- The attacker draws in front. Contact distance is a config value, tuned with real art.
- `pounce` computes launch horizontal velocity from flight time so the pouncer lands cleanly within contact distance.
- Ending: back off 40, chase 20, cuddle 40.
- Drive-by: when two walking cats cross, chance 0.25 of one swat, then both carry on.

### Spacing
Except while cuddling or at contact, solo spacing is situational: moving (`walk`/`run`) cats pass freely past each other and stationary cats (with `run`ning cats nudging awake stationary cats in the runner's direction), while overlapping stationary cats gently separate (about 0.6 canvas-widths × 0.75, keeping `sleep`/`loaf` more anchored).
The cat further back draws first (moving/airborne cats draw in front).

## Settings
JSON in `app.getPath('userData')`, falling back to defaults if damaged.
Start at login uses `app.setLoginItemSettings` (test it in the packaged app).

## Packaging
electron-builder, `.app` and `.dmg`, `LSUIElement: true`, assets included.
Ad-hoc sign (`identity: "-"`) so it launches on Apple silicon; check with
`codesign -dv`. If macOS blocks a copied build, allow it under
System Settings → Privacy & Security.
