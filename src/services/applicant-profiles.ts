import type { AdVersion } from '@/features/applicant-discovery/types'
import { requireSupabase } from '@/lib/supabase'

const client = () => requireSupabase()

export interface ApplicantsOverview {
  published: boolean
  applicants: number
  started: number
  completed: number
  average_percent: number
  sections: Array<{ code: string; title: string; started: number }>
}

export interface ApplicantFilters {
  org: string | null
  search: string
  min: number | null
  max: number | null
  optionIds: string[]
  includeNotStarted: boolean
  page: number
}
export const PAGE_SIZE = 25

export interface ApplicantDetail {
  profile: { id: string; stdp_id: string; full_name: string; organisations: string[] }
  progress: {
    answered: number
    total: number
    percent: number
    first_response_at: string | null
    last_modified_at: string | null
    sections: Array<{ code: string; title: string; answered: number; total: number; status: string }>
  }
  version: { code: string; name: string }
  sections: Array<{
    code: string
    title: string
    questions: Array<{
      code: string
      prompt: string
      selection: string
      status: string
      answers: string[]
      other_text: string | null
    }>
  }>
}

export interface ExportQuestion {
  code: string
  prompt: string
  section: string
}
export interface ProfileExport {
  questions: ExportQuestion[]
  applicants: Array<Record<string, string | number | null | Record<string, string>>>
  answers: Array<Record<string, string | null>>
}

export async function getOverview(org: string | null) {
  const { data, error } = await client().rpc('ad_overview', { p_org: org as string })
  if (error) throw error
  return data as unknown as ApplicantsOverview
}

export async function listApplicants(f: ApplicantFilters) {
  const { data, error } = await client().rpc('ad_list_applicants', {
    p_org: f.org as string,
    p_search: f.search.trim() || (null as unknown as string),
    p_min: f.min as number,
    p_max: f.max as number,
    p_option_ids: f.optionIds,
    p_include_not_started: f.includeNotStarted,
    p_limit: PAGE_SIZE,
    p_offset: f.page * PAGE_SIZE,
  })
  if (error) throw error
  return data
}
export type ApplicantRow = Awaited<ReturnType<typeof listApplicants>>[number]

export async function getApplicantDetail(userId: string) {
  const { data, error } = await client().rpc('ad_applicant_detail', { p_user: userId })
  if (error) throw error
  return data as unknown as ApplicantDetail
}

export async function getDistribution(org: string | null) {
  const { data, error } = await client().rpc('ad_distribution', { p_org: org as string })
  if (error) throw error
  return data
}

export async function getSimilar(userId: string, org: string | null) {
  const { data, error } = await client().rpc('ad_similar_applicants', {
    p_user: userId,
    p_org: org as string,
  })
  if (error) throw error
  return data
}

export async function exportProfiles(org: string | null, format: 'xlsx' | 'csv') {
  const { data, error } = await client().rpc('ad_export_responses', {
    p_organisation_id: org as string,
    p_format: format,
  })
  if (error) throw error
  return data as unknown as ProfileExport
}

// ---- questionnaire versions (wording and options)
export async function listVersions() {
  const { data, error } = await client().rpc('ad_list_versions')
  if (error) throw error
  return data
}
export type VersionRow = Awaited<ReturnType<typeof listVersions>>[number]

export async function getVersion(id: string) {
  const { data, error } = await client().rpc('ad_get_version', { p_version: id })
  if (error) throw error
  return data as unknown as AdVersion
}
export async function createDraft(name: string) {
  const { data, error } = await client().rpc('ad_create_draft_version', { p_name: name })
  if (error) throw error
  return data as string
}
export async function updatePrompt(questionId: string, prompt: string) {
  const { error } = await client().rpc('ad_update_question_prompt', {
    p_question_id: questionId,
    p_prompt: prompt,
  })
  if (error) throw error
}
export async function updateOptionLabel(optionId: string, label: string) {
  const { error } = await client().rpc('ad_update_option_label', { p_option_id: optionId, p_label: label })
  if (error) throw error
}
export async function addOption(questionId: string, label: string, isOther: boolean, isExclusive: boolean) {
  const { error } = await client().rpc('ad_add_option', {
    p_question_id: questionId,
    p_label: label,
    p_is_other: isOther,
    p_is_exclusive: isExclusive,
  })
  if (error) throw error
}
export async function removeOption(optionId: string) {
  const { error } = await client().rpc('ad_remove_option', { p_option_id: optionId })
  if (error) throw error
}
export async function publishVersion(id: string) {
  const { data, error } = await client().rpc('ad_publish_version', { p_version: id })
  if (error) throw error
  return data as string
}
export async function discardDraft(id: string) {
  const { error } = await client().rpc('ad_discard_draft', { p_version: id })
  if (error) throw error
}
