import { resolveBehaviorProfile, type BehaviorProfile } from '../shared/behaviorProfile'
import { CONFIG } from '../shared/config'
import type { Liveliness, PairBehaviourName } from '../shared/types'
import type { Cat } from './cat'
import { clampCatToBounds, getHorizontalLimits, stepPhysics, type StageBounds } from './physics'
import { enterState, pickWeighted, type RandomSource } from './stateMachine'

export type PairMode =
  | 'none'
  | 'mirror'
  | 'copycat'
  | 'cuddle'
  | 'slapFight'
  | 'chase'
  | 'pounce'
  | 'greet'
  | 'follow'

export type PairStep = 'approach' | 'face' | 'act' | 'part'

export interface ImpactMark {
  x: number
  y: number
  timer: number
}

export interface PairStepEvents {
  spawnSharedZ: boolean
  spawnHeartsAt: { x: number; y: number } | null
  impactTriggered: boolean
  pounceLandedAt: { x: number; y: number } | null
  swipeAt: { x: number; y: number; dir: number } | null
}

export interface PairDirectorState {
  mode: PairMode
  step: PairStep
  stepElapsed: number
  stepDuration: number
  cooldown: number
  copycatCooldown: number
  driveByCooldown: number
  /** 0..1 shared animation phase for synced behaviours. */
  sharedPhase: number
  sharedCycleSec: number
  mirrorAnim: string
  mirrorSideBySide: boolean
  /** Cuddle state */
  pairArt: 'snuggle' | 'cuddle' | null
  pairCenterX: number
  pairAsleep: boolean
  sharedZTimer: number
  /** Slap fight state */
  attackerIndex: 0 | 1
  hitsRemaining: number
  hitElapsed: number
  hitContactTriggered: boolean
  frontCatName: string | null
  impactMark: ImpactMark | null
  /** Chase / follow / pounce */
  leaderIndex: 0 | 1
  pounceTriggered: boolean
}

function randomRange(min: number, max: number, rng: RandomSource): number {
  return min + (max - min) * rng()
}

const SOLO_ELIGIBLE = new Set(['idle', 'walk', 'loaf', 'groom'])
const COPYCAT_OTHER_ELIGIBLE = new Set(['idle', 'walk', 'loaf'])

export function createPairDirectorState(rng: RandomSource = Math.random): PairDirectorState {
  return {
    mode: 'none',
    step: 'approach',
    stepElapsed: 0,
    stepDuration: 0,
    cooldown: randomRange(CONFIG.pair.cooldownMinSec, CONFIG.pair.cooldownMaxSec, rng),
    copycatCooldown: 0,
    driveByCooldown: 0,
    sharedPhase: 0,
    sharedCycleSec: CONFIG.pair.mirrorCycleSec,
    mirrorAnim: 'groom',
    mirrorSideBySide: false,
    pairArt: null,
    pairCenterX: 0,
    pairAsleep: false,
    sharedZTimer: 0,
    attackerIndex: 0,
    hitsRemaining: 0,
    hitElapsed: 0,
    hitContactTriggered: false,
    frontCatName: null,
    impactMark: null,
    leaderIndex: 0,
    pounceTriggered: false
  }
}

function toPairProfile(input: Liveliness | number | BehaviorProfile): BehaviorProfile {
  if (typeof input === 'object') return input
  return resolveBehaviorProfile(input, 0)
}

function resetCooldown(
  state: PairDirectorState,
  livelinessOrSpontaneity: Liveliness | number | BehaviorProfile,
  rng: RandomSource
): void {
  const profile = toPairProfile(livelinessOrSpontaneity)
  state.cooldown =
    randomRange(CONFIG.pair.cooldownMinSec, CONFIG.pair.cooldownMaxSec, rng) *
    profile.pairCooldownScale
}

function getSpacingPt(bounds: StageBounds): number {
  return bounds.catHalfWidth * 2 * CONFIG.pair.spacingCanvasFraction
}

function getSafePairTargets(
  cats: [Cat, Cat],
  halfGap: number,
  bounds: StageBounds
): [number, number] {
  const { minX, maxX } = getHorizontalLimits(bounds)
  const rawMid = (cats[0].x + cats[1].x) / 2
  const mid = Math.max(minX + halfGap, Math.min(maxX - halfGap, rawMid))
  return [mid - halfGap, mid + halfGap]
}

