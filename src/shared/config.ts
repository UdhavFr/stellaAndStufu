import type { CatPersonality, Liveliness } from './types'

/**
 * All tunable numbers live here.
 */
export const CONFIG = {
  /** Cursor polling rate from main to renderer (Hz). */
  cursorPollHz: 30,

  /** Fixed simulation step rate in the renderer (Hz). */
  stepHz: 60,

  /** Maximum frame delta clamped on resume/wake (seconds). */
  maxFrameDtSec: 0.1,

  /** Reduced redraw rate when all cats are sleeping (Hz). */
  sleepRenderHz: 10,

  /** Canvas side lengths in points for each size setting. */
  canvasSizePt: {
    small: 150,
    medium: 190,
    large: 240
  },

  /** M1 test square size in logical points (used before cat sprites exist). */
  testSquareSizePt: 100,

  /** Alpha threshold (0..255) above which a pixel counts as solid for hit-testing. */
  hitTestAlphaThreshold: 10,

  /** Personality values (0..1, default 0.5). */
  personality: {
    stella: { energy: 0.5, affection: 0.5, hitsFirst: 0.5 } satisfies CatPersonality,
    stufu: { energy: 0.5, affection: 0.5, hitsFirst: 0.5 } satisfies CatPersonality
  },

  /** Solo movement & physics (points per second, points per second^2). */
  physics: {
    walkSpeedPt: 60,
    runSpeedPt: 260,
    gravityPt: 1800,
    jumpVelocityPt: 650,
    edgeMarginPt: 12,
    jumpHorizontalSpeedPt: 140,
    groundAccelPt: 700,
    groundDecelPt: 900,
    airDrag: 0.6,
    dragTiltFactor: 0.00045,
    dragMaxTiltRad: 0.26,
    throwVelocityScale: 0.55,
    maxThrowSpeedPt: 750
  },

  /** Procedural visual polish (squash/stretch, breathing, run cadence). */
  visual: {
    squashStiffness: 260,
    squashDamping: 18,
    takeoffSquashY: 0.88,
    takeoffStretchX: 1.12,
    landSquashY: 0.84,
    landStretchX: 1.16,
    airStretchFactor: 0.00012,
    maxAirStretch: 0.08,
    breathHz: 0.35,
    sleepBreathAmpY: 0.012,
    loafBreathAmpY: 0.007,
    airborneMinOpacity: 0.84,
    airborneOpacityHeightPt: 180,
    runWalkFpsMultiplier: 1.85
  },

  /** Soft radial-gradient contact shadow settings. */
  shadow: {
    offsetY: 2,
    umbraOpacity: 0.24,
    penumbraOpacity: 0.16,
    maxAirHeightPt: 280,
    minAirFactor: 0.2,
    poseWidthScale: {
      sleep: 1.25,
      loaf: 1.15,
      stretch: 1.3,
      cuddle: 1.45,
      idle: 0.9,
      look: 0.9,
      groom: 0.92,
      walk: 1.0,
      run: 1.05,
      jump: 0.95
    } as Record<string, number>
  },

  /** Solo state machine durations (seconds) and interaction thresholds. */
  solo: {
    idleMinSec: 3,
    idleMaxSec: 8,
    walkMinSec: 3,
    walkMaxSec: 10,
    runMinSec: 1,
    runMaxSec: 3,
    groomMinSec: 3,
    groomMaxSec: 6,
    loafMinSec: 10,
    loafMaxSec: 30,
    sleepMinSec: 30,
    sleepMaxSec: 120,
    stretchSec: 2,
    pettedSec: 1.5,
    watchRadiusPt: 300,
    watchCooldownSec: 8,
    watchMoveThresholdPt: 2,
    watchIdleTimeoutSec: 1.5
  },

  /** Solo transition weights from ARCHITECTURE.md. */
  soloWeights: {
    idle: [
      { state: 'walk', weight: 35 },
      { state: 'groom', weight: 20 },
      { state: 'loaf', weight: 15 },
      { state: 'stretch', weight: 10 },
      { state: 'run', weight: 10 },
      { state: 'jump', weight: 10 }
    ],
    walk: [
      { state: 'idle', weight: 70 },
      { state: 'run', weight: 15 },
      { state: 'jump', weight: 15 }
    ],
    run: [
      { state: 'walk', weight: 50 },
      { state: 'jump', weight: 30 },
      { state: 'idle', weight: 20 }
    ],
    jump: [
      { state: 'idle', weight: 60 },
      { state: 'walk', weight: 40 }
    ],
    groom: [
      { state: 'idle', weight: 60 },
      { state: 'loaf', weight: 40 }
    ],
    loaf: [
      { state: 'sleep', weight: 50 },
      { state: 'idle', weight: 50 }
    ]
  },

  /** Pair director tunables from ARCHITECTURE.md. */
  pair: {
    cooldownMinSec: 10,
    cooldownMaxSec: 30,
    livelinessCooldownMultiplier: {
      calm: 2.0,
      normal: 1.35,
      lively: 1.0
    } satisfies Record<Liveliness, number>,
    weights: {
      mirror: 28,
      cuddle: 27,
      slapFight: 25,
      chase: 8,
      pounce: 5,
      greet: 4,
      follow: 3
    },
    mirrorActions: [
      { state: 'groom', weight: 60 },
      { state: 'stretch', weight: 15 },
      { state: 'loaf', weight: 15 },
      { state: 'idle', weight: 10 }
    ],
    mirrorMinSec: 4,
    mirrorMaxSec: 8,
    mirrorCycleSec: 1.5,
    copycatChance: 0.6,
    copycatCooldownSec: 20,
    copycatDurationSec: 4.5,
    cuddleMinSec: 20,
    cuddleMaxSec: 90,
    cuddleAsleepChance: 0.5,
    slapFightMinHits: 2,
    slapFightMaxHits: 6,
    slapHitDurationSec: 0.65,
    slapContactPhase: 0.5,
    flinchDurationSec: 0.35,
    flinchRecoilPt: 6,
    contactDistancePt: 88,
    slapEndWeights: [
      { state: 'backOff', weight: 40 },
      { state: 'chase', weight: 20 },
      { state: 'cuddle', weight: 40 }
    ],
    driveByChance: 0.25,
    driveByCooldownSec: 8,
    chaseMinSec: 3,
    chaseMaxSec: 6,
    pounceDurationSec: 1.6,
    greetDurationSec: 2.2,
    followMinSec: 4,
    followMaxSec: 8,
    /** Preferred centre-to-centre spacing as a fraction of canvas width. */
    spacingCanvasFraction: 0.6,
    /** Timeout for approach/face/part steps so no pair behaviour hangs. */
    stepTimeoutSec: 8,
    impactMarkDurationSec: 0.28
  },

  /** Particle lifetimes and spawn rates. */
  particles: {
    sleepZIntervalSec: 1.1,
    sleepZLifeSec: 2.0,
    heartBurstCount: 5,
    heartLifeSec: 1.3,
    sparkleIntervalSec: 0.7,
    sparkleLifeSec: 0.8,
    dustLifeSec: 0.35,
    swipeLifeSec: 0.22
  },

  /** Behaviour presets mapping to (spontaneity, subtlety, liveliness). */
  presets: {
    focus: { spontaneity: 0.15, subtlety: 0.8, liveliness: 'calm' as Liveliness },
    chill: { spontaneity: 0.5, subtlety: 0.3, liveliness: 'normal' as Liveliness },
    playful: { spontaneity: 0.95, subtlety: 0.0, liveliness: 'lively' as Liveliness }
  },

  /** Continuous spontaneity curve tunables (0 = calm/still, 1 = spontaneous/lively). */
  spontaneity: {
    idleDurationMinScale: 2.4,
    idleDurationMaxScale: 1.0,
    restDurationMinScale: 2.0,
    restDurationMaxScale: 0.9,
    activeDurationMinScale: 0.6,
    activeDurationMaxScale: 1.0,
    walkSpeedMinScale: 0.68,
    walkSpeedMaxScale: 1.0,
    runSpeedMinScale: 0.7,
    runSpeedMaxScale: 1.0,
    highEnergyMinSpontaneity: 0.25,
    highEnergyFullSpontaneity: 0.85,
    walkWeightMinMult: 0.35,
    walkWeightMaxMult: 1.0,
    stretchWeightMinMult: 0.5,
    stretchWeightMaxMult: 1.0,
    groomWeightMinMult: 0.9,
    groomWeightMaxMult: 1.1,
    restWeightMinMult: 2.4,
    restWeightMaxMult: 0.9,
    directSleepMaxWeight: 18,
    directSleepMaxSpontaneity: 0.35,
    watchMinSpontaneity: 0.25,
    watchRadiusMinScale: 0.45,
    watchCooldownMaxScale: 2.5,
    pairCooldownMaxScale: 4.0,
    pairCooldownMinScale: 0.9,
    calmPairWeightMaxMult: 1.2,
    calmPairWeightMinMult: 1.0,
    followWeightMinMult: 0.25,
    copycatMinFactor: 0.2,
    driveByMinSpontaneity: 0.25,
    driveByFullSpontaneity: 0.9,
    abortActivePairThreshold: 0.22
  },

  /** Visual & interaction subtlety tunables (0 = vivid, 1 = minimal distraction). */
  subtlety: {
    minOpacity: 0.42,
    hoverOpacityBoost: 0.38,
    minParticleAlpha: 0.25,
    ambientParticleMaxSubtlety: 0.65,
    flashEffectsMaxSubtlety: 0.45,
    motionDampMin: 0.35,
    clickThroughThreshold: 0.6,
    edgeBiasStart: 0.4,
    edgeBiasMax: 0.72
  },

  /** Global keyboard shortcut to toggle Focus (Coding) mode. */
  focusShortcut: 'CommandOrControl+Shift+S'
} as const
