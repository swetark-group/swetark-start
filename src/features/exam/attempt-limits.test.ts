import { describe, expect, it } from 'vitest'
import { attemptState, type AttemptLimits } from './attempt-limits'

const base: AttemptLimits = {
  max_attempts: 3,
  attempts_used: 0,
  attempts_left: 3,
  gap_days: 2,
  next_attempt_at: null,
}
const now = Date.parse('2026-12-17T10:00:00Z')

describe('attemptState', () => {
  it('is open before any attempt', () => {
    expect(attemptState(base, now)).toBe('open')
  })
  it('waits until the gap after the last attempt has passed', () => {
    const l = { ...base, attempts_used: 1, attempts_left: 2, next_attempt_at: '2026-12-19T09:00:00Z' }
    expect(attemptState(l, now)).toBe('waiting')
    expect(attemptState(l, Date.parse('2026-12-19T09:00:01Z'))).toBe('open')
  })
  it('is used up when no attempts are left, even after the gap', () => {
    const l = { ...base, attempts_used: 3, attempts_left: 0, next_attempt_at: '2026-12-10T09:00:00Z' }
    expect(attemptState(l, now)).toBe('used_up')
  })
})