function walkToward(cat: Cat, targetX: number, speed: number): boolean {
  const dx = targetX - cat.x
  if (Math.abs(dx) <= 4) {
    cat.x = targetX
    cat.vx = 0
    cat.targetVx = 0
    return true
  }
  cat.facing = dx > 0 ? 'right' : 'left'
  cat.targetVx = (dx > 0 ? 1 : -1) * speed
  cat.animName = speed >= CONFIG.physics.runSpeedPt ? 'run' : 'walk'
  return false
}

export function abortPair(
  state: PairDirectorState,
  cats: [Cat, Cat],
  bounds: StageBounds,
  livelinessOrSpontaneity: Liveliness | number | BehaviorProfile,
  rng: RandomSource
): void {
  if (state.mode === 'none') return
  const profile = toPairProfile(livelinessOrSpontaneity)

  const wasCuddleAct = state.mode === 'cuddle' && state.pairArt !== null
  state.mode = 'none'
  state.pairArt = null
  state.frontCatName = null
  state.impactMark = null

  if (wasCuddleAct) {
    const halfGap = Math.max(CONFIG.pair.contactDistancePt * 0.5, getSpacingPt(bounds) * 0.45)
    cats[0].x = state.pairCenterX - halfGap
    cats[1].x = state.pairCenterX + halfGap
    cats[0].facing = 'right'
    cats[1].facing = 'left'
  }

  for (const cat of cats) {
    cat.sharedPhase = null
    clampCatToBounds(cat, bounds)
    if (cat.state !== 'held' && cat.state !== 'petted' && cat.state !== 'fall') {
      enterState(cat, 'idle', rng, bounds, profile)
    }
  }

  resetCooldown(state, profile, rng)
}

export function wakeCuddle(
  state: PairDirectorState,
  cats: [Cat, Cat],
  bounds: StageBounds,
  livelinessOrSpontaneity: Liveliness | number | BehaviorProfile,
  rng: RandomSource
): { x: number; y: number } | null {
  if (state.mode !== 'cuddle' || state.pairArt === null) return null
  const center = { x: state.pairCenterX, y: bounds.floorY - bounds.catHalfWidth * 0.9 }
  abortPair(state, cats, bounds, livelinessOrSpontaneity, rng)
  for (const cat of cats) {
    enterState(cat, 'petted', rng)
  }
  return center
}

export function breakUpFight(
  state: PairDirectorState,
  cats: [Cat, Cat],
  bounds: StageBounds,
  livelinessOrSpontaneity: Liveliness | number | BehaviorProfile,
  rng: RandomSource
): boolean {
  if (state.mode !== 'slapFight') return false
  abortPair(state, cats, bounds, livelinessOrSpontaneity, rng)
  return true
}

