import type { AppSettings, BehaviorPreset } from '../shared/types'

const presetButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-preset]'))
const spontaneityEl = document.getElementById('spontaneity') as HTMLInputElement
const spontaneityVal = document.getElementById('spontaneity-val') as HTMLElement
const spontaneityHint = document.getElementById('spontaneity-hint') as HTMLElement
const subtletyEl = document.getElementById('subtlety') as HTMLInputElement
const subtletyVal = document.getElementById('subtlety-val') as HTMLElement
const subtletyHint = document.getElementById('subtlety-hint') as HTMLElement
const clickThroughEl = document.getElementById('focus-click-through') as HTMLInputElement
const shortcutEl = document.getElementById('shortcut-label') as HTMLElement

if (navigator.platform.toLowerCase().includes('mac')) {
  shortcutEl.textContent = 'Cmd + Shift + S'
} else {
  shortcutEl.textContent = 'Ctrl + Shift + S'
}

function describeSpontaneity(pct: number): string {
  if (pct < 25) return 'Mostly napping & loafing; no runs, jumps, fights, or cursor distractions.'
  if (pct < 60) return 'Gentle walks, cuddles, and mirror grooming with long quiet breaks.'
  return 'Full energy: zoomies, jumps, slap fights, pounces, and cursor watching.'
}

function describeSubtlety(pct: number): string {
  if (pct < 25) return 'Full opacity, crisp particles, and lively bounce.'
  if (pct < 65) return 'Softer opacity and muted particles; flash effects hidden.'
  return 'Translucent & calm, ambient particles off, prefers screen edges.'
}

function render(s: AppSettings): void {
  const spPct = Math.round(s.spontaneity * 100)
  const subPct = Math.round(s.subtlety * 100)

  spontaneityEl.value = String(spPct)
  spontaneityVal.textContent = `${spPct}%`
  spontaneityHint.textContent = describeSpontaneity(spPct)

  subtletyEl.value = String(subPct)
  subtletyVal.textContent = `${subPct}%`
  subtletyHint.textContent = describeSubtlety(subPct)

  clickThroughEl.checked = s.focusClickThrough

  for (const btn of presetButtons) {
    btn.classList.toggle('active', btn.dataset.preset === s.preset)
  }
}

for (const btn of presetButtons) {
  btn.addEventListener('click', () => {
    const preset = btn.dataset.preset as BehaviorPreset | undefined
    if (preset && preset !== 'custom') {
      window.petBridge.updateSettings({ preset })
    }
  })
}

spontaneityEl.addEventListener('input', () => {
  const value = Number(spontaneityEl.value) / 100
  window.petBridge.updateSettings({ spontaneity: value })
})

subtletyEl.addEventListener('input', () => {
  const value = Number(subtletyEl.value) / 100
  window.petBridge.updateSettings({ subtlety: value })
})

clickThroughEl.addEventListener('change', () => {
  window.petBridge.updateSettings({ focusClickThrough: clickThroughEl.checked })
})

window.petBridge.onSettings(render)
void window.petBridge.getSettings().then(render)
