# Log
Newest entry first. Keep entries short.

## 2026-12-18: Fix macOS NSPanel top-of-screen jump
**Done**
- Added `skipTransformProcessType: true` to `setVisibleOnAllWorkspaces` on `mainWindow`, skipped duplicate `app.dock?.hide()` in packaged builds (`LSUIElement: true`), and added `applyOverlayBounds()` with `move`/`resize` self-healing in [src/main/index.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/main/index.ts)
- Made `controlsWindow` and `previewWindow` macOS `type: 'panel'` windows centered on the overlay display via `ready-to-show`
- Guarded `resizeCanvas()` against transient `< 100 px` collapse in [src/renderer/loop.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/loop.ts)
- `npm run check` (tsc + 28 Vitest tests) and `npm run build` pass

## 2026-12-18: Subtlety & spontaneity controls + idle optimizations
**Decided**
- Split behaviour control into two continuous `0..1` axes (`spontaneity` and `subtlety`) with three presets (`focus`, `chill`, `playful`, plus `custom`) and a `focusClickThrough` toggle (`subtlety >= 0.6`), keeping legacy `liveliness` settings migrating cleanly
- Added both tray `Mode` presets (with global `CommandOrControl+Shift+S` Focus toggle) and a lightweight `Behaviour controls…` window

**Done**
- Added pure [src/shared/behaviorProfile.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/shared/behaviorProfile.ts) and tunables in [src/shared/config.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/shared/config.ts) and [src/shared/types.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/shared/types.ts)
- Parameterized [src/renderer/stateMachine.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/stateMachine.ts), [src/renderer/pairDirector.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/pairDirector.ts), [src/renderer/physics.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/physics.ts), and [src/renderer/particles.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/particles.ts) for continuous spontaneity, visual subtlety (opacity, hover-peek, particle gating, damped motion), and edge bias
- Optimized [src/renderer/loop.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/loop.ts) and [src/main/index.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/main/index.ts): fixed the `10 Hz` sleep throttle when `z` particles are alive, added calm-frame `10 Hz` throttling, deduplicated `selectCatFrame` per draw, added alpha-mask hit-testing for `cuddle`, and skipped stationary cursor IPC
- Added [src/renderer/controls.html](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/controls.html), [src/renderer/controls.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/controls.ts), settings migration/clamping in [src/main/settings.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/main/settings.ts), and unit tests in [tests/stateMachine.test.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/tests/stateMachine.test.ts), [tests/pairDirector.test.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/tests/pairDirector.test.ts), and [tests/settings.test.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/tests/settings.test.ts)
- `npm run check` (tsc + 28 Vitest tests) and `npm run build` pass

## 2026-12-17: Airborne opacity, subtle breathing & situational spacing
**Done**
- Reduced `sleepBreathAmpY` (`0.012`) and `loafBreathAmpY` (`0.007`) in [src/shared/config.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/shared/config.ts) for gentler resting breathing
- Added altitude-scaled airborne opacity (`airborneMinOpacity: 0.84`) during jumps and falls in [src/renderer/loop.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/loop.ts)
- Moved `applySoloSpacing` to [src/renderer/physics.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/physics.ts) so moving cats pass cleanly past each other and stationary cats, `run`ning cats nudge awake stationary cats forward, and only overlapping stationary cats gently separate
- Added spacing unit tests in [tests/stateMachine.test.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/tests/stateMachine.test.ts); `npm run check` (tsc + 25 Vitest tests) and `npm run build` pass

