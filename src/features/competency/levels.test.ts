import { describe, expect, it } from 'vitest'
import { levelLabel, readiness } from './levels'

describe('competency levels', () => {
  it('labels levels and unset levels', () => {
    expect(levelLabel(3)).toBe('3 · Proficient')
    expect(levelLabel(null)).toBe('Level not set')
  })
  it('computes weighted readiness', () => {
    const r = readiness([
      { weight: 3, gap_status: 'met_verified' },
      { weight: 1, gap_status: 'met_self_declared' },
      { weight: 2, gap_status: 'missing' },
    ])
    expect(r).toEqual({ verified: 50, claimed: 67 })
  })
  it('is zero with no requirements', () => {
    expect(readiness([])).toEqual({ verified: 0, claimed: 0 })
  })
})
