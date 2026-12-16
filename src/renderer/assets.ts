import type { AnimationDef, CatManifest } from '../shared/types'

export interface ResolvedAnimation {
  sourceName: string
  def: AnimationDef
  /** True when `swat` fell back to `idle` and needs a forward lunge in code. */
  lungeFallback: boolean
}

export interface LoadedFrame {
  image: HTMLImageElement
  width: number
  height: number
  alphaMask: Uint8Array
}

export interface LoadedCatAssets {
  manifest: CatManifest
  frames: Map<string, LoadedFrame>
  resolved: Map<string, ResolvedAnimation>
  missing: boolean
}

const FALLBACK_CHAINS: Record<string, string[]> = {
  run: ['walk', 'idle'],
  jump: ['run', 'walk', 'idle'],
  look: ['idle'],
  greet: ['idle'],
  held: ['idle'],
  startled: ['idle'],
  stretch: ['idle'],
  flinch: ['startled', 'idle'],
  swat: ['idle'],
  groom: ['idle'],
  loaf: ['sleep', 'idle'],
  walk: ['idle']
}

function hasFrames(def: AnimationDef | undefined): def is AnimationDef {
  return Boolean(def && Array.isArray(def.frames) && def.frames.length > 0)
}

/**
 * Resolves an animation name against a manifest using the ARCHITECTURE.md fallback rules.
 * Returns null only if the manifest has no usable frames at all.
 */
export function resolveAnimation(
  manifest: CatManifest,
  requested: string
): ResolvedAnimation | null {
  const anims = manifest.animations ?? {}

  if (hasFrames(anims[requested])) {
    return {
      sourceName: requested,
      def: anims[requested],
      lungeFallback: false
    }
  }

  const chain = FALLBACK_CHAINS[requested] ?? ['idle']
  for (const candidate of chain) {
    if (hasFrames(anims[candidate])) {
      return {
        sourceName: candidate,
        def: anims[candidate],
        lungeFallback: requested === 'swat' && candidate === 'idle'
      }
    }
  }

  // Without `idle`, use the first frame found in any animation.
  for (const [name, def] of Object.entries(anims)) {
    if (hasFrames(def)) {
      return {
        sourceName: name,
        def: {
          frames: [def.frames[0]],
          fps: def.fps || 1,
          loop: def.loop
        },
        lungeFallback: requested === 'swat'
      }
    }
  }

  return null
}

/**
 * Resolves a pair animation (`snuggle` or `cuddle`), falling back `snuggle -> cuddle`.
 * Returns null if neither exists (caller should draw two sleep/loaf frames).
 */
export function resolvePairAnimation(
  manifest: CatManifest | null,
  requested: 'snuggle' | 'cuddle'
): ResolvedAnimation | null {
  if (!manifest) return null
  const anims = manifest.animations ?? {}
  if (hasFrames(anims[requested])) {
    return {
      sourceName: requested,
      def: anims[requested],
      lungeFallback: false
    }
  }
  if (requested === 'snuggle' && hasFrames(anims.cuddle)) {
    return {
      sourceName: 'cuddle',
      def: anims.cuddle,
      lungeFallback: false
    }
  }
  return null
}

export function createEmptyManifest(name: string): CatManifest {
  return {
    name,
    canvas: [512, 512],
    anchor: [256, 480],
    facing: 'right',
    animations: {}
  }
}

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    const objectUrl = URL.createObjectURL(blob)
    return await new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        URL.revokeObjectURL(objectUrl)
        resolve(img)
      }
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        resolve(null)
      }
      img.src = objectUrl
    })
  } catch {
    return null
  }
}

function extractAlphaMask(img: HTMLImageElement): Uint8Array {
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  const offscreen = document.createElement('canvas')
  offscreen.width = w
  offscreen.height = h
  const ctx = offscreen.getContext('2d')
  if (!ctx) return new Uint8Array(w * h)
  ctx.drawImage(img, 0, 0)
  const data = ctx.getImageData(0, 0, w, h).data
  const mask = new Uint8Array(w * h)
  for (let i = 0; i < mask.length; i++) {
    mask[i] = data[i * 4 + 3]
  }
  return mask
}

const KNOWN_ANIMATIONS = [
  'idle',
  'walk',
  'run',
  'jump',
  'groom',
  'loaf',
  'sleep',
  'stretch',
  'look',
  'held',
  'startled',
  'flinch',
  'swat',
  'greet'
]

/**
 * Loads `pet-asset://assets/<name>/manifest.json` and all referenced frames,
 * caching per-frame alpha masks. Never throws on missing cat or missing frames.
 */
export async function loadCatAssets(name: string): Promise<LoadedCatAssets> {
  const baseUrl = `pet-asset://assets/${name}`
  let manifest: CatManifest | null = null

  try {
    const res = await fetch(`${baseUrl}/manifest.json`)
    if (res.ok) {
      manifest = (await res.json()) as CatManifest
    }
  } catch {
    manifest = null
  }

  if (!manifest) {
    return {
      manifest: createEmptyManifest(name),
      frames: new Map(),
      resolved: new Map(),
      missing: true
    }
  }

  const frames = new Map<string, LoadedFrame>()
  const uniqueFiles = new Set<string>()
  for (const def of Object.values(manifest.animations ?? {})) {
    for (const f of def.frames ?? []) {
      uniqueFiles.add(f)
    }
  }

  await Promise.all(
    Array.from(uniqueFiles).map(async (file) => {
      const img = await loadImage(`${baseUrl}/${file}`)
      if (!img) return
      frames.set(file, {
        image: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        alphaMask: extractAlphaMask(img)
      })
    })
  )

  // Filter out animations whose image files failed to load.
  const validAnims: Record<string, AnimationDef> = {}
  for (const [animName, def] of Object.entries(manifest.animations ?? {})) {
    const loadedFiles = (def.frames ?? []).filter((f) => frames.has(f))
    if (loadedFiles.length > 0) {
      validAnims[animName] = { ...def, frames: loadedFiles }
    }
  }
  const cleanManifest: CatManifest = { ...manifest, animations: validAnims }

  const resolved = new Map<string, ResolvedAnimation>()
  for (const animName of new Set([...KNOWN_ANIMATIONS, ...Object.keys(validAnims)])) {
    const r = resolveAnimation(cleanManifest, animName)
    if (r) {
      resolved.set(animName, r)
    }
  }

  return {
    manifest: cleanManifest,
    frames,
    resolved,
    missing: frames.size === 0
  }
}
