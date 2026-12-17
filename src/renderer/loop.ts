import { CONFIG } from '../shared/config'
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type CatStateName,
  type CursorPoint,
  type PairBehaviourName
} from '../shared/types'
import { selectCatFrame, windowPointToFramePixel, type RenderFrameChoice } from './animator'
import { loadCatAssets, resolvePairAnimation, type LoadedCatAssets } from './assets'
import { createCat, type Cat } from './cat'
import { isPointInAlphaMask, isPointInRect } from './hitTest'
import {
  abortPair,
  breakUpFight,
  createPairDirectorState,
  startPairBehaviour,
  stepPairDirector,
  wakeCuddle
} from './pairDirector'
import { ParticleSystem } from './particles'
import { clampCatToBounds, type StageBounds } from './physics'
import { endDrag, enterState, moveDrag, startDrag, stepSoloCat, triggerPet } from './stateMachine'

const canvasEl = document.getElementById('stage') as HTMLCanvasElement | null
if (!canvasEl) {
  throw new Error('Missing #stage canvas element')
}
const canvas: HTMLCanvasElement = canvasEl

const ctxOrNull = canvas.getContext('2d')
if (!ctxOrNull) {
  throw new Error('Could not acquire 2D canvas context')
}
const ctx: CanvasRenderingContext2D = ctxOrNull

let width = window.innerWidth
let height = window.innerHeight
let dpr = window.devicePixelRatio || 1
let settings: AppSettings = { ...DEFAULT_SETTINGS }

const particles = new ParticleSystem()
let stellaAssets: LoadedCatAssets | null = null
let stufuAssets: LoadedCatAssets | null = null
let pairAssets: LoadedCatAssets | null = null

const stella: Cat = createCat('stella', Math.round(width * 0.35), height, CONFIG.personality.stella)
const stufu: Cat = createCat('stufu', Math.round(width * 0.65), height, CONFIG.personality.stufu)
stufu.facing = 'left'

const cats: [Cat, Cat] = [stella, stufu]
const pair = createPairDirectorState(Math.random)

let lastCursor: CursorPoint | null = null
let cursorMoved = false
let lastInteractive = false
let dirty = true

let activeCatIndex: 0 | 1 | null = null
let pointerDown = false
let dragging = false
let downX = 0
let downY = 0
const sleepZTimers: [number, number] = [0, 0]
const sparkleTimers: [number, number] = [0, 0]

function getCanvasSidePt(): number {
  return CONFIG.canvasSizePt[settings.size]
}

function getBounds(): StageBounds {
  return {
    width,
    floorY: height,
    catHalfWidth: getCanvasSidePt() / 2
  }
}

function isCatVisible(idx: 0 | 1): boolean {
  return idx === 0 ? settings.showStella : settings.showStufu
}

function resizeCanvas(): void {
  const prevHeight = height
  width = window.innerWidth
  height = window.innerHeight
  dpr = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.floor(width * dpr))
  canvas.height = Math.max(1, Math.floor(height * dpr))
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'

  for (const cat of cats) {
    if (Math.abs(cat.y - prevHeight) < 2) {
      cat.y = height
    }
    clampCatToBounds(cat, getBounds())
  }
  dirty = true
}

function getCatAssets(idx: 0 | 1): LoadedCatAssets | null {
  return idx === 0 ? stellaAssets : stufuAssets
}

function getChoiceForCat(idx: 0 | 1): RenderFrameChoice | null {
  if (!isCatVisible(idx)) return null
  const assets = getCatAssets(idx)
  if (!assets) return null
  return selectCatFrame(cats[idx], assets, getCanvasSidePt(), height)
}

function getCuddleDrawRect(): { x: number; y: number; w: number; h: number } {
  const side = getCanvasSidePt()
  const w = side * 1.5
  const h = side
  const anchorY = pairAssets ? (pairAssets.manifest.anchor[1] / pairAssets.manifest.canvas[1]) * h : h
  return {
    x: pair.pairCenterX - w / 2,
    y: height - anchorY,
    w,
    h
  }
}

