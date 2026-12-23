# Go-live checklist — SWETARK START

**Written:** 23 December 2026, from a check of the live `stdp-dev` database and a walk through about 75 screens. Everything below marked "you" needs the Project Authority; nothing here has been approved or switched on by Claude.

Note: the only Supabase project is `stdp-dev`. If real people start using it, treat it as production (see section 3).

## 1. State on 23 December 2026

| Item                        | State                                                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Accounts                    | 6: one Super Administrator, five participants (one also student). No staff roles yet.                                                       |
| Organisations               | Swetark Talent Development; Gujarat University (partner, 21 Dec 2026 to 21 Jan 2027, domain `gujaratuniversity.ac.in`, code joins at once). |
| Courses                     | GIFT CITY and Global Professional Foundation Programme (20 chapters, 281 AI-drafted MCQs, 3 rewritten on 22 Dec). Both published.           |
| Fees                        | Fee rows exist (some inactive test rows). One tax rate row. Check the amounts yourself.                                                     |
| Background jobs             | All 5 OFF.                                                                                                                                  |
| Super Administrator sign-in | No authenticator (two-step) set up.                                                                                                         |
| Security advisors           | No new problems. Open warnings are intended or dashboard settings (section 2, item 4).                                                      |

## 1a. Decisions and confirmations by the Project Authority (23 Dec 2026, in chat)

- Authenticator for the Super Administrator: **done** (one verified authenticator factor found in the database).
- Fees for courses: **set by the Project Authority** (not re-checked by Claude beyond two active fee rows existing).
- MCQ review by a subject expert: **not required** (Project Authority's decision; the questions remain AI-drafted).
- Database: **`stdp-dev` stays the live database** (Project Authority's decision). Backups still to be checked in the Supabase dashboard.
- Google "Publish app" and test users: **dropped for now**. Google sign-in stays in Testing mode; people register with e-mail and password. The Privacy and Terms pages are merged (draft).
- Sign-up e-mail sender: **later**. Resend cannot send from a Gmail address; options are Gmail SMTP with an app password or Resend with an owned domain.

## 2. Only you can do these (outside accounts or decisions)

1. **Google sign-in in Testing mode.** While the Google Cloud OAuth app is in Testing, only listed test users can sign in with Google. For real users: Google Cloud Console, OAuth consent screen, publish the app (Production).
2. **Sign-up and password-reset e-mails.** Supabase's built-in mailer is limited to a few messages an hour. A real intake needs custom SMTP (for example Resend, with a verified sending domain) under Supabase, Authentication, SMTP Settings. See `EMAIL.md`. This is a paid-service decision.
3. **Authenticator for the Super Administrator** (Account, Security). Recommended before assigning other roles. Then you may switch on `security.require_mfa_for_privileged_access` under Admin, Settings.
4. **Leaked-password protection** is a Supabase dashboard setting (may need a paid plan).
5. **Money.** Add the GST rate and fees under Finance, Fees and tax; set the UPI ID, business name, GSTIN and address under Admin, UPI payments; have an accountant check the invoice format. Test one payment of Rs 1 yourself. Razorpay needs a business account and keys (not set up).
6. **Privacy decisions** still open from `PRODUCTION_READINESS.md` section 3: retention periods, erasure procedure, consent for employers, DPDP/GDPR wording.
7. **Questions.** The 281 MCQs are AI-drafted. A subject expert should review them before real exams.
8. **Still on hold:** SMS, WhatsApp, study assistant (AI keys), job-board syndication, adaptive learning, decision 10.89, server-made PDFs.
9. **Gujarat University end date.** Ends 21 Jan 2027; tell me a new date to extend it (students follow it automatically).

## 3. Before real participant data goes in

- The project is named `stdp-dev` and holds test accounts. Decide: keep it as the live project (rename is cosmetic) or create a separate production project. Creating a new project is a paid-service decision for you.
- Check the project's backup plan in the Supabase dashboard (daily backups depend on the plan).
- Remove test data you no longer want. That is destructive: tell me what to erase and I will list it first.

## 4. Background jobs (Admin, Background jobs)

Student status expiry notice and session reminders are ON (23 Dec 2026); the rest are OFF. Switch on others only after reading "waiting" counts on that page.

| Job                          | What it does                                     | Note                       |
| ---------------------------- | ------------------------------------------------ | -------------------------- |
| Student ID card cleanup      | Deletes ID card photos 6 months after a decision | Deleting cannot be undone  |
| Student status expiry notice | Tells students 30 days before status ends        | Safe                       |
| Session reminders            | In-app reminder the day before a session         | Safe                       |
| Scheduled exports            | Saves copies of reports on a schedule            | Only if schedules exist    |
| Subscription invoices        | Drafts invoices for automatic subscriptions      | Money-related; drafts only |

## 5. Assigning roles

You are the Super Administrator, which includes the right to grant privileged roles to other people (never to yourself).

**To give a role to someone who already has an account:** Admin, People and roles, open the person, add the role for the organisation.
**To give a role to someone who has not registered:** Admin, Invitations, enter their e-mail, organisation and role. The role is applied when they register with that e-mail.
**Privileged roles** (Organisation Administrator, Finance Officer, Commercial Administrator, Group Administrator, Super Administrator) are granted by a platform administrator only. An Organisation Administrator can only request them; a platform administrator other than the requester approves under Admin, Approvals.
**Never** give a role to someone you have not identified; every grant is recorded in the audit trail.

| Role                                            | Gives access to                                                  | Typical person                          |
| ----------------------------------------------- | ---------------------------------------------------------------- | --------------------------------------- |
| Super Administrator                             | Everything, including roles and settings                         | Project Authority                       |
| Group Administrator                             | Group-wide administration                                        | Group office                            |
| Organisation Administrator                      | People and roles in one organisation (privileged)                | Head of a unit                          |
| Programme Administrator, Learning Administrator | Programmes, course builder, schedule, enrolments, remedial plans | Academic coordinator                    |
| Faculty                                         | Faculty profile and course allocations                           | Teachers                                |
| Assessor                                        | Assessments and results                                          | Examination team                        |
| Verification Officer                            | Verifying passport fields and documents                          | Document checker                        |
| Certification Officer                           | Issuing certificates                                             | Certification desk                      |
| Finance Officer, Commercial Administrator       | Invoices, fees, UPI, credit notes, subscriptions (privileged)    | Accounts                                |
| Management and Executive User                   | Overview, trends, KPIs, geography, exports                       | Directors                               |
| Institutional Partner                           | The partner workspace: its students, domains and code            | University coordinator                  |
| Employer                                        | Opportunities and employment confirmations                       | Hiring company                          |
| Auditor                                         | Read-only audit trail                                            | Internal audit                          |
| Support Administrator                           | Read-only people view                                            | Helpdesk                                |
| Participant, Student                            | Learning, exams, passport                                        | Registered people (given automatically) |

Retired roles (not assignable): Professional, Trainer, Master Trainer, Mentor, Examiner, Recruiter.

## 6. Suggested first-week order

1. Set up an authenticator for your account.
2. Publish the Google app and set up custom SMTP.
3. Add GST and fees; test a Rs 1 UPI payment.
4. Assign staff roles (finance, programme, verification, certification, faculty).
5. Have the MCQs reviewed.
6. Try the student flows yourself with a test e-mail: university domain, partner code, enrol, mock test, final exam, certificate.
7. Switch on the safe background jobs.
8. Decide on the production project and backups, then invite real people.
