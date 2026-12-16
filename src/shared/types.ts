export type CatSize = 'small' | 'medium' | 'large'
export type Liveliness = 'calm' | 'normal' | 'lively'

export type CatStateName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'groom'
  | 'loaf'
  | 'sleep'
  | 'stretch'
  | 'petted'
  | 'watch'
  | 'held'
  | 'fall'
  | 'flinch'
  | 'swat'
  | 'greet'

export type PairBehaviourName =
  | 'mirror'
  | 'copycat'
  | 'cuddle'
  | 'slapFight'
  | 'driveByBap'
  | 'chase'
  | 'pounce'
  | 'greet'
  | 'follow'

export interface CatPersonality {
  energy: number
  affection: number
  hitsFirst: number
}

export interface AppSettings {
  showStella: boolean
  showStufu: boolean
  size: CatSize
  liveliness: Liveliness
  paused: boolean
  debugOverlay: boolean
  startAtLogin: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  showStella: true,
  showStufu: true,
  size: 'medium',
  liveliness: 'lively',
  paused: false,
  debugOverlay: false,
  startAtLogin: false
}

export interface CursorPoint {
  x: number
  y: number
}

export interface AnimationDef {
  frames: string[]
  fps: number
  loop: boolean
}

export interface CatManifest {
  name: string
  canvas: [number, number]
  anchor: [number, number]
  facing: 'left' | 'right'
  animations: Record<string, AnimationDef>
}

export interface BehaviourCommand {
  target: 'stella' | 'stufu' | 'pair'
  behaviour: string
}

export const IPC_CHANNELS = {
  cursor: 'cursor',
  settings: 'settings',
  command: 'command',
  setInteractive: 'set-interactive'
} as const

export interface PetBridge {
  onCursor: (cb: (point: CursorPoint) => void) => () => void
  onSettings: (cb: (settings: AppSettings) => void) => () => void
  onCommand: (cb: (command: BehaviourCommand) => void) => () => void
  setInteractive: (interactive: boolean) => void
}
