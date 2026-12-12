import type { Database } from '@/types/database.types'

export type MasterDataStatus = Database['public']['Enums']['master_data_status']
export type TransitionRule = Database['public']['Tables']['master_data_transition_rules']['Row']

/** Display order of the approved lifecycle (decision 10.87). */
export const STATUS_ORDER: readonly MasterDataStatus[] = [
  'proposed',
  'under_review',
  'approved',
  'active',
  'inactive',
  'deprecated',
  'merged',
  'archived',
]

export const STATUS_LABEL: Record<MasterDataStatus, string> = {
  proposed: 'Proposed',
  under_review: 'Under review',
  approved: 'Approved',
  active: 'Active',
  inactive: 'Inactive',
  deprecated: 'Deprecated',
  merged: 'Merged',
  archived: 'Archived',
}

/** States from which a record can be merged away (matches master_data_merge()). */
export const MERGEABLE: readonly MasterDataStatus[] = ['active', 'inactive', 'deprecated']

export interface AvailableAction {
  rule: TransitionRule
  label: string
  destructive: boolean
}

const ACTION_LABEL: Partial<Record<`${MasterDataStatus}>${MasterDataStatus}`, string>> = {
  'proposed>under_review': 'Submit for review',
  'proposed>archived': 'Withdraw proposal',
  'under_review>proposed': 'Return for changes',
  'under_review>approved': 'Approve',
  'under_review>archived': 'Reject',
  'approved>active': 'Release (make active)',
  'active>inactive': 'Deactivate',
  'inactive>active': 'Reactivate',
  'active>deprecated': 'Deprecate',
  'inactive>deprecated': 'Deprecate',
  'deprecated>archived': 'Archive',
  'inactive>archived': 'Archive',
}

/**
 * Lifecycle actions to OFFER the signed-in person. This is a convenience only:
 * the database re-checks every rule (transition table, permission, separate
 * approver, reason) in public.master_data_transition().
 */
export function availableActions(args: {
  status: MasterDataStatus
  createdBy: string | null
  userId: string | undefined
  rules: readonly TransitionRule[]
  can: (permission: string) => boolean
}): AvailableAction[] {
  const { status, createdBy, userId, rules, can } = args
  const canManage = can('masterdata.manage')
  return rules
    .filter((r) => r.from_status === status)
    .filter((r) => can(r.required_permission))
    .filter((r) => r.platform_only || canManage || (createdBy !== null && createdBy === userId))
    .map((rule) => ({
      rule,
      label: ACTION_LABEL[`${rule.from_status}>${rule.to_status}`] ?? rule.description,
      destructive: rule.to_status === 'archived',
    }))
}
