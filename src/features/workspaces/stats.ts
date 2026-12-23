import type { WorkspaceKey } from '@/features/access/workspaces'
import { requireSupabase } from '@/lib/supabase'

/** One counted figure on a staff workspace dashboard. Every figure is counted from recorded rows the person may see. */
export interface StatDef {
  key: string
  label: string
  hint: string
  /** Where the figure leads, when a page lists the records. */
  to?: string
  count: () => Promise<number>
}

type CountResult = PromiseLike<{ count: number | null; error: { message: string } | null }>

async function n(q: CountResult): Promise<number> {
  const { count, error } = await q
  if (error) throw new Error(error.message)
  return count ?? 0
}
const head = { count: 'exact', head: true } as const

export const WORKSPACE_STATS: Partial<Record<WorkspaceKey, StatDef[]>> = {
  support: [
    {
      key: 'members_active',
      label: 'Active members',
      hint: 'People with an active membership you can see',
      to: '/admin/people',
      count: () =>
        n(requireSupabase().from('organisation_memberships').select('id', head).eq('status', 'active')),
    },
  ],
  learning: [
    {
      key: 'programmes_published',
      label: 'Published programmes',
      hint: 'Open to learners',
      to: '/admin/programmes',
      count: () => n(requireSupabase().from('programmes').select('id', head).eq('status', 'published')),
    },
    {
      key: 'programmes_draft',
      label: 'Draft programmes',
      hint: 'Not yet visible to learners',
      to: '/admin/programmes',
      count: () => n(requireSupabase().from('programmes').select('id', head).eq('status', 'draft')),
    },
    {
      key: 'enrolments_active',
      label: 'Active enrolments',
      hint: 'Learners currently enrolled',
      to: '/admin/enrolments',
      count: () => n(requireSupabase().from('enrolments').select('id', head).eq('status', 'active')),
    },
    {
      key: 'enrolments_completed',
      label: 'Completed enrolments',
      hint: 'Finished a programme',
      to: '/admin/enrolments',
      count: () => n(requireSupabase().from('enrolments').select('id', head).eq('status', 'completed')),
    },
    {
      key: 'sessions_upcoming',
      label: 'Upcoming sessions',
      hint: 'Scheduled, not yet started',
      to: '/admin/schedule',
      count: () =>
        n(
          requireSupabase()
            .from('course_sessions')
            .select('id', head)
            .eq('status', 'scheduled')
            .gte('starts_at', new Date().toISOString()),
        ),
    },
    {
      key: 'remedial_assigned',
      label: 'Open remedial plans',
      hint: 'Assigned and not yet done',
      to: '/admin/remedial-plans',
      count: () => n(requireSupabase().from('remedial_plans').select('id', head).eq('status', 'assigned')),
    },
  ],
  faculty: [
    {
      key: 'faculty_applied',
      label: 'Applications waiting',
      hint: 'Waiting for a decision',
      to: '/admin/faculty',
      count: () =>
        n(requireSupabase().from('faculty_profiles').select('user_id', head).eq('status', 'applied')),
    },
    {
      key: 'faculty_active',
      label: 'Active faculty',
      hint: 'Approved and active',
      to: '/admin/faculty',
      count: () =>
        n(requireSupabase().from('faculty_profiles').select('user_id', head).eq('status', 'active')),
    },
    {
      key: 'faculty_allocations',
      label: 'Course allocations',
      hint: 'Active faculty-to-course allocations',
      to: '/admin/faculty',
      count: () => n(requireSupabase().from('faculty_allocations').select('id', head).eq('status', 'active')),
    },
  ],
  assessment: [
    {
      key: 'results_recorded',
      label: 'Current results recorded',
      hint: 'Latest result per learner and assessment',
      to: '/admin/assessments',
      count: () => n(requireSupabase().from('assessment_results').select('id', head).eq('is_current', true)),
    },
    {
      key: 'results_passed',
      label: 'Current results passed',
      hint: 'Outcome pass',
      to: '/admin/assessments',
      count: () =>
        n(
          requireSupabase()
            .from('assessment_results')
            .select('id', head)
            .eq('is_current', true)
            .eq('outcome', 'pass'),
        ),
    },
    {
      key: 'results_failed',
      label: 'Current results not passed',
      hint: 'Outcome fail',
      to: '/admin/assessments',
      count: () =>
        n(
          requireSupabase()
            .from('assessment_results')
            .select('id', head)
            .eq('is_current', true)
            .eq('outcome', 'fail'),
        ),
    },
    {
      key: 'attempts_in_progress',
      label: 'Exams in progress',
      hint: 'Started and not yet submitted',
      count: () => n(requireSupabase().from('exam_attempts').select('id', head).eq('status', 'in_progress')),
    },
  ],
  certification: [
    {
      key: 'certificates_issued',
      label: 'Valid certificates',
      hint: 'Issued and not revoked',
      to: '/admin/certification',
      count: () => n(requireSupabase().from('certificates').select('id', head).eq('status', 'issued')),
    },
    {
      key: 'certificates_revoked',
      label: 'Revoked certificates',
      hint: 'Withdrawn with a recorded reason',
      to: '/admin/certification',
      count: () => n(requireSupabase().from('certificates').select('id', head).eq('status', 'revoked')),
    },
  ],
  verification: [
    {
      key: 'documents_waiting',
      label: 'Documents waiting',
      hint: 'Submitted or under review',
      to: '/passport-review',
      count: () =>
        n(
          requireSupabase()
            .from('documents')
            .select('id', head)
            .eq('status', 'active')
            .in('verification_status', ['submitted', 'under_review']),
        ),
    },
    {
      key: 'documents_verified',
      label: 'Documents verified',
      hint: 'Checked and accepted',
      to: '/passport-review',
      count: () =>
        n(
          requireSupabase()
            .from('documents')
            .select('id', head)
            .eq('status', 'active')
            .eq('verification_status', 'verified'),
        ),
    },
    {
      key: 'documents_rejected',
      label: 'Documents rejected',
      hint: 'Checked and not accepted',
      to: '/passport-review',
      count: () =>
        n(
          requireSupabase()
            .from('documents')
            .select('id', head)
            .eq('status', 'active')
            .eq('verification_status', 'rejected'),
        ),
    },
    {
      key: 'verifications_recorded',
      label: 'Verifications recorded',
      hint: 'Passport check decisions on file',
      to: '/passport-review',
      count: () => n(requireSupabase().from('passport_verifications').select('id', head)),
    },
  ],
}
