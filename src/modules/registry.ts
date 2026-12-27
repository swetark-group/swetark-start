/**
 * STDP software module register (Master Instruction §6). This numbering is a
 * SOFTWARE organisation structure only — approved business decision
 * identifiers (e.g. Handover 03 §9D 9.901–9.1260) are preserved separately in
 * docs/decisions/MASTER_DECISION_REGISTER.md and are never renumbered.
 *
 * Status values follow the Master Instruction §12 implementation statuses.
 * Keep in sync with docs/development/MODULE_DEVELOPMENT_REGISTER.md.
 */
export type ImplementationStatus =
  | 'Requirement Identified'
  | 'Awaiting Approval'
  | 'Approved'
  | 'Architecture Designed'
  | 'Development Pending'
  | 'Development in Progress'
  | 'Developed'
  | 'Testing Pending'
  | 'Testing in Progress'
  | 'Tested'
  | 'User Acceptance Pending'
  | 'Approved for Production'
  | 'Deployed'
  | 'Blocked'
  | 'Deferred'

export type ModuleCode =
  | 'M01'
  | 'M02'
  | 'M03'
  | 'M04'
  | 'M05'
  | 'M06'
  | 'M07'
  | 'M08'
  | 'M09'
  | 'M10'
  | 'M11'
  | 'M12'
  | 'M13'
  | 'M14'
  | 'M15'
  | 'M16'

export interface StdpModule {
  code: ModuleCode
  name: string
  summary: string
  plannedPhase: number
  status: ImplementationStatus
  /** What actually exists today (never overstated). */
  delivered: string[]
  /** Approved-decision sources from the handovers, where evidenced. */
  decisionSources: string[]
}