function hitTestPoint(px: number, py: number): 0 | 1 | 'cuddle' | null {
  if (pair.mode === 'cuddle' && pair.pairArt !== null && settings.showStella && settings.showStufu) {
    const rect = getCuddleDrawRect()
    if (isPointInRect(px, py, rect.x, rect.y, rect.w, rect.h)) {
      return 'cuddle'
    }
  }

  // Test front-most cat first
  const order: (0 | 1)[] = pair.frontCatName === 'stella' ? [0, 1] : [1, 0]
  for (const idx of order) {
    const choice = getChoiceForCat(idx)
    if (!choice) continue
    const cat = cats[idx]
    const local = windowPointToFramePixel(px, py, cat.x, cat.y, choice)
    if (!local) continue
    if (
      isPointInAlphaMask(
        local.localX,
        local.localY,
        choice.frame.width,
        choice.frame.height,
        choice.frame.alphaMask
      )
    ) {
      return idx
    }
  }
  return null
}

function updateInteractivity(point: CursorPoint): void {
  const interactive = dragging || pointerDown || hitTestPoint(point.x, point.y) !== null
  if (interactive !== lastInteractive) {
    lastInteractive = interactive
    window.petBridge.setInteractive(interactive)
  }
}

window.petBridge.onCursor((point) => {
  if (
    !lastCursor ||
    Math.hypot(point.x - lastCursor.x, point.y - lastCursor.y) >= CONFIG.solo.watchMoveThresholdPt
  ) {
    cursorMoved = true
  }
  lastCursor = point
  updateInteractivity(point)
})

window.petBridge.onSettings((nextSettings) => {
  settings = nextSettings
  for (const cat of cats) {
    clampCatToBounds(cat, getBounds())
  }
  dirty = true
})

window.petBridge.onCommand((cmd) => {
  const bounds = getBounds()
  if (cmd.target === 'pair') {
    if (!settings.showStella || !settings.showStufu) return
    abortPair(pair, cats, bounds, settings.liveliness, Math.random)
    startPairBehaviour(pair, cmd.behaviour as PairBehaviourName, cats, bounds, Math.random)
    dirty = true
    return
  }

  const idx = cmd.target === 'stella' ? 0 : 1
  abortPair(pair, cats, bounds, settings.liveliness, Math.random)
  enterState(cats[idx], cmd.behaviour as CatStateName, Math.random)
  if (cmd.behaviour === 'petted') {
    particles.spawnHeartBurst(cats[idx].x, cats[idx].y - getCanvasSidePt() * 0.65)
  }
  dirty = true
})

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return
  const hit = hitTestPoint(e.clientX, e.clientY)
  if (hit === null) return

  if (hit === 'cuddle') {
    const center = wakeCuddle(pair, cats, getBounds(), settings.liveliness, Math.random)
    if (center) {
      particles.spawnHeartBurst(center.x, center.y)
    }
    dirty = true
    return
  }

  if (pair.mode === 'slapFight') {
    breakUpFight(pair, cats, getBounds(), settings.liveliness, Math.random)
    dirty = true
    return
  }

  activeCatIndex = hit
  pointerDown = true
  dragging = false
  downX = e.clientX
  downY = e.clientY
  canvas.setPointerCapture(e.pointerId)
  if (!lastInteractive) {
    lastInteractive = true
    window.petBridge.setInteractive(true)
  }
})

canvas.addEventListener('pointermove', (e) => {
  if (!pointerDown || activeCatIndex === null) return
  const cat = cats[activeCatIndex]
  if (!dragging && Math.hypot(e.clientX - downX, e.clientY - downY) > 4) {
    dragging = true
    abortPair(pair, cats, getBounds(), settings.liveliness, Math.random)
    startDrag(cat, downX, downY, Math.random)
    dirty = true
  }
  if (dragging) {
    moveDrag(cat, e.clientX, e.clientY, getBounds())
    dirty = true
  }
})

function finishPointer(e: PointerEvent): void {
  if (!pointerDown || activeCatIndex === null) return
  const cat = cats[activeCatIndex]
  pointerDown = false
  activeCatIndex = null
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId)
  }
  if (dragging) {
    dragging = false
    endDrag(cat, getBounds(), Math.random)
  } else {
    abortPair(pair, cats, getBounds(), settings.liveliness, Math.random)
    triggerPet(cat, Math.random)
    particles.spawnHeartBurst(cat.x, cat.y - getCanvasSidePt() * 0.65)
  }
  dirty = true
  if (lastCursor) {
    updateInteractivity(lastCursor)
  }
}

