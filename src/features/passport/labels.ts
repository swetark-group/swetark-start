import type { Database } from '@/types/database.types'

type Enums = Database['public']['Enums']
export type EntryKind = Enums['passport_entry_kind']
export type VerificationLevel = Enums['verification_level']
export type AvailabilityStatus = Enums['availability_status']

export const ENTRY_KINDS: { value: EntryKind; label: string; plural: string }[] = [
  { value: 'education', label: 'Education', plural: 'Education' },
  { value: 'employment', label: 'Employment', plural: 'Employment' },
  { value: 'qualification', label: 'Qualification', plural: 'Qualifications' },
  { value: 'certification', label: 'External certification', plural: 'External certifications' },
  { value: 'achievement', label: 'Achievement', plural: 'Achievements' },
  { value: 'learning', label: 'Learning', plural: 'Learning history' },
]

export const AVAILABILITY_OPTIONS: { value: AvailabilityStatus; label: string }[] = [
  { value: 'immediate', label: 'Available immediately' },
  { value: 'after_notice_period', label: 'Available after notice period' },
  { value: 'open_to_opportunities', label: 'Open to opportunities' },
  { value: 'unavailable', label: 'Unavailable' },
  { value: 'freelance_project', label: 'Freelance / project work' },
  { value: 'student_internship', label: 'Student / internship' },
]

export const LEVEL_LABEL: Record<VerificationLevel, string> = {
  document_verified: 'Document-verified',
  institution_verified: 'Institution-verified',
  employer_verified: 'Employer-verified',
  swetark_verified: 'Swetark-verified',
}

export const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'contract', label: 'Contract' },
  { value: 'freelance', label: 'Freelance' },
  { value: 'internship', label: 'Internship' },
]
export const WORKING_MODES = [
  { value: 'on_site', label: 'On site' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'remote', label: 'Remote' },
]

export function availabilityLabel(status: AvailabilityStatus, noticeDays?: number | null): string {
  const base = AVAILABILITY_OPTIONS.find((o) => o.value === status)?.label ?? status
  return status === 'after_notice_period' && noticeDays != null ? `${base} (${noticeDays} days)` : base
}

export interface VerificationLike {
  field_name: string
  level: VerificationLevel
  outcome: 'verified' | 'rejected'
}

/** What the person sees per field: the latest decision, or "self-declared" when none exists. */
export function fieldBadge(v: VerificationLike | undefined): {
  text: string
  tone: 'muted' | 'success' | 'destructive'
} {
  if (!v) return { text: 'Self-declared', tone: 'muted' }
  if (v.outcome === 'rejected')
    return { text: `Not verified (${LEVEL_LABEL[v.level]} check)`, tone: 'destructive' }
  return { text: LEVEL_LABEL[v.level], tone: 'success' }
}

/**
 * One decision per item (Project Authority, 26 Dec 2026): the latest "overall" decision. Items checked before that,
 * field by field, show a rejection if there was one, else the latest check.
 */
export function itemDecision<T extends VerificationLike & { verified_at: string | null }>(
  list: T[],
): T | undefined {
  const latest = [...list].sort((a, b) => (b.verified_at ?? '').localeCompare(a.verified_at ?? ''))
  return (
    latest.find((v) => v.field_name === 'claim') ?? latest.find((v) => v.outcome === 'rejected') ?? latest[0]
  )
}

/** An external certification or qualification is "valid" until its end date passes. */
export function validity(
  validUntil: string | null | undefined,
  today = new Date(),
): 'none' | 'valid' | 'expired' {
  if (!validUntil) return 'none'
  const end = new Date(`${validUntil}T23:59:59Z`)
  return end.getTime() >= today.getTime() ? 'valid' : 'expired'
}

export function formatDateRange(start: string | null, end: string | null): string {
  const fmt = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
  if (!start && !end) return ''
  if (start && !end) return `${fmt(start)} – present`
  if (!start && end) return `until ${fmt(end)}`
  return `${fmt(start!)} – ${fmt(end!)}`
}
