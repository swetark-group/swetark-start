import {
  FileSpreadsheet,
  Mail,
  CalendarDays,
  Sparkles,
  Award,
  BadgeCheck,
  BarChart3,
  Blocks,
  BookOpen,
  Briefcase,
  Building2,
  ClipboardCheck,
  Database,
  Eraser,
  FileSearch,
  FileText,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  LifeBuoy,
  MailPlus,
  Landmark,
  Receipt,
  ScrollText,
  Shield,
  SlidersHorizontal,
  TrendingUp,
  UserRound,
  Users,
  Compass,
  type LucideIcon,
} from 'lucide-react'
import type { ModuleCode } from '@/modules/registry'
// UPI-TRIAL START
import { upiTrialAdminNav, upiTrialParticipantNav } from '@/upi-payment/nav'
// UPI-TRIAL END

export type WorkspaceKey =
  | 'admin'
  | 'participant'
  | 'management'
  | 'learning'
  | 'faculty'
  | 'assessment'
  | 'certification'
  | 'verification'
  | 'employer'
  | 'partner'
  | 'commercial'
  | 'finance'
  | 'audit'
  | 'support'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Permission required in the active organisation (optional). */
  permission?: string
  end?: boolean
  /** One line shown on the workspace dashboard. */
  description?: string
}

export interface WorkspaceDefinition {
  key: WorkspaceKey
  label: string
  description: string
  permission: string
  homePath: string
  icon: LucideIcon
  /** Phase-01 implemented pages. */
  nav: NavItem[]
  /** Modules shown as "planned" entries for this workspace. */
  plannedModules: ModuleCode[]
  /** Whether a working Phase 01 dashboard exists. */
  implemented: boolean
}

