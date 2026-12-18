# Behaviour, Pair Director & Physics

All simulation logic—[`stateMachine.ts`](../src/renderer/stateMachine.ts), [`pairDirector.ts`](../src/renderer/pairDirector.ts), [`physics.ts`](../src/renderer/physics.ts), [`particles.ts`](../src/renderer/particles.ts), and [`animator.ts`](../src/renderer/animator.ts)—is written in pure TypeScript with no DOM or Electron dependencies and accepts injectable `dt`, `StageBounds`, and `RandomSource` (`() => number`).

---

## 1. Simulation Loop ([`src/renderer/loop.ts`](../src/renderer/loop.ts))

### Fixed 60 Hz Accumulator
- `tick(now)` clamps frame deltas to `CONFIG.maxFrameDtSec` (`0.1` s) to prevent huge physics jumps after system sleep or tab throttling.
- Accumulates elapsed time and steps simulation in fixed increments of `stepSec = 1 / CONFIG.stepHz` (`1/60` s, `16.67` ms) while `accumulator >= stepMs`.
- When `settings.paused` is `false`, each step runs:
  1. Solo simulation (`stepSoloCat`) for each visible cat if `pair.mode === 'none'`, or `cat.animTime += stepSec` + `stepVisualSpring(cat, stepSec, cuddleAsleep)` if a pair behaviour is active.
  2. Situational solo spacing (`applySoloSpacing`) when `pair.mode === 'none'` and both cats are visible.
  3. Pair director (`stepPairDirector`), spawning shared `z` particles, hearts, pounce dust, or swipe arcs from `PairStepEvents`.
  4. `particles.step(stepSec)`.

