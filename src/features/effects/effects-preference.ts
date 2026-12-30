/** Motion effects follow the device: they are off for people whose system asks for reduced motion. */
export function effectsEnabled(): boolean {
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function applyEffects(on = effectsEnabled()) {
  document.documentElement.dataset.effects = on ? 'on' : 'off'
}
