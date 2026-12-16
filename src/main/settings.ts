import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname } from 'path'
import { DEFAULT_SETTINGS, type AppSettings, type CatSize, type Liveliness } from '../shared/types'

const VALID_SIZES = new Set<CatSize>(['small', 'medium', 'large'])
const VALID_LIVELINESS = new Set<Liveliness>(['calm', 'normal', 'lively'])

/**
 * Parses a JSON string into AppSettings, falling back field-by-field to DEFAULT_SETTINGS
 * if the JSON is damaged or contains invalid values.
 */
export function parseSettingsJson(raw: string): AppSettings {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object') {
      return { ...DEFAULT_SETTINGS }
    }
    return {
      showStella:
        typeof parsed.showStella === 'boolean' ? parsed.showStella : DEFAULT_SETTINGS.showStella,
      showStufu:
        typeof parsed.showStufu === 'boolean' ? parsed.showStufu : DEFAULT_SETTINGS.showStufu,
      size:
        typeof parsed.size === 'string' && VALID_SIZES.has(parsed.size as CatSize)
          ? (parsed.size as CatSize)
          : DEFAULT_SETTINGS.size,
      liveliness:
        typeof parsed.liveliness === 'string' &&
        VALID_LIVELINESS.has(parsed.liveliness as Liveliness)
          ? (parsed.liveliness as Liveliness)
          : DEFAULT_SETTINGS.liveliness,
      paused: typeof parsed.paused === 'boolean' ? parsed.paused : DEFAULT_SETTINGS.paused,
      debugOverlay:
        typeof parsed.debugOverlay === 'boolean'
          ? parsed.debugOverlay
          : DEFAULT_SETTINGS.debugOverlay,
      startAtLogin:
        typeof parsed.startAtLogin === 'boolean'
          ? parsed.startAtLogin
          : DEFAULT_SETTINGS.startAtLogin
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function loadSettings(filePath: string): AppSettings {
  try {
    if (!existsSync(filePath)) {
      return { ...DEFAULT_SETTINGS }
    }
    const raw = readFileSync(filePath, 'utf-8')
    return parseSettingsJson(raw)
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(filePath: string, settings: AppSettings): void {
  try {
    mkdirSync(dirname(filePath), { recursive: true })
    writeFileSync(filePath, JSON.stringify(settings, null, 2), 'utf-8')
  } catch {
    // Ignore disk write errors so the app never crashes on settings save.
  }
}
