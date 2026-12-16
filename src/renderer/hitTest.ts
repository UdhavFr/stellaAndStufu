import { CONFIG } from '../shared/config'

/**
 * Returns true if (x, y) is inside the axis-aligned rectangle [rx, rx + rw) x [ry, ry + rh).
 */
export function isPointInRect(
  x: number,
  y: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  return x >= rx && x < rx + rw && y >= ry && y < ry + rh
}

/**
 * Returns true if (localX, localY) in image-pixel coordinates hits a pixel
 * whose alpha value exceeds `threshold`.
 */
export function isPointInAlphaMask(
  localX: number,
  localY: number,
  maskWidth: number,
  maskHeight: number,
  alphaMask: Uint8Array,
  threshold: number = CONFIG.hitTestAlphaThreshold
): boolean {
  const px = Math.floor(localX)
  const py = Math.floor(localY)
  if (px < 0 || py < 0 || px >= maskWidth || py >= maskHeight) {
    return false
  }
  const idx = py * maskWidth + px
  return (alphaMask[idx] ?? 0) > threshold
}
