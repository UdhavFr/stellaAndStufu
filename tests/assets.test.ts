import { describe, expect, it } from 'vitest'
import { createEmptyManifest, resolveAnimation, resolvePairAnimation } from '../src/renderer/assets'
import type { CatManifest } from '../src/shared/types'

function makeManifest(animNames: string[]): CatManifest {
  const animations: CatManifest['animations'] = {}
  for (const name of animNames) {
    animations[name] = { frames: [`${name}_0.png`, `${name}_1.png`], fps: 8, loop: true }
  }
  return {
    name: 'testcat',
    canvas: [512, 512],
    anchor: [256, 480],
    facing: 'right',
    animations
  }
}

describe('resolveAnimation fallbacks', () => {
  it('follows run -> walk -> idle and jump -> run -> walk -> idle', () => {
    const onlyWalk = makeManifest(['walk', 'idle'])
    expect(resolveAnimation(onlyWalk, 'run')?.sourceName).toBe('walk')
    expect(resolveAnimation(onlyWalk, 'jump')?.sourceName).toBe('walk')

    const onlyIdle = makeManifest(['idle'])
    expect(resolveAnimation(onlyIdle, 'run')?.sourceName).toBe('idle')
    expect(resolveAnimation(onlyIdle, 'jump')?.sourceName).toBe('idle')
  })

  it('follows flinch -> startled -> idle and loaf -> sleep -> idle', () => {
    const withStartled = makeManifest(['startled', 'idle'])
    expect(resolveAnimation(withStartled, 'flinch')?.sourceName).toBe('startled')

    const withSleep = makeManifest(['sleep', 'idle'])
    expect(resolveAnimation(withSleep, 'loaf')?.sourceName).toBe('sleep')

    const onlyIdle = makeManifest(['idle'])
    expect(resolveAnimation(onlyIdle, 'flinch')?.sourceName).toBe('idle')
    expect(resolveAnimation(onlyIdle, 'loaf')?.sourceName).toBe('idle')
  })

  it('marks lungeFallback when swat falls back to idle', () => {
    const onlyIdle = makeManifest(['idle'])
    const res = resolveAnimation(onlyIdle, 'swat')
    expect(res?.sourceName).toBe('idle')
    expect(res?.lungeFallback).toBe(true)

    const withSwat = makeManifest(['swat', 'idle'])
    const resDirect = resolveAnimation(withSwat, 'swat')
    expect(resDirect?.sourceName).toBe('swat')
    expect(resDirect?.lungeFallback).toBe(false)
  })

  it('falls back to first frame found when idle is also missing', () => {
    const noIdle = makeManifest(['groom'])
    const res = resolveAnimation(noIdle, 'walk')
    expect(res?.sourceName).toBe('groom')
    expect(res?.def.frames).toEqual(['groom_0.png'])
  })

  it('returns null cleanly when a cat manifest is completely empty / missing', () => {
    const empty = createEmptyManifest('ghost')
    expect(resolveAnimation(empty, 'idle')).toBeNull()
    expect(resolveAnimation(empty, 'walk')).toBeNull()
  })

  it('handles pair animation fallback snuggle -> cuddle -> null', () => {
    const onlyCuddle = makeManifest(['cuddle'])
    expect(resolvePairAnimation(onlyCuddle, 'snuggle')?.sourceName).toBe('cuddle')

    const empty = createEmptyManifest('pair')
    expect(resolvePairAnimation(empty, 'snuggle')).toBeNull()
    expect(resolvePairAnimation(null, 'cuddle')).toBeNull()
  })
})
