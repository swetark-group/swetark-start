import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BrandMark } from '@/components/common/BrandMark'

const UPDATED = '25 December 2026'

function LegalShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b px-5 py-4 sm:px-10">
        <Link to="/login" aria-label="Back to sign in">
          <BrandMark />
        </Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-10">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated {UPDATED}</p>
        <div className="mt-8 space-y-6 text-sm leading-6 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {children}
        </div>
        <p className="mt-10 text-sm text-muted-foreground">
          <Link to="/privacy" className="underline">
            Privacy policy
          </Link>
          {' · '}
          <Link to="/terms" className="underline">
            Terms of service
          </Link>
          {' · '}
          <Link to="/login" className="underline">
            Sign in
          </Link>
        </p>
      </main>
    </div>
  )
}

export function PrivacyPage() {
  return (
    <LegalShell title="Privacy policy">
      <p>
        Swetark START (Swetark Talent Advancement, Recruitment &amp; Transformation) is run by Swetark Group.
        This page explains what personal information the application keeps and why.
      </p>

      <h2>What we keep</h2>
      <ul>
        <li>Your account: name, e-mail address, phone number if you add one, and your sign-in method.</li>
        <li>
          Your Digital Skill Passport: education, experience, qualifications, skills, availability and the
          documents you upload.
        </li>
        <li>
          If you ask for student status: your institution, course and a photo of your student ID card. The
          photo is deleted 6 months after your request is decided.
        </li>
        <li>
          Your learning record: enrolments, progress, mock tests, exam answers and results, and certificates.
        </li>
        <li>
          Payments: invoices, and for UPI payments the amount, name and transaction reference you provide, and
          the payment screenshot you upload.
        </li>
        <li>Your answers to the optional Know Yourself questionnaire, if you choose to fill it in.</li>
        <li>Notifications sent to you, and a record of administrative actions (an audit trail).</li>
      </ul>

      <h2>Why</h2>
      <p>
        To run your learning, assessment and certification, to verify the information you give, to bill for
        paid courses, and to keep the platform secure and auditable. Your Know Yourself answers, education and
        skills are also used to suggest courses to you; a suggestion never decides what you may join.
      </p>

      <h2>Who can see it</h2>
      <ul>
        <li>You, and the administrators and staff who need it for their role in your organisation.</li>
        <li>
          A partner university sees only whether people it nominated or admitted have joined, enrolled or
          completed, not your documents or scores.
        </li>
        <li>An employer sees only what you choose to share for a specific opportunity.</li>
        <li>
          Know Yourself answers can be read by Swetark staff and management whose role allows it, and
          downloaded only by senior administrators.
        </li>
        <li>
          Anyone with a certificate code can check that the certificate is genuine. That check shows the
          certificate details, not your passport.
        </li>
        <li>We do not sell personal information and we do not show advertisements.</li>
      </ul>

      <h2>Services that handle data for us</h2>
      <ul>
        <li>Supabase: database, sign-in and private file storage.</li>
        <li>GitHub Pages: hosting of the website.</li>
        <li>Google: only if you choose Continue with Google, to confirm who you are.</li>
        <li>Your bank or UPI app: handles the payment itself. START does not see your bank credentials.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        Student ID card photos are deleted 6 months after the decision. Other retention periods are still
        being set by Swetark Group and will be written here. Records that must stay for accounting or audit,
        such as invoices and the audit trail, are kept.
      </p>

      <h2>Your choices</h2>
      <p>
        You can see and correct most of your information in your profile and passport. To ask for a
        correction, access to your data, or erasure, contact the administrators of your organisation. Some
        records cannot be erased while the law or an audit requires them.
      </p>

      <h2>Contact</h2>
      <p>
        For privacy requests, write to{' '}
        <a href="mailto:teamscspl2@swetark.com" className="underline">
          teamscspl2@swetark.com
        </a>
        .
      </p>
    </LegalShell>
  )
}

export function TermsPage() {
  return (
    <LegalShell title="Terms of service">
      <p>By creating an account or using Swetark START you agree to these terms.</p>

      <h2>Your account</h2>
      <ul>
        <li>
          Give true information and keep your sign-in private. You are responsible for what happens under your
          account.
        </li>
        <li>
          Everything on your Skill Passport that you write yourself is labelled self-declared until it is
          verified.
        </li>
        <li>
          Student status and free partner courses are for people who actually qualify. A false claim can lead
          to removal.
        </li>
      </ul>

      <h2>Learning, exams and certificates</h2>
      <ul>
        <li>
          Courses, mock tests and exams are for your own learning. Do not copy or share question banks or
          study material.
        </li>
        <li>
          A certificate is issued only when the course and its assessments are completed as the programme
          requires. A certificate can be suspended or withdrawn if it was obtained wrongly.
        </li>
      </ul>

      <h2>Payments</h2>
      <ul>
        <li>
          Prices are shown before you pay. Paid courses are paid by UPI and confirmed by an administrator.
        </li>
        <li>Refunds are decided by Swetark Group and recorded on the invoice.</li>
      </ul>

      <h2>Acceptable use</h2>
      <p>
        Do not try to break the security of START, access other people&apos;s information, upload unlawful or
        harmful files, or use the platform to harass anyone.
      </p>

      <h2>Changes and ending</h2>
      <p>
        We may update these terms and the platform. Swetark Group may suspend an account that breaks these
        terms. You can ask the administrators to close your account.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: write to{' '}
        <a href="mailto:teamscspl2@swetark.com" className="underline">
          teamscspl2@swetark.com
        </a>
        .
      </p>
    </LegalShell>
  )
}
