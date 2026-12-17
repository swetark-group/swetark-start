import { describe, expect, it } from 'vitest'
import { formatRemaining } from './format-time'

describe('formatRemaining', () => {
  it('formats minutes and seconds', () => {
    expect(formatRemaining(249_000)).toBe('4:09')
    expect(formatRemaining(60_000)).toBe('1:00')
  })
  it('adds hours with padded minutes', () => {
    expect(formatRemaining(3_725_000)).toBe('1:02:05')
  })
  it('never goes below zero', () => {
    expect(formatRemaining(-5000)).toBe('0:00')
  })
})
