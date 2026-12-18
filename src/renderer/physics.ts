import { CONFIG } from '../shared/config'
import type { Cat } from './cat'

export interface StageBounds {
  width: number
  floorY: number
  /** Half-width of the rendered cat canvas, used to keep the cat inside edges. */
  catHalfWidth: number
}

export interface PhysicsStepResult {
  landed: boolean
}

export function getHorizontalLimits(bounds: StageBounds): { minX: number; maxX: number } {
  const margin = Math.max(CONFIG.physics.edgeMarginPt, bounds.catHalfWidth * 0.5)
  const minX = Math.min(margin, bounds.width / 2)
  const maxX = Math.max(minX, bounds.width - margin)
  return { minX, maxX }
}

export function clampCatToBounds(cat: Cat, bounds: StageBounds): void {
  const { minX, maxX } = getHorizontalLimits(bounds)
  if (cat.x < minX) cat.x = minX
  if (cat.x > maxX) cat.x = maxX
  if (cat.y > bounds.floorY) {
    cat.y = bounds.floorY
    cat.vy = 0
  }
  if (cat.y < 0) {
    cat.y = 0
  }
}

function moveToward(current: number, target: number, maxDelta: number): number {
  const diff = target - current
  if (Math.abs(diff) <= maxDelta) return target
  return current + Math.sign(diff) * maxDelta
}

export function stepPhysics(
  cat: Cat,
  dt: number,
  bounds: StageBounds,
  motionDamp = 1
): PhysicsStepResult {
  if (cat.state === 'held') {
    return { landed: false }
  }

  const wasAirborne = cat.y < bounds.floorY || cat.vy < 0

  if (!wasAirborne) {
    const accel =
      Math.abs(cat.targetVx) >= Math.abs(cat.vx)
        ? CONFIG.physics.groundAccelPt
        : CONFIG.physics.groundDecelPt
    cat.vx = moveToward(cat.vx, cat.targetVx, accel * dt)
  } else if (cat.state === 'fall') {
    cat.vx *= Math.max(0, 1 - CONFIG.physics.airDrag * dt)
  }

  cat.x += cat.vx * dt
  cat.y += cat.vy * dt

  if (cat.y < bounds.floorY || cat.vy < 0) {
    cat.vy += CONFIG.physics.gravityPt * dt
  }

  let landed = false
  if (cat.y >= bounds.floorY) {
    cat.y = bounds.floorY
    cat.vy = 0
    if (wasAirborne) {
      landed = true
      cat.scaleY = 1 - (1 - CONFIG.visual.landSquashY) * motionDamp
      cat.scaleX = 1 + (CONFIG.visual.landStretchX - 1) * motionDamp
    }
  }

  const { minX, maxX } = getHorizontalLimits(bounds)
  if (cat.x <= minX) {
    cat.x = minX
    if (cat.vx < 0 || cat.targetVx < 0) {
      cat.vx = Math.abs(cat.vx)
      cat.targetVx = Math.abs(cat.targetVx)
      cat.facing = 'right'
    }
  } else if (cat.x >= maxX) {
    cat.x = maxX
    if (cat.vx > 0 || cat.targetVx > 0) {
      cat.vx = -Math.abs(cat.vx)
      cat.targetVx = -Math.abs(cat.targetVx)
      cat.facing = 'left'
    }
  }

  return { landed }
}

