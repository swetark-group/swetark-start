/** One row of `my_exam_limits()`: how many attempts a person has used on a final exam, and when the next one opens. */
export type AttemptLimits = {
  max_attempts: number
  attempts_used: number
  attempts_left: number
  gap_days: number
  next_attempt_at: string | null
}

/**
 * Whether a person can begin a new attempt now (proposed design PD-08.9). The database decides; this only
 * explains it on screen: `used_up` when every attempt is taken, `waiting` until the gap since the last one has passed.
 */
export function attemptState(
  limits: AttemptLimits,
  now: number = Date.now(),
): 'open' | 'waiting' | 'used_up' {
  if (limits.attempts_left <= 0) return 'used_up'
  if (limits.next_attempt_at && new Date(limits.next_attempt_at).getTime() > now) return 'waiting'
  return 'open'
}

export function formatOpensAt(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
