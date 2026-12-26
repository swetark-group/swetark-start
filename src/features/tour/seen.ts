import type { User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

const key = (userId: string) => `stdp.tour.seen.${userId}`

/** Kept on the account, so the tour does not return on another device; the browser copy covers a failed save. */
export function hasSeenTour(user: User): boolean {
  if (user.user_metadata?.tour_seen) return true
  try {
    return window.localStorage.getItem(key(user.id)) === '1'
  } catch {
    return false
  }
}

export function rememberTourSeen(user: User) {
  try {
    window.localStorage.setItem(key(user.id), '1')
  } catch {
    // storage unavailable: the account still remembers it
  }
  if (user.user_metadata?.tour_seen) return
  // A failed save only means the tour may be offered once more on another device.
  void supabase?.auth.updateUser({ data: { tour_seen: true } }).catch(() => undefined)
}

const stepKey = (userId: string) => `stdp.tour.step.${userId}`

/** Where this browser got to, so reloading the page does not start the guide over. */
export function savedGuideStep(userId: string): number {
  try {
    return Math.max(0, Math.floor(Number(window.localStorage.getItem(stepKey(userId))) || 0))
  } catch {
    return 0
  }
}

export function rememberGuideStep(userId: string, step: number) {
  try {
    window.localStorage.setItem(stepKey(userId), String(step))
  } catch {
    // storage unavailable: a reload starts from the first step
  }
}