### Dirty-Skipping (`computeRenderSignature()`) & 10 Hz Throttling
- [`computeRenderSignature()`](../src/renderer/loop.ts#L481-L501) hashes `settings.size`, `settings.debugOverlay`, `pair.mode`, `pair.step`, `pair.pairArt`, `pair.pairCenterX`, `pair.impactMark.timer`, `particles.particles.length`, each visible cat's `(frameFile, mirror, x, y, animName, scaleX, scaleY, tiltRad)`, and `cuddle` breathing phase.
- [`draw()`](../src/renderer/loop.ts#L503-L536) returns immediately without clearing or redrawing the canvas if `!dirty && sig === lastRenderSignature && particles.particles.length === 0`.
- When `(settings.paused || allSleeping()) && particles.particles.length === 0 && !settings.debugOverlay`, `tick()` throttles redraws and reschedules via `setTimeout(..., 1000 / CONFIG.sleepRenderHz)` (`10` Hz) instead of `requestAnimationFrame` at 60 Hz.

---

## 2. Solo State Machine ([`src/renderer/stateMachine.ts`](../src/renderer/stateMachine.ts))

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> walk: 35
  idle --> groom: 20
  idle --> loaf: 15
  idle --> stretch: 10
  idle --> run: "10 * energyScale"
  idle --> jump: "10 * energyScale"
  idle --> watch: "pointer <= 300pt & moving (cd 8s)"

  walk --> idle: 70
  walk --> run: "15 * energyScale"
  walk --> jump: "15 * energyScale"

  run --> walk: 50
  run --> jump: "30 * energyScale"
  run --> idle: 20

  jump --> idle: "60 (on land)"
  jump --> walk: "40 (on land)"

  groom --> idle: 60
  groom --> loaf: 40

  loaf --> sleep: 50
  loaf --> idle: 50

  sleep --> stretch: 100
  stretch --> idle: 100
  watch --> idle: "dist > 300pt / idle >= 1.5s / 30s"

  idle --> petted: "click (not held/fall/jump)"
  sleep --> petted: "click (wakes)"
  petted --> idle: "1.5s"

  idle --> held: "drag > 4pt"
  held --> fall: "release above floor"
  held --> idle: "release on floor"
  fall --> idle: "on land"
```

### State Table & Durations
| State | Duration (`CONFIG.solo`) | `animName` | Next Transitions (Weights) |
|---|---|---|---|
| `idle` | `3–8` s | `idle` | `walk` (35), `groom` (20), `loaf` (15), `stretch` (10), `run` (10), `jump` (10) |
| `walk` | `3–10` s | `walk` | `idle` (70), `run` (15), `jump` (15) |
| `run` | `1–3` s | `run` | `walk` (50), `jump` (30), `idle` (20) |
| `jump` | Until landing (cap `10` s) | `jump` | `idle` (60), `walk` (40) |
| `groom` | `3–6` s | `groom` | `idle` (60), `loaf` (40) |
| `loaf` | `10–30` s | `loaf` | `sleep` (50), `idle` (50) |
| `sleep` | `30–120` s | `sleep` | `stretch` (100) |
| `stretch` | `2` s | `stretch` | `idle` (100) |
| `petted` | `1.5` s | `greet` | `idle` (100) |
| `watch` | Up to `30` s | `look` | `idle` (100) |
| `held` | `Infinity` | `held` | `fall` (if `y < floorY - 1`) or `idle` |
| `fall` | Until landing (cap `10` s) | `jump` | `idle` (100) |
| `flinch` | `0.35` s | `flinch` | `idle` (100) |
| `swat` | `0.65` s | `swat` | `idle` (100) |
| `greet` | `2.2` s | `greet` | `idle` (100) |

### Personality Scaling & Edge-Aware Facing
- **Energy scaling**: On timer expiry in `idle`, `walk`, and `run`, weights for `run` and `jump` are multiplied by `energyScale = 0.5 + cat.personality.energy`.
- **Edge-aware facing**: [`pickFacing()`](../src/renderer/stateMachine.ts#L39-L46) checks `edgeZone = Math.min(180, bounds.width * 0.2)`. If `x < edgeZone`, the cat faces `'right'`; if `x > bounds.width - edgeZone`, it faces `'left'`; otherwise 50/50.

### `watch` Pointer-Tracking & `jump` Frame Selection
- Only `idle` can enter `watch`, provided `cursorMoved` is `true`, `cat.watchCooldown <= 0`, and distance from `(cat.x, cat.y - bounds.catHalfWidth * 0.7)` to the cursor is `<= CONFIG.solo.watchRadiusPt` (`300` pt).
- [`pickLookFrameIndex(dx, dy)`](../src/renderer/stateMachine.ts#L52-L61) maps `atan2(dy, dx)` in degrees to 5 front-facing `look` frames (never mirrored):
  - `[-35°, 60°]` → `4` (right)
  - `(-70°, -35°)` → `3` (up-right)
  - `[-110°, -70°]` → `2` (up)
  - `(-145°, -110°)` → `1` (up-left)
  - `<= -145°` or `>= 120°` → `0` (left)
  - Fallback for downward angles: `dx >= 0 ? 4 : 0`.
- `watch` exits to `idle` (setting `watchCooldown = 8` s) if `dist > 300` pt, `pointerIdleTime >= 1.5` s, or `stateElapsed >= 30` s.
- [`pickJumpFrameIndex(vy, y, floorY)`](../src/renderer/stateMachine.ts#L66-L72) selects `3` (landing) when `floorY - y < 10 && vy > 0`, `1` (rising) when `vy < -80`, `2` (falling) when `vy > 80`, and `0` (crouch/apex) otherwise.

---

## 3. Pair Director ([`src/renderer/pairDirector.ts`](../src/renderer/pairDirector.ts))

The Pair Director coordinates joint behaviours when both cats are visible and not paused.

### Autonomous Trigger & Personality Weighting
- **Cooldown**: `10–30` s multiplied by `CONFIG.pair.livelinessCooldownMultiplier` (`calm: 2.0`, `normal: 1.35`, `lively: 1.0`).
- **Eligibility**: Autonomous pair behaviours start only when `pair.mode === 'none'`, `cooldown <= 0`, and both cats are in `SOLO_ELIGIBLE` (`idle`, `walk`, `loaf`, `groom`).
- **Weighted selection** ([`chooseAutonomousPairBehaviour`](../src/renderer/pairDirector.ts#L349-L365)):
  - `affectionScale = 0.5 + avgAffection`
  - `energyScale = 0.5 + avgEnergy`
  - `mirror` (`28`), `cuddle` (`27 * affectionScale`), `slapFight` (`25 * energyScale`), `chase` (`8 * energyScale`), `pounce` (`5`), `greet` (`4`), `follow` (`3`).

### Step Lifecycle (`approach` → `face` → `act` → `part`)
Every multi-step behaviour uses `stepTimeoutSec = 8` s for `approach` so neither cat can get stuck.

| Behaviour | Steps & Mechanics |
|---|---|
| **`mirror`** | `approach` (walk to `spacingCanvasFraction * canvasWidth` apart) → `face` (35% side-by-side, 65% face-to-face) → `act` (`4–8` s). Driven by `sharedPhase = (stepElapsed % cycle) / cycle` (`cycle = 1.5` s) on `groom` (60), `stretch` (15), `loaf` (15), or `idle` (10). |
| **`copycat`** | Event-driven (ignores pair cooldown; `copycatCooldown = 20` s): when one cat enters `groom` or `stretch` and the other is in `idle`, `walk`, or `loaf`, the other joins with chance `0.6` (`copycatChance`), matches the initiator's `facing`, and syncs on `sharedPhase` for `4.5` s (`copycatDurationSec`). |
| **`cuddle` / `snuggle`** | `approach` (`0.4 * contactDistancePt` half-gap) → `act` (`20–90` s). Sets `pairArt` to `'cuddle'` (50% chance, emits shared `z` every `1.1` s) or `'snuggle'` (50%). Draws combined pair art centered at `pairCenterX` (or falls back to two overlapping `sleep`/`loaf` cats). Clicking wakes both into `petted` with a heart burst (`wakeCuddle`). |
| **`slapFight`** | `approach` (`0.65 * runSpeedPt`) → `act` (`2–6` hits, `0.65` s each). First attacker weighted by `hitsFirst`. Attacker draws in front (`frontCatName`), steps in if defender recoiled beyond `contactDistancePt + 8`, and triggers impact mark + swipe arc + `flinch` (`0.35` s, `6` pt recoil) at `slapContactPhase` (`0.5`). 20% chance of double hit; otherwise alternates. Endings: `backOff` (40, `1.0` s `part` walk), `chase` (20), or `cuddle` (40). Clicking either cat calls `breakUpFight` → `abortPair`. |
| **`driveByBap`** | Event-driven (`driveByCooldown = 8` s): when two `walk`ing cats cross (`vx0 * vx1 < 0`) within `contactDistancePt` (`88` pt), `0.25` chance to trigger an immediate `swat` + `flinch` (`6` pt recoil) + impact mark, then both resume solo behaviour. |
| **`chase`** | `act` (`3–6` s): leader runs at `runSpeedPt` (`260` pt/s), chaser pursues clamped target behind leader at `0.95 * runSpeedPt`. |
| **`pounce`** | `approach` (walk to `±140` pt from target) → `act` (`1.6` s). Launches ballistic arc with `launchVy = -jumpVelocityPt * 0.75` (`-487.5` pt/s), computing `vx` from `flightTimeSec = 2 * |launchVy| / gravityPt` (clamped to `±runSpeedPt`) to land at `contactDistancePt * 0.85` from target. Landing spawns dust and switches target to `startled` with `6` pt recoil. |
| **`greet`** | `approach` → `act` (`2.2` s): both face each other in `greet` and spawn a heart burst. |
| **`follow`** | `act` (`4–8` s): leader walks at `walkSpeedPt`; follower tracks `spacing` behind leader (matching velocity within `12` pt, slowing to `0.55×` if too close, or catching up at `1.15×`). |

### Clean Abort Invariants
[`abortPair()`](../src/renderer/pairDirector.ts#L133-L165) is called whenever `!bothVisible`, `paused`, or either cat enters `held`, `petted`, or `fall`:
- Clears `mode = 'none'`, `pairArt = null`, `frontCatName = null`, `impactMark = null`, and `cat.sharedPhase = null`.
- If aborting out of active `cuddle` pair art, separates `cats[0]` and `cats[1]` around `pairCenterX` so they don't appear stacked.
- Clamps both cats to `StageBounds`, returns any non-`held`/`petted`/`fall` cat to `idle`, and resets the pair cooldown.

---

## 4. Physics, Procedural Visuals & Particles

### Physics ([`src/renderer/physics.ts`](../src/renderer/physics.ts))
- **Ground acceleration/deceleration**: On the floor, `vx` moves toward `targetVx` at `groundAccelPt` (`700` pt/s²) when speeding up, or `groundDecelPt` (`900` pt/s²) when slowing down.
- **Gravity & air drag**: Airborne cats integrate `vy += gravityPt * dt` (`1800` pt/s²). In `fall`, horizontal velocity decays by `vx *= max(0, 1 - airDrag * dt)` (`airDrag = 0.6`).
- **Wall bounce**: Horizontal bounds are `[minX, maxX]` where `margin = max(edgeMarginPt, catHalfWidth * 0.5)`. Hitting a wall reflects `vx`, `targetVx`, and `facing` inward.
- **Drag dangle & throw**: [`moveDrag()`](../src/renderer/stateMachine.ts#L210-L228) smooths pointer velocity (`0.65 * prev + 0.35 * inst`). While `held`, `stepVisualSpring` tilts `tiltRad` toward `-dragVx * dragTiltFactor` (clamped to `±0.26` rad). On release above floor, [`endDrag()`](../src/renderer/stateMachine.ts#L230-L247) launches `fall` with `dragVx * 0.55` and `dragVy * 0.55` (clamped to `±750` pt/s).

### Procedural Visuals ([`physics.ts`](../src/renderer/physics.ts), [`animator.ts`](../src/renderer/animator.ts), [`loop.ts`](../src/renderer/loop.ts))
- **Squash & stretch spring**: Damped harmonic oscillator (`squashStiffness = 260`, `squashDamping = 18`) drives `(scaleX, scaleY)` around the floor anchor:
  - Takeoff: `(1.12, 0.88)` | Landing: `(1.16, 0.84)`
  - Airborne stretch: `scaleY = 1 + min(0.08, |vy| * 0.00012)`, `scaleX = 1 - stretch * 0.5`
  - Breathing (`0.35` Hz): `sleep`/`cuddle` `±0.012` Y, `loaf` `±0.007` Y.
- **Airborne opacity**: Above `1` pt off the floor (except when `held`), `globalAlpha` interpolates linearly down to `airborneMinOpacity` (`0.84`) at `180` pt.
- **Cached two-layer contact shadow**: [`getShadowSprite()`](../src/renderer/loop.ts#L295-L314) pre-renders a 64×64 radial gradient (umbra `0.24`, penumbra `0.16`). [`drawGroundShadow()`](../src/renderer/loop.ts#L316-L337) scales width by `poseWidthScale[poseName]`, `cat.scaleX`, and `airFactor = max(0.2, 1 - heightAboveFloor / 280)`.
- **Velocity-scaled `run` FPS**: When `run` falls back to `walk`, [`selectCatFrame()`](../src/renderer/animator.ts#L54-L59) multiplies `walk` FPS by `CONFIG.visual.runWalkFpsMultiplier` (`1.85`).
- **Situational solo spacing**: [`applySoloSpacing()`](../src/renderer/physics.ts#L146-L197) lets moving cats pass freely past each other; a `run`ning cat within `0.7 * minSpacingPt` nudges awake stationary cats forward at `75` pt/s; two stationary overlapping cats gently separate at up to `45` pt/s (with `sleep`/`loaf` cats weighted `0.3` vs `1.7` so sleepers stay anchored).

### Particles ([`src/renderer/particles.ts`](../src/renderer/particles.ts))
| Kind | Trigger | Lifetime | Visual |
|---|---|---|---|
| `z` | Sleeping solo (`1.1` s interval) or asleep `cuddle` | `2.0` s | Rising `'z'` with sinusoidal horizontal sway |
| `heart` | Petting, `wakeCuddle`, `greet` (`5` particles) | `1.3` s | Bezier hearts drifting up and outward |
| `sparkle` | `watch` state (`0.7` s interval) | `0.8` s | Four-point gold star above head |
| `dust` | Landing, `run` takeoff, `pounce` landing | `0.35` s (±20%) | Soft grey puffs expanding along the floor |
| `swipe` | `slapFight` contact frame | `0.22` s | White curved motion arc in strike direction |