export const WORKSPACES: readonly WorkspaceDefinition[] = [
  {
    key: 'admin',
    label: 'Administration',
    description: 'Organisations, people, roles, master data, configuration and audit.',
    permission: 'admin.workspace.access',
    homePath: '/admin',
    icon: Shield,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, end: true },
      { label: 'People & roles', to: '/admin/people', icon: Users, permission: 'admin.users.read' },
      // UPI-TRIAL START
      ...upiTrialAdminNav,
      // UPI-TRIAL END
      {
        label: 'Organisations',
        to: '/admin/organisations',
        icon: Building2,
        permission: 'admin.organisations.read',
      },
      {
        label: 'Organisation settings',
        to: '/admin/organisation-settings',
        icon: Building2,
        permission: 'admin.organisation.settings',
        description: 'Name, country and contact details of your organisation.',
      },
      {
        label: 'Master data',
        to: '/admin/master-data',
        icon: Database,
        permission: 'masterdata.read',
      },
      {
        label: 'Invitations',
        to: '/admin/invitations',
        icon: MailPlus,
        permission: 'admin.memberships.manage',
      },
      {
        label: 'Approvals',
        to: '/admin/approvals',
        icon: ClipboardCheck,
        permission: 'admin.roles.assign',
      },
      {
        label: 'Orphan uploads',
        to: '/admin/storage-cleanup',
        icon: Eraser,
        permission: 'admin.storage.cleanup',
      },
      {
        label: 'Configuration',
        to: '/admin/settings',
        icon: SlidersHorizontal,
        permission: 'admin.settings.manage',
      },
      { label: 'Passport review', to: '/passport-review', icon: FileSearch, permission: 'passport.read' },
      { label: 'Competency', to: '/admin/competency', icon: BarChart3, permission: 'competency.manage' },
      {
        label: 'Student requests',
        to: '/admin/student-requests',
        icon: GraduationCap,
        permission: 'admin.roles.assign',
      },
      {
        label: 'Student data',
        to: '/admin/student-data',
        icon: FileSpreadsheet,
        permission: 'students.export',
      },
      {
        label: 'Applicant profiles',
        to: '/admin/applicant-profiles',
        icon: Compass,
        permission: 'applicant_profile.read',
      },
      {
        label: 'Know Yourself questionnaire',
        to: '/admin/applicant-questionnaire',
        icon: Compass,
        permission: 'applicant_profile.manage',
      },
      { label: 'Course builder', to: '/admin/course-builder', icon: Blocks, permission: 'learning.manage' },
      { label: 'Programmes', to: '/admin/programmes', icon: GraduationCap, permission: 'learning.manage' },
      {
        label: 'Programme assignments',
        to: '/admin/programme-assignments',
        icon: Users,
        permission: 'programme.assign',
      },
      {
        label: 'Schedule and pathways',
        to: '/admin/schedule',
        icon: CalendarDays,
        permission: 'learning.manage',
      },
      {
        label: 'Enrolments',
        to: '/admin/enrolments',
        icon: ClipboardCheck,
        permission: 'learning.enrolments.manage',
      },
      {
        label: 'Remedial plans',
        to: '/admin/remedial-plans',
        icon: ClipboardCheck,
        permission: 'learning.enrolments.manage',
      },
      { label: 'Faculty', to: '/admin/faculty', icon: Landmark, permission: 'faculty.manage' },
      { label: 'Partnerships', to: '/admin/partnerships', icon: Handshake, permission: 'partnerships.read' },
      {
        label: 'Assessments',
        to: '/admin/assessments',
        icon: ClipboardCheck,
        permission: 'assessment.record',
      },
      { label: 'Certification', to: '/admin/certification', icon: Award, permission: 'certification.read' },
      {
        label: 'Certificate designs',
        to: '/admin/certificate-designs',
        icon: Award,
        permission: 'certification.design.manage',
      },
      { label: 'Reminders', to: '/admin/reminders', icon: SlidersHorizontal, permission: 'automation.run' },
      { label: 'E-mail', to: '/admin/email', icon: Mail, permission: 'automation.run' },
      { label: 'System health', to: '/admin/system', icon: SlidersHorizontal, permission: 'automation.run' },
      { label: 'Background jobs', to: '/admin/jobs', icon: SlidersHorizontal, permission: 'automation.run' },
      { label: 'Audit trail', to: '/audit/trail', icon: ScrollText, permission: 'audit.read' },
    ],
    plannedModules: [],
  },
  {
    key: 'participant',
    label: 'Participant',
    description: 'Your professional profile, documents and learning.',
    permission: 'participant.workspace.access',
    homePath: '/participant',
    icon: UserRound,
    implemented: true,
    nav: [
      { label: 'My dashboard', to: '/participant', icon: LayoutDashboard, end: true },
      { label: 'My profile', to: '/account/profile', icon: UserRound },
      {
        label: 'Know Yourself',
        to: '/participant/know-yourself',
        icon: Compass,
        permission: 'applicant_profile.self',
        description: 'Discover your professional potential. Optional, and you can stop and resume any time.',
      },
      {
        label: 'My passport',
        to: '/participant/passport',
        icon: BadgeCheck,
        permission: 'passport.self.manage',
      },
      // Hidden on 22 Dec 2026 and restored on 24 Dec 2026, both on the Project Authority's instruction.
      {
        label: 'My competency gaps',
        to: '/participant/competency',
        icon: BarChart3,
        permission: 'passport.self.manage',
      },
      {
        label: 'Courses',
        to: '/participant/courses',
        icon: BookOpen,
        permission: 'learning.enrol',
      },
      {
        label: 'My learning',
        to: '/participant/learning',
        icon: GraduationCap,
        permission: 'learning.enrol',
      },
      // UPI-TRIAL START
      ...upiTrialParticipantNav,
      // UPI-TRIAL END
      {
        label: 'Student status',
        to: '/participant/student-status',
        icon: GraduationCap,
        permission: 'learning.enrol',
      },
      {
        label: 'Study material',
        to: '/participant/study-material',
        icon: BookOpen,
        permission: 'learning.enrol',
      },
      {
        label: 'My exams',
        to: '/participant/exams',
        icon: ClipboardCheck,
        permission: 'learning.enrol',
      },
      {
        label: 'Mock tests',
        to: '/participant/mock-tests',
        icon: ClipboardCheck,
        permission: 'learning.enrol',
      },
      // 'Study assistant' (/participant/assistant) is hidden until the AI keys are added (Project Authority, 14 Dec 2026).
      {
        label: 'Learning plan',
        to: '/participant/learning-plan',
        icon: Sparkles,
        permission: 'learning.enrol',
      },
      {
        label: 'My documents',
        to: '/participant/documents',
        icon: FileText,
        permission: 'documents.self.manage',
      },
    ],
    // Related modules are not shown to participants and students (Project Authority, 22 Dec 2026).
    plannedModules: [],
    // Opportunities / employment preferences (Handover 01 §6.4–6.6) arrive with M12.
  },
  {
    key: 'management',
    label: 'Management',
    description: 'Management intelligence and executive dashboards.',
    permission: 'management.workspace.access',
    homePath: '/management',
    icon: BarChart3,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/management/dashboard', icon: BarChart3, permission: 'management.read' },
      { label: 'Overview', to: '/management/overview', icon: BarChart3, permission: 'management.read' },
      { label: 'KPI scorecard', to: '/management/kpi', icon: BarChart3, permission: 'management.read' },
      { label: 'Trends', to: '/management/trends', icon: BarChart3, permission: 'management.read' },
      { label: 'Geography', to: '/management/geography', icon: BarChart3, permission: 'management.read' },
      {
        label: 'Scheduled exports',
        to: '/management/exports',
        icon: CalendarDays,
        permission: 'management.read',
      },
      {
        label: 'Student data',
        to: '/management/student-data',
        icon: FileSpreadsheet,
        permission: 'students.export',
      },
      {
        label: 'Applicant profiles',
        to: '/management/applicant-profiles',
        icon: Compass,
        permission: 'applicant_profile.read',
        description: 'What applicants shared in Know Yourself.',
      },
    ],
    plannedModules: [],
  },
  {
    key: 'learning',
    label: 'Learning administration',
    description: 'Programmes, courses, progress and milestones.',
    permission: 'learning.workspace.access',
    homePath: '/learning',
    icon: GraduationCap,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/learning', icon: LayoutDashboard, end: true },
      {
        label: 'Programmes',
        to: '/admin/programmes',
        icon: GraduationCap,
        permission: 'learning.manage',
        description: 'Create, publish and retire programmes and their courses.',
      },
      {
        label: 'Course builder',
        to: '/admin/course-builder',
        icon: Blocks,
        permission: 'learning.manage',
        description: 'Chapters, study material, question bank and exam settings.',
      },
      {
        label: 'Schedule and pathways',
        to: '/admin/schedule',
        icon: CalendarDays,
        permission: 'learning.manage',
        description: 'Dated sessions, bookings, attendance and learning pathways.',
      },
      {
        label: 'Enrolments',
        to: '/admin/enrolments',
        icon: ClipboardCheck,
        permission: 'learning.enrolments.manage',
        description: 'Enrol, withdraw and record course progress.',
      },
      {
        label: 'Progress',
        to: '/admin/progress',
        icon: BarChart3,
        permission: 'learning.enrolments.manage',
        description: 'Progress snapshots, trend and estimated finish dates.',
      },
      {
        label: 'Remedial plans',
        to: '/admin/remedial-plans',
        icon: ClipboardCheck,
        permission: 'learning.enrolments.manage',
        description: 'Plans for learners who need extra support.',
      },
      {
        label: 'Competency',
        to: '/admin/competency',
        icon: BarChart3,
        permission: 'competency.manage',
        description: 'Competency framework and gaps.',
      },
      {
        label: 'Faculty',
        to: '/admin/faculty',
        icon: Landmark,
        permission: 'faculty.manage',
        description: 'Decide applications and allocate faculty to courses.',
      },
      {
        label: 'Partnerships',
        to: '/admin/partnerships',
        icon: Handshake,
        permission: 'partnerships.read',
        description: 'Partner universities and companies.',
      },
      {
        label: 'Applicant profiles',
        to: '/admin/applicant-profiles',
        icon: Compass,
        permission: 'applicant_profile.read',
        description: 'What applicants shared in Know Yourself, with groups of similar interests.',
      },
      {
        label: 'Know Yourself questionnaire',
        to: '/admin/applicant-questionnaire',
        icon: Compass,
        permission: 'applicant_profile.manage',
        description: 'Wording and answers of the 36 questions, in controlled versions.',
      },
      {
        label: 'Certificates',
        to: '/admin/certification',
        icon: Award,
        permission: 'certification.read',
        description: 'See issued certificates and revoke one issued in error.',
      },
      {
        label: 'Certificate designs',
        to: '/admin/certificate-designs',
        icon: Award,
        permission: 'certification.design.manage',
        description: 'Design the certificate layout for each programme.',
      },
      {
        label: 'People',
        to: '/admin/people',
        icon: Users,
        permission: 'admin.users.read',
        description: 'Look up people (read only unless you also administer).',
      },
    ],
    plannedModules: ['M05', 'M10', 'M11'],
  },
  {
    key: 'faculty',
    label: 'Faculty',
    description: 'Faculty development, allocation and Train-the-Trainer.',
    permission: 'faculty.workspace.access',
    homePath: '/faculty',
    icon: Landmark,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/faculty', icon: LayoutDashboard, end: true },
      {
        label: 'My faculty profile',
        to: '/faculty/profile',
        icon: UserRound,
        permission: 'faculty.apply',
        description: 'Your application, headline, skills and course allocations.',
      },
      {
        label: 'Faculty management',
        to: '/admin/faculty',
        icon: Landmark,
        permission: 'faculty.manage',
        description: 'Decide applications and allocate faculty to courses.',
      },
      {
        label: 'My participants',
        to: '/faculty/participants',
        icon: Users,
        permission: 'faculty.participants.read',
        description: 'Who is enrolled in the courses you teach and how they are progressing.',
      },
    ],
    plannedModules: ['M06', 'M05'],
  },
  {
    key: 'assessment',
    label: 'Assessment',
    description: 'Assessments, examinations and evaluation.',
    permission: 'assessment.workspace.access',
    homePath: '/assessment',
    icon: ClipboardCheck,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/assessment', icon: LayoutDashboard, end: true },
      {
        label: 'Assessments',
        to: '/admin/assessments',
        icon: ClipboardCheck,
        permission: 'assessment.record',
        description: 'Record results and manage assessments.',
      },
    ],
    plannedModules: ['M08'],
  },
  {
    key: 'certification',
    label: 'Certification',
    description: 'Certification issuance, validity and renewal.',
    permission: 'certification.workspace.access',
    homePath: '/certification',
    icon: Award,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/certification', icon: LayoutDashboard, end: true },
      {
        label: 'Certification',
        to: '/admin/certification',
        icon: Award,
        permission: 'certification.read',
        description: 'Issue, view and revoke certificates.',
      },
      {
        label: 'Certificate designs',
        to: '/admin/certificate-designs',
        icon: Award,
        permission: 'certification.design.manage',
        description: 'Design the certificate layout for each programme.',
      },
    ],
    plannedModules: ['M09'],
  },
  {
    key: 'verification',
    label: 'Verification',
    description: 'Document and claim verification.',
    permission: 'verification.workspace.access',
    homePath: '/verification',
    icon: BadgeCheck,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/verification', icon: LayoutDashboard, end: true },
      {
        label: 'Passport review',
        to: '/passport-review',
        icon: FileSearch,
        permission: 'passport.read',
        description: 'Verify passport fields and documents.',
      },
    ],
    plannedModules: ['M02', 'M03'],
  },
  {
    key: 'employer',
    label: 'Employer',
    description: 'Opportunities, talent search and placements.',
    permission: 'employer.workspace.access',
    homePath: '/employer',
    icon: Briefcase,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/employer', icon: LayoutDashboard, end: true },
      {
        label: 'Opportunities',
        to: '/employer/opportunities',
        icon: Briefcase,
        permission: 'opportunities.manage',
      },
      {
        label: 'Confirm claims',
        to: '/employer/verifications',
        icon: Briefcase,
        permission: 'passport.verify.employer',
      },
    ],
    plannedModules: ['M12'],
  },
  {
    key: 'partner',
    label: 'Institutional partner',
    description: 'Partnerships, nominations and joint programmes.',
    permission: 'partner.workspace.access',
    homePath: '/partner',
    icon: Handshake,
    implemented: true,
    nav: [
      { label: 'Partner workspace', to: '/partner', icon: Handshake, permission: 'partner.workspace.access' },
    ],
    plannedModules: ['M07'],
  },
  {
    key: 'commercial',
    label: 'Commercial',
    description: 'Products, pricing, orders and subscriptions.',
    permission: 'commercial.workspace.access',
    homePath: '/commercial',
    icon: TrendingUp,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/commercial', icon: LayoutDashboard, end: true },
      { label: 'Invoices', to: '/commercial/invoices', icon: FileText, permission: 'commercial.read' },
    ],
    plannedModules: ['M13'],
  },
  {
    key: 'finance',
    label: 'Finance',
    description: 'Billing, receivables, settlements and reconciliation.',
    permission: 'finance.workspace.access',
    homePath: '/finance',
    icon: Receipt,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/finance', icon: LayoutDashboard, end: true },
      {
        label: 'Invoices and receivables',
        to: '/finance/invoices',
        icon: FileText,
        permission: 'commercial.read',
      },
      { label: 'Quotations', to: '/finance/quotations', icon: FileText, permission: 'commercial.read' },
      { label: 'Fees and tax', to: '/finance/pricing', icon: FileText, permission: 'commercial.read' },
      {
        label: 'Credit notes and refunds',
        to: '/finance/adjustments',
        icon: FileText,
        permission: 'commercial.read',
      },
      { label: 'Subscriptions', to: '/finance/subscriptions', icon: FileText, permission: 'commercial.read' },
      {
        label: 'Online payments',
        to: '/finance/online-payments',
        icon: FileText,
        permission: 'commercial.read',
      },
      { label: 'Revenue recognition', to: '/finance/revenue', icon: FileText, permission: 'commercial.read' },
    ],
    plannedModules: ['M13'],
  },
  {
    key: 'audit',
    label: 'Audit',
    description: 'Read-only audit and compliance review.',
    permission: 'audit.workspace.access',
    homePath: '/audit',
    icon: FileSearch,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/audit', icon: LayoutDashboard, end: true },
      {
        label: 'Audit trail',
        to: '/audit/trail',
        icon: ScrollText,
        permission: 'audit.read',
        end: true,
        description: 'Read-only record of who changed what and when.',
      },
      {
        label: 'People',
        to: '/admin/people',
        icon: Users,
        permission: 'admin.users.read',
        description: 'Read-only list of people and their roles.',
      },
      {
        label: 'Organisations',
        to: '/admin/organisations',
        icon: Building2,
        permission: 'admin.organisations.read',
        description: 'Read-only list of organisations.',
      },
    ],
    plannedModules: ['M16'],
  },
  {
    key: 'support',
    label: 'Support',
    description: 'User support and account assistance.',
    permission: 'support.workspace.access',
    homePath: '/support',
    icon: LifeBuoy,
    implemented: true,
    nav: [
      { label: 'Dashboard', to: '/support', icon: LayoutDashboard, end: true },
      {
        label: 'People',
        to: '/admin/people',
        icon: Users,
        permission: 'admin.users.read',
        description: 'Look up a person, their roles and account status (read only).',
      },
    ],
    plannedModules: ['M01'],
  },
]

export function getWorkspace(key: string | undefined): WorkspaceDefinition | undefined {
  return WORKSPACES.find((w) => w.key === key)
}
