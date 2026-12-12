import { describe, expect, it } from 'vitest'
import { groupPathways, hasStarted, upcomingSessions } from './schedule-utils'

describe('upcomingSessions', () => {
  const now = new Date('2026-12-12T10:00:00Z')
  it('keeps only future scheduled sessions, soonest first', () => {
    const rows = [
      { id: 'late', starts_at: '2026-12-20T10:00:00Z', status: 'scheduled' },
      { id: 'past', starts_at: '2026-12-01T10:00:00Z', status: 'scheduled' },
      { id: 'cancelled', starts_at: '2026-12-14T10:00:00Z', status: 'cancelled' },
      { id: 'soon', starts_at: '2026-12-13T10:00:00Z', status: 'scheduled' },
    ]
    expect(upcomingSessions(rows, now).map((r) => r.id)).toEqual(['soon', 'late'])
  })
})

describe('groupPathways', () => {
  it('groups steps by pathway in step order', () => {
    const row = (pathway_id: string, step_no: number) => ({
      pathway_id,
      pathway_name: pathway_id.toUpperCase(),
      programme_id: `${pathway_id}${step_no}`,
      programme_name: 'P',
      step_no,
      step_state: 'not_started',
      is_next: false,
    })
    const g = groupPathways([row('a', 2), row('b', 1), row('a', 1)])
    expect(g).toHaveLength(2)
    expect(g[0]!.steps.map((s) => s.step_no)).toEqual([1, 2])
  })
})

describe('hasStarted', () => {
  it('is true only once the start time has passed', () => {
    const now = new Date('2026-12-12T10:00:00Z')
    expect(hasStarted('2026-12-12T09:59:00Z', now)).toBe(true)
    expect(hasStarted('2026-12-12T10:01:00Z', now)).toBe(false)
  })
})
