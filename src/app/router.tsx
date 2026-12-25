import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import {
  RedirectIfAuthenticated,
  RequireAnyWorkspace,
  RequireAuth,
  RequireDeveloper,
  RequirePermission,
  RequireWorkspace,
} from '@/features/auth/guards'
import { getWorkspace, type WorkspaceKey } from '@/features/access/workspaces'
import { AuthLayout } from '@/layouts/AuthLayout'
import type { RouteHandle } from '@/layouts/Breadcrumbs'
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage'
import { HomeEntry } from '@/features/home/HomeEntry'
import { HomePage } from '@/pages/home/HomePage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage'
import { VerifyMfaPage } from '@/pages/auth/VerifyMfaPage'
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage'
import { PublicVerifyPage } from '@/pages/system/PublicVerifyPage'
import { PrivacyPage, TermsPage } from '@/pages/system/LegalPages'
import { NotFoundPage } from '@/pages/system/NotFoundPage'
// UPI-TRIAL START
import { upiTrialEnabled } from '@/upi-payment/flag'
import { upiTrialAdminRoutes, upiTrialParticipantRoutes } from '@/upi-payment/routes'
// UPI-TRIAL END
import { AppHome } from './AppHome'
import { AuthenticatedShell } from './AuthenticatedShell'
import { GenericWorkspaceRoute } from './GenericWorkspaceRoute'
import { RouteError } from './RouteError'

/** Code-split authenticated pages; each loads on first visit. */
function page<M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M & string) {
  return async () => {
    const m = await load()
    return { Component: m[name] as React.ComponentType }
  }
}

/** Staff workspaces that have their own home page and open the shared tools under /admin. */
const STAFF_WORKSPACES = [
  'learning',
  'faculty',
  'assessment',
  'certification',
  'verification',
  'support',
] as const
const ADMIN_TOOL_WORKSPACES: WorkspaceKey[] = ['admin', 'audit', ...STAFF_WORKSPACES]

const crumb = (c: RouteHandle['crumb']): RouteHandle => ({ crumb: c })

/**
 * Single application, single URL space. Every module is added here under the
 * same domain — no separate standalone sites (Master Instruction §21).
 */
