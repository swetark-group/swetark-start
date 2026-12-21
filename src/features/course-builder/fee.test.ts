import { describe, expect, it } from 'vitest'
import { feeProblem } from './fee'

describe('feeProblem', () => {
  it('accepts a blank value (no change), zero and normal fees', () => {
    expect(feeProblem('')).toBeNull()
    expect(feeProblem('  ')).toBeNull()
    expect(feeProblem('0')).toBeNull()
    expect(feeProblem('2')).toBeNull()
    expect(feeProblem('1180.50')).toBeNull()
    expect(feeProblem('1000000')).toBeNull()
  })
  it('refuses what the database refuses', () => {
    expect(feeProblem('abc')).not.toBeNull()
    expect(feeProblem('-5')).not.toBeNull()
    expect(feeProblem('0.5')).not.toBeNull()
    expect(feeProblem('1000001')).not.toBeNull()
  })
})
