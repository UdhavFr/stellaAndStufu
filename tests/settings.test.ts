import { describe, expect, it } from 'vitest'
import { parseSettingsJson } from '../src/main/settings'
import { DEFAULT_SETTINGS } from '../src/shared/types'

describe('settings persistence', () => {
  it('falls back to defaults on damaged JSON', () => {
    expect(parseSettingsJson('{not valid json')).toEqual(DEFAULT_SETTINGS)
    expect(parseSettingsJson('null')).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps valid fields and falls back invalid ones', () => {
    const res = parseSettingsJson(
      JSON.stringify({
        showStella: false,
        size: 'large',
        liveliness: 'invalid-value',
        debugOverlay: true
      })
    )
    expect(res.showStella).toBe(false)
    expect(res.size).toBe('large')
    expect(res.liveliness).toBe(DEFAULT_SETTINGS.liveliness)
    expect(res.debugOverlay).toBe(true)
    expect(res.showStufu).toBe(DEFAULT_SETTINGS.showStufu)
  })
})
