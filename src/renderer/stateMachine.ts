import { resolveBehaviorProfile, type BehaviorProfile } from '../shared/behaviorProfile'
import { CONFIG } from '../shared/config'
import type { CatStateName, CursorPoint } from '../shared/types'
import type { Cat, Facing } from './cat'
import { clampCatToBounds, stepPhysics, stepVisualSpring, type StageBounds } from './physics'

export type RandomSource = () => number

export interface WeightedOption<T> {
  state: T
  weight: number
}

export interface StateStepEvents {
  petted: boolean
  landed: boolean
  watching: boolean
  sleeping: boolean
}

export function pickWeighted<T>(options: readonly WeightedOption<T>[], rng: RandomSource): T {
  let total = 0
  for (const opt of options) {
    total += opt.weight
  }
  let roll = rng() * total
  for (const opt of options) {
    roll -= opt.weight
    if (roll <= 0) {
      return opt.state
    }
  }
  return options[options.length - 1].state
}

function randomRange(min: number, max: number, rng: RandomSource): number {
  return min + (max - min) * rng()
}

function toProfile(input: BehaviorProfile | number): BehaviorProfile {
  return typeof input === 'number' ? resolveBehaviorProfile(input, 0) : input
}

function soloWeightFor(
  fromState: CatStateName,
  opt: WeightedOption<CatStateName>,
  energyScale: number,
  profile: BehaviorProfile
): number {
  let w = opt.weight
  switch (opt.state) {
    case 'run':
      w *= energyScale * profile.runWeightMult
      break
    case 'jump':
      w *= energyScale * profile.jumpWeightMult
      break
    case 'walk':
      w *= profile.walkWeightMult
      break
    case 'stretch':
      w *= profile.stretchWeightMult
      break
    case 'groom':
      w *= profile.groomWeightMult
      break
    case 'loaf':
    case 'sleep':
      w *= profile.restWeightMult
      break
  }
  if (fromState === 'idle' && opt.state === 'sleep') {
    w += profile.directSleepWeightFromIdle
  }
  return Math.max(0, w)
}

function pickSoloNext(
  fromState: CatStateName,
  options: readonly WeightedOption<CatStateName>[],
  energyScale: number,
  profile: BehaviorProfile,
  rng: RandomSource
): CatStateName {
  const extraSleep = fromState === 'idle' ? profile.directSleepWeightFromIdle : 0
  let total = extraSleep
  for (let i = 0; i < options.length; i++) {
    total += soloWeightFor(fromState, options[i], energyScale, profile)
  }
  if (total <= 0) return 'idle'
  let roll = rng() * total
  for (let i = 0; i < options.length; i++) {
    roll -= soloWeightFor(fromState, options[i], energyScale, profile)
    if (roll <= 0) {
      return options[i].state
    }
  }
  if (extraSleep > 0) return 'sleep'
  return options[options.length - 1].state
}

function pickFacing(
  rng: RandomSource,
  x?: number,
  bounds?: StageBounds,
  edgeBias = 0
): Facing {
  if (x !== undefined && bounds !== undefined) {
    const edgeZone = Math.min(180, bounds.width * 0.2)
    if (x < edgeZone) return 'right'
    if (x > bounds.width - edgeZone) return 'left'
    if (edgeBias > 0) {
      const closerEdge: Facing = x < bounds.width * 0.5 ? 'left' : 'right'
      const oppositeEdge: Facing = closerEdge === 'left' ? 'right' : 'left'
      return rng() < 0.5 + edgeBias * 0.5 ? closerEdge : oppositeEdge
    }
  }
  return rng() < 0.5 ? 'left' : 'right'
}

/**
 * Maps pointer offset (dx, dy) from the cat's head to `look` frame index:
 * 0: left, 1: up-left, 2: up, 3: up-right, 4: right.
 */