## 2026-12-17: Physics, soft contact shadow & visual polish
**Done**
- Replaced the hard-edged ellipse shadow in [src/renderer/loop.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/loop.ts) with a cached two-layer radial-gradient contact shadow scaled by pose width, `scaleX`, and height above floor
- Added procedural squash/stretch springs, airborne stretch, landing squash, and `sleep`/`loaf`/`cuddle` breathing in [src/renderer/physics.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/physics.ts) and [src/renderer/cat.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/cat.ts) (with all tunables in [src/shared/config.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/shared/config.ts))
- Added velocity-scaled `run` cadence in [src/renderer/animator.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/animator.ts), smooth ground acceleration/deceleration, drag dangle tilt & throw momentum in [src/renderer/stateMachine.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/stateMachine.ts), ballistic `pounce` arc in [src/renderer/pairDirector.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/pairDirector.ts), and `dust`/`swipe` micro-particles in [src/renderer/particles.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/particles.ts)
- Added tests for landing squash, drag throw arc, and ballistic `pounce` in [tests/stateMachine.test.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/tests/stateMachine.test.ts) and [tests/pairDirector.test.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/tests/pairDirector.test.ts); `npm run check` (tsc + 24 Vitest tests) and `npm run build` pass

## 2026-12-17: Cat-realism & rendering optimizations
**Done**
- Edge-aware facing in [src/renderer/stateMachine.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/stateMachine.ts) so cats near screen edges walk/run/jump inward instead of straight into walls
- Improved [src/renderer/pairDirector.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/pairDirector.ts): attacker steps in during `slapFight` so every swat reaches after flinch recoil; clamped `chase`/`follow` targets to screen bounds; added startle recoil on `pounce` landing
- Aligned `cuddle`/`snuggle` pair art to the floor anchor baseline and added 10 Hz throttle when paused in [src/renderer/loop.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/loop.ts)
- `npm run check` (tsc + 21 Vitest tests) and `npm run build` pass

## 2026-12-17: Restore smooth run fallback
**Done**
- Removed the 2-frame `run.png` extracted from `master.png` (which strobed at 12 fps) and re-sliced `stella` and `stufu` (29 frames each) so `run` falls back to the smooth 6-frame `walk` cycle
- `npm run check` passes

## 2026-12-17: Master sheet extraction, copycat & Windows tray icon
**Done**
- Extracted `stretch`, `groom`, `swat`, `greet`, `run`, `jump`, and `look` from `art/raw/{stella,stufu}/master.png` and re-sliced via `scripts/slice.py` (31 frames each for `stella` and `stufu`; `stella` kept at 0.9× via `adjust.json`)
- Improved `copycat` in [src/renderer/pairDirector.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/pairDirector.ts) so the follower matches the initiator's facing and menu-triggered copycat picks `stretch` or `groom`
- Added a visible 16×16 Windows system tray icon in [src/main/index.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/main/index.ts)
- `npm run check` (tsc + 21 Vitest tests) and `npm run build` pass

