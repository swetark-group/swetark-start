import type { AccessContext, AccessMembership } from '@/types/access'

export const ORG_PARTICIPANTS = {
  id: 'org-p',
  org_code: 'STDP-PARTICIPANTS',
  name: 'STDP Participant Community',
  organisation_type: 'academy',
  is_root: false,
}
export const ORG_ROOT = {
  id: 'org-root',
  org_code: 'SWETARK-GROUP',
  name: 'Swetark Group',
  organisation_type: 'group',
  is_root: true,
}

const role = (
  code: string,
  name: string,
  ws: string,
  extra: Partial<{ scope: 'platform' | 'organisation'; is_privileged: boolean }> = {},
) => ({
  code,
  name,
  default_workspace: ws,
  scope: extra.scope ?? ('organisation' as const),
  is_privileged: extra.is_privileged ?? false,
})

export const participantMembership: AccessMembership = {
  membership_id: 'm-p',
  status: 'active',
  is_root: false,
  organisation: ORG_PARTICIPANTS,
  roles: [role('participant', 'Participant', 'participant')],
  permissions: ['participant.workspace.access', 'profile.self.manage', 'documents.self.manage'],
}

export const multiRoleMembership: AccessMembership = {
  ...participantMembership,
  membership_id: 'm-multi',
  roles: [role('participant', 'Participant', 'participant'), role('faculty', 'Faculty', 'faculty')],
  permissions: [
    'participant.workspace.access',
    'profile.self.manage',
    'documents.self.manage',
    'faculty.workspace.access',
  ],
}

export const orgAdminMembership: AccessMembership = {
  ...participantMembership,
  membership_id: 'm-admin',
  roles: [
    role('organisation_admin', 'Organisation Administrator', 'admin', { is_privileged: true }),
    role('participant', 'Participant', 'participant'),
  ],
  permissions: [
    'admin.workspace.access',
    'admin.organisations.read',
    'admin.users.read',
    'admin.users.manage',
    'admin.memberships.manage',
    'admin.roles.assign',
    'audit.read',
    'documents.read',
    'participant.workspace.access',
    'profile.self.manage',
    'documents.self.manage',
  ],
}

export function makeContext(
  memberships: AccessMembership[],
  overrides: Partial<AccessContext> = {},
): AccessContext {
  return {
    profile: {
      id: 'user-1',
      stdp_id: 'STDP-00000001',
      full_name: 'Synthetic Person',
      email: 'person@stdp.test',
      phone: null,
      avatar_path: null,
      account_status: 'active',
      created_at: '2026-12-11T00:00:00Z',
    },
    account_active: true,
    platform_permissions: [],
    memberships,
    ...overrides,
  }
}
