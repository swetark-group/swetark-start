import { describe, expect, it } from 'vitest'
import { availabilityLabel, fieldBadge, formatDateRange, itemDecision, validity } from './labels'

describe('passport labels', () => {
  it('shows the notice period only for "after notice period"', () => {
    expect(availabilityLabel('after_notice_period', 60)).toBe('Available after notice period (60 days)')
    expect(availabilityLabel('immediate', 60)).toBe('Available immediately')
  })
  it('defaults an unverified field to self-declared', () => {
    expect(fieldBadge(undefined)).toEqual({ text: 'Self-declared', tone: 'muted' })
  })
  it('distinguishes verified and rejected decisions', () => {
    expect(fieldBadge({ field_name: 'claim', level: 'institution_verified', outcome: 'verified' }).tone).toBe(
      'success',
    )
    expect(fieldBadge({ field_name: 'claim', level: 'document_verified', outcome: 'rejected' }).tone).toBe(
      'destructive',
    )
  })
  it('gives one decision per item: the overall one, else a rejection, else the latest check', () => {
    const v = (field_name: string, outcome: 'verified' | 'rejected', verified_at: string) => ({
      field_name,
      outcome,
      verified_at,
      level: 'swetark_verified' as const,
    })
    expect(itemDecision([])).toBeUndefined()
    expect(
      itemDecision([v('title', 'rejected', '2'), v('claim', 'verified', '1'), v('claim', 'rejected', '0')]),
    ).toMatchObject({ field_name: 'claim', outcome: 'verified' })
    expect(itemDecision([v('title', 'verified', '2'), v('issuer', 'rejected', '1')])?.outcome).toBe(
      'rejected',
    )
    expect(itemDecision([v('title', 'verified', '1'), v('dates', 'verified', '2')])?.field_name).toBe('dates')
  })
  it('judges validity by the end date', () => {
    const today = new Date('2026-12-13T10:00:00Z')
    expect(validity(null, today)).toBe('none')
    expect(validity('2026-12-13', today)).toBe('valid')
    expect(validity('2026-12-12', today)).toBe('expired')
  })
  it('formats date ranges', () => {
    expect(formatDateRange('2018-06-01', '2021-05-31')).toBe('Jun 2018 – May 2021')
    expect(formatDateRange('2022-01-01', null)).toBe('Jan 2022 – present')
    expect(formatDateRange(null, null)).toBe('')
  })
})
