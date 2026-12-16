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

export function stepPhysics(cat: Cat, dt: number, bounds: StageBounds): PhysicsStepResult {
  if (cat.state === 'held') {
    return { landed: false }
  }

  const wasAirborne = cat.y < bounds.floorY || cat.vy < 0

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
    }
  }

  const { minX, maxX } = getHorizontalLimits(bounds)
  if (cat.x <= minX) {
    cat.x = minX
    if (cat.vx < 0) {
      cat.vx = -cat.vx
      cat.facing = 'right'
    }
  } else if (cat.x >= maxX) {
    cat.x = maxX
    if (cat.vx > 0) {
      cat.vx = -cat.vx
      cat.facing = 'left'
    }
  }

  return { landed }
}