export const MODULES: readonly StdpModule[] = [
  {
    code: 'M01',
    name: 'Application Administration',
    plannedPhase: 2,
    status: 'Development in Progress',
    summary: 'Organisations, users, roles, permissions, approval workflows, audit trails and notifications.',
    delivered: [
      'Organisation, membership, role and permission data model with RLS',
      'People & role assignment screen',
      'Organisation list',
      'Audit trail viewer',
      'Invitations, privileged-role approval requests and a notification centre (in-app)',
      'E-mail copies of notifications through Resend: queue, opt-out per person, administrator-run sending; OFF until the Resend secrets are added and not yet tested against Resend',
    ],
    decisionSources: ['Master Instruction §6–§7'],
  },
  {
    code: 'M02',
    name: 'Talent Registration and Participant Management',
    plannedPhase: 3,
    status: 'Developed',
    summary:
      'Registration, professional profiles, education, employment, career preferences, documents and verification.',
    delivered: [
      'Self-registration with default participant membership',
      'Basic profile editing',
      'Private document upload and verification status',
      'Availability and employment-preference records with history (decisions 6.4–6.6, 6.8); the availability card and reconfirmation reminder were removed on the Project Authority’s instruction (26–27 Dec 2026)',
      'Know Yourself (START.AD, PD-18.1, proposed): optional 8-section, 36-question applicant discovery questionnaire with its own version namespace (AD36), autosave, skip and resume, completion shown on the dashboard, administrator view, filters, similar-interest groups, logged export and controlled version management. Self-declared; no eligibility, matching, course allocation or remuneration is built from it. Not yet tried by the Project Authority.',
    ],
    decisionSources: ['Handover 01 §6.4–6.7', 'Know Your Applicant handover (24 Dec 2026)'],
  },
  {
    code: 'M03',
    name: 'Digital Skill Passport',
    plannedPhase: 3,
    status: 'Developed',
    summary:
      'Permanent professional identity with provenance-separated skills, qualifications, certifications and history.',
    delivered: [
      'Permanent STDP person identifier (STDP-########)',
      'Passport entries (education, employment, qualifications, external certifications, achievements, learning) with revisions that keep earlier versions (6.1, 6.8)',
      'Skills from the approved catalogue, classified self-declared / externally verified (6.2)',
      'Field-wise verification at document, institution and Swetark level, with a reviewer screen (6.7)',
      'Printable passport summary (browser Print, Save as PDF) that keeps verified and self-declared claims apart',
      'Swetark-certified skills and current competency status now come from the certification module (PD-09.3, PD-09.4)',
      'Employer verification (PD-03.8, your choice): a participant asks a named employer to confirm an entry; the employer user sees only that request and confirms or disputes it; recorded as the third verification level',
      'Geography (PD-03.9, your choice): participants give their own country and region; managers see counts of participants, skills and certificates per country and region, with groups under 3 hidden',
      'Not yet: built under proposed designs PD-03.8 / PD-03.9 (not approved numbered decisions; 6.9 wording unavailable); server-generated passport PDF',
    ],
    decisionSources: ['Handover 01 §6.1–6.3, §6.8'],
  },
  {
    code: 'M04',
    name: 'Skill and Competency Intelligence',
    plannedPhase: 4,
    status: 'Developed',
    summary:
      'Skill, industry and job-role masters, competency frameworks, gap identification and recommendations.',
    delivered: [
      'Competency frameworks with required skill levels, skill relations, self-declared skill levels',
      'Gap analysis that separates self-declared from verified skills',
      'Not yet: built under proposed design PD-04, which is not an approved numbered decision; needs Project Authority approval of the wording',
    ],
    decisionSources: ['Handover 02 §10.85 (master data framework)', 'Proposed design PD-04'],
  },
  {
    code: 'M05',
    name: 'Professional Learning Management',
    plannedPhase: 5,
    status: 'Developed',
    summary:
      'Programmes, courses, curricula, pathways, theoretical and practical learning, schedules and allocation.',
    delivered: [
      'Learning administration workspace (PD-05.9, proposed): a dashboard of counted figures (programmes, enrolments, upcoming sessions, open remedial plans) and the programme, course builder, schedule, enrolment, progress, remedial, competency, faculty and partnership tools, each shown only if the person holds its permission',
      'Programme catalogue with courses and skill outcomes',
      'Enrolment with no approval step (PD-05.7, proposed: active at once, capacity enforced when enrolling) and withdrawal; course progress recorded by an administrator',
      'Programme suggestions from competency gaps',
      "Dated course sessions (online, in person or hybrid) with an active-faculty facilitator and cancel-with-reason; ordered learning pathways with each learner's place and next step (advisory, they do not block enrolment)",
      'Session booking with seat limits and an attendance register (marked by the facilitator or an enrolment manager)',
      'Programme Administrator limited to assigned programmes (PD-01.13, proposed): the Super Administrator assigns programmes on a Programme assignments screen; a Programme Administrator sees every programme in lists but opens and changes only assigned ones or ones they created; learning pathways need an unrestricted right; every other role is unchanged',
      'Not yet: built under proposed designs PD-05, PD-05.2, PD-05.3 and PD-05.4, not approved numbered decisions; session reminders are sent by hand (PD-05.6) or by the daily background job the day before (PD-05.8, proposed; the job starts switched off); in-app only, no e-mail or SMS',
      "Courses page showing every published course; enrolment only once the person's profile is complete: photo, name, country, city, mobile and e-mail, asked in a first-sign-in pop-up (PD-02.9, proposed; administrator profile approval is retired); My learning shows only enrolled courses, and each link opens only that course",
    ],
    decisionSources: ['Proposed design PD-05'],
  },
  {
    code: 'M06',
    name: 'Faculty Management',
    plannedPhase: 6,
    status: 'Developed',
    summary:
      'Faculty registration, development, Train-the-Trainer, Master Trainers and the Global Faculty Development Academy.',
    delivered: [
      "Faculty workspace (PD-05.9, proposed): a dashboard of counted figures (applications waiting, active faculty, allocations), a page for a faculty member's own profile, and faculty management for those who hold the permission",
      'Faculty application, approval, suspension and reactivation (self-approval refused)',
      'Skills taught, course allocation, directory of active faculty',
      'Visiting faculty linked to an active partnership',
      'Faculty levels (Faculty, Trainer, Master Trainer, Mentor): Trainer and Master Trainer need a valid certificate in a programme flagged as a Faculty Academy (Train-the-Trainer) programme; level changes are recorded with a reason; no self-promotion',
      'Not yet: built under proposed designs PD-06 and PD-06.2 (not approved numbered decisions); the Train-the-Trainer curriculum itself is an ordinary programme you create, and there is no separate Academy portal',
    ],
    decisionSources: ['Handover 03 §6H (6.3301–6.3860)', 'Proposed design PD-06'],
  },
  {
    code: 'M07',
    name: 'Institutional and Knowledge Partnerships',
    plannedPhase: 6,
    status: 'Developed',
    summary:
      'University, professional and corporate partnerships, visiting faculty and the Global Knowledge Alliance.',
    delivered: [
      'Partnerships (university, professional body, corporate, knowledge alliance) with term and status',
      'Partnerships linked to programmes; partner organisation administrators see their own partnership',
      'Partner workspace for the partner organisation: its partnership, joint programmes (co-delivered, accredited or sponsored) and nominations; administrators accept or decline; nominees still request enrolment normally; partners see only status of the people they nominated',
      "Partner students: a partner code (students who enter it join at once; an administrator can end a student or issue a new code); partner students get the partnership's linked programmes free (PD-07.5, proposed)",
      'Partner e-mail domains: a verified university e-mail joins the partner automatically, with no approval (PD-07.6, proposed)',
      'Not yet: built under proposed designs PD-07 and PD-07.3 (not approved numbered decisions); a partner report gives counts per programme for their own nominees (PD-07.4)',
    ],
    decisionSources: ['Handover 03 §6I (6.3861–6.4470)', 'Proposed design PD-07'],
  },
  {
    code: 'M08',
    name: 'Assessment and Examination',
    plannedPhase: 7,
    status: 'Developed',
    summary:
      'Assessment configuration, question banks, examinations, evaluation workflows and competency validation.',
    delivered: [
      'Assessments per programme with pass mark; results recorded by assessors (never for themselves), corrections supersede and keep history',
      'Online multiple-choice exams (PD-08.2): CSV question import, timed attempt with saved answers, automatic scoring into the assessment result, answer review after submitting, assessor can void an attempt for a retake',
      'Question and option order is shuffled per attempt (stable on reload)',
      'Chapter question banks (PD-08.4, your rules): upload MCQs per chapter (duplicates skipped); a final exam draws N random questions spread evenly across the programme chapters, so each participant and each attempt gets a different paper; open book; 3 attempts with 2 days between them (PD-08.9, proposed)',
      'Final exam is created automatically from the uploaded bank (100 questions, pass mark 50 by default, adjustable); a repeat attempt avoids questions already seen and reshuffles (PD-08.5)',
      'Mock tests: participants build practice papers from one or more chapters; never recorded as results',
      'Countdown timer on timed exams (set per course) and optional timed mock tests (PD-08.6, proposed): fixed on screen, warnings at 10, 5 and 1 minutes, automatic submit at zero',
      'Exam instructions page (PD-08.8, proposed): Begin exam opens the instructions; Start exam works once the person ticks that they read them, and only then does the exam clock start',
      'Question navigator on exams and mock tests: green = answered, blue = answered and marked for review, red = marked for review without an answer (PD-08.7, proposed), plain = skipped',
      'Course builder (PD-08.5): one window to create a course with its chapters, chapter PDFs, MCQs (CSV, Excel, Word, text-based PDF or text files) and final exam, and to edit any of them later; participants open chapter PDFs from Study material while enrolled',
      'Not yet: built under proposed designs PD-08 / PD-08.2 / PD-08.3 / PD-08.4 / PD-08.5 / PD-08.6 (not approved numbered decisions); final exam pass mark and time limit are set per assessment and need your confirmation; negative marking, proctoring and non-MCQ question types are not built (not chosen)',
    ],
    decisionSources: ['Proposed design PD-08'],
  },
  {
    code: 'M09',
    name: 'Certification Management',
    plannedPhase: 7,
    status: 'Developed',
    summary:
      'Certification master, eligibility, issuance, verification, validity, renewal, suspension and revocation.',
    delivered: [
      'Certificates issued only when courses are complete and published assessments passed; revocation with reason; number verification',
      'Certified skills snapshotted; passport provenance "Swetark-certified"; certified skills count as verified in competency gaps; current competency status (6.3)',
      'Printable certificate with a QR code (browser Print, Save as PDF) and a signed-in verification check',
      'Public verification page (no sign-in) by a random code in the QR link: shows holder name, programme, dates and valid/revoked only (PD-09.5, your choice); checks are throttled and counted',
      'Not yet: built under proposed designs PD-09 and PD-09.5 (not approved numbered decisions); no server-generated PDF',
      'Certificate designs (PD-09.7): the administrator picks the design picture and where the name, course and date go; a default and one per course: proposed design',
      'Automatic certificate on passing the final exam, with no administrator approval (PD-09.6): proposed design; the certificate design is a picture chosen by the administrator',
    ],
    decisionSources: ['Handover 01 §6.3', 'Proposed design PD-09'],
  },
  {
    code: 'M10',
    name: 'Learning Progress and Milestone Management',
    plannedPhase: 8,
    status: 'Developed',
    summary:
      'Progress policy, weighted multi-dimensional progress, milestones, baselines, exceptions and forecasting.',
    delivered: [
      'Daily progress snapshots (PD-10.7, proposed): a background job saves one snapshot per active or completed enrolment per day so trends and finish estimates fill in by themselves; it starts switched off and a Super Administrator switches it on',
      'Programme milestones (course reached, assessment passed, manual); course and assessment milestones are derived from recorded data',
      'Progress counts for participants and cohort progress for administrators; nothing is estimated',
      'Optional weights per programme for courses, assessments and milestones (empty parts are left out and the rest scaled)',
      'Day streak on My learning from your own submitted mock tests and exams (PD-10.5, proposed)',
      "Exceptions list of learners with nothing recorded for 14 days, a matching administrator-run reminder, and recorded progress snapshots with a cohort trend and each learner's own history",
      "Estimated finish date for a course (PD-10.6, proposed): worked out on screen from the learner's own recorded progress snapshots, at least 3 points over 14 days, always labelled an estimate and never stored; shown to the learner and to administrators on Progress",
      'Not yet: built under proposed designs PD-10, PD-10.4 and PD-10.6 (not approved numbered decisions); estimates appear only once administrators have recorded enough progress snapshots (no automatic daily snapshot job yet); no learner-validated progress',
    ],
    decisionSources: ['Handover 03 §9D (9.901–9.1260)', 'Proposed design PD-10'],
  },
  {
    code: 'M11',
    name: 'Adaptive Learning and Remedial Development',
    plannedPhase: 8,
    status: 'Awaiting Approval',
    summary: 'Capability gaps, recommendations, remedial learning and personalised pathways.',
    delivered: [
      'The Learning plan page (PD-11.1, proposed) was removed from the app on 26 Dec 2026 on the Project Authority’s instruction; trainer-assigned practice shows under My exams, Mock tests. Database functions are kept.',
      'Practise my mistakes (PD-11.3, proposed): a mock test of questions whose latest answer was wrong',
      'Skill gaps against a competency framework with the published programmes that close them',
      'Per-chapter result on every drawn exam',
      'Trainer-assigned remedial plans (PD-11.2, proposed): a chapter to practise, with note and due date; the participant marks it done',
      'Not yet: machine-learned recommendations, adaptive question difficulty (not chosen)',
    ],
    decisionSources: [
      'Handover 03 §9E — named; approval not evidenced; built as a proposed design on the Project Authority instruction of 14 Dec 2026',
    ],
  },
  {
    code: 'M12',
    name: 'Employer and Employment Management',
    plannedPhase: 9,
    status: 'Developed',
    summary: 'Employers, opportunities, talent search, candidate matching, applications and placements.',
    delivered: [
      'Employer opportunities with required skills; applications (applied, shortlisted, offered, placed, rejected, withdrawn)',
      "Per-employer consent to share a passport summary (withdrawable, history kept); consented candidates (except any recorded as unavailable) matched on the employer's own required skills only",
      'Not yet: built under proposed design PD-12 (not an approved numbered decision); job-board syndication is not built; interview scheduling is built (PD-12.2); saved searches are keyword, mode and type filters only (PD-12.1)',
    ],
    decisionSources: ['Handover 01 §6.4–6.6', 'Proposed design PD-12'],
  },
  {
    code: 'M13',
    name: 'Commercial and Revenue Management',
    plannedPhase: 10,
    status: 'Development in Progress',
    summary:
      'Products, pricing, subscriptions, quotations, orders, billing, receivables, refunds and revenue recognition.',
    delivered: [
      'Invoices (draft, issue with fixed number and total, void with reason), invoice lines',
      'Manually recorded payments (bank transfer, cash, cheque, other); overpayment refused; reversal with reason; reconciliation by a second person',
      'Receivables summary per currency from recorded data; participants see their own invoices',
      'Price list per programme and administrator-entered tax rates (no prices or rates are built in); invoice drafted from an enrolment fee; tax added when an invoice is issued',
      'Quotations (draft, send, participant accepts or declines, convert to a draft invoice)',
      'Credit notes and refunds requested by finance staff and approved by a Super Administrator only (never the requester); balances net of both',
      'Tax rates entered once for every organisation (Super Administrator) or for one organisation; the Tax box on an invoice offers both',
      'Invoice discounts (percent or fixed amount, optional reason) taken off before tax; a draft invoice with the programme fee filled in is created automatically when an enrolment is approved (staff then add a discount or tax and issue it)',
      'Free for students (PD-13.8): a course can be marked free for students; administrators approve students; their invoice is 0',
      'Not yet: all built under proposed designs PD-13.x (not approved numbered decisions); online payment of issued invoices through Razorpay is built but stays switched off until the keys are added and a Super Administrator switches it on (PD-13.15, proposed; INR only, refunds stay manual); subscriptions are billed by hand one period at a time, or switched to automatic so a daily background job (starts switched off) drafts, never issues, the invoice for each new period (PD-13.11, PD-13.14, proposed); revenue recognition is a report using a proposed policy that finance must confirm (PD-13.12)',
    ],
    decisionSources: ['Handover 03 §14J (14.3241–14.3600)', 'Proposed design PD-13'],
  },
  {
    code: 'M14',
    name: 'Artificial Intelligence and Automation',
    plannedPhase: 11,
    status: 'Blocked',
    summary:
      'AI assistants and automation, always subject to validation and human approval for consequential decisions.',
    delivered: [
      'Administrator-run in-app reminders (overdue invoices, expiring certificates, waiting enrolment requests) with a 7-day cool-down and a run log',
      'Study assistant (Claude or ChatGPT) through a server-side function: only the question is sent, 30 a day per person, off during a live exam, no questions or answers stored. Shows "not switched on" until API keys are added; NOT yet tested with a live provider',
      'Not yet: no AI decisions about people (assessment, verification, certification stay human); SMS and WhatsApp providers not chosen; nothing runs in the background',
    ],
    decisionSources: ['Handover 03 §9D, §14J (AI assistants)', 'Proposed design PD-11 (reminders)'],
  },
  {
    code: 'M15',
    name: 'Management Intelligence',
    plannedPhase: 12,
    status: 'Developed',
    summary:
      'Executive and functional dashboards, KPI Master, scorecards, action centres and historical analytics.',
    delivered: [
      'Student data download (Excel with four tabs, or CSV per table) for Management and Administration roles in their own organisation, every download logged (PD-15.10, proposed; not yet applied to stdp-dev)',
      'Management dashboard: headline counts, a needs-attention list and monthly column charts of six counted measures for one organisation, from recorded dates only (PD-15.9, proposed)',
      'Management overview: counts of recorded people, learning, assessment, certification, passport, employment and (with commercial access) money per currency',
      'KPI scorecards with administrator-entered targets and actuals counted from records (PD-15.3)',
      'Geography report (PD-03.9); CSV and PDF download of the overview, scorecard and geography report (PD-15.6); a "Needs attention" list with links',
      'Not yet: built under proposed designs PD-15 / PD-15.3 (not approved numbered decisions); KPI measures are a fixed list with an optional programme filter (PD-15.5); formula measures combine them with one operation, never typed code (PD-15.7, proposed); a forecast is a labelled straight-line estimate from actual monthly counts, shown only with at least 6 months of history (PD-15.8, proposed); no scheduled exports; trends come from snapshots you save yourself (PD-15.4), not automatically',
    ],
    decisionSources: ['Handover 01 §6 (management dashboard)', 'Proposed design PD-15'],
  },
  {
    code: 'M16',
    name: 'Governance, Security and Compliance',
    plannedPhase: 2,
    status: 'Development in Progress',
    summary:
      'Central configuration, master data governance, permanent identifiers, audit, access control and backups.',
    delivered: [
      'RLS on every table',
      'Append-only audit trail (with change reasons)',
      'Private storage buckets with policies',
      'Configuration screen: typed, validated settings changed with a recorded reason and history (10.83–10.84)',
      'Master-data framework for the nine types named in 10.85: lifecycle, stewards, aliases, duplicate detection, controlled merge, identifier mapping (10.85–10.88)',
      'Approval workflow for privileged role requests; invitations that attach on confirmed e-mail; in-app notifications (no e-mail yet)',
      'Administrator-run orphan-upload clean-up; master-data CSV import; authenticator-app (TOTP) enrolment and step-up screens (the Super Administrator account has a verified authenticator factor on stdp-dev, 23 Dec 2026)',
      'Background jobs: an admin page with an on/off switch, Run now and run log for ID card clean-up (photos deleted 6 months after the decision) and student status ending notices (PD-16.1, proposed); on stdp-dev the run-jobs Edge Function is deployed and a daily schedule (20:30 UTC) exists; two jobs (student status ending notices, session reminders) were switched on by the Project Authority on 23 Dec 2026, the others stay off',
      'Scheduled exports (Management > Scheduled exports): weekly or monthly saved copies of the management overview, KPI scorecard and geography report, kept inside the app and downloaded as CSV or PDF (PD-16.2, proposed); made by the daily job, which starts switched off',
      'Not yet: e-mail notifications and e-mailed exports (need a provider), decision 10.89 (wording not available)',
    ],
    decisionSources: ['Handover 02 §10.83–10.88'],
  },
]

export function getModule(code: string): StdpModule | undefined {
  return MODULES.find((m) => m.code === code.toUpperCase())
}
