import { effectsEnabled } from '@/features/effects/effects-preference'

const KEY = 'stdp.intro'

/**
 * The opening animation plays once per visit, on the home page only. It is left out for people who ask for reduced
 * motion or have switched effects off, and for links that point at a section (for example /#contact).
 */
export function shouldPlayIntro(): boolean {
  try {
    if (window.location.hash || window.sessionStorage.getItem(KEY)) return false
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches && effectsEnabled()
  } catch {
    // no storage or no media queries: go straight to the page
    return false
  }
}

export function rememberIntro() {
  try {
    window.sessionStorage.setItem(KEY, 'seen')
  } catch {
    // it will simply play again next time
  }
}
