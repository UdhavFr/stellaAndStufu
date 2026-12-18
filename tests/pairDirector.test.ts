import { describe, expect, it } from 'vitest'
import { createCat } from '../src/renderer/cat'
import {
  abortPair,
  breakUpFight,
  createPairDirectorState,
  startPairBehaviour,
  stepPairDirector,
  wakeCuddle
} from '../src/renderer/pairDirector'
import type { StageBounds } from '../src/renderer/physics'
import { enterState, startDrag, triggerPet } from '../src/renderer/stateMachine'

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

describe('pairDirector', () => {
  it('keeps both cats on the exact same sharedPhase on every tick during mirror and copycat', () => {
    const rng = mulberry32(101)
    const stella = createCat('stella', 400, BOUNDS.floorY)
    const stufu = createCat('stufu', 600, BOUNDS.floorY)
    const pair = createPairDirectorState(rng)

    startPairBehaviour(pair, 'mirror', [stella, stufu], BOUNDS, rng)
    let sawAct = false
    for (let i = 0; i < 600; i++) {
      stepPairDirector(pair, [stella, stufu], true, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
      if (pair.mode === 'mirror' && pair.step === 'act') {
        sawAct = true
        expect(stella.sharedPhase).not.toBeNull()
        expect(stella.sharedPhase).toBe(stufu.sharedPhase)
      }
      if (pair.mode === 'none') break
    }
    expect(sawAct).toBe(true)
    expect(pair.mode).toBe('none')
    expect(stella.sharedPhase).toBeNull()
    expect(stufu.sharedPhase).toBeNull()

    // Copycat trigger when one enters groom while the other is idle
    pair.copycatCooldown = 0
    enterState(stella, 'groom', rng)
    stepPairDirector(pair, [stella, stufu], true, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], () => 0.1)
    expect(pair.mode).toBe('copycat')
    expect(stella.sharedPhase).toBe(stufu.sharedPhase)
  })

  it('cleanly aborts mirror when a cat is dragged, petted, hidden, or paused', () => {
    const rng = mulberry32(202)
    const stella = createCat('stella', 400, BOUNDS.floorY)
    const stufu = createCat('stufu', 600, BOUNDS.floorY)
    const pair = createPairDirectorState(rng)

    // Drag abort
    startPairBehaviour(pair, 'mirror', [stella, stufu], BOUNDS, rng)
    startDrag(stella, 400, BOUNDS.floorY, rng)
    stepPairDirector(pair, [stella, stufu], true, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
    expect(pair.mode).toBe('none')
    expect(stella.state).toBe('held')
    expect(stufu.state).toBe('idle')

    // Hide abort
    enterState(stella, 'idle', rng)
    startPairBehaviour(pair, 'mirror', [stella, stufu], BOUNDS, rng)
    stepPairDirector(pair, [stella, stufu], false, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
    expect(pair.mode).toBe('none')

    // Pause abort
    startPairBehaviour(pair, 'mirror', [stella, stufu], BOUNDS, rng)
    stepPairDirector(pair, [stella, stufu], true, true, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
    expect(pair.mode).toBe('none')

    // Pet abort
    startPairBehaviour(pair, 'mirror', [stella, stufu], BOUNDS, rng)
    triggerPet(stufu, rng)
    stepPairDirector(pair, [stella, stufu], true, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
    expect(pair.mode).toBe('none')
    expect(stufu.state).toBe('petted')
  })

  it('handles cuddle approach, pairArt, wakeCuddle, and clean split on abort', () => {
    const rng = mulberry32(303)
    const stella = createCat('stella', 450, BOUNDS.floorY)
    const stufu = createCat('stufu', 550, BOUNDS.floorY)
    const pair = createPairDirectorState(rng)

    startPairBehaviour(pair, 'cuddle', [stella, stufu], BOUNDS, rng)
    for (let i = 0; i < 300; i++) {
      stepPairDirector(pair, [stella, stufu], true, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
      if (pair.pairArt !== null) break
    }
    expect(pair.pairArt === 'snuggle' || pair.pairArt === 'cuddle').toBe(true)

    const heartsCenter = wakeCuddle(pair, [stella, stufu], BOUNDS, 'lively', rng)
    expect(heartsCenter).not.toBeNull()
    expect(pair.mode).toBe('none')
    expect(pair.pairArt).toBeNull()
    expect(stella.state).toBe('petted')
    expect(stufu.state).toBe('petted')
    expect(Math.abs(stella.x - stufu.x)).toBeGreaterThan(20)
  })

  it('covers slapFight contact timing, impact mark, flinch recoil, breakUpFight, and endings', () => {
    const rng = mulberry32(404)
    const stella = createCat('stella', 480, BOUNDS.floorY)
    const stufu = createCat('stufu', 540, BOUNDS.floorY)
    const pair = createPairDirectorState(rng)

    startPairBehaviour(pair, 'slapFight', [stella, stufu], BOUNDS, rng)
    let sawImpact = false
    let sawFlinch = false
    for (let i = 0; i < 600; i++) {
      const ev = stepPairDirector(pair, [stella, stufu], true, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
      if (ev.impactTriggered) sawImpact = true
      if (stella.state === 'flinch' || stella.animName === 'flinch' || stufu.animName === 'flinch') {
        sawFlinch = true
      }
      if (sawImpact && sawFlinch) break
    }
    expect(sawImpact).toBe(true)
    expect(sawFlinch).toBe(true)

    // Break up fight by clicking
    expect(breakUpFight(pair, [stella, stufu], BOUNDS, 'lively', rng)).toBe(true)
    expect(pair.mode).toBe('none')

    // Abort at act step
    startPairBehaviour(pair, 'slapFight', [stella, stufu], BOUNDS, rng)
    abortPair(pair, [stella, stufu], BOUNDS, 'lively', rng)
    expect(pair.mode).toBe('none')
  })

  it('triggers drive-by bap when two walking cats cross paths', () => {
    const rng = mulberry32(505)
    const stella = createCat('stella', 500, BOUNDS.floorY)
    const stufu = createCat('stufu', 530, BOUNDS.floorY)
    stella.state = 'walk'
    stella.vx = 60
    stufu.state = 'walk'
    stufu.vx = -60

    const pair = createPairDirectorState(rng)
    pair.driveByCooldown = 0

    const ev = stepPairDirector(
      pair,
      [stella, stufu],
      true,
      false,
      'lively',
      BOUNDS,
      1 / 60,
      ['walk', 'walk'],
      () => 0.1 // < 0.25 driveByChance
    )
    expect(ev.impactTriggered).toBe(true)
    expect((stella.state as string) === 'swat' || (stufu.state as string) === 'swat').toBe(true)
    expect((stella.state as string) === 'flinch' || (stufu.state as string) === 'flinch').toBe(true)
  })

  it('runs chase, pounce, greet, and follow to completion', () => {
    const rng = mulberry32(606)
    for (const mode of ['chase', 'pounce', 'greet', 'follow'] as const) {
      const stella = createCat('stella', 400, BOUNDS.floorY)
      const stufu = createCat('stufu', 600, BOUNDS.floorY)
      const pair = createPairDirectorState(rng)

      startPairBehaviour(pair, mode, [stella, stufu], BOUNDS, rng)
      for (let i = 0; i < 1200; i++) {
        stepPairDirector(pair, [stella, stufu], true, false, 'lively', BOUNDS, 1 / 60, ['idle', 'idle'], rng)
        if (pair.mode === 'none') break
      }
      expect(pair.mode).toBe('none')
    }
  })

  it('launches pounce on a ballistic arc that lands near the target', () => {
    const rng = mulberry32(707)
    const stella = createCat('stella', 350, BOUNDS.floorY)
    const stufu = createCat('stufu', 650, BOUNDS.floorY)
    const pair = createPairDirectorState(rng)

    startPairBehaviour(pair, 'pounce', [stella, stufu], BOUNDS, rng)
    let pounceLanded = false
    for (let i = 0; i < 600; i++) {
      const ev = stepPairDirector(
        pair,
        [stella, stufu],
        true,
        false,
        'lively',
        BOUNDS,
        1 / 60,
        ['idle', 'idle'],
        rng
      )
      if (ev.pounceLandedAt) {
        pounceLanded = true
        expect(Math.abs(stella.x - stufu.x)).toBeLessThanOrEqual(120)
        break
      }
    }
    expect(pounceLanded).toBe(true)
  })

  it('suppresses slapFight, chase, pounce, and driveByBap at low spontaneity', () => {
    const rng = mulberry32(808)
    const stella = createCat('stella', 500, BOUNDS.floorY)
    const stufu = createCat('stufu', 520, BOUNDS.floorY)
    const pair = createPairDirectorState(rng)

    // Walking past each other at spontaneity = 0.1 should not trigger drive-by bap
    stella.state = 'walk'
    stella.vx = 40
    stufu.state = 'walk'
    stufu.vx = -40
    pair.driveByCooldown = 0
    const ev = stepPairDirector(
      pair,
      [stella, stufu],
      true,
      false,
      0.1,
      BOUNDS,
      1 / 60,
      ['walk', 'walk'],
      () => 0.01
    )
    expect(ev.impactTriggered).toBe(false)

    // Autonomous pair choices at spontaneity = 0.1 should never pick slapFight, chase, or pounce
    enterState(stella, 'idle', rng)
    enterState(stufu, 'idle', rng)
    const startedModes = new Set<string>()
    for (let i = 0; i < 40; i++) {
      pair.mode = 'none'
      pair.cooldown = 0
      stepPairDirector(pair, [stella, stufu], true, false, 0.1, BOUNDS, 1 / 60, ['idle', 'idle'], rng)
      startedModes.add(pair.mode)
    }
    expect(startedModes.has('slapFight')).toBe(false)
    expect(startedModes.has('chase')).toBe(false)
    expect(startedModes.has('pounce')).toBe(false)
  })
})
