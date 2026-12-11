import { describe, expect, it } from 'vitest'
import {
  makeContext,
  multiRoleMembership,
  ORG_PARTICIPANTS,
  ORG_ROOT,
  orgAdminMembership,
  participantMembership,
} from '@/test/fixtures'
import {
  allWorkspaceOptions,
  canAssignRole,
  canInOrganisation,
  membershipForWorkspace,
  resolveSelection,
  visibleNav,
  workspacesForMembership,
} from './access-utils'
import { getWorkspace } from './workspaces'

const none = { membershipId: null, workspace: null }

describe('workspace resolution', () => {
  it('gives a participant only the participant workspace', () => {
    expect(workspacesForMembership(participantMembership).map((w) => w.key)).toEqual(['participant'])
  })

  it('gives a multi-role person every workspace their roles grant, under one identity', () => {
    const ctx = makeContext([multiRoleMembership])
    expect(
      allWorkspaceOptions(ctx)
        .map((o) => o.workspace.key)
        .sort(),
    ).toEqual(['faculty', 'participant'])
  })

  it('defaults to the workspace of the highest-ranked role', () => {
    const ctx = makeContext([orgAdminMembership])
    expect(resolveSelection(ctx, none)?.workspace.key).toBe('admin')
  })

  it('honours a valid stored selection', () => {
    const ctx = makeContext([multiRoleMembership])
    const sel = resolveSelection(ctx, { membershipId: 'm-multi', workspace: 'faculty' })
    expect(sel?.workspace.key).toBe('faculty')
  })

  it('ignores a stored workspace the person no longer holds', () => {
    const ctx = makeContext([participantMembership])
    expect(resolveSelection(ctx, { membershipId: 'm-p', workspace: 'admin' })?.workspace.key).toBe(
      'participant',
    )
  })

  it('returns no selection for an inactive account or no roles', () => {
    expect(resolveSelection(makeContext([orgAdminMembership], { account_active: false }), none)).toBeNull()
    expect(
      resolveSelection(makeContext([{ ...participantMembership, roles: [], permissions: [] }]), none),
    ).toBeNull()
  })

  it('finds the membership that grants a requested workspace', () => {
    const ctx = makeContext([participantMembership, { ...orgAdminMembership, membership_id: 'm-other' }])
    expect(membershipForWorkspace(ctx, 'admin', 'm-p')?.membership_id).toBe('m-other')
    expect(membershipForWorkspace(ctx, 'finance', 'm-p')).toBeNull()
  })

  it('hides navigation items the active role does not permit', () => {
    const admin = getWorkspace('admin')!
    const limited = { ...orgAdminMembership, permissions: ['admin.workspace.access', 'admin.users.read'] }
    expect(visibleNav(admin, limited).map((n) => n.to)).toEqual(['/admin', '/admin/people'])
  })
})

describe('organisation-scoped permissions', () => {
  it('limits organisation permissions to that organisation', () => {
    const ctx = makeContext([orgAdminMembership])
    expect(canInOrganisation(ctx, 'admin.users.read', ORG_PARTICIPANTS.id)).toBe(true)
    expect(canInOrganisation(ctx, 'admin.users.read', 'another-org')).toBe(false)
  })

  it('applies platform permissions everywhere', () => {
    const ctx = makeContext([], { platform_permissions: ['admin.users.read'] })
    expect(canInOrganisation(ctx, 'admin.users.read', 'any-org')).toBe(true)
  })
})

describe('role assignment rules (mirror of private.can_assign_role)', () => {
  const nonPrivileged = { scope: 'organisation' as const, is_privileged: false }
  const privileged = { scope: 'organisation' as const, is_privileged: true }
  const platform = { scope: 'platform' as const, is_privileged: true }

  it('never allows changing your own roles', () => {
    const ctx = makeContext([orgAdminMembership], {
      platform_permissions: ['platform.roles.assign', 'admin.privileged_roles.assign'],
    })
    expect(canAssignRole(ctx, nonPrivileged, ORG_PARTICIPANTS, 'user-1')).toBe(false)
  })

  it('lets an organisation admin assign non-privileged roles to others only', () => {
    const ctx = makeContext([orgAdminMembership])
    expect(canAssignRole(ctx, nonPrivileged, ORG_PARTICIPANTS, 'user-2')).toBe(true)
    expect(canAssignRole(ctx, privileged, ORG_PARTICIPANTS, 'user-2')).toBe(false)
    expect(canAssignRole(ctx, platform, ORG_ROOT, 'user-2')).toBe(false)
  })

  it('allows platform roles only within the root organisation', () => {
    const ctx = makeContext([], { platform_permissions: ['platform.roles.assign'] })
    expect(canAssignRole(ctx, platform, ORG_ROOT, 'user-2')).toBe(true)
    expect(canAssignRole(ctx, platform, ORG_PARTICIPANTS, 'user-2')).toBe(false)
  })

  it('denies a participant any assignment', () => {
    expect(
      canAssignRole(makeContext([participantMembership]), nonPrivileged, ORG_PARTICIPANTS, 'user-2'),
    ).toBe(false)
  })
})
