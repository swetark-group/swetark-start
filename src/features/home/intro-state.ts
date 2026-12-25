/** Lasts until the page is reloaded, so moving around inside the app never replays the animation. */
let played = false

/**
 * The opening animation plays every time the main address is opened, for everyone, signed in or not, and it cannot be
 * skipped (the Project Authority's instruction, 25 Dec 2026). The app's effects switch does not stop it. It is left out
 * only for people whose device asks for reduced motion, and for links that point at a section (for example /#contact).
 */
export function shouldPlayIntro(): boolean {
  try {
    if (played || window.location.hash) return false
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    // no media queries: go straight to the page
    return false
  }
}

export function rememberIntro() {
  played = true
}
