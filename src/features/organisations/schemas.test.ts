import { describe, expect, it } from 'vitest'
import { organisationSchema } from './schemas'

const ok = {
  orgCode: 'guj-uni',
  name: 'Gujarat University',
  legalName: '',
  type: 'institution',
  countryCode: 'in',
}

describe('organisationSchema', () => {
  it('upper-cases the code and country', () => {
    const r = organisationSchema.parse(ok)
    expect(r.orgCode).toBe('GUJ-UNI')
    expect(r.countryCode).toBe('IN')
  })
  it('rejects a bad code, a short name and a bad country', () => {
    expect(organisationSchema.safeParse({ ...ok, orgCode: '-x' }).success).toBe(false)
    expect(organisationSchema.safeParse({ ...ok, name: 'A' }).success).toBe(false)
    expect(organisationSchema.safeParse({ ...ok, countryCode: 'IND' }).success).toBe(false)
  })
  it('allows an empty country', () => {
    expect(organisationSchema.safeParse({ ...ok, countryCode: '' }).success).toBe(true)
  })
})
