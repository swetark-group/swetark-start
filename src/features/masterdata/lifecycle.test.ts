import { describe, expect, it } from 'vitest'
import { availableActions, MERGEABLE, STATUS_LABEL, STATUS_ORDER, type TransitionRule } from './lifecycle'

const rule = (
  from_status: TransitionRule['from_status'],
  to_status: TransitionRule['to_status'],
  required_permission: string,
  platform_only: boolean,
): TransitionRule => ({
  from_status,
  to_status,
  required_permission,
  platform_only,
  requires_reason: false,
  requires_different_actor: false,
  description: `${from_status} to ${to_status}`,
})

// A subset of the rules seeded by migration 0007.
const rules: TransitionRule[] = [
  rule('proposed', 'under_review', 'masterdata.propose', false),
  rule('proposed', 'archived', 'masterdata.manage', true),
  rule('under_review', 'approved', 'masterdata.approve', true),
  rule('approved', 'active', 'masterdata.manage', true),
  rule('active', 'deprecated', 'masterdata.manage', true),
]
const allow =
  (...codes: string[]) =>
  (p: string) =>
    codes.includes(p)

describe('master-data lifecycle (decision 10.87)', () => {
  it('lists the eight approved states in lifecycle order with labels', () => {
    expect(STATUS_ORDER).toHaveLength(8)
    expect(STATUS_ORDER.every((s) => STATUS_LABEL[s])).toBe(true)
  })

  it('only merges released records', () => {
    expect(MERGEABLE).toEqual(['active', 'inactive', 'deprecated'])
  })

  it('lets a proposer submit only their own proposal', () => {
    const base = { status: 'proposed' as const, rules, can: allow('masterdata.propose') }
    expect(availableActions({ ...base, createdBy: 'u1', userId: 'u1' }).map((a) => a.label)).toEqual([
      'Submit for review',
    ])
    expect(availableActions({ ...base, createdBy: 'u1', userId: 'u2' })).toEqual([])
  })

  it('offers platform-only steps solely with the matching permission', () => {
    const none = availableActions({
      status: 'under_review',
      createdBy: 'u1',
      userId: 'u2',
      rules,
      can: allow('masterdata.propose'),
    })
    expect(none).toEqual([])
    const approver = availableActions({
      status: 'under_review',
      createdBy: 'u1',
      userId: 'u2',
      rules,
      can: allow('masterdata.approve'),
    })
    expect(approver.map((a) => a.label)).toEqual(['Approve'])
  })

  it('marks archiving as destructive and never offers transitions that do not exist', () => {
    const actions = availableActions({
      status: 'proposed',
      createdBy: 'u1',
      userId: 'u2',
      rules,
      can: allow('masterdata.manage', 'masterdata.propose'),
    })
    expect(actions.find((a) => a.rule.to_status === 'archived')?.destructive).toBe(true)
    expect(actions.some((a) => a.rule.to_status === 'active')).toBe(false)
  })
})