## 2026-12-16: Tasks 15–17 (M5: Ship)
**Done**
- Tuned idle CPU: render-signature skip when static, 10 Hz sleep throttling, and pausing cursor feed when paused or suspended ([src/main/index.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/main/index.ts), [src/renderer/loop.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/loop.ts))
- Added `display-added`, `display-removed`, `display-metrics-changed`, and `powerMonitor` `suspend`/`resume` handling
- Configured `electron-builder` macOS `.app`/`.dmg` packaging with `LSUIElement: true` and ad-hoc signing (`identity: "-"`) in [package.json](file:///C:/Users/Nagato/Documents/StellaAndStufu/package.json)
- Wrote [README.md](file:///C:/Users/Nagato/Documents/StellaAndStufu/README.md) with run, rebuild-art, packaging, and uninstall steps
- `npm run check` (tsc + 21 Vitest tests), `npm run build`, and `npm run dev` smoke test pass

**Next**
- STOP 5: user acceptance testing on macOS (`PRD.md` acceptance criteria)

## 2026-12-16: Tasks 13–14 (M4: Real cats)
**Done**
- Added Animation Preview window ([src/renderer/preview.html](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/preview.html), [src/renderer/preview.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/preview.ts)) accessible from the `🐈` tray menu, with light/dark toggle and anchor crosshair toggle
- Sliced real cat art from `art/raw/` via `scripts/slice.py` with zero warnings: `stella` (11 frames, scaled 0.9× via `art/raw/stella/adjust.json`), `stufu` (11 frames), `pair` (3 frames: `cuddle`, `snuggle`)
- Missing strips (`run`, `jump`, `groom`, `look`, `stretch`, `held`, `greet`, `swat`, `flinch`) automatically use the fallback chains (including `swat -> idle` forward lunge in [src/renderer/loop.ts](file:///C:/Users/Nagato/Documents/StellaAndStufu/src/renderer/loop.ts))
- `npm run check` (tsc + 21 Vitest tests), `npm run build`, and `npm run dev` smoke test pass

**Next**
- STOP 4: user approval of likeness and movement, then Task 15 (M5: Ship)

## 2026-12-16: Tasks 9–12 (M3: Two cats)
**Done**
- Added second cat (`stufu`) and personality values (`energy`, `affection`, `hitsFirst`) in [src/shared/config.ts](src/shared/config.ts)
- Implemented pure [src/renderer/pairDirector.ts](src/renderer/pairDirector.ts) with shared clock (`mirror`, `copycat`), `cuddle` (pair art + fallback, wake on click), `slapFight` (2–6 hits, impact mark, flinch recoil, 3 endings, break up on click), `driveByBap`, `chase`, `pounce`, `greet`, `follow`, and clean aborts
- Added [src/main/settings.ts](src/main/settings.ts) persistence, full tray menu with "Play a behaviour now", and debug overlay in [src/renderer/loop.ts](src/renderer/loop.ts)
- `npm run check` (tsc + 21 Vitest tests across 5 files), `npm run build`, and `npm run dev` smoke test pass

**Next**
- STOP 3: user verification of all behaviours from the menu, then Task 13

## 2026-12-16: Tasks 4–8 (M2: One living cat)
**Done**
- Generated placeholder sprites in `.venv` via `scripts/make_placeholders.py` (38 frames each for `stella` and `stufu`)
- Added `pet-asset://` protocol in main and blob-URL image/alpha-mask loading with full animation fallbacks in [src/renderer/assets.ts](src/renderer/assets.ts)
- Implemented cat model, physics, seeded solo state machine, animator, and particles (`z`, `heart`, `sparkle`)
- Wired pointer watching, petting, dragging, and falling into [src/renderer/loop.ts](src/renderer/loop.ts)
- `npm run check` (tsc + 13 Vitest tests across 3 files), `npm run build`, and `npm run dev` smoke test pass

**Next**
- STOP 2: user verification of the placeholder cat, then Task 9

## 2026-12-16: Tasks 1–3 (M1: Overlay)
**Done**
- Scaffolded Electron + TypeScript (strict) + `electron-vite` + Vitest + `electron-builder`
- Created transparent, non-focusable overlay window over `workArea`, `🐈` tray icon with Quit, and `app.dock?.hide()`
- Implemented 30 Hz cursor feed, `setIgnoreMouseEvents` toggling via `set-interactive` IPC, and a test square in the renderer
- `npm run check` (tsc + 2 Vitest tests) and `npm run dev` smoke test pass

**Next**
- STOP 1: user verification of Tasks 2 and 3, then Task 4

## 2026-12-16: Personality update
**Decided**
- Mirrored actions, frequent cuddling and frequent playful hitting are the main pair
  behaviours (see PRD)
- Added `flinch` and pair `snuggle` art; `swat` is now 4 frames

## 2026-12-16: Planning
**Decided**
- macOS; built in Antigravity; lively interaction between the two cats
- Electron + TypeScript + Canvas 2D
- Painted sprite style, like the reference video (default, user may change)
- Version 1 has no sound, feeding or multiple monitors

**Done**
- Specs written; `slice.py` and `make_placeholders.py` tested on generated shapes,
  not yet on real cat art

**Next**
- Task 1

**Waiting on user**
- Photos, trait sheets and art (not needed until task 14)

<!-- Entry format
## DATE: tasks N–M
**Done** / **Decided** / **Broken** / **Next**
-->
