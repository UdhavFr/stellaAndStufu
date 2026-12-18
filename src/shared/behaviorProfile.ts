import { CONFIG } from './config'
import type { Liveliness } from './types'

export interface BehaviorProfile {
  spontaneity: number
  subtlety: number
  idleDurationScale: number
  restDurationScale: number
  activeDurationScale: number
  walkSpeedScale: number
  runSpeedScale: number
  walkWeightMult: number
  runWeightMult: number
  jumpWeightMult: number
  stretchWeightMult: number
  groomWeightMult: number
  restWeightMult: number
  directSleepWeightFromIdle: number
  watchRadiusPt: number
  watchCooldownSec: number
  pairCooldownScale: number
  calmPairWeightMult: number
  activePairWeightMult: number
  followPairWeightMult: number
  copycatChance: number
  driveByChance: number
  baseOpacity: number
  hoverOpacityBoost: number
  particleAlphaScale: number
  allowAmbientParticles: boolean
  allowFlashEffects: boolean
  motionDamp: number
  edgeBias: number
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(1, value))
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t)
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0
  const t = clamp01((x - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

export function livelinessToSpontaneity(liveliness: Liveliness): number {
  switch (liveliness) {
    case 'calm':
      return CONFIG.presets.focus.spontaneity
    case 'normal':
      return CONFIG.presets.chill.spontaneity
    case 'lively':
      return CONFIG.presets.playful.spontaneity
  }
}

export function spontaneityToLiveliness(spontaneity: number): Liveliness {
  const s = clamp01(spontaneity)
  if (s < 0.35) return 'calm'
  if (s < 0.72) return 'normal'
  return 'lively'
}

export function resolveSpontaneityValue(value: Liveliness | number): number {
  return typeof value === 'number' ? clamp01(value) : livelinessToSpontaneity(value)
}

/**
 * Computes continuous behavioural and visual multipliers from (spontaneity, subtlety).
 * Pure function with no DOM or Electron dependencies.
 */
export function resolveBehaviorProfile(
  spontaneityInput: number | Liveliness = 1,
  subtletyInput = 0
): BehaviorProfile {
  const s = resolveSpontaneityValue(spontaneityInput)
  const sub = clamp01(subtletyInput)
  const sp = CONFIG.spontaneity
  const su = CONFIG.subtlety

  const highEnergy = smoothstep(sp.highEnergyMinSpontaneity, sp.highEnergyFullSpontaneity, s)
  const watchEnabled = s >= sp.watchMinSpontaneity
  const watchT = watchEnabled
    ? (s - sp.watchMinSpontaneity) / Math.max(0.01, 1 - sp.watchMinSpontaneity)
    : 0

  return {
    spontaneity: s,
    subtlety: sub,
    idleDurationScale: lerp(sp.idleDurationMinScale, sp.idleDurationMaxScale, s),
    restDurationScale: lerp(sp.restDurationMinScale, sp.restDurationMaxScale, s),
    activeDurationScale: lerp(sp.activeDurationMinScale, sp.activeDurationMaxScale, s),
    walkSpeedScale: lerp(sp.walkSpeedMinScale, sp.walkSpeedMaxScale, s),
    runSpeedScale: lerp(sp.runSpeedMinScale, sp.runSpeedMaxScale, s),
    walkWeightMult: lerp(sp.walkWeightMinMult, sp.walkWeightMaxMult, s),
    runWeightMult: highEnergy,
    jumpWeightMult: highEnergy,
    stretchWeightMult: lerp(sp.stretchWeightMinMult, sp.stretchWeightMaxMult, s),
    groomWeightMult: lerp(sp.groomWeightMinMult, sp.groomWeightMaxMult, s),
    restWeightMult: lerp(sp.restWeightMinMult, sp.restWeightMaxMult, s),
    directSleepWeightFromIdle:
      s < sp.directSleepMaxSpontaneity
        ? lerp(sp.directSleepMaxWeight, 0, s / sp.directSleepMaxSpontaneity)
        : 0,
    watchRadiusPt: watchEnabled
      ? CONFIG.solo.watchRadiusPt * lerp(sp.watchRadiusMinScale, 1.0, watchT)
      : 0,
    watchCooldownSec: CONFIG.solo.watchCooldownSec * lerp(sp.watchCooldownMaxScale, 1.0, s),
    pairCooldownScale: lerp(sp.pairCooldownMaxScale, sp.pairCooldownMinScale, s),
    calmPairWeightMult: lerp(sp.calmPairWeightMaxMult, sp.calmPairWeightMinMult, s),
    activePairWeightMult: highEnergy,
    followPairWeightMult: lerp(sp.followWeightMinMult, 1.0, s),
    copycatChance: CONFIG.pair.copycatChance * lerp(sp.copycatMinFactor, 1.0, s),
    driveByChance:
      CONFIG.pair.driveByChance * smoothstep(sp.driveByMinSpontaneity, sp.driveByFullSpontaneity, s),
    baseOpacity: lerp(1.0, su.minOpacity, sub),
    hoverOpacityBoost: su.hoverOpacityBoost * sub,
    particleAlphaScale: lerp(1.0, su.minParticleAlpha, sub),
    allowAmbientParticles: sub <= su.ambientParticleMaxSubtlety,
    allowFlashEffects: sub <= su.flashEffectsMaxSubtlety,
    motionDamp: lerp(1.0, su.motionDampMin, sub),
    edgeBias: smoothstep(su.edgeBiasStart, 1.0, sub) * su.edgeBiasMax
  }
}
