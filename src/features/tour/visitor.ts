const KEY = 'stdp.guide.visitor'

/** The pointer to "Sign in" is for new visitors: not for someone who closed it or has signed in on this device. */
export function visitorGuideOver(): boolean {
  try {
    return window.localStorage.getItem(KEY) === 'off'
  } catch {
    return true
  }
}

export function rememberVisitorGuideOver() {
  try {
    window.localStorage.setItem(KEY, 'off')
  } catch {
    // storage unavailable: nothing to remember
  }
}
