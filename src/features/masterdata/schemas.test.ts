import { describe, expect, it } from 'vitest'
import { aliasSchema, masterDataRecordSchema, normaliseName } from './schemas'

describe('master-data record schema', () => {
  it('collapses whitespace in names and drops empty optional fields', () => {
    const r = masterDataRecordSchema.parse({
      name: '  Python   programming ',
      description: '  ',
      parent_id: '',
    })
    expect(r).toEqual({ name: 'Python programming', description: undefined, parent_id: undefined })
  })
  it('rejects names that are too short or too long', () => {
    expect(masterDataRecordSchema.safeParse({ name: ' a ' }).success).toBe(false)
    expect(masterDataRecordSchema.safeParse({ name: 'x'.repeat(201) }).success).toBe(false)
  })
  it('rejects over-long descriptions', () => {
    expect(
      masterDataRecordSchema.safeParse({ name: 'Valid name', description: 'x'.repeat(2001) }).success,
    ).toBe(false)
  })
  it('validates aliases the same way', () => {
    expect(aliasSchema.parse({ alias: '  Py  ' }).alias).toBe('Py')
    expect(aliasSchema.safeParse({ alias: 'p' }).success).toBe(false)
  })
  it('normalises names like the database does (case and spacing)', () => {
    expect(normaliseName('  Data   ANALYSIS ')).toBe('data analysis')
  })
})
