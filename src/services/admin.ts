import { requireSupabase } from '@/lib/supabase'
import type { Database } from '@/types/database.types'

type Enums = Database['public']['Enums']

export interface OrganisationRow {
  id: string
  org_code: string
  name: string
  organisation_type: Enums['organisation_type']
  parent_organisation_id: string | null
  country_code: string | null
  is_root: boolean
  status: Enums['record_status']
  created_at: string
}

export async function listOrganisations(): Promise<OrganisationRow[]> {
  const { data, error } = await requireSupabase()
    .from('organisations')
    .select(
      'id, org_code, name, organisation_type, parent_organisation_id, country_code, is_root, status, created_at',
    )
    .order('is_root', { ascending: false })
    .order('name')
  if (error) throw error
  return data
}

export interface RoleRow {
  id: string
  code: string
  name: string
  scope: Enums['role_scope']
  is_privileged: boolean
  sort_order: number
}

export async function listRoles(): Promise<RoleRow[]> {
  const { data, error } = await requireSupabase()
    .from('roles')
    .select('id, code, name, scope, is_privileged, sort_order')
    .eq('status', 'active')
    .order('sort_order')
  if (error) throw error
  return data
}

export async function listMembers(organisationId: string) {
  const { data, error } = await requireSupabase()
    .from('organisation_memberships')
    .select(
      `id, status, effective_from, user_id,
       profile:profiles ( id, stdp_id, full_name, email, account_status ),
       assignments:membership_roles ( id, status, granted_at, revoked_at, role:roles ( id, code, name, is_privileged, scope ) )`,
    )
    .eq('organisation_id', organisationId)
    .order('effective_from', { ascending: true })
  if (error) throw error
  return data
}
export type MemberRow = Awaited<ReturnType<typeof listMembers>>[number]

export async function grantRole(membershipId: string, roleId: string) {
  const { error } = await requireSupabase()
    .from('membership_roles')
    .insert({ membership_id: membershipId, role_id: roleId })
  if (error) throw error
}

export async function revokeRole(assignmentId: string, reason: string) {
  const { data, error } = await requireSupabase()
    .from('membership_roles')
    .update({ status: 'revoked', revocation_reason: reason })
    .eq('id', assignmentId)
    .select('id')
  if (error) throw error
  if (!data || data.length === 0) throw new Error('You are not authorised to revoke this role.')
}

export async function setAccountStatus(userId: string, status: Enums['account_status'], reason: string) {
  const { error } = await requireSupabase().rpc('admin_set_account_status', {
    p_user_id: userId,
    p_status: status,
    p_reason: reason,
  })
  if (error) throw error
}

async function countRows(build: () => PromiseLike<{ count: number | null; error: unknown }>) {
  const { count, error } = await build()
  if (error) throw error
  return count ?? 0
}

export async function getAdminSummary(organisationId: string, include: { documents: boolean }) {
  const sb = requireSupabase()
  const [organisations, people, assignments, pendingDocuments] = await Promise.all([
    countRows(() => sb.from('organisations').select('id', { count: 'exact', head: true })),
    countRows(() =>
      sb
        .from('organisation_memberships')
        .select('id', { count: 'exact', head: true })
        .eq('organisation_id', organisationId)
        .eq('status', 'active'),
    ),
    countRows(() =>
      sb
        .from('membership_roles')
        .select('id, organisation_memberships!inner(organisation_id)', { count: 'exact', head: true })
        .eq('organisation_memberships.organisation_id', organisationId)
        .eq('status', 'active'),
    ),
    include.documents
      ? countRows(() =>
          sb
            .from('documents')
            .select('id', { count: 'exact', head: true })
            .eq('organisation_id', organisationId)
            .in('verification_status', ['submitted', 'under_review'])
            .eq('status', 'active'),
        )
      : Promise.resolve(null),
  ])
  return { organisations, people, assignments, pendingDocuments }
}

export interface AuditRow {
  id: number
  occurred_at: string
  actor_id: string | null
  organisation_id: string | null
  action: string
  table_name: string
  record_id: string | null
  changed_fields: string[] | null
  old_data: unknown
  new_data: unknown
}

export async function listAuditEvents(opts: {
  organisationId?: string | null
  limit: number
  before?: number
}) {
  let q = requireSupabase()
    .from('audit_events')
    .select(
      'id, occurred_at, actor_id, organisation_id, action, table_name, record_id, changed_fields, old_data, new_data',
    )
    .order('id', { ascending: false })
    .limit(opts.limit)
  if (opts.organisationId) q = q.eq('organisation_id', opts.organisationId)
  if (opts.before) q = q.lt('id', opts.before)
  const { data, error } = await q
  if (error) throw error
  return data as AuditRow[]
}

export async function lookupPeople(ids: string[]) {
  if (ids.length === 0) return new Map<string, { full_name: string; stdp_id: string }>()
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('id, full_name, stdp_id')
    .in('id', ids)
  if (error) throw error
  return new Map(data.map((p) => [p.id, { full_name: p.full_name, stdp_id: p.stdp_id }]))
}

export interface NewOrganisation {
  orgCode: string
  name: string
  legalName: string
  type: Enums['organisation_type']
  countryCode: string
}

/** Creates an organisation (platform administrators only; the database enforces this). The code is permanent. */
export async function createOrganisation(input: NewOrganisation): Promise<void> {
  const { error } = await requireSupabase()
    .from('organisations')
    .insert({
      org_code: input.orgCode,
      name: input.name,
      legal_name: input.legalName || null,
      organisation_type: input.type,
      country_code: input.countryCode || null,
    })
  if (error) throw error
}
