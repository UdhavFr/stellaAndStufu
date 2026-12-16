import { describe, expect, it } from 'vitest'
import { createCat } from '../src/renderer/cat'
import { getHorizontalLimits, type StageBounds } from '../src/renderer/physics'
import {
  endDrag,
  enterState,
  moveDrag,
  pickLookFrameIndex,
  startDrag,
  stepSoloCat,
  triggerPet
} from '../src/renderer/stateMachine'
import type { CatStateName } from '../src/shared/types'

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const BOUNDS: StageBounds = {
  width: 1200,
  floorY: 800,
  catHalfWidth: 95
}

describe('solo stateMachine', () => {
  it('visits every autonomous state and stays in bounds over a simulated hour', () => {
    const rng = mulberry32(42)
    const cat = createCat('stella', 600, BOUNDS.floorY)
    const visited = new Set<CatStateName>([cat.state])
    const { minX, maxX } = getHorizontalLimits(BOUNDS)

    const dt = 1 / 60
    const totalSteps = 3600 * 60 // 1 simulated hour at 60 Hz
    let outOfBounds = false

    for (let i = 0; i < totalSteps; i++) {
      stepSoloCat(cat, dt, BOUNDS, null, false, rng)
      visited.add(cat.state)
      if (
        cat.x < minX - 1e-6 ||
        cat.x > maxX + 1e-6 ||
        cat.y > BOUNDS.floorY + 1e-6 ||
        cat.y < 0
      ) {
        outOfBounds = true
        break
      }
    }

    expect(outOfBounds).toBe(false)

    const expectedAutonomous: CatStateName[] = [
      'idle',
      'walk',
      'run',
      'jump',
      'groom',
      'loaf',
      'sleep',
      'stretch'
    ]
    for (const s of expectedAutonomous) {
      expect(visited.has(s)).toBe(true)
    }
  })

  it('handles jump arc and lands back on floor', () => {
    const rng = mulberry32(7)
    const cat = createCat('stella', 400, BOUNDS.floorY)
    enterState(cat, 'jump', rng)
    expect(cat.vy).toBeLessThan(0)

    let minY = cat.y
    let landed = false
    for (let i = 0; i < 180; i++) {
      const ev = stepSoloCat(cat, 1 / 60, BOUNDS, null, false, rng)
      if (cat.y < minY) minY = cat.y
      if (ev.landed) {
        landed = true
        break
      }
    }

    expect(minY).toBeLessThan(BOUNDS.floorY - 50)
    expect(landed).toBe(true)
    expect(cat.y).toBe(BOUNDS.floorY)
    expect(cat.state === 'idle' || cat.state === 'walk').toBe(true)
  })

  it('handles drag, fall, and landing', () => {
    const rng = mulberry32(99)
    const cat = createCat('stella', 400, BOUNDS.floorY)

    startDrag(cat, 400, BOUNDS.floorY, rng)
    expect(cat.state).toBe('held')

    moveDrag(cat, 450, 300, BOUNDS)
    expect(cat.x).toBe(450)
    expect(cat.y).toBe(300)

    endDrag(cat, BOUNDS, rng)
    expect(cat.state).toBe('fall')

    for (let i = 0; i < 180; i++) {
      const ev = stepSoloCat(cat, 1 / 60, BOUNDS, null, false, rng)
      if (ev.landed) break
    }

    expect(cat.y).toBe(BOUNDS.floorY)
    expect(cat.state).toBe('idle')
  })

  it('wakes a sleeping cat on pet and returns to idle after petted duration', () => {
    const rng = mulberry32(12)
    const cat = createCat('stella', 400, BOUNDS.floorY)
    enterState(cat, 'sleep', rng)

    triggerPet(cat, rng)
    expect(cat.state).toBe('petted')

    for (let i = 0; i < 120; i++) {
      stepSoloCat(cat, 1 / 60, BOUNDS, null, false, rng)
    }
    expect(cat.state).toBe('idle')
  })

  it('enters watch only from idle when pointer is nearby and moving, and picks look frame', () => {
    const rng = mulberry32(5)
    const cat = createCat('stella', 500, BOUNDS.floorY)

    stepSoloCat(cat, 1 / 60, BOUNDS, { x: 500, y: 600 }, true, rng)
    expect(cat.state).toBe('watch')
    expect(cat.lookFrameIndex).toBe(2) // up

    expect(pickLookFrameIndex(-100, 0)).toBe(0) // left
    expect(pickLookFrameIndex(100, 0)).toBe(4) // right
    expect(pickLookFrameIndex(0, -100)).toBe(2) // up
  })
})
