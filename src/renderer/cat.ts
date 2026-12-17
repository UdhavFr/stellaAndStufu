import type { CatPersonality, CatStateName } from '../shared/types'

export type Facing = 'left' | 'right'

export interface Cat {
  name: string
  /** Anchor X in logical points (center-bottom of the cat). */
  x: number
  /** Anchor Y in logical points (floorY when standing on floor). */
  y: number
  vx: number
  vy: number
  facing: Facing
  state: CatStateName
  stateElapsed: number
  stateDuration: number
  animName: string
  animTime: number
  watchCooldown: number
  pointerIdleTime: number
  /** 0: left, 1: up-left, 2: up, 3: up-right, 4: right */
  lookFrameIndex: number
  /** Offset from anchor when dragging so the cat doesn't snap to cursor. */
  dragOffsetX: number
  dragOffsetY: number
  /** Personality traits (0..1). */
  personality: CatPersonality
  /** When non-null (0..1), animator uses floor(sharedPhase * frameCount) for sync. */
  sharedPhase: number | null
  /** Forward lunge offset in pt when swat falls back to idle. */
  lungeOffset: number
  /** Desired horizontal velocity for smooth ground acceleration/deceleration. */
  targetVx: number
  /** Procedural squash & stretch scale and spring velocities. */
  scaleX: number
  scaleY: number
  scaleVx: number
  scaleVy: number
  /** Procedural body tilt in radians (e.g. dangle while held). */
  tiltRad: number
  tiltV: number
  /** Continuous breathing phase (radians) for sleep/loaf. */
  breathPhase: number
  /** Smoothed pointer velocity while dragging (pt/s). */
  dragVx: number
  dragVy: number
}

export function createCat(
  name: string,
  x: number,
  floorY: number,
  personality: CatPersonality = { energy: 0.5, affection: 0.5, hitsFirst: 0.5 }
): Cat {
  return {
    name,
    x,
    y: floorY,
    vx: 0,
    vy: 0,
    facing: 'right',
    state: 'idle',
    stateElapsed: 0,
    stateDuration: 4,
    animName: 'idle',
    animTime: 0,
    watchCooldown: 0,
    pointerIdleTime: 0,
    lookFrameIndex: 2,
    dragOffsetX: 0,
    dragOffsetY: 0,
    personality: { ...personality },
    sharedPhase: null,
    lungeOffset: 0,
    targetVx: 0,
    scaleX: 1,
    scaleY: 1,
    scaleVx: 0,
    scaleVy: 0,
    tiltRad: 0,
    tiltV: 0,
    breathPhase: 0,
    dragVx: 0,
    dragVy: 0
  }
}