export function startPairBehaviour(
  state: PairDirectorState,
  behaviour: PairBehaviourName,
  cats: [Cat, Cat],
  bounds: StageBounds,
  rng: RandomSource,
  profileInput: Liveliness | number | BehaviorProfile = 1
): void {
  const profile = toPairProfile(profileInput)
  state.stepElapsed = 0
  state.sharedPhase = 0
  state.pairArt = null
  state.frontCatName = null
  state.pounceTriggered = false

  for (const cat of cats) {
    cat.sharedPhase = null
    cat.vx = 0
    cat.targetVx = 0
    cat.vy = 0
    cat.y = bounds.floorY
  }

  switch (behaviour) {
    case 'mirror': {
      state.mode = 'mirror'
      state.step = 'approach'
      state.stepDuration = CONFIG.pair.stepTimeoutSec
      state.mirrorAnim = pickWeighted(CONFIG.pair.mirrorActions, rng)
      state.mirrorSideBySide = rng() < 0.35
      state.sharedCycleSec = CONFIG.pair.mirrorCycleSec
      break
    }
    case 'copycat': {
      state.mode = 'copycat'
      state.step = 'act'
      state.stepDuration = CONFIG.pair.copycatDurationSec
      let initiatorIdx: 0 | 1 = 0
      if (cats[1].state === 'groom' || cats[1].state === 'stretch') {
        initiatorIdx = 1
      }
      const initiator = cats[initiatorIdx]
      const follower = cats[initiatorIdx === 0 ? 1 : 0]
      if (initiator.state === 'stretch' || initiator.state === 'groom') {
        state.mirrorAnim = initiator.state
      } else {
        state.mirrorAnim = rng() < 0.5 ? 'stretch' : 'groom'
      }
      // Follower turns to match the initiator's facing so both copy each other clearly.
      follower.facing = initiator.facing
      state.sharedCycleSec = CONFIG.pair.mirrorCycleSec
      state.copycatCooldown = CONFIG.pair.copycatCooldownSec
      for (const cat of cats) {
        cat.state = state.mirrorAnim === 'stretch' ? 'stretch' : 'groom'
        cat.animName = state.mirrorAnim
        cat.vx = 0
        cat.sharedPhase = 0
      }
      break
    }
    case 'cuddle': {
      state.mode = 'cuddle'
      state.step = 'approach'
      state.stepDuration = CONFIG.pair.stepTimeoutSec
      const asleepChance =
        profile.spontaneity < 0.35 ? Math.max(CONFIG.pair.cuddleAsleepChance, 0.72) : CONFIG.pair.cuddleAsleepChance
      state.pairAsleep = rng() < asleepChance
      state.sharedZTimer = 0
      break
    }
    case 'slapFight': {
      state.mode = 'slapFight'
      state.step = 'approach'
      state.stepDuration = CONFIG.pair.stepTimeoutSec
      const totalHitsFirst = cats[0].personality.hitsFirst + cats[1].personality.hitsFirst
      const p0 = totalHitsFirst > 0 ? cats[0].personality.hitsFirst / totalHitsFirst : 0.5
      state.attackerIndex = rng() < p0 ? 0 : 1
      state.hitsRemaining =
        CONFIG.pair.slapFightMinHits +
        Math.floor(rng() * (CONFIG.pair.slapFightMaxHits - CONFIG.pair.slapFightMinHits + 1))
      state.hitElapsed = 0
      state.hitContactTriggered = false
      break
    }
    case 'driveByBap': {
      // Trigger immediate single swat + flinch
      const totalHitsFirst = cats[0].personality.hitsFirst + cats[1].personality.hitsFirst
      const p0 = totalHitsFirst > 0 ? cats[0].personality.hitsFirst / totalHitsFirst : 0.5
      const attackerIdx: 0 | 1 = rng() < p0 ? 0 : 1
      const defenderIdx: 0 | 1 = attackerIdx === 0 ? 1 : 0
      const attacker = cats[attackerIdx]
      const defender = cats[defenderIdx]
      attacker.facing = defender.x >= attacker.x ? 'right' : 'left'
      enterState(attacker, 'swat', rng)
      enterState(defender, 'flinch', rng)
      const recoilDir = defender.x >= attacker.x ? 1 : -1
      defender.x += recoilDir * CONFIG.pair.flinchRecoilPt
      clampCatToBounds(defender, bounds)
      state.impactMark = {
        x: (attacker.x + defender.x) / 2,
        y: bounds.floorY - bounds.catHalfWidth * 0.75,
        timer: CONFIG.pair.impactMarkDurationSec
      }
      state.driveByCooldown = CONFIG.pair.driveByCooldownSec
      break
    }
    case 'chase': {
      state.mode = 'chase'
      state.step = 'act'
      state.stepDuration = randomRange(CONFIG.pair.chaseMinSec, CONFIG.pair.chaseMaxSec, rng)
      state.leaderIndex = rng() < 0.5 ? 0 : 1
      const runner = cats[state.leaderIndex]
      const chaser = cats[state.leaderIndex === 0 ? 1 : 0]
      const dir = runner.x < bounds.width / 2 ? 1 : -1
      runner.facing = dir > 0 ? 'right' : 'left'
      runner.vx = dir * CONFIG.physics.runSpeedPt
      runner.targetVx = runner.vx
      runner.animName = 'run'
      chaser.facing = runner.facing
      chaser.vx = dir * CONFIG.physics.runSpeedPt * 0.95
      chaser.targetVx = chaser.vx
      chaser.animName = 'run'
      break
    }
    case 'pounce': {
      state.mode = 'pounce'
      state.step = 'approach'
      state.stepDuration = CONFIG.pair.stepTimeoutSec
      state.leaderIndex = rng() < 0.5 ? 0 : 1 // pouncer
      break
    }
    case 'greet': {
      state.mode = 'greet'
      state.step = 'approach'
      state.stepDuration = CONFIG.pair.stepTimeoutSec
      break
    }
    case 'follow': {
      state.mode = 'follow'
      state.step = 'act'
      state.stepDuration = randomRange(CONFIG.pair.followMinSec, CONFIG.pair.followMaxSec, rng)
      const dir = (cats[0].x + cats[1].x) / 2 < bounds.width / 2 ? 1 : -1
      // Pick the cat already further ahead in `dir` as leader so follower starts behind.
      state.leaderIndex =
        dir > 0 ? (cats[0].x >= cats[1].x ? 0 : 1) : cats[0].x <= cats[1].x ? 0 : 1
      const leader = cats[state.leaderIndex]
      const follower = cats[state.leaderIndex === 0 ? 1 : 0]
      leader.facing = dir > 0 ? 'right' : 'left'
      leader.vx = dir * CONFIG.physics.walkSpeedPt
      leader.targetVx = leader.vx
      leader.animName = 'walk'
      follower.facing = leader.facing
      follower.animName = 'walk'
      break
    }
  }
}

