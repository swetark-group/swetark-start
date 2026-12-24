import type { WorkspaceKey } from '@/features/access/workspaces'
import { requireSupabase } from '@/lib/supabase'
import { listUpiOrdersForReview } from '@/upi-payment/service'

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
  finance: [
    {
      key: 'invoices_draft',
      label: 'Draft invoices',
      hint: 'Not yet issued',
      to: '/finance/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'draft')),
    },
    {
      key: 'invoices_issued',
      label: 'Issued, unpaid',
      hint: 'Issued and nothing received yet',
      to: '/finance/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'issued')),
    },
    {
      key: 'invoices_part_paid',
      label: 'Part paid',
      hint: 'Some money received, a balance remains',
      to: '/finance/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'part_paid')),
    },
    {
      key: 'invoices_paid',
      label: 'Paid invoices',
      hint: 'Settled in full',
      to: '/finance/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'paid')),
    },
    {
      key: 'payments_unreconciled',
      label: 'Payments to reconcile',
      hint: 'Recorded, not yet confirmed as received, and not reversed',
      to: '/finance/invoices',
      count: () =>
        n(
          requireSupabase()
            .from('payments')
            .select('id', head)
            .is('reconciled_at', null)
            .is('reversed_at', null),
        ),
    },
    {
      key: 'quotations_sent',
      label: 'Quotations sent',
      hint: 'Waiting for the customer',
      to: '/finance/quotations',
      count: () => n(requireSupabase().from('quotations').select('id', head).eq('status', 'sent')),
    },
    {
      key: 'credit_notes_requested',
      label: 'Credit notes to decide',
      hint: 'Requested and waiting for a second person',
      to: '/finance/adjustments',
      count: () => n(requireSupabase().from('credit_notes').select('id', head).eq('status', 'requested')),
    },
    {
      key: 'refunds_requested',
      label: 'Refunds to decide',
      hint: 'Requested and waiting for a second person',
      to: '/finance/adjustments',
      count: () => n(requireSupabase().from('refunds').select('id', head).eq('status', 'requested')),
    },
    {
      key: 'upi_pending',
      label: 'UPI payments to review',
      hint: 'Paid by the learner, waiting for your approval',
      to: '/finance/online-payments',
      count: async () => (await listUpiOrdersForReview('pending_review')).length,
    },
  ],
  commercial: [
    {
      key: 'invoices_draft',
      label: 'Draft invoices',
      hint: 'Not yet issued',
      to: '/commercial/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'draft')),
    },
    {
      key: 'invoices_issued',
      label: 'Issued, unpaid',
      hint: 'Issued and nothing received yet',
      to: '/commercial/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'issued')),
    },
    {
      key: 'invoices_part_paid',
      label: 'Part paid',
      hint: 'Some money received, a balance remains',
      to: '/commercial/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'part_paid')),
    },
    {
      key: 'invoices_paid',
      label: 'Paid invoices',
      hint: 'Settled in full',
      to: '/commercial/invoices',
      count: () => n(requireSupabase().from('invoices').select('id', head).eq('status', 'paid')),
    },
    {
      key: 'payments_unreconciled',
      label: 'Payments to reconcile',
      hint: 'Recorded, not yet confirmed as received, and not reversed',
      to: '/commercial/invoices',
      count: () =>
        n(
          requireSupabase()
            .from('payments')
            .select('id', head)
            .is('reconciled_at', null)
            .is('reversed_at', null),
        ),
    },
  ],
  employer: [
    {
      key: 'opportunities_open',
      label: 'Open opportunities',
      hint: 'Visible to people who have given consent',
      to: '/employer/opportunities',
      count: () => n(requireSupabase().from('opportunities').select('id', head).eq('status', 'open')),
    },
    {
      key: 'opportunities_draft',
      label: 'Draft opportunities',
      hint: 'Not yet published',
      to: '/employer/opportunities',
      count: () => n(requireSupabase().from('opportunities').select('id', head).eq('status', 'draft')),
    },
    {
      key: 'applications_new',
      label: 'New applications',
      hint: 'Applied, not yet decided',
      to: '/employer/opportunities',
      count: () => n(requireSupabase().from('applications').select('id', head).eq('status', 'applied')),
    },
    {
      key: 'applications_shortlisted',
      label: 'Shortlisted',
      hint: 'Candidates you shortlisted',
      to: '/employer/opportunities',
      count: () => n(requireSupabase().from('applications').select('id', head).eq('status', 'shortlisted')),
    },
    {
      key: 'applications_placed',
      label: 'Placed',
      hint: 'Candidates who took a role',
      to: '/employer/opportunities',
      count: () => n(requireSupabase().from('applications').select('id', head).eq('status', 'placed')),
    },
    {
      key: 'claims_to_confirm',
      label: 'Claims to confirm',
      hint: 'People asked you to confirm their employment',
      to: '/employer/verifications',
      count: () =>
        n(
          requireSupabase()
            .from('employer_verification_requests')
            .select('id', head)
            .eq('status', 'requested'),
        ),
    },
  ],
  audit: [
    {
      key: 'events_day',
      label: 'Changes in the last 24 hours',
      hint: 'Recorded in the audit trail',
      to: '/audit/trail',
      count: () =>
        n(
          requireSupabase()
            .from('audit_events')
            .select('id', head)
            .gte('occurred_at', new Date(Date.now() - 24 * 3600 * 1000).toISOString()),
        ),
    },
    {
      key: 'events_week',
      label: 'Changes in the last 7 days',
      hint: 'Recorded in the audit trail',
      to: '/audit/trail',
      count: () =>
        n(
          requireSupabase()
            .from('audit_events')
            .select('id', head)
            .gte('occurred_at', new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()),
        ),
    },
    {
      key: 'events_deletes',
      label: 'Deletions in the last 7 days',
      hint: 'Rows removed (never people, roles, documents or audit rows)',
      to: '/audit/trail',
      count: () =>
        n(
          requireSupabase()
            .from('audit_events')
            .select('id', head)
            .eq('action', 'DELETE')
            .gte('occurred_at', new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString()),
        ),
    },
    {
      key: 'student_downloads',
      label: 'Student data downloads',
      hint: 'Every download is on record',
      to: '/audit/trail',
      count: () => n(requireSupabase().from('data_export_log').select('id', head)),
    },
  ],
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