export function pickLookFrameIndex(dx: number, dy: number): number {
  // Angle in degrees where 0 is right, -90 is up, -180/180 is left.
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI
  if (angleDeg >= -35 && angleDeg <= 60) return 4 // right
  if (angleDeg > -70 && angleDeg < -35) return 3 // up-right
  if (angleDeg >= -110 && angleDeg <= -70) return 2 // up
  if (angleDeg > -145 && angleDeg < -110) return 1 // up-left
  if (angleDeg <= -145 || angleDeg >= 120) return 0 // left
  return dx >= 0 ? 4 : 0
}

/**
 * Picks `jump` frame index: 0 crouch, 1 rising, 2 falling, 3 landing.
 */
export function pickJumpFrameIndex(vy: number, y: number, floorY: number): number {
  const heightAboveFloor = floorY - y
  if (heightAboveFloor < 10 && vy > 0) return 3 // landing
  if (vy < -80) return 1 // rising
  if (vy > 80) return 2 // falling
  return 0 // crouch / apex
}

export function enterState(
  cat: Cat,
  next: CatStateName,
  rng: RandomSource,
  bounds?: StageBounds,
  profileOrSpontaneity: BehaviorProfile | number = 1
): void {
  const profile = toProfile(profileOrSpontaneity)
  cat.state = next
  cat.stateElapsed = 0
  cat.animTime = 0
  cat.sharedPhase = null
  cat.lungeOffset = 0

  switch (next) {
    case 'idle':
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'idle'
      cat.stateDuration =
        randomRange(CONFIG.solo.idleMinSec, CONFIG.solo.idleMaxSec, rng) * profile.idleDurationScale
      break
    case 'walk': {
      cat.facing = pickFacing(rng, cat.x, bounds, profile.edgeBias)
      cat.targetVx =
        (cat.facing === 'right' ? 1 : -1) * CONFIG.physics.walkSpeedPt * profile.walkSpeedScale
      cat.vy = 0
      cat.animName = 'walk'
      cat.stateDuration =
        randomRange(CONFIG.solo.walkMinSec, CONFIG.solo.walkMaxSec, rng) *
        profile.activeDurationScale
      break
    }
    case 'run': {
      cat.facing = pickFacing(rng, cat.x, bounds, profile.edgeBias)
      cat.targetVx =
        (cat.facing === 'right' ? 1 : -1) * CONFIG.physics.runSpeedPt * profile.runSpeedScale
      cat.vy = 0
      cat.animName = 'run'
      cat.stateDuration =
        randomRange(CONFIG.solo.runMinSec, CONFIG.solo.runMaxSec, rng) *
        profile.activeDurationScale
      break
    }
    case 'jump': {
      if (cat.vx === 0) {
        cat.facing = pickFacing(rng, cat.x, bounds)
        cat.vx = (cat.facing === 'right' ? 1 : -1) * CONFIG.physics.jumpHorizontalSpeedPt
      }
      cat.targetVx = cat.vx
      cat.vy = -CONFIG.physics.jumpVelocityPt
      cat.scaleY = 1 - (1 - CONFIG.visual.takeoffSquashY) * profile.motionDamp
      cat.scaleX = 1 + (CONFIG.visual.takeoffStretchX - 1) * profile.motionDamp
      cat.animName = 'jump'
      cat.stateDuration = 10 // ends on landing
      break
    }
    case 'groom':
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'groom'
      cat.stateDuration = randomRange(CONFIG.solo.groomMinSec, CONFIG.solo.groomMaxSec, rng)
      break
    case 'loaf':
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'loaf'
      cat.stateDuration =
        randomRange(CONFIG.solo.loafMinSec, CONFIG.solo.loafMaxSec, rng) * profile.restDurationScale
      break
    case 'sleep':
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'sleep'
      cat.stateDuration =
        randomRange(CONFIG.solo.sleepMinSec, CONFIG.solo.sleepMaxSec, rng) *
        profile.restDurationScale
      break
    case 'stretch':
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'stretch'
      cat.stateDuration = CONFIG.solo.stretchSec
      break
    case 'petted':
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'greet'
      cat.stateDuration = CONFIG.solo.pettedSec
      break
    case 'watch':
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'look'
      cat.pointerIdleTime = 0
      cat.stateDuration = 30
      break
    case 'held':
      cat.vx = 0
      cat.targetVx = 0
      cat.vy = 0
      cat.dragVx = 0
      cat.dragVy = 0
      cat.animName = 'held'
      cat.stateDuration = Number.POSITIVE_INFINITY
      break
    case 'fall':
      cat.targetVx = 0
      cat.animName = 'jump'
      cat.stateDuration = 10 // ends on landing
      break
    case 'flinch':
      cat.vx = 0
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'flinch'
      cat.stateDuration = CONFIG.pair.flinchDurationSec
      break
    case 'swat':
      cat.vx = 0
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'swat'
      cat.stateDuration = CONFIG.pair.slapHitDurationSec
      break
    case 'greet':
      cat.vx = 0
      cat.targetVx = 0
      cat.vy = 0
      cat.animName = 'greet'
      cat.stateDuration = CONFIG.pair.greetDurationSec
      break
  }
}

