import type { AccessContext, AccessMembership } from '@/types/access'
import { WORKSPACES, type NavItem, type WorkspaceDefinition, type WorkspaceKey } from './workspaces'

export interface ActiveSelection {
  membershipId: string | null
  workspace: WorkspaceKey | null
}

export function membershipHasPermission(m: AccessMembership | null | undefined, code: string): boolean {
  return !!m && m.permissions.includes(code)
}

export function workspacesForMembership(m: AccessMembership | null | undefined): WorkspaceDefinition[] {
  if (!m) return []
  return WORKSPACES.filter((w) => m.permissions.includes(w.permission))
}

/** Every (membership, workspace) pair the person may open — drives the switcher. */
export function allWorkspaceOptions(ctx: AccessContext | null | undefined) {
  if (!ctx) return []
  return ctx.memberships.flatMap((m) =>
    workspacesForMembership(m).map((w) => ({ membership: m, workspace: w })),
  )
}

/** Pick a valid active selection, preferring the stored one, then the role default. */
export function resolveSelection(
  ctx: AccessContext | null | undefined,
  stored: ActiveSelection,
): { membership: AccessMembership; workspace: WorkspaceDefinition } | null {
  if (!ctx || !ctx.account_active) return null
  const options = allWorkspaceOptions(ctx)
  if (options.length === 0) return null

  const exact = options.find(
    (o) => o.membership.membership_id === stored.membershipId && o.workspace.key === stored.workspace,
  )
  if (exact) return exact

  // Same workspace in another membership (e.g. stored membership was ended).
  const sameWorkspace = options.find((o) => o.workspace.key === stored.workspace)
  if (sameWorkspace) return sameWorkspace

  // Otherwise the default workspace of the highest-ranked role (roles arrive
  // sorted by sort_order), preferring the stored membership.
  const sameMembership = options.filter((o) => o.membership.membership_id === stored.membershipId)
  const pool = sameMembership.length > 0 ? sameMembership : options
  const memberships = [...new Map(pool.map((o) => [o.membership.membership_id, o.membership])).values()]
  for (const m of memberships) {
    // A staff role opens its own workspace; the participant workspace is the fallback, one switch away.
    const ordered = [...m.roles].sort(
      (x, y) => Number(x.default_workspace === 'participant') - Number(y.default_workspace === 'participant'),
    )
    for (const role of ordered) {
      const match = pool.find(
        (o) => o.membership.membership_id === m.membership_id && o.workspace.key === role.default_workspace,
      )
      if (match) return match
    }
  }
  return pool[0] ?? null
}

/** Find the membership that grants a workspace, preferring the current one. */
export function membershipForWorkspace(
  ctx: AccessContext | null | undefined,
  workspace: WorkspaceKey,
  preferredMembershipId: string | null,
): AccessMembership | null {
  if (!ctx) return null
  const permitted = ctx.memberships.filter((m) => workspacesForMembership(m).some((w) => w.key === workspace))
  return permitted.find((m) => m.membership_id === preferredMembershipId) ?? permitted[0] ?? null
}

export function visibleNav(workspace: WorkspaceDefinition, m: AccessMembership | null): NavItem[] {
  return workspace.nav.filter((item) => !item.permission || membershipHasPermission(m, item.permission))
}

/** Permission in a specific organisation: platform grant or that membership's grant. */
export function canInOrganisation(
  ctx: AccessContext | null | undefined,
  permission: string,
  organisationId: string,
): boolean {
  if (!ctx || !ctx.account_active) return false
  if (ctx.platform_permissions.includes(permission)) return true
  return ctx.memberships.some(
    (m) => m.organisation.id === organisationId && m.permissions.includes(permission),
  )
}

export interface AssignableRoleInput {
  scope: 'platform' | 'organisation'
  is_privileged: boolean
}

/**
 * Mirrors private.can_assign_role() so the UI only offers roles the database
 * would accept. The database remains the authority.
 */
export function canAssignRole(
  ctx: AccessContext | null | undefined,
  role: AssignableRoleInput,
  organisation: { id: string; is_root: boolean },
  targetUserId: string,
): boolean {
  if (!ctx?.profile || !ctx.account_active) return false
  if (ctx.profile.id === targetUserId) return false
  if (role.scope === 'platform')
    return organisation.is_root && ctx.platform_permissions.includes('platform.roles.assign')
  if (role.is_privileged) return ctx.platform_permissions.includes('admin.privileged_roles.assign')
  return canInOrganisation(ctx, 'admin.roles.assign', organisation.id)
}
