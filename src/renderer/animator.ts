import type { CatManifest } from '../shared/types'
import { CONFIG } from '../shared/config'
import type { Cat } from './cat'
import type { LoadedCatAssets, LoadedFrame } from './assets'
import { pickJumpFrameIndex } from './stateMachine'

export interface RenderFrameChoice {
  frame: LoadedFrame
  frameFile: string
  mirror: boolean
  lungeFallback: boolean
  /** Scale from manifest canvas px to logical pt on screen. */
  scale: number
  /** Scaled anchor X in logical pt. */
  anchorX: number
  /** Scaled anchor Y in logical pt. */
  anchorY: number
  /** Scaled draw width in logical pt. */
  drawWidth: number
  /** Scaled draw height in logical pt. */
  drawHeight: number
}

/**
 * Computes which frame to draw for `cat`, whether to mirror it, and its scaled
 * anchor/size on screen. Returns null if the cat has no loaded frames.
 */
export function selectCatFrame(
  cat: Cat,
  assets: LoadedCatAssets,
  canvasSidePt: number,
  floorY: number
): RenderFrameChoice | null {
  if (assets.missing) return null

  const resolved = assets.resolved.get(cat.animName) ?? assets.resolved.get('idle')
  if (!resolved || resolved.def.frames.length === 0) return null

  const frames = resolved.def.frames
  let frameIndex = 0

  if (cat.sharedPhase !== null) {
    const clamped = Math.max(0, Math.min(0.999999, cat.sharedPhase))
    frameIndex = Math.floor(clamped * frames.length)
  } else if (resolved.sourceName === 'look') {
    frameIndex = Math.max(0, Math.min(frames.length - 1, cat.lookFrameIndex))
  } else if (resolved.sourceName === 'jump') {
    const jumpIdx = pickJumpFrameIndex(cat.vy, cat.y, floorY)
    frameIndex = Math.max(0, Math.min(frames.length - 1, jumpIdx))
  } else {
    const baseFps = resolved.def.fps > 0 ? resolved.def.fps : 1
    let fps =
      resolved.sourceName === 'groom' && frames.length <= 2 ? Math.min(baseFps, 2) : baseFps
    if (
      (cat.state === 'run' || cat.animName === 'run') &&
      resolved.sourceName === 'walk'
    ) {
      fps *= CONFIG.visual.runWalkFpsMultiplier
    }
    const rawIdx = Math.floor(cat.animTime * fps)
    frameIndex = resolved.def.loop
      ? rawIdx % frames.length
      : Math.min(rawIdx, frames.length - 1)
  }

  const frameFile = frames[frameIndex]
  const loadedFrame = assets.frames.get(frameFile)
  if (!loadedFrame) return null

  const manifest: CatManifest = assets.manifest
  const [cw, ch] = manifest.canvas
  const [ax, ay] = manifest.anchor
  const scale = canvasSidePt / Math.max(1, Math.max(cw, ch))

  // `look` frames are never mirrored; other frames mirror when facing != manifest.facing.
  const mirror = resolved.sourceName === 'look' ? false : cat.facing !== manifest.facing

  return {
    frame: loadedFrame,
    frameFile,
    mirror,
    lungeFallback: resolved.lungeFallback,
    scale,
    anchorX: ax * scale,
    anchorY: ay * scale,
    drawWidth: loadedFrame.width * scale,
    drawHeight: loadedFrame.height * scale
  }
}

/**
 * Converts a screen/window coordinate (px, py) to image-pixel coordinates
 * for hit-testing against `choice.frame.alphaMask`, or returns null if outside.
 */
export function windowPointToFramePixel(
  px: number,
  py: number,
  catX: number,
  catY: number,
  choice: RenderFrameChoice
): { localX: number; localY: number } | null {
  const left = catX - (choice.mirror ? choice.drawWidth - choice.anchorX : choice.anchorX)
  const top = catY - choice.anchorY

  const relX = px - left
  const relY = py - top
  if (relX < 0 || relY < 0 || relX >= choice.drawWidth || relY >= choice.drawHeight) {
    return null
  }

  const unscaledX = relX / choice.scale
  const unscaledY = relY / choice.scale
  const localX = choice.mirror ? choice.frame.width - 1 - unscaledX : unscaledX
  return { localX, localY: unscaledY }
}
