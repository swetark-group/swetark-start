import { describe, expect, it } from 'vitest'
import { completeProfileSchema } from './schemas'

const ok = { full_name: 'Asha Rao', country: 'IN', city: 'Pune', phone: '+91 98765 43210', education: [] }

describe('complete profile schema', () => {
  it('accepts the mandatory fields with no education', () => {
    expect(completeProfileSchema.safeParse(ok).success).toBe(true)
  })
  it.each([
    ['name', { full_name: 'A' }],
    ['country', { country: 'India' }],
    ['city', { city: '' }],
    ['mobile', { phone: 'abc' }],
  ])('refuses a bad %s', (_n, patch) => {
    expect(completeProfileSchema.safeParse({ ...ok, ...patch }).success).toBe(false)
  })
  it('ignores an untouched education row but checks a started one', () => {
    const empty = { institute: '', course: '', from: '', to: '' }
    expect(completeProfileSchema.safeParse({ ...ok, education: [empty] }).success).toBe(true)
    expect(
      completeProfileSchema.safeParse({ ...ok, education: [{ ...empty, institute: 'IIT' }] }).success,
    ).toBe(false)
    expect(
      completeProfileSchema.safeParse({
        ...ok,
        education: [{ institute: 'IIT', course: 'B.Tech', from: '2020', to: '2019' }],
      }).success,
    ).toBe(false)
    expect(
      completeProfileSchema.safeParse({
        ...ok,
        education: [
          { institute: 'IIT', course: 'B.Tech', from: '2016', to: '2020' },
          { institute: 'IIM', course: 'MBA', from: '2021', to: '' },
        ],
      }).success,
    ).toBe(true)
  })
})