export function stepVisualSpring(
  cat: Cat,
  dt: number,
  isCuddlingAsleep = false,
  motionDamp = 1
): void {
  cat.breathPhase = (cat.breathPhase + dt * Math.PI * 2 * CONFIG.visual.breathHz) % (Math.PI * 2)

  let targetScaleX = 1
  let targetScaleY = 1
  let targetTilt = 0

  if (cat.state === 'sleep' || isCuddlingAsleep) {
    const b = Math.sin(cat.breathPhase) * motionDamp
    targetScaleY = 1 + b * CONFIG.visual.sleepBreathAmpY
    targetScaleX = 1 - b * CONFIG.visual.sleepBreathAmpY * 0.5
  } else if (cat.state === 'loaf') {
    const b = Math.sin(cat.breathPhase) * motionDamp
    targetScaleY = 1 + b * CONFIG.visual.loafBreathAmpY
    targetScaleX = 1 - b * CONFIG.visual.loafBreathAmpY * 0.5
  } else if (cat.state === 'jump' || cat.state === 'fall') {
    const stretch =
      Math.min(CONFIG.visual.maxAirStretch, Math.abs(cat.vy) * CONFIG.visual.airStretchFactor) *
      motionDamp
    targetScaleY = 1 + stretch
    targetScaleX = 1 - stretch * 0.5
  }

  if (cat.state === 'held') {
    const rawTilt = -cat.dragVx * CONFIG.physics.dragTiltFactor
    targetTilt = Math.max(
      -CONFIG.physics.dragMaxTiltRad,
      Math.min(CONFIG.physics.dragMaxTiltRad, rawTilt)
    )
  }

  const k = CONFIG.visual.squashStiffness
  const d = CONFIG.visual.squashDamping
  cat.scaleVx += ((targetScaleX - cat.scaleX) * k - cat.scaleVx * d) * dt
  cat.scaleVy += ((targetScaleY - cat.scaleY) * k - cat.scaleVy * d) * dt
  cat.scaleX = Math.max(0.6, Math.min(1.4, cat.scaleX + cat.scaleVx * dt))
  cat.scaleY = Math.max(0.6, Math.min(1.4, cat.scaleY + cat.scaleVy * dt))

  cat.tiltV += ((targetTilt - cat.tiltRad) * k - cat.tiltV * d) * dt
  cat.tiltRad += cat.tiltV * dt
}

/**
 * Situational solo spacing:
 * - Moving cats (`walk`/`run`) pass cleanly past each other and past stationary cats.
 * - A `run`ning cat passing closely through an `idle`/`groom`/`watch` cat nudges it
 *   along in the runner's direction rather than bouncing backward.
 * - Two stationary overlapping cats gently separate, with `sleep`/`loaf` more anchored.
 */
export function applySoloSpacing(
  cats: [Cat, Cat],
  dt: number,
  bounds: StageBounds,
  minSpacingPt: number
): void {
  const [c0, c1] = cats
  const airborne = (c: Cat) => c.state === 'held' || c.state === 'jump' || c.state === 'fall'
  if (airborne(c0) || airborne(c1)) return

  const dx = c1.x - c0.x
  const dist = Math.abs(dx)
  if (dist >= minSpacingPt) return

  const isMoving = (c: Cat) => c.state === 'walk' || c.state === 'run'
  const m0 = isMoving(c0)
  const m1 = isMoving(c1)

  // Both moving: pass cleanly past each other (allows drive-by bap & crossing).
  if (m0 && m1) return

  // One moving, one stationary: moving cat passes freely; a fast runner nudges awake/light cats.
  if (m0 !== m1) {
    const mover = m0 ? c0 : c1
    const other = m0 ? c1 : c0
    const anchored = other.state === 'sleep' || other.state === 'loaf'
    if (mover.state === 'run' && !anchored && dist < minSpacingPt * 0.7) {
      const moveDir = mover.vx !== 0 ? Math.sign(mover.vx) : mover.facing === 'right' ? 1 : -1
      other.x += moveDir * 75 * dt
      clampCatToBounds(other, bounds)
    }
    return
  }

  // Both stationary: gently separate so they don't look like stacked stickers.
  const dir = dx >= 0 ? 1 : -1
  const push = Math.min((minSpacingPt - dist) * 0.5, 45 * dt)
  const fixed0 = c0.state === 'sleep' || c0.state === 'loaf'
  const fixed1 = c1.state === 'sleep' || c1.state === 'loaf'
  if (!fixed0 && fixed1) {
    c0.x -= dir * push * 1.7
    c1.x += dir * push * 0.3
  } else if (fixed0 && !fixed1) {
    c0.x -= dir * push * 0.3
    c1.x += dir * push * 1.7
  } else {
    c0.x -= dir * push
    c1.x += dir * push
  }
  clampCatToBounds(c0, bounds)
  clampCatToBounds(c1, bounds)
}