function chooseAutonomousPairBehaviour(
  cats: [Cat, Cat],
  profile: BehaviorProfile,
  rng: RandomSource
): PairBehaviourName {
  const avgAffection = (cats[0].personality.affection + cats[1].personality.affection) / 2
  const avgEnergy = (cats[0].personality.energy + cats[1].personality.energy) / 2
  const affectionScale = 0.5 + avgAffection
  const energyScale = 0.5 + avgEnergy

  const wMirror = CONFIG.pair.weights.mirror * profile.calmPairWeightMult
  const wCuddle = CONFIG.pair.weights.cuddle * affectionScale * profile.calmPairWeightMult
  const wSlapFight = CONFIG.pair.weights.slapFight * energyScale * profile.activePairWeightMult
  const wChase = CONFIG.pair.weights.chase * energyScale * profile.activePairWeightMult
  const wPounce = CONFIG.pair.weights.pounce * profile.activePairWeightMult
  const wGreet = CONFIG.pair.weights.greet * profile.calmPairWeightMult
  const wFollow = CONFIG.pair.weights.follow * profile.followPairWeightMult

  const total = wMirror + wCuddle + wSlapFight + wChase + wPounce + wGreet + wFollow
  if (total <= 0) return 'cuddle'

  let roll = rng() * total
  if ((roll -= wMirror) <= 0) return 'mirror'
  if ((roll -= wCuddle) <= 0) return 'cuddle'
  if ((roll -= wSlapFight) <= 0) return 'slapFight'
  if ((roll -= wChase) <= 0) return 'chase'
  if ((roll -= wPounce) <= 0) return 'pounce'
  if ((roll -= wGreet) <= 0) return 'greet'
  return 'follow'
}

