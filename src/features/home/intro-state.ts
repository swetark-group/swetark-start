import { effectsEnabled } from '@/features/effects/effects-preference'

/** Lasts until the page is reloaded, so moving around inside the app never replays the animation. */
let played = false

/**
 * The opening animation plays every time the main address is opened, for everyone, signed in or not. It is left out
 * for people who ask for reduced motion or have switched effects off, and for links that point at a section (for
 * example /#contact).
 */
export function shouldPlayIntro(): boolean {
  try {
    if (played || window.location.hash) return false
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && effectsEnabled()
  } catch {
    // no media queries: go straight to the page
    return false
  }
}

export function rememberIntro() {
  played = true
}
