const KEY = 'stdp.effects'
export const EFFECTS_EVENT = 'stdp:effects'

/** Effects are on by default, except for people whose system asks for reduced motion. A saved choice wins. */
export function effectsEnabled(): boolean {
  try {
    const saved = window.localStorage.getItem(KEY)
    if (saved === 'on') return true
    if (saved === 'off') return false
  } catch {
    // storage unavailable: fall through to the system setting
  }
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function applyEffects(on = effectsEnabled()) {
  document.documentElement.dataset.effects = on ? 'on' : 'off'
}

export function setEffects(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    // choice only lasts for this visit
  }
  applyEffects(on)
  window.dispatchEvent(new Event(EFFECTS_EVENT))
}