export function triggerPet(cat: Cat, rng: RandomSource): void {
  if (cat.state === 'held' || cat.state === 'fall' || cat.state === 'jump') {
    return
  }
  enterState(cat, 'petted', rng)
}

export function startDrag(cat: Cat, pointerX: number, pointerY: number, rng: RandomSource): void {
  cat.dragOffsetX = cat.x - pointerX
  cat.dragOffsetY = cat.y - pointerY
  enterState(cat, 'held', rng)
}

export function moveDrag(
  cat: Cat,
  pointerX: number,
  pointerY: number,
  bounds: StageBounds,
  dt = 1 / 60
): void {
  if (cat.state !== 'held') return
  const prevX = cat.x
  const prevY = cat.y
  cat.x = pointerX + cat.dragOffsetX
  cat.y = pointerY + cat.dragOffsetY
  clampCatToBounds(cat, bounds)
  const safeDt = Math.max(0.004, dt)
  const instVx = (cat.x - prevX) / safeDt
  const instVy = (cat.y - prevY) / safeDt
  cat.dragVx = cat.dragVx * 0.65 + instVx * 0.35
  cat.dragVy = cat.dragVy * 0.65 + instVy * 0.35
}

export function endDrag(cat: Cat, bounds: StageBounds, rng: RandomSource): void {
  if (cat.state !== 'held') return
  if (cat.y < bounds.floorY - 1) {
    const maxThrow = CONFIG.physics.maxThrowSpeedPt
    const scale = CONFIG.physics.throwVelocityScale
    const throwVx = Math.max(-maxThrow, Math.min(maxThrow, cat.dragVx * scale))
    const throwVy = Math.max(-maxThrow, Math.min(maxThrow, cat.dragVy * scale))
    enterState(cat, 'fall', rng)
    cat.vx = throwVx
    cat.vy = throwVy
    if (Math.abs(throwVx) > 30) {
      cat.facing = throwVx >= 0 ? 'right' : 'left'
    }
  } else {
    cat.y = bounds.floorY
    enterState(cat, 'idle', rng)
  }
}

