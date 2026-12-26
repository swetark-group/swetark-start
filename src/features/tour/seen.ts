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
