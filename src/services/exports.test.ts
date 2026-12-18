import { describe, expect, it } from 'vitest'
import { scheduleLabel } from './exports'

describe('scheduleLabel', () => {
  it('names the weekday for weekly schedules', () => {
    expect(scheduleLabel('weekly', 1)).toBe('Every Monday')
    expect(scheduleLabel('weekly', 7)).toBe('Every Sunday')
  })
  it('names the day for monthly schedules', () => {
    expect(scheduleLabel('monthly', 15)).toBe('Day 15 of every month')
  })
})
