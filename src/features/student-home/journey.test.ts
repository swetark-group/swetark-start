import { describe, expect, it } from 'vitest'
import { journeySteps, nextStep, type JourneyFacts } from './journey'

const fresh: JourneyFacts = {
  profileMissing: 0,
  questions: { answered: 0, total: 36 },
  passportItems: 0,
  coursesJoined: 0,
  coursesWaiting: 0,
}

describe('learner journey', () => {
  it('ends at joining a course', () => {
    expect(journeySteps(fresh).map((s) => s.key)).toEqual(['profile', 'discover', 'passport', 'course'])
  })

  it('points at the first required step still to do, not the optional one', () => {
    const steps = journeySteps(fresh)
    expect(steps.filter((s) => s.done).map((s) => s.key)).toEqual(['profile'])
    expect(nextStep(steps)?.key).toBe('passport')
  })

  it('offers the optional step once everything required is done', () => {
    const steps = journeySteps({
      ...fresh,
      passportItems: 2,
      coursesJoined: 1,
    })
    expect(nextStep(steps)?.key).toBe('discover')
  })

  it('claims nothing when a record cannot be read, and counts a request as not yet joined', () => {
    const steps = journeySteps({ ...fresh, passportItems: null, coursesWaiting: 1 })
    expect(steps.find((s) => s.key === 'passport')?.done).toBeNull()
    expect(steps.find((s) => s.key === 'course')).toMatchObject({
      done: false,
      status: '1 request waiting for approval',
    })
  })
})