export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      // Public legal pages: no sign-in needed (also used for the Google consent screen).
      { path: 'privacy', element: <PrivacyPage /> },
      { path: 'terms', element: <TermsPage /> },
      // The Home page: what anyone sees first. People who are already signed in go straight to their workspace.
      {
        element: <HomeEntry />,
        children: [{ index: true, element: <HomePage /> }],
      },
      {
        element: <AuthLayout />,
        children: [
          {
            element: <RedirectIfAuthenticated />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
              { path: 'register/student', element: <RegisterPage student /> },
              { path: 'forgot-password', element: <ForgotPasswordPage /> },
              { path: 'verify-email', element: <VerifyEmailPage /> },
            ],
          },
          // Reached from the e-mailed recovery link (a recovery session exists).
          { path: 'reset-password', element: <ResetPasswordPage /> },
          { path: 'verify-mfa', element: <VerifyMfaPage /> },
          // Public: certificate check by random code, no sign-in (PD-09.5).
          { path: 'verify/:code', element: <PublicVerifyPage /> },
        ],
      },
      // Hidden developer panel: no link, no menu entry. Everyone else gets the normal "page not found".
      {
        path: 'developer',
        element: <RequireDeveloper />,
        children: [
          {
            element: <AuthenticatedShell />,
            children: [
              {
                index: true,
                lazy: page(() => import('@/pages/developer/DeveloperPage'), 'DeveloperPage'),
              },
            ],
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AuthenticatedShell />,
            children: [
              { path: 'app', element: <AppHome /> },
              {
                path: 'admin',
                // Staff workspaces (learning, faculty, assessment, certification, verification) open the same tools;
                // every page below still checks its own permission, and the database is the authority.
                element: <RequireAnyWorkspace workspaces={ADMIN_TOOL_WORKSPACES} />,
                handle: crumb('Administration'),
                children: [
                  {
                    element: <RequireWorkspace workspace="admin" />,
                    children: [
                      {
                        index: true,
                        lazy: page(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage'),
                      },
                    ],
                  },
                  // UPI-TRIAL START
                  ...(upiTrialEnabled ? upiTrialAdminRoutes : []),
                  // UPI-TRIAL END
                  {
                    element: <RequirePermission permission="admin.users.read" />,
                    children: [
                      {
                        path: 'people',
                        lazy: page(() => import('@/pages/admin/AdminPeoplePage'), 'AdminPeoplePage'),
                        handle: crumb('People & roles'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="masterdata.read" />,
                    children: [
                      {
                        path: 'master-data',
                        lazy: page(() => import('@/pages/admin/AdminMasterDataPage'), 'AdminMasterDataPage'),
                        handle: crumb('Master data'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="admin.memberships.manage" />,
                    children: [
                      {
                        path: 'invitations',
                        lazy: page(
                          () => import('@/pages/admin/AdminInvitationsPage'),
                          'AdminInvitationsPage',
                        ),
                        handle: crumb('Invitations'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="admin.roles.assign" />,
                    children: [
                      {
                        path: 'approvals',
                        lazy: page(() => import('@/pages/admin/AdminApprovalsPage'), 'AdminApprovalsPage'),
                        handle: crumb('Approvals'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="admin.storage.cleanup" />,
                    children: [
                      {
                        path: 'storage-cleanup',
                        lazy: page(
                          () => import('@/pages/admin/AdminStorageCleanupPage'),
                          'AdminStorageCleanupPage',
                        ),
                        handle: crumb('Orphan uploads'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="admin.roles.assign" />,
                    children: [
                      {
                        path: 'student-requests',
                        lazy: page(
                          () => import('@/pages/admin/AdminStudentRequestsPage'),
                          'AdminStudentRequestsPage',
                        ),
                        handle: crumb('Student requests'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="learning.manage" />,
                    children: [
                      {
                        path: 'programmes',
                        lazy: page(() => import('@/pages/admin/AdminLearningPage'), 'AdminLearningPage'),
                        handle: crumb('Programmes'),
                      },
                      {
                        path: 'course-builder',
                        lazy: page(() => import('@/pages/admin/CourseBuilderPage'), 'CourseBuilderPage'),
                        handle: crumb('Course builder'),
                      },
                      {
                        path: 'schedule',
                        lazy: page(() => import('@/pages/admin/AdminSchedulePage'), 'AdminSchedulePage'),
                        handle: crumb('Schedule and pathways'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="learning.enrolments.manage" />,
                    children: [
                      {
                        path: 'enrolments',
                        lazy: page(() => import('@/pages/admin/AdminEnrolmentsPage'), 'AdminEnrolmentsPage'),
                        handle: crumb('Enrolments'),
                      },
                      {
                        path: 'remedial-plans',
                        lazy: page(() => import('@/pages/admin/RemedialPlansPage'), 'RemedialPlansPage'),
                        handle: crumb('Remedial plans'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="faculty.manage" />,
                    children: [
                      {
                        path: 'faculty',
                        lazy: page(() => import('@/pages/admin/AdminFacultyPage'), 'AdminFacultyPage'),
                        handle: crumb('Faculty'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="partnerships.read" />,
                    children: [
                      {
                        path: 'partnerships',
                        lazy: page(
                          () => import('@/pages/admin/AdminPartnershipsPage'),
                          'AdminPartnershipsPage',
                        ),
                        handle: crumb('Partnerships'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="assessment.record" />,
                    children: [
                      {
                        path: 'assessments',
                        lazy: page(() => import('@/pages/admin/AdminAssessmentPage'), 'AdminAssessmentPage'),
                        handle: crumb('Assessments'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="certification.design.manage" />,
                    children: [
                      {
                        path: 'certificate-designs',
                        lazy: page(
                          () => import('@/pages/admin/AdminCertificateDesignsPage'),
                          'AdminCertificateDesignsPage',
                        ),
                        handle: crumb('Certificate designs'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="certification.read" />,
                    children: [
                      {
                        path: 'certification',
                        lazy: page(
                          () => import('@/pages/admin/AdminCertificationPage'),
                          'AdminCertificationPage',
                        ),
                        handle: crumb('Certification'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="learning.enrolments.manage" />,
                    children: [
                      {
                        path: 'progress',
                        lazy: page(() => import('@/pages/admin/AdminProgressPage'), 'AdminProgressPage'),
                        handle: crumb('Progress'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="automation.run" />,
                    children: [
                      {
                        path: 'reminders',
                        lazy: page(() => import('@/pages/admin/AdminRemindersPage'), 'AdminRemindersPage'),
                        handle: crumb('Reminders'),
                      },
                      {
                        path: 'email',
                        lazy: page(() => import('@/pages/admin/AdminEmailPage'), 'AdminEmailPage'),
                        handle: crumb('E-mail'),
                      },
                      {
                        path: 'system',
                        lazy: page(() => import('@/pages/admin/AdminSystemPage'), 'AdminSystemPage'),
                        handle: crumb('System health'),
                      },
                      {
                        path: 'jobs',
                        lazy: page(() => import('@/pages/admin/AdminJobsPage'), 'AdminJobsPage'),
                        handle: crumb('Background jobs'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="students.export" />,
                    children: [
                      {
                        path: 'student-data',
                        lazy: page(() => import('@/pages/shared/StudentDataPage'), 'StudentDataPage'),
                        handle: crumb('Student data'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="applicant_profile.read" />,
                    children: [
                      {
                        path: 'applicant-profiles',
                        lazy: page(
                          () => import('@/pages/admin/ApplicantProfilesPage'),
                          'ApplicantProfilesPage',
                        ),
                        handle: crumb('Applicant profiles'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="applicant_profile.manage" />,
                    children: [
                      {
                        path: 'applicant-questionnaire',
                        lazy: page(
                          () => import('@/pages/admin/ApplicantQuestionnairePage'),
                          'ApplicantQuestionnairePage',
                        ),
                        handle: crumb('Know Yourself questionnaire'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="programme.assign" />,
                    children: [
                      {
                        path: 'programme-assignments',
                        lazy: page(
                          () => import('@/pages/admin/ProgrammeAssignmentsPage'),
                          'ProgrammeAssignmentsPage',
                        ),
                        handle: crumb('Programme assignments'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="competency.manage" />,
                    children: [
                      {
                        path: 'competency',
                        lazy: page(() => import('@/pages/admin/AdminCompetencyPage'), 'AdminCompetencyPage'),
                        handle: crumb('Competency'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="admin.settings.manage" />,
                    children: [
                      {
                        path: 'settings',
                        lazy: page(() => import('@/pages/admin/AdminSettingsPage'), 'AdminSettingsPage'),
                        handle: crumb('Configuration'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="admin.organisation.settings" />,
                    children: [
                      {
                        path: 'organisation-settings',
                        lazy: page(
                          () => import('@/pages/admin/OrganisationSettingsPage'),
                          'OrganisationSettingsPage',
                        ),
                        handle: crumb('Organisation settings'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="admin.organisations.read" />,
                    children: [
                      {
                        path: 'organisations',
                        lazy: page(
                          () => import('@/pages/admin/AdminOrganisationsPage'),
                          'AdminOrganisationsPage',
                        ),
                        handle: crumb('Organisations'),
                      },
                    ],
                  },
                ],
              },
              {
                path: 'management',
                element: <RequireWorkspace workspace="management" />,
                handle: crumb('Management'),
                children: [
                  { index: true, element: <Navigate to="/management/dashboard" replace /> },
                  {
                    element: <RequirePermission permission="management.read" />,
                    children: [
                      {
                        path: 'dashboard',
                        lazy: page(
                          () => import('@/pages/management/ManagementDashboardPage'),
                          'ManagementDashboardPage',
                        ),
                        handle: crumb('Dashboard'),
                      },
                      {
                        path: 'overview',
                        lazy: page(
                          () => import('@/pages/management/ManagementOverviewPage'),
                          'ManagementOverviewPage',
                        ),
                        handle: crumb('Overview'),
                      },
                      {
                        path: 'trends',
                        lazy: page(() => import('@/pages/management/TrendsPage'), 'TrendsPage'),
                        handle: crumb('Trends'),
                      },
                      {
                        path: 'kpi',
                        lazy: page(() => import('@/pages/management/KpiPage'), 'KpiPage'),
                        handle: crumb('KPI scorecard'),
                      },
                      {
                        path: 'geography',
                        lazy: page(() => import('@/pages/management/GeographyPage'), 'GeographyPage'),
                        handle: crumb('Geography'),
                      },
                      {
                        path: 'exports',
                        lazy: page(
                          () => import('@/pages/management/ScheduledExportsPage'),
                          'ScheduledExportsPage',
                        ),
                        handle: crumb('Scheduled exports'),
                      },
                      {
                        element: <RequirePermission permission="students.export" />,
                        children: [
                          {
                            path: 'student-data',
                            lazy: page(() => import('@/pages/shared/StudentDataPage'), 'StudentDataPage'),
                            handle: crumb('Student data'),
                          },
                        ],
                      },
                      {
                        element: <RequirePermission permission="applicant_profile.read" />,
                        children: [
                          {
                            path: 'applicant-profiles',
                            lazy: page(
                              () => import('@/pages/admin/ApplicantProfilesPage'),
                              'ApplicantProfilesPage',
                            ),
                            handle: crumb('Applicant profiles'),
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
              {
                path: 'finance',
                element: <RequireWorkspace workspace="finance" />,
                handle: crumb('Finance'),
                children: [
                  {
                    index: true,
                    lazy: async () => {
                      const m = await import('@/pages/workspace/StaffWorkspacePage')
                      return { Component: () => <m.StaffWorkspacePage workspace="finance" /> }
                    },
                  },
                  {
                    element: <RequirePermission permission="commercial.read" />,
                    children: [
                      {
                        path: 'invoices',
                        lazy: page(() => import('@/pages/finance/InvoicesPage'), 'InvoicesPage'),
                        handle: crumb('Invoices'),
                      },
                      {
                        path: 'pricing',
                        lazy: page(() => import('@/pages/finance/PricingPage'), 'PricingPage'),
                        handle: crumb('Fees and tax'),
                      },
                      {
                        path: 'quotations',
                        lazy: page(() => import('@/pages/finance/QuotationsPage'), 'QuotationsPage'),
                        handle: crumb('Quotations'),
                      },
                      {
                        path: 'adjustments',
                        lazy: page(() => import('@/pages/finance/AdjustmentsPage'), 'AdjustmentsPage'),
                        handle: crumb('Credit notes and refunds'),
                      },
                      {
                        path: 'online-payments',
                        lazy: page(() => import('@/pages/finance/OnlinePaymentsPage'), 'OnlinePaymentsPage'),
                        handle: crumb('Online payments'),
                      },
                      {
                        path: 'subscriptions',
                        lazy: page(() => import('@/pages/finance/SubscriptionsPage'), 'SubscriptionsPage'),
                        handle: crumb('Subscriptions'),
                      },
                      {
                        path: 'revenue',
                        lazy: page(() => import('@/pages/finance/RevenuePage'), 'RevenuePage'),
                        handle: crumb('Revenue recognition'),
                      },
                    ],
                  },
                ],
              },
              {
                path: 'partner',
                element: <RequireWorkspace workspace="partner" />,
                handle: crumb('Partner'),
                children: [
                  {
                    index: true,
                    lazy: page(() => import('@/pages/partner/PartnerPage'), 'PartnerPage'),
                  },
                ],
              },
              {
                path: 'commercial',
                element: <RequireWorkspace workspace="commercial" />,
                handle: crumb('Commercial'),
                children: [
                  {
                    index: true,
                    lazy: async () => {
                      const m = await import('@/pages/workspace/StaffWorkspacePage')
                      return { Component: () => <m.StaffWorkspacePage workspace="commercial" /> }
                    },
                  },
                  {
                    element: <RequirePermission permission="commercial.read" />,
                    children: [
                      {
                        path: 'invoices',
                        lazy: page(() => import('@/pages/finance/InvoicesPage'), 'InvoicesPage'),
                        handle: crumb('Invoices'),
                      },
                    ],
                  },
                ],
              },
              {
                path: 'employer',
                element: <RequireWorkspace workspace="employer" />,
                handle: crumb('Employer'),
                children: [
                  {
                    index: true,
                    lazy: async () => {
                      const m = await import('@/pages/workspace/StaffWorkspacePage')
                      return { Component: () => <m.StaffWorkspacePage workspace="employer" /> }
                    },
                  },
                  {
                    element: <RequirePermission permission="opportunities.manage" />,
                    children: [
                      {
                        path: 'opportunities',
                        lazy: page(
                          () => import('@/pages/employer/EmployerOpportunitiesPage'),
                          'EmployerOpportunitiesPage',
                        ),
                        handle: crumb('Opportunities'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="passport.verify.employer" />,
                    children: [
                      {
                        path: 'verifications',
                        lazy: page(
                          () => import('@/pages/employer/EmployerVerificationsPage'),
                          'EmployerVerificationsPage',
                        ),
                        handle: crumb('Confirm claims'),
                      },
                    ],
                  },
                ],
              },
              {
                path: 'participant',
                element: <RequireWorkspace workspace="participant" />,
                handle: crumb('Participant'),
                children: [
                  // UPI-TRIAL START
                  ...(upiTrialEnabled ? upiTrialParticipantRoutes : []),
                  // UPI-TRIAL END
                  {
                    index: true,
                    lazy: page(
                      () => import('@/pages/participant/ParticipantDashboardPage'),
                      'ParticipantDashboardPage',
                    ),
                  },
                  {
                    element: <RequirePermission permission="faculty.apply" />,
                    children: [
                      {
                        path: 'faculty',
                        lazy: page(() => import('@/pages/participant/FacultyPage'), 'FacultyPage'),
                        handle: crumb('Faculty'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="applicant_profile.self" />,
                    children: [
                      {
                        path: 'know-yourself',
                        lazy: page(() => import('@/pages/participant/KnowYourselfPage'), 'KnowYourselfPage'),
                        handle: crumb('Know Yourself'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="learning.enrol" />,
                    children: [
                      {
                        path: 'certification',
                        lazy: page(
                          () => import('@/pages/participant/CertificationPage'),
                          'CertificationPage',
                        ),
                        handle: crumb('Certification'),
                      },
                      {
                        path: 'certification/:certificateId',
                        lazy: page(() => import('@/pages/participant/CertificatePage'), 'CertificatePage'),
                        handle: crumb('Certificate'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="learning.enrol" />,
                    children: [
                      {
                        path: 'exams',
                        lazy: page(() => import('@/pages/participant/ExamsPage'), 'ExamsPage'),
                        handle: crumb('My exams'),
                      },
                      {
                        path: 'assistant',
                        lazy: page(() => import('@/pages/participant/AssistantPage'), 'AssistantPage'),
                        handle: crumb('Study assistant'),
                      },
                      {
                        path: 'learning-plan',
                        lazy: page(() => import('@/pages/participant/LearningPlanPage'), 'LearningPlanPage'),
                        handle: crumb('Learning plan'),
                      },
                      {
                        path: 'courses',
                        lazy: page(() => import('@/pages/participant/CoursesPage'), 'CoursesPage'),
                        handle: crumb('Courses'),
                      },
                      {
                        path: 'student-status',
                        lazy: page(
                          () => import('@/pages/participant/StudentStatusPage'),
                          'StudentStatusPage',
                        ),
                        handle: crumb('Student status'),
                      },
                      {
                        path: 'study-material',
                        lazy: page(
                          () => import('@/pages/participant/StudyMaterialPage'),
                          'StudyMaterialPage',
                        ),
                        handle: crumb('Study material'),
                      },
                      {
                        path: 'mock-tests',
                        lazy: page(() => import('@/pages/participant/MockTestsPage'), 'MockTestsPage'),
                        handle: crumb('Mock tests'),
                      },
                      {
                        path: 'mock-tests/:mockId',
                        lazy: page(() => import('@/pages/participant/MockTestsPage'), 'MockTestRunPage'),
                        handle: crumb('Mock test'),
                      },
                      {
                        path: 'exams/:assessmentId/instructions',
                        lazy: page(
                          () => import('@/pages/participant/ExamInstructionsPage'),
                          'ExamInstructionsPage',
                        ),
                        handle: crumb('Exam instructions'),
                      },
                      {
                        path: 'exams/:attemptId',
                        lazy: page(() => import('@/pages/participant/ExamTakePage'), 'ExamTakePage'),
                        handle: crumb('Exam'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="learning.enrol" />,
                    children: [
                      {
                        path: 'invoices',
                        lazy: page(() => import('@/pages/participant/MyInvoicesPage'), 'MyInvoicesPage'),
                        handle: crumb('My invoices'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="employment.apply" />,
                    children: [
                      {
                        path: 'opportunities',
                        lazy: page(
                          () => import('@/pages/participant/OpportunitiesPage'),
                          'OpportunitiesPage',
                        ),
                        handle: crumb('Opportunities'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="learning.enrol" />,
                    children: [
                      {
                        path: 'learning',
                        lazy: page(() => import('@/pages/participant/LearningPage'), 'LearningPage'),
                        handle: crumb('My learning'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="passport.self.manage" />,
                    children: [
                      {
                        path: 'competency',
                        lazy: page(() => import('@/pages/participant/CompetencyPage'), 'CompetencyPage'),
                        handle: crumb('My competency gaps'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="passport.self.manage" />,
                    children: [
                      {
                        path: 'passport',
                        lazy: page(() => import('@/pages/participant/PassportPage'), 'PassportPage'),
                        handle: crumb('My passport'),
                      },
                      {
                        path: 'passport/print',
                        lazy: page(
                          () => import('@/pages/participant/PassportPrintPage'),
                          'PassportPrintPage',
                        ),
                        handle: crumb('Printable passport'),
                      },
                    ],
                  },
                  {
                    element: <RequirePermission permission="documents.self.manage" />,
                    children: [
                      {
                        path: 'documents',
                        lazy: page(() => import('@/pages/participant/DocumentsPage'), 'DocumentsPage'),
                        handle: crumb('My documents'),
                      },
                    ],
                  },
                ],
              },
              {
                path: 'audit',
                handle: crumb('Audit'),
                children: [
                  {
                    element: <RequireWorkspace workspace="audit" />,
                    children: [
                      {
                        index: true,
                        lazy: async () => {
                          const m = await import('@/pages/workspace/StaffWorkspacePage')
                          return { Component: () => <m.StaffWorkspacePage workspace="audit" /> }
                        },
                      },
                    ],
                  },
                  {
                    path: 'trail',
                    element: <RequirePermission permission="audit.read" />,
                    handle: crumb('Audit trail'),
                    children: [
                      {
                        index: true,
                        lazy: page(() => import('@/pages/audit/AuditTrailPage'), 'AuditTrailPage'),
                      },
                    ],
                  },
                ],
              },
              ...STAFF_WORKSPACES.map((w) => ({
                path: w,
                element: <RequireWorkspace workspace={w} />,
                handle: crumb(getWorkspace(w)?.label ?? 'Workspace'),
                children: [
                  {
                    index: true,
                    lazy: async () => {
                      const m = await import('@/pages/workspace/StaffWorkspacePage')
                      return { Component: () => <m.StaffWorkspacePage workspace={w} /> }
                    },
                  },
                  ...(w === 'faculty'
                    ? [
                        {
                          element: <RequirePermission permission="faculty.apply" />,
                          children: [
                            {
                              path: 'profile',
                              lazy: page(() => import('@/pages/participant/FacultyPage'), 'FacultyPage'),
                              handle: crumb('My faculty profile'),
                            },
                          ],
                        },
                        {
                          element: <RequirePermission permission="faculty.participants.read" />,
                          children: [
                            {
                              path: 'participants',
                              lazy: page(
                                () => import('@/pages/participant/FacultyParticipantsPage'),
                                'FacultyParticipantsPage',
                              ),
                              handle: crumb('My participants'),
                            },
                          ],
                        },
                      ]
                    : []),
                ],
              })),
              {
                path: 'workspace/:workspaceKey',
                element: <GenericWorkspaceRoute />,
                handle: crumb((p) => getWorkspace(p.workspaceKey)?.label ?? 'Workspace'),
                children: [
                  {
                    index: true,
                    lazy: page(() => import('@/pages/workspace/WorkspaceHomePage'), 'WorkspaceHomePage'),
                  },
                ],
              },
              {
                path: 'passport-review',
                element: <RequirePermission permission="passport.read" />,
                handle: crumb('Passport review'),
                children: [
                  {
                    index: true,
                    lazy: page(() => import('@/pages/passport/PassportReviewPage'), 'PassportReviewPage'),
                  },
                ],
              },
              {
                path: 'notifications',
                lazy: page(() => import('@/pages/account/NotificationsPage'), 'NotificationsPage'),
                handle: crumb('Notifications'),
              },
              {
                path: 'account/settings',
                lazy: page(() => import('@/pages/account/SettingsPage'), 'SettingsPage'),
                handle: crumb('My settings'),
              },
              {
                path: 'account/security',
                lazy: page(() => import('@/pages/account/SecurityPage'), 'SecurityPage'),
                handle: crumb('Security'),
              },
              {
                path: 'account/profile',
                lazy: page(() => import('@/pages/account/ProfilePage'), 'ProfilePage'),
                handle: crumb('My profile'),
              },
              {
                path: 'modules',
                handle: crumb('Module register'),
                children: [
                  {
                    index: true,
                    lazy: page(() => import('@/pages/modules/ModuleRegisterPage'), 'ModuleRegisterPage'),
                  },
                  {
                    path: ':moduleCode',
                    lazy: page(() => import('@/pages/modules/ModuleDetailPage'), 'ModuleDetailPage'),
                    handle: crumb((p) => p.moduleCode ?? 'Module'),
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]

// The app may be served from a sub-path (GitHub Pages: /<repository>/); Vite exposes it as BASE_URL.
export const createRouter = () =>
  createBrowserRouter(routes, { basename: import.meta.env.BASE_URL.replace(/\/+$/, '') || '/' })