export function stepPairDirector(
  state: PairDirectorState,
  cats: [Cat, Cat],
  bothVisible: boolean,
  paused: boolean,
  livelinessOrSpontaneity: Liveliness | number | BehaviorProfile,
  bounds: StageBounds,
  dt: number,
  prevStates: [string, string],
  rng: RandomSource
): PairStepEvents {
  const profile = toPairProfile(livelinessOrSpontaneity)
  const events: PairStepEvents = {
    spawnSharedZ: false,
    spawnHeartsAt: null,
    impactTriggered: false,
    pounceLandedAt: null,
    swipeAt: null
  }

  if (state.impactMark) {
    state.impactMark.timer -= dt
    if (state.impactMark.timer <= 0) {
      state.impactMark = null
    }
  }

  if (state.copycatCooldown > 0) {
    state.copycatCooldown = Math.max(0, state.copycatCooldown - dt)
  }
  if (state.driveByCooldown > 0) {
    state.driveByCooldown = Math.max(0, state.driveByCooldown - dt)
  }

  if (!bothVisible || paused) {
    abortPair(state, cats, bounds, profile, rng)
    return events
  }

  // Abort if either cat was grabbed or petted mid-interaction.
  for (const cat of cats) {
    if (cat.state === 'held' || cat.state === 'petted' || cat.state === 'fall') {
      abortPair(state, cats, bounds, profile, rng)
      return events
    }
  }

  // If no pair behaviour is active, check copycat, drive-by bap, or cooldown start.
  if (state.mode === 'none') {
    if (state.cooldown > 0) {
      state.cooldown = Math.max(0, state.cooldown - dt)
    }

    // Copycat: when one enters groom or stretch alone, the other may join in sync.
    if (state.copycatCooldown <= 0) {
      for (let i = 0; i < 2; i++) {
        const other = i === 0 ? 1 : 0
        const enteredSyncable =
          (cats[i].state === 'groom' || cats[i].state === 'stretch') &&
          prevStates[i] !== cats[i].state
        if (enteredSyncable && COPYCAT_OTHER_ELIGIBLE.has(cats[other].state)) {
          if (rng() < profile.copycatChance) {
            startPairBehaviour(state, 'copycat', cats, bounds, rng, profile)
            return events
          }
          state.copycatCooldown = CONFIG.pair.copycatCooldownSec
        }
      }
    }

    // Drive-by bap: when two walking cats cross paths.
    if (
      state.driveByCooldown <= 0 &&
      profile.driveByChance > 0 &&
      cats[0].state === 'walk' &&
      cats[1].state === 'walk' &&
      cats[0].vx * cats[1].vx < 0 &&
      Math.abs(cats[0].x - cats[1].x) <= CONFIG.pair.contactDistancePt
    ) {
      state.driveByCooldown = CONFIG.pair.driveByCooldownSec
      if (rng() < profile.driveByChance) {
        startPairBehaviour(state, 'driveByBap', cats, bounds, rng, profile)
        events.impactTriggered = true
        return events
      }
    }

    // Autonomous pair start when cooldown reaches 0 and both are eligible.
    if (
      state.cooldown <= 0 &&
      SOLO_ELIGIBLE.has(cats[0].state) &&
      SOLO_ELIGIBLE.has(cats[1].state)
    ) {
      const chosen = chooseAutonomousPairBehaviour(cats, profile, rng)
      startPairBehaviour(state, chosen, cats, bounds, rng, profile)
    }
    return events
  }

  // Active pair behaviour
  state.stepElapsed += dt

  switch (state.mode) {
    case 'mirror':
    case 'copycat': {
      if (state.step === 'approach') {
        const halfGap = getSpacingPt(bounds) / 2
        const [tLeft, tRight] = getSafePairTargets(cats, halfGap, bounds)
        const leftIdx = cats[0].x <= cats[1].x ? 0 : 1
        const rightIdx = leftIdx === 0 ? 1 : 0
        const r0 = walkToward(cats[leftIdx], tLeft, CONFIG.physics.walkSpeedPt)
        const r1 = walkToward(cats[rightIdx], tRight, CONFIG.physics.walkSpeedPt)
        stepPhysics(cats[0], dt, bounds)
        stepPhysics(cats[1], dt, bounds)
        if ((r0 && r1) || state.stepElapsed >= state.stepDuration) {
          state.step = 'face'
          state.stepElapsed = 0
          state.stepDuration = 0.2
        }
      } else if (state.step === 'face') {
        if (state.mirrorSideBySide) {
          const facing = cats[0].facing
          cats[0].facing = facing
          cats[1].facing = facing
        } else {
          cats[0].facing = cats[1].x >= cats[0].x ? 'right' : 'left'
          cats[1].facing = cats[0].x >= cats[1].x ? 'right' : 'left'
        }
        state.step = 'act'
        state.stepElapsed = 0
        state.stepDuration = randomRange(CONFIG.pair.mirrorMinSec, CONFIG.pair.mirrorMaxSec, rng)
        state.sharedPhase = 0
        for (const cat of cats) {
          cat.vx = 0
          cat.animName = state.mirrorAnim
          cat.sharedPhase = 0
        }
      } else if (state.step === 'act') {
        const cycle = Math.max(0.2, state.sharedCycleSec)
        state.sharedPhase = (state.stepElapsed % cycle) / cycle
        for (const cat of cats) {
          cat.animName = state.mirrorAnim
          cat.sharedPhase = state.sharedPhase
        }
        if (state.stepElapsed >= state.stepDuration) {
          abortPair(state, cats, bounds, profile, rng)
        }
      }
      break
    }

    case 'cuddle': {
      if (state.step === 'approach') {
        const halfContact = CONFIG.pair.contactDistancePt * 0.4
        const [tLeft, tRight] = getSafePairTargets(cats, halfContact, bounds)
        const leftIdx = cats[0].x <= cats[1].x ? 0 : 1
        const rightIdx = leftIdx === 0 ? 1 : 0
        const r0 = walkToward(cats[leftIdx], tLeft, CONFIG.physics.walkSpeedPt * profile.walkSpeedScale)
        const r1 = walkToward(cats[rightIdx], tRight, CONFIG.physics.walkSpeedPt * profile.walkSpeedScale)
        stepPhysics(cats[0], dt, bounds)
        stepPhysics(cats[1], dt, bounds)
        if ((r0 && r1) || state.stepElapsed >= state.stepDuration) {
          state.step = 'act'
          state.stepElapsed = 0
          state.stepDuration =
            randomRange(CONFIG.pair.cuddleMinSec, CONFIG.pair.cuddleMaxSec, rng) *
            profile.restDurationScale
          state.pairCenterX = (cats[0].x + cats[1].x) / 2
          state.pairArt = state.pairAsleep ? 'cuddle' : 'snuggle'
          for (const cat of cats) {
            cat.vx = 0
            cat.animName = state.pairAsleep ? 'sleep' : 'loaf'
          }
        }
      } else if (state.step === 'act') {
        if (state.pairAsleep) {
          state.sharedZTimer += dt
          if (state.sharedZTimer >= CONFIG.particles.sleepZIntervalSec) {
            state.sharedZTimer = 0
            events.spawnSharedZ = true
          }
        }
        if (state.stepElapsed >= state.stepDuration) {
          abortPair(state, cats, bounds, profile, rng)
        }
      }
      break
    }

    case 'slapFight': {
      if (state.step === 'approach') {
        const halfContact = CONFIG.pair.contactDistancePt * 0.5
        const [tLeft, tRight] = getSafePairTargets(cats, halfContact, bounds)
        const leftIdx = cats[0].x <= cats[1].x ? 0 : 1
        const rightIdx = leftIdx === 0 ? 1 : 0
        const r0 = walkToward(cats[leftIdx], tLeft, CONFIG.physics.runSpeedPt * 0.65)
        const r1 = walkToward(cats[rightIdx], tRight, CONFIG.physics.runSpeedPt * 0.65)
        stepPhysics(cats[0], dt, bounds)
        stepPhysics(cats[1], dt, bounds)
        if ((r0 && r1) || state.stepElapsed >= state.stepDuration) {
          state.step = 'act'
          state.stepElapsed = 0
          state.hitElapsed = 0
          state.hitContactTriggered = false
          cats[0].facing = cats[1].x >= cats[0].x ? 'right' : 'left'
          cats[1].facing = cats[0].x >= cats[1].x ? 'right' : 'left'
        }
      } else if (state.step === 'act') {
        const attacker = cats[state.attackerIndex]
        const defender = cats[state.attackerIndex === 0 ? 1 : 0]
        attacker.facing = defender.x >= attacker.x ? 'right' : 'left'
        defender.facing = attacker.x >= defender.x ? 'right' : 'left'
        state.frontCatName = attacker.name

        // Keep attacker within swat reach if defender recoiled on previous hits.
        const dist = Math.abs(defender.x - attacker.x)
        if (dist > CONFIG.pair.contactDistancePt + 8 && !state.hitContactTriggered) {
          const stepDir = defender.x >= attacker.x ? 1 : -1
          attacker.x += stepDir * Math.min(dist - CONFIG.pair.contactDistancePt, 140 * dt)
          clampCatToBounds(attacker, bounds)
        }

        state.hitElapsed += dt
        const dur = CONFIG.pair.slapHitDurationSec
        const phase = Math.min(0.999, state.hitElapsed / dur)
        attacker.animName = 'swat'
        attacker.sharedPhase = phase

        if (!state.hitContactTriggered && phase >= CONFIG.pair.slapContactPhase) {
          state.hitContactTriggered = true
          events.impactTriggered = true
          const impactX = (attacker.x + defender.x) / 2
          const impactY = bounds.floorY - bounds.catHalfWidth * 0.75
          state.impactMark = {
            x: impactX,
            y: impactY,
            timer: CONFIG.pair.impactMarkDurationSec
          }
          events.swipeAt = {
            x: impactX,
            y: impactY,
            dir: defender.x >= attacker.x ? 1 : -1
          }
          defender.animName = 'flinch'
          defender.sharedPhase = null
          defender.animTime = 0
          const recoilDir = defender.x >= attacker.x ? 1 : -1
          defender.x += recoilDir * CONFIG.pair.flinchRecoilPt
          clampCatToBounds(defender, bounds)
        } else if (!state.hitContactTriggered) {
          defender.animName = 'idle'
        }

        if (state.hitElapsed >= dur) {
          state.hitsRemaining -= 1
          attacker.sharedPhase = null
          if (state.hitsRemaining <= 0) {
            const ending = pickWeighted(CONFIG.pair.slapEndWeights, rng)
            if (ending === 'chase' && profile.activePairWeightMult >= 0.15) {
              startPairBehaviour(state, 'chase', cats, bounds, rng, profile)
            } else if (ending === 'cuddle') {
              startPairBehaviour(state, 'cuddle', cats, bounds, rng, profile)
            } else {
              state.step = 'part'
              state.stepElapsed = 0
              state.stepDuration = 1.0
              const leftIdx = cats[0].x <= cats[1].x ? 0 : 1
              const rightIdx = leftIdx === 0 ? 1 : 0
              cats[leftIdx].facing = 'left'
              cats[leftIdx].vx = -CONFIG.physics.walkSpeedPt
              cats[leftIdx].targetVx = cats[leftIdx].vx
              cats[leftIdx].animName = 'walk'
              cats[rightIdx].facing = 'right'
              cats[rightIdx].vx = CONFIG.physics.walkSpeedPt
              cats[rightIdx].targetVx = cats[rightIdx].vx
              cats[rightIdx].animName = 'walk'
            }
          } else {
            // Alternate attacker, with 20% chance of a double hit
            if (rng() >= 0.2) {
              state.attackerIndex = state.attackerIndex === 0 ? 1 : 0
            }
            state.hitElapsed = 0
            state.hitContactTriggered = false
          }
        }
      } else if (state.step === 'part') {
        stepPhysics(cats[0], dt, bounds)
        stepPhysics(cats[1], dt, bounds)
        if (state.stepElapsed >= state.stepDuration) {
          abortPair(state, cats, bounds, profile, rng)
        }
      }
      break
    }

    case 'chase': {
      const runner = cats[state.leaderIndex]
      const chaser = cats[state.leaderIndex === 0 ? 1 : 0]
      runner.targetVx = (runner.facing === 'right' ? 1 : -1) * CONFIG.physics.runSpeedPt
      stepPhysics(runner, dt, bounds)
      const { minX, maxX } = getHorizontalLimits(bounds)
      const rawTarget = runner.x - (runner.facing === 'right' ? 1 : -1) * getSpacingPt(bounds)
      const targetX = Math.max(minX, Math.min(maxX, rawTarget))
      const dx = targetX - chaser.x
      chaser.facing = dx >= 0 ? 'right' : 'left'
      chaser.targetVx = Math.sign(dx || 1) * CONFIG.physics.runSpeedPt * 0.95
      chaser.animName = 'run'
      stepPhysics(chaser, dt, bounds)
      if (state.stepElapsed >= state.stepDuration) {
        abortPair(state, cats, bounds, profile, rng)
      }
      break
    }

    case 'pounce': {
      const pouncer = cats[state.leaderIndex]
      const target = cats[state.leaderIndex === 0 ? 1 : 0]
      if (state.step === 'approach') {
        const desiredX = target.x + (pouncer.x <= target.x ? -140 : 140)
        const arrived = walkToward(pouncer, desiredX, CONFIG.physics.walkSpeedPt)
        stepPhysics(pouncer, dt, bounds)
        if (arrived || state.stepElapsed >= state.stepDuration) {
          state.step = 'act'
          state.stepElapsed = 0
          state.stepDuration = CONFIG.pair.pounceDurationSec
          pouncer.facing = target.x >= pouncer.x ? 'right' : 'left'
          const dir = pouncer.facing === 'right' ? 1 : -1
          const launchVy = -CONFIG.physics.jumpVelocityPt * 0.75
          const flightTimeSec = (2 * Math.abs(launchVy)) / CONFIG.physics.gravityPt
          const landTargetX = target.x - dir * (CONFIG.pair.contactDistancePt * 0.85)
          const rawVx = (landTargetX - pouncer.x) / Math.max(0.1, flightTimeSec)
          const maxPounceVx = CONFIG.physics.runSpeedPt
          pouncer.vx = Math.max(-maxPounceVx, Math.min(maxPounceVx, rawVx))
          pouncer.targetVx = pouncer.vx
          pouncer.vy = launchVy
          pouncer.scaleY = CONFIG.visual.takeoffSquashY
          pouncer.scaleX = CONFIG.visual.takeoffStretchX
          pouncer.animName = 'jump'
          target.facing = pouncer.x >= target.x ? 'right' : 'left'
        }
      } else if (state.step === 'act') {
        const res = stepPhysics(pouncer, dt, bounds)
        if (res.landed && !state.pounceTriggered) {
          state.pounceTriggered = true
          pouncer.vx = 0
          pouncer.targetVx = 0
          pouncer.animName = 'idle'
          target.animName = 'startled'
          events.pounceLandedAt = { x: pouncer.x, y: pouncer.y }
          const recoilDir = target.x >= pouncer.x ? 1 : -1
          target.x += recoilDir * CONFIG.pair.flinchRecoilPt
          clampCatToBounds(target, bounds)
        }
        if (state.stepElapsed >= state.stepDuration) {
          abortPair(state, cats, bounds, profile, rng)
        }
      }
      break
    }

    case 'greet': {
      if (state.step === 'approach') {
        const halfGreet = Math.max(CONFIG.pair.contactDistancePt, getSpacingPt(bounds) * 0.92) * 0.5
        const [tLeft, tRight] = getSafePairTargets(cats, halfGreet, bounds)
        const leftIdx = cats[0].x <= cats[1].x ? 0 : 1
        const rightIdx = leftIdx === 0 ? 1 : 0
        const r0 = walkToward(cats[leftIdx], tLeft, CONFIG.physics.walkSpeedPt)
        const r1 = walkToward(cats[rightIdx], tRight, CONFIG.physics.walkSpeedPt)
        stepPhysics(cats[0], dt, bounds)
        stepPhysics(cats[1], dt, bounds)
        if ((r0 && r1) || state.stepElapsed >= state.stepDuration) {
          state.step = 'act'
          state.stepElapsed = 0
          state.stepDuration = CONFIG.pair.greetDurationSec
          cats[0].facing = cats[1].x >= cats[0].x ? 'right' : 'left'
          cats[1].facing = cats[0].x >= cats[1].x ? 'right' : 'left'
          cats[0].vx = 0
          cats[1].vx = 0
          cats[0].animName = 'greet'
          cats[1].animName = 'greet'
          events.spawnHeartsAt = {
            x: (cats[0].x + cats[1].x) / 2,
            y: bounds.floorY - bounds.catHalfWidth * 0.8
          }
        }
      } else if (state.step === 'act') {
        if (state.stepElapsed >= state.stepDuration) {
          abortPair(state, cats, bounds, profile, rng)
        }
      }
      break
    }

    case 'follow': {
      const leader = cats[state.leaderIndex]
      const follower = cats[state.leaderIndex === 0 ? 1 : 0]
      leader.targetVx =
        (leader.facing === 'right' ? 1 : -1) * CONFIG.physics.walkSpeedPt * profile.walkSpeedScale
      stepPhysics(leader, dt, bounds)
      const { minX, maxX } = getHorizontalLimits(bounds)
      const leaderDir = leader.facing === 'right' ? 1 : -1
      const spacing = getSpacingPt(bounds)
      const rawTarget = leader.x - leaderDir * spacing
      const targetX = Math.max(minX, Math.min(maxX, rawTarget))
      const dx = targetX - follower.x
      const dist = Math.abs(dx)

      if (dist <= 12) {
        // In formation behind leader: match facing and speed smoothly.
        follower.facing = leader.facing
        follower.targetVx = leader.vx
        follower.animName = 'walk'
      } else if (dx * leaderDir < 0 && dist < spacing * 0.75) {
        // Slightly too close to leader: keep facing the same way and slow down.
        follower.facing = leader.facing
        follower.targetVx =
          leaderDir * CONFIG.physics.walkSpeedPt * profile.walkSpeedScale * 0.55
        follower.animName = 'walk'
      } else {
        walkToward(follower, targetX, CONFIG.physics.walkSpeedPt * profile.walkSpeedScale * 1.15)
      }

      stepPhysics(follower, dt, bounds)
      if (state.stepElapsed >= state.stepDuration) {
        abortPair(state, cats, bounds, profile, rng)
      }
      break
    }
  }

  return events
}
