import { describe, expect, it } from 'vitest'
import { isPointInAlphaMask, isPointInRect } from '../src/renderer/hitTest'

describe('isPointInRect', () => {
  it('returns true inside and on top-left edges, false on bottom-right edges and outside', () => {
    expect(isPointInRect(10, 20, 10, 20, 50, 50)).toBe(true)
    expect(isPointInRect(35, 45, 10, 20, 50, 50)).toBe(true)
    expect(isPointInRect(60, 45, 10, 20, 50, 50)).toBe(false)
    expect(isPointInRect(35, 70, 10, 20, 50, 50)).toBe(false)
    expect(isPointInRect(9, 20, 10, 20, 50, 50)).toBe(false)
  })
})

describe('isPointInAlphaMask', () => {
  it('detects solid vs transparent pixels and handles out-of-bounds', () => {
    // 2x2 mask: (0,0)=0, (1,0)=255, (0,1)=5, (1,1)=11
    const mask = new Uint8Array([0, 255, 5, 11])
    expect(isPointInAlphaMask(0.5, 0.5, 2, 2, mask, 10)).toBe(false)
    expect(isPointInAlphaMask(1.2, 0.5, 2, 2, mask, 10)).toBe(true)
    expect(isPointInAlphaMask(0.5, 1.5, 2, 2, mask, 10)).toBe(false)
    expect(isPointInAlphaMask(1.9, 1.9, 2, 2, mask, 10)).toBe(true)
    expect(isPointInAlphaMask(-1, 0, 2, 2, mask, 10)).toBe(false)
    expect(isPointInAlphaMask(2, 0, 2, 2, mask, 10)).toBe(false)
  })
})