canvas.addEventListener('pointerup', finishPointer)
canvas.addEventListener('pointercancel', finishPointer)

window.addEventListener('resize', resizeCanvas)
resizeCanvas()

void Promise.all([loadCatAssets('stella'), loadCatAssets('stufu'), loadCatAssets('pair')]).then(
  ([sAssets, fAssets, pAssets]) => {
    stellaAssets = sAssets
    stufuAssets = fAssets
    pairAssets = pAssets
    dirty = true
  }
)

function drawGroundShadow(x: number, y: number, sidePt: number, widthScale = 1): void {
  const heightAboveFloor = Math.max(0, height - y)
  const airFactor = Math.max(0.25, 1 - heightAboveFloor / 260)
  const rx = sidePt * 0.32 * widthScale * airFactor
  const ry = Math.max(3, sidePt * 0.045 * airFactor)
  ctx.save()
  ctx.fillStyle = `rgba(0, 0, 0, ${(0.16 * airFactor).toFixed(3)})`
  ctx.beginPath()
  ctx.ellipse(x, height - 4, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

function drawCat(idx: 0 | 1): void {
  const choice = getChoiceForCat(idx)
  if (!choice) return
  const cat = cats[idx]
  let lungeX = 0
  if (choice.lungeFallback && cat.animName === 'swat') {
    const phase = cat.sharedPhase ?? Math.min(1, cat.animTime / CONFIG.pair.slapHitDurationSec)
    const dir = cat.facing === 'right' ? 1 : -1
    lungeX = dir * Math.sin(phase * Math.PI) * 14
  }
  let flinchHopY = 0
  if (cat.animName === 'flinch') {
    const t = Math.min(1, cat.animTime / CONFIG.pair.flinchDurationSec)
    flinchHopY = -Math.sin(t * Math.PI) * 5
  }
  drawGroundShadow(cat.x + lungeX, cat.y, getCanvasSidePt())
  ctx.save()
  ctx.translate(cat.x + lungeX, cat.y + flinchHopY)
  if (choice.mirror) {
    ctx.scale(-1, 1)
  }
  ctx.drawImage(
    choice.frame.image,
    -choice.anchorX,
    -choice.anchorY,
    choice.drawWidth,
    choice.drawHeight
  )
  ctx.restore()
}

function drawCuddlePair(): void {
  if (pair.pairArt && pairAssets && !pairAssets.missing) {
    const resolved = resolvePairAnimation(pairAssets.manifest, pair.pairArt)
    if (resolved && resolved.def.frames.length > 0) {
      const fps = resolved.def.fps > 0 ? resolved.def.fps : 2
      const idx = Math.floor(pair.stepElapsed * fps) % resolved.def.frames.length
      const frame = pairAssets.frames.get(resolved.def.frames[idx])
      if (frame) {
        const rect = getCuddleDrawRect()
        drawGroundShadow(pair.pairCenterX, height, getCanvasSidePt(), 1.35)
        ctx.drawImage(frame.image, rect.x, rect.y, rect.w, rect.h)
        return
      }
    }
  }

  // Fallback without pair art: draw two sleep/loaf frames facing each other, slightly overlapping.
  const gap = getCanvasSidePt() * 0.28
  stella.x = pair.pairCenterX - gap
  stella.facing = 'right'
  stella.animName = pair.pairAsleep ? 'sleep' : 'loaf'
  stufu.x = pair.pairCenterX + gap
  stufu.facing = 'left'
  stufu.animName = pair.pairAsleep ? 'sleep' : 'loaf'
  drawCat(0)
  drawCat(1)
}

function drawImpactMark(): void {
  if (!pair.impactMark) return
  const { x, y, timer } = pair.impactMark
  const t = 1 - timer / CONFIG.pair.impactMarkDurationSec
  const r = 10 + t * 14
  ctx.save()
  ctx.translate(x, y)
  ctx.globalAlpha = Math.max(0, 1 - t)
  ctx.strokeStyle = '#ff6b4a'
  ctx.fillStyle = '#ffe066'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  const spikes = 8
  for (let i = 0; i < spikes * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45
    const ang = (i * Math.PI) / spikes
    const px = Math.cos(ang) * rad
    const py = Math.sin(ang) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawDebugOverlay(): void {
  if (!settings.debugOverlay) return
  const side = getCanvasSidePt()
  ctx.save()
  ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace'

  for (const idx of [0, 1] as const) {
    if (!isCatVisible(idx)) continue
    const cat = cats[idx]
    ctx.strokeStyle = 'rgba(0, 220, 120, 0.85)'
    ctx.lineWidth = 1.5
    ctx.strokeRect(cat.x - side / 2, cat.y - side, side, side)

    ctx.beginPath()
    ctx.moveTo(cat.x - 6, cat.y)
    ctx.lineTo(cat.x + 6, cat.y)
    ctx.moveTo(cat.x, cat.y - 6)
    ctx.lineTo(cat.x, cat.y + 6)
    ctx.stroke()

    const label = `${cat.name}: ${cat.state} (${cat.animName})`
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
    ctx.fillRect(cat.x - side / 2, cat.y - side - 20, ctx.measureText(label).width + 8, 18)
    ctx.fillStyle = '#00ff88'
    ctx.fillText(label, cat.x - side / 2 + 4, cat.y - side - 7)
  }

  const pairText = `pair: ${pair.mode} / ${pair.step} | cd: ${pair.cooldown.toFixed(1)}s`
  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)'
  ctx.fillRect(12, 12, ctx.measureText(pairText).width + 12, 22)
  ctx.fillStyle = '#ffd166'
  ctx.fillText(pairText, 18, 27)
  ctx.restore()
}

let lastRenderSignature = ''

function computeRenderSignature(): string {
  const c0 = getChoiceForCat(0)
  const c1 = getChoiceForCat(1)
  return [
    settings.size,
    settings.debugOverlay ? '1' : '0',
    pair.mode,
    pair.step,
    pair.pairArt ?? '',
    Math.round(pair.pairCenterX * 10),
    pair.impactMark ? Math.round(pair.impactMark.timer * 100) : '',
    particles.particles.length,
    c0 ? `${c0.frameFile}:${c0.mirror ? 1 : 0}:${Math.round(stella.x * 10)}:${Math.round(stella.y * 10)}:${stella.animName}` : '',
    c1 ? `${c1.frameFile}:${c1.mirror ? 1 : 0}:${Math.round(stufu.x * 10)}:${Math.round(stufu.y * 10)}:${stufu.animName}` : ''
  ].join('|')
}

function applySoloSpacing(dt: number, bounds: StageBounds): void {
  if (pair.mode !== 'none' || !settings.showStella || !settings.showStufu) return
  const onFloor0 = stella.state !== 'held' && stella.state !== 'jump' && stella.state !== 'fall'
  const onFloor1 = stufu.state !== 'held' && stufu.state !== 'jump' && stufu.state !== 'fall'
  if (!onFloor0 || !onFloor1) return
  // Allow walking cats to cross for drive-by bap.
  if (stella.state === 'walk' && stufu.state === 'walk') return

  const minSpacing = getCanvasSidePt() * CONFIG.pair.spacingCanvasFraction * 0.75
  const dx = stufu.x - stella.x
  const dist = Math.abs(dx)
  if (dist >= minSpacing) return

  const dir = dx >= 0 ? 1 : -1
  const push = Math.min((minSpacing - dist) * 0.5, 45 * dt)
  const stellaFixed = stella.state === 'sleep' || stella.state === 'loaf'
  const stufuFixed = stufu.state === 'sleep' || stufu.state === 'loaf'
  if (!stellaFixed && stufuFixed) {
    stella.x -= dir * push * 2
  } else if (stellaFixed && !stufuFixed) {
    stufu.x += dir * push * 2
  } else {
    stella.x -= dir * push
    stufu.x += dir * push
  }
  clampCatToBounds(stella, bounds)
  clampCatToBounds(stufu, bounds)
}

function draw(): void {
  const sig = computeRenderSignature()
  if (!dirty && sig === lastRenderSignature && particles.particles.length === 0) {
    return
  }
  lastRenderSignature = sig
  dirty = false
  ctx.clearRect(0, 0, width, height)

  if (pair.mode === 'cuddle' && pair.pairArt !== null && settings.showStella && settings.showStufu) {
    drawCuddlePair()
  } else {
    let order: (0 | 1)[] = [0, 1]
    if (pair.frontCatName === 'stella') {
      order = [1, 0]
    } else if (pair.frontCatName === 'stufu') {
      order = [0, 1]
    } else if (stella.state === 'jump' || stella.state === 'held' || stella.state === 'walk') {
      order = [1, 0]
    }
    for (const idx of order) {
      drawCat(idx)
    }
  }

  drawImpactMark()
  particles.draw(ctx)
  drawDebugOverlay()
}

const stepSec = 1 / CONFIG.stepHz
const stepMs = stepSec * 1000
let lastTime = performance.now()
let accumulator = 0
let sleepRenderAccum = 0

function allSleeping(): boolean {
  if (pair.mode === 'cuddle' && pair.pairAsleep) return true
  const v0 = !settings.showStella || stella.state === 'sleep'
  const v1 = !settings.showStufu || stufu.state === 'sleep'
  return v0 && v1
}

function tick(now: number): void {
  const elapsedSec = Math.min((now - lastTime) / 1000, CONFIG.maxFrameDtSec)
  lastTime = now
  accumulator += elapsedSec * 1000

  const bounds = getBounds()
  const bothVisible = settings.showStella && settings.showStufu

  while (accumulator >= stepMs) {
    accumulator -= stepMs
    if (!settings.paused) {
      const prevStates: [string, string] = [stella.state, stufu.state]

      if (pair.mode === 'none') {
        for (const idx of [0, 1] as const) {
          if (!isCatVisible(idx)) continue
          const ev = stepSoloCat(cats[idx], stepSec, bounds, lastCursor, cursorMoved, Math.random)
          if (ev.sleeping) {
            sleepZTimers[idx] += stepSec
            if (sleepZTimers[idx] >= CONFIG.particles.sleepZIntervalSec) {
              sleepZTimers[idx] = 0
              particles.spawnZ(cats[idx].x + 12, cats[idx].y - getCanvasSidePt() * 0.5)
            }
          } else {
            sleepZTimers[idx] = 0
          }
          if (ev.watching) {
            sparkleTimers[idx] += stepSec
            if (sparkleTimers[idx] >= CONFIG.particles.sparkleIntervalSec) {
              sparkleTimers[idx] = 0
              particles.spawnSparkle(
                cats[idx].x + (cats[idx].lookFrameIndex - 2) * 10,
                cats[idx].y - getCanvasSidePt() * 0.78
              )
            }
          } else {
            sparkleTimers[idx] = 0
          }
        }
      } else {
        for (const cat of cats) {
          cat.animTime += stepSec
        }
      }

      cursorMoved = false
      applySoloSpacing(stepSec, bounds)

      const pairEv = stepPairDirector(
        pair,
        cats,
        bothVisible,
        settings.paused,
        settings.liveliness,
        bounds,
        stepSec,
        prevStates,
        Math.random
      )
      if (pairEv.spawnSharedZ) {
        particles.spawnZ(pair.pairCenterX + 10, height - getCanvasSidePt() * 0.55)
      }
      if (pairEv.spawnHeartsAt) {
        particles.spawnHeartBurst(pairEv.spawnHeartsAt.x, pairEv.spawnHeartsAt.y)
      }

      if (particles.step(stepSec)) {
        dirty = true
      }
    }
  }

  if ((settings.paused || allSleeping()) && particles.particles.length === 0 && !settings.debugOverlay) {
    sleepRenderAccum += elapsedSec
    if (sleepRenderAccum >= 1 / CONFIG.sleepRenderHz) {
      sleepRenderAccum = 0
      draw()
    }
    setTimeout(() => requestAnimationFrame(tick), Math.round(1000 / CONFIG.sleepRenderHz))
    return
  }

  sleepRenderAccum = 0
  draw()
  requestAnimationFrame(tick)
}

requestAnimationFrame(tick)
