import { describe, expect, it } from 'vitest'
import { describeEstimate, estimateFinish } from './finish-estimate'

describe('estimateFinish', () => {
  it('needs at least three recorded points', () => {
    const r = estimateFinish([
      { takenOn: '2026-01-01', percent: 10 },
      { takenOn: '2026-02-01', percent: 20 },
    ])
    expect(r.ok).toBe(false)
    expect(describeEstimate(r)).toMatch(/at least 3 recorded points/)
  })
  it('needs the points to cover enough days', () => {
    const r = estimateFinish([
      { takenOn: '2026-01-01', percent: 10 },
      { takenOn: '2026-01-03', percent: 12 },
      { takenOn: '2026-01-05', percent: 14 },
    ])
    expect(r.ok).toBe(false)
    expect(describeEstimate(r)).toMatch(/at least 14 days/)
  })
  it('is done when the last point is 100%', () => {
    expect(estimateFinish([{ takenOn: '2026-01-01', percent: 100 }])).toEqual({ ok: true, done: true })
  })
  it('refuses when no progress was made', () => {
    const r = estimateFinish([
      { takenOn: '2026-01-01', percent: 30 },
      { takenOn: '2026-01-15', percent: 30 },
      { takenOn: '2026-02-01', percent: 30 },
    ])
    expect(r.ok).toBe(false)
  })
  it('extends a steady pace to 100%', () => {
    // 10% every 10 days from 10% on 1 Jan: 1 Jan 10, 11 Jan 20, 21 Jan 30 -> 70% left at 1%/day = 70 days after 21 Jan
    const r = estimateFinish([
      { takenOn: '2026-01-01', percent: 10 },
      { takenOn: '2026-01-11', percent: 20 },
      { takenOn: '2026-01-21', percent: 30 },
    ])
    expect(r).toMatchObject({
      ok: true,
      done: false,
      finishOn: '2026-04-01',
      percentPerWeek: 7,
      basedOnPoints: 3,
    })
    expect(describeEstimate(r)).toMatch(/estimate/)
  })
  it('says more than two years when the pace is very slow', () => {
    const r = estimateFinish([
      { takenOn: '2026-01-01', percent: 1 },
      { takenOn: '2026-02-01', percent: 1 },
      { takenOn: '2026-03-01', percent: 2 },
    ])
    expect(r.ok && !r.done && r.finishOn).toBe(null)
  })
  it('does not depend on input order', () => {
    const r = estimateFinish([
      { takenOn: '2026-01-21', percent: 30 },
      { takenOn: '2026-01-01', percent: 10 },
      { takenOn: '2026-01-11', percent: 20 },
    ])
    expect(r.ok && !r.done && r.finishOn).toBe('2026-04-01')
  })
})
