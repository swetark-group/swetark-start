import { requireSupabase } from '@/lib/supabase'

/** True only when the database says this account is on the developer list. Everything else, including errors, is false. */
export async function amIDeveloper(): Promise<boolean> {
  const { data, error } = await requireSupabase().rpc('am_i_developer')
  if (error) return false
  return data === true
}

export interface DeveloperStatus {
  people: number
  active_people: number
  organisations: number
  programmes_published: number
  programmes_other: number
  enrolments_active: number
  certificates_issued: number
  audit_events: number
  student_downloads: number
  jobs: { job: string; enabled: boolean; last_run_at: string | null; last_status: string | null }[]
  migrations: { applied?: number; latest?: string }
}

export async function getDeveloperStatus(): Promise<DeveloperStatus> {
  const { data, error } = await requireSupabase().rpc('developer_system_status')
  if (error) throw error
  return data as unknown as DeveloperStatus
}

export interface DeveloperPerson {
  start_id: string
  full_name: string
  email: string | null
  account_status: string
  memberships: {
    organisation: string
    membership_status: string
    roles: { role: string; code: string; status: string; until: string | null }[]
    permissions: string[]
  }[]
}

export async function lookupPerson(query: string): Promise<DeveloperPerson[]> {
  const { data, error } = await requireSupabase().rpc('developer_lookup_person', { p_query: query })
  if (error) throw error
  return (data ?? []) as unknown as DeveloperPerson[]
}