export function stepSoloCat(
  cat: Cat,
  dt: number,
  bounds: StageBounds,
  cursor: CursorPoint | null,
  cursorMoved: boolean,
  rng: RandomSource,
  profileOrSpontaneity: BehaviorProfile | number = 1
): StateStepEvents {
  const profile = toProfile(profileOrSpontaneity)
  const events: StateStepEvents = {
    petted: false,
    landed: false,
    watching: false,
    sleeping: false
  }

  if (cat.watchCooldown > 0) {
    cat.watchCooldown = Math.max(0, cat.watchCooldown - dt)
  }

  cat.stateElapsed += dt
  cat.animTime += dt

  const phys = stepPhysics(cat, dt, bounds, profile.motionDamp)
  stepVisualSpring(cat, dt, false, profile.motionDamp)
  if (phys.landed) {
    events.landed = true
    if (cat.state === 'jump') {
      const next = pickSoloNext(
        'jump',
        CONFIG.soloWeights.jump,
        0.5 + cat.personality.energy,
        profile,
        rng
      )
      enterState(cat, next, rng, bounds, profile)
      return events
    }
    if (cat.state === 'fall') {
      enterState(cat, 'idle', rng, bounds, profile)
      return events
    }
  }

  // Only idle may enter watch, with a cooldown and spontaneity-scaled radius so it does not dominate.
  if (
    cat.state === 'idle' &&
    profile.watchRadiusPt > 0 &&
    cursor &&
    cursorMoved &&
    cat.watchCooldown <= 0
  ) {
    const headY = cat.y - bounds.catHalfWidth * 0.7
    const dx = cursor.x - cat.x
    const dy = cursor.y - headY
    const dist = Math.hypot(dx, dy)
    if (dist <= profile.watchRadiusPt) {
      enterState(cat, 'watch', rng, bounds, profile)
      cat.lookFrameIndex = pickLookFrameIndex(dx, dy)
      events.watching = true
      return events
    }
  }

  if (cat.state === 'watch') {
    if (!cursor || profile.watchRadiusPt <= 0) {
      cat.watchCooldown = profile.watchCooldownSec
      enterState(cat, 'idle', rng, bounds, profile)
      return events
    }
    const headY = cat.y - bounds.catHalfWidth * 0.7
    const dx = cursor.x - cat.x
    const dy = cursor.y - headY
    const dist = Math.hypot(dx, dy)
    cat.lookFrameIndex = pickLookFrameIndex(dx, dy)
    cat.pointerIdleTime = cursorMoved ? 0 : cat.pointerIdleTime + dt
    if (
      dist > profile.watchRadiusPt ||
      cat.pointerIdleTime >= CONFIG.solo.watchIdleTimeoutSec ||
      cat.stateElapsed >= cat.stateDuration
    ) {
      cat.watchCooldown = profile.watchCooldownSec
      enterState(cat, 'idle', rng, bounds, profile)
      return events
    }
    events.watching = true
    return events
  }

  if (cat.state === 'sleep') {
    events.sleeping = true
  }

  if (cat.state === 'held' || cat.state === 'jump' || cat.state === 'fall') {
    return events
  }

  if (cat.stateElapsed >= cat.stateDuration) {
    const energyScale = 0.5 + cat.personality.energy

    switch (cat.state) {
      case 'idle':
        enterState(
          cat,
          pickSoloNext('idle', CONFIG.soloWeights.idle, energyScale, profile, rng),
          rng,
          bounds,
          profile
        )
        break
      case 'walk':
        enterState(
          cat,
          pickSoloNext('walk', CONFIG.soloWeights.walk, energyScale, profile, rng),
          rng,
          bounds,
          profile
        )
        break
      case 'run':
        enterState(
          cat,
          pickSoloNext('run', CONFIG.soloWeights.run, energyScale, profile, rng),
          rng,
          bounds,
          profile
        )
        break
      case 'groom':
        enterState(
          cat,
          pickSoloNext('groom', CONFIG.soloWeights.groom, energyScale, profile, rng),
          rng,
          bounds,
          profile
        )
        break
      case 'loaf':
        enterState(
          cat,
          pickSoloNext('loaf', CONFIG.soloWeights.loaf, energyScale, profile, rng),
          rng,
          bounds,
          profile
        )
        break
      case 'sleep':
        enterState(cat, 'stretch', rng, bounds, profile)
        break
      case 'stretch':
      case 'petted':
      case 'flinch':
      case 'swat':
      case 'greet':
        enterState(cat, 'idle', rng, bounds, profile)
        break
    }
  }

  return events
}
