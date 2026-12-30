# Changelog

All notable changes to STDP. Format: [Keep a Changelog](https://keepachangelog.com/); versions follow SemVer while pre-1.0.

<!-- UPI-TRIAL START -->

## 0.95.3 — 2026-12-30 — Certificate tile layout

Asked for by the Project Authority.

- The course name is in the coloured strip, where the certificate number was.
- "Issued" sits beside "Open certificate", in a rounded box.
- The certificate number stays printed on the certificate. No database change.

## 0.95.2 — 2026-12-30 — Star button and Development label removed

Asked for by the Project Authority.

- The star (motion effects) button and the "Development" label are gone from the top bar and the sign-in pages.
- Page animations now follow the device's reduced-motion setting only.
- The site still uses the development database; only the label is removed.

## 0.95.1 — 2026-12-30 — Cursor effect removed

Asked for by the Project Authority.

- The ring that followed the mouse pointer is gone; only the normal pointer shows.
- The header button now switches motion effects only.

## 0.95.0 — 2026-12-30 — Certificates shown as pictures

Asked for by the Project Authority (PA-30-08).

- The Certificates page shows each earned certificate as a picture under the course name. Courses not yet passed show none (his choice).
- A course name longer than 52 characters is written smaller on the certificate, so it stays on one line and does not cover the design's text.
- No database change.

## 0.94.1 — 2026-12-30 — Question level mix hidden from participants

Asked for by the Project Authority (PA-30-07).

- The Mock tests screen no longer shows the Basic / Intermediate / Hard mix. Papers are built as before; administrators still see the levels.
- No database change.

## 0.94.0 — 2026-12-30 — Any course code; no limit on MCQs

Asked for by the Project Authority.

- A programme code can be any text up to 30 characters, and can be changed in Course builder. Two courses cannot share one.
- A question file of any length is accepted: it is sent to the database 250 questions at a time (before: an error above 1,000).
- Question counts are correct above 1,000.
- Migration 20270164000100 applied to stdp-dev; published (#176).

## 0.93.1 — 2026-12-30 — Saving one book for a whole course

Reported by the Project Authority. In Course builder, a course with no chapters yet could not be given its book: the save button under "whole course" stayed greyed out (a fault since 15 Dec). It now saves once a PDF or MCQ file is chosen, and reads "Save book and MCQs".

## 0.93.0 — 2026-12-30 — Full mock test; one book with its cover

Asked for by the Project Authority.

- Courses with chapters: a full mock test over all chapters (30% Basic, 60% Intermediate, 10% Hard) beside the chapter-wise mocks.
- Courses without chapters: one book, shown by course name and the cover from its page 1, and one mock test over the whole syllabus with the same mix. Opening the book shows 50% progress.
- Study files can be up to 50 MB (was 25 MB).
- Needs migration 20270163000100.

## 0.92.1 — 2026-12-27 — Contact address

On the Project Authority's instruction, the Privacy policy and Terms of use give automation@swetark.com as the contact address, replacing the earlier one.

## 0.92.0 — 2026-12-27 — Guide on phones; employer list without availability

Reported or approved by the Project Authority.

- Live guide: numbering starts at "Step 1 of 6" after sign-in (it showed "Step 2 of 8"); on phones the menu opens by itself and each step rings its own menu item; "Previous" and "Next" replace "End guide" and "Skip step"; a small cross at the top of the card closes it.
- Employers see consented candidates who have no availability record. The reminder to reconfirm availability, and its count on the management overview, are stopped. Needs migration 20270162000100.

## 0.91.0 — 2026-12-26 — Simpler menus, tiles and one screen per programme

Asked for by the Project Authority.

Participant:

- Study material opens as a tile per course; choosing one shows a tile per chapter with its PDF.
- My passport shows its sections as tiles. Details and the document are entered in one window. Employment availability is removed from the screen.
- Student status is part of My profile. Certificates is a new menu item; a certificate opens as the full picture with the marks in tiles. The "Verify a certificate number" box is removed (the public check page and QR code stay).

Administration:

- Organisations: each row has Settings and Form partnership. The separate Organisation settings and Partnerships menu items are gone.
- Programmes: opening a programme shows Participants and progress, Assessment, Chapters and set-up and Assign admin. The Enrolments, Assessments, Programme assignments and Remedial plans screens are gone.
- Passport review is by participant, with one "Verified by" choice per item instead of one per field.
- Certificates and Certificate design are two tabs of one menu item.
- Invitations and Orphan uploads are removed from the screens (database functions kept). Approvals is renamed Role approvals.

Progress: moves by itself. A chapter counts when its PDF is opened; passing the final exam shows 100%. Programmes with no chapter PDF keep the earlier calculation. Earlier openings were not recorded, so counting starts when this goes live.

Database: migration 20270161000100 (`chapter_opens`, progress functions). Apply it before or with publishing.

## 0.90.0 — 2026-12-26 — Live guide on the real buttons

- The first-time tour of cards is replaced by a live guide that rings the real button on the screen and shows one step at a time. Visitors start at "Step 1" (Create an account or Sign in). After sign-in a student is taken through profile, Know Yourself, My passport, joining a course, learning and exams; staff are shown their own menu items.
- On the sign-in and register pages the guide is part of the page, above the form, so it covers nothing.
- A step moves on by itself once its record exists (for example the profile is saved or a course is joined). Every step can be skipped and the guide can be ended; "Take the tour" in the picture menu starts it again. While a form field is being typed in, the card shrinks to a "Show guide" button.
- Where an account or visitor has ended the guide, and the step reached, are remembered as before (account metadata and the browser). No database change.

## 0.89.0 — 2026-12-26 — START certificates appear in My passport

- My passport has a "START certificates" section listing the person's own certificates with a link to view or download each, and the printable passport includes them with their check address. They are read from the certificate register, so new ones appear at once and revoked ones are left out. No database change.

## 0.88.0 — 2026-12-26 — First-time user tour

- The first time an account signs in, a step-by-step tour shows how to use the app (cards with Back, Next and Skip tour). Student and staff accounts see the steps that apply to them. It can be replayed from the picture menu ("Take the tour"). The profile form opens after the tour.
- Whether an account has seen the tour is kept on the account (auth user metadata), so there is no database change. Existing accounts see it once too.

## 0.87.0 — 2026-12-26 — No five-minute wait before the final exam

- Start exam works as soon as the instructions box is ticked (Project Authority's instruction). The exam's own time limit is unchanged.

## 0.86.0 — 2026-12-26 — Student journey has four steps

- "Practise" and "Earn a certificate" are removed from "Your journey" on the student home page (Project Authority's instruction). Mock tests, final exams and certificates themselves are unchanged.

## 0.85.0 — 2026-12-26 — Student pages show only your own records

- An administrator saw other students' courses on "My learning" as their own (one course appeared once for every enrolled student). The student pages for courses, learning, certificates, invoices and quotations, job applications, interviews and student-status requests now ask only for the signed-in person's records. Administration, finance and employer pages are unchanged.

## 0.84.0 — 2026-12-26 — Delete course works when a course has a Programme Administrator

- Delete course failed with "some other record still points to it" for a course that had ever had a Programme Administrator. The assignment is now ended and kept as history, and the course is deleted (migration 20270160000100).

## 0.83.0 — 2026-12-26 — Smoother opening animation and phone scrolling

- The opening animation shows only the logo and the name; the full form and tagline stay on the home page.
- Phones: the page now scrolls natively (moved by the phone itself) instead of being repainted in place by script; text still appears as far as the visitor scrolls. A new section now scrolls up into view rather than fading in on the spot.
- Blur effects and endlessly moving shapes are switched off on the phone home page, and the opening animation uses only movement and fading.

## 0.82.0 — 2026-12-26 — Home page on phones: text arrives as you scroll

- Phones only (narrower than 768px, or a phone held sideways): the content of each section appears word by word and card by card as far as the visitor has scrolled, and goes again on the way back. The logo travels to the top left as before.
- Tablets and laptops keep the one-section-at-a-time effect of 0.81.0.

## 0.81.0 — 2026-12-26 — Home page: one section at a time

- The home page is one screen. On scroll, swipe, key, menu or arrow the logo travels to the top left and the next section arrives on the same dark background.
- The long footer is replaced by a thin strip under Contact Us; `#section` links still open on their section.
- On phones a long section scrolls within itself before the next one comes.

## 0.80.0 — 2026-12-26 — Student dashboard with a journey

- One soft tint behind the participant pages; white cards with a single accent colour (kept simple at the Project Authority's request).
- Dashboard: greeting with progress ring and next step, a tappable six-step journey built from the person's own records, learning streak.

## 0.79.0 — 2026-12-26 — Shorter participant menu

- My profile is no longer in the side menu (top-right menu only).
- My documents is part of My passport, with an Upload documents button.
- Learning plan page removed; trainer-assigned practice moved to Mock tests.
- Mock tests and Final exam are two sections of My exams.

## 0.78.4 — 2026-12-26 — Home page sections as boxes

- About Us, Vision, CEO message and Contact Us sit in matching rounded boxes on one continuous background; the first box overlaps the top section. Colours and wording unchanged.

## 0.78.3 — 2026-12-25 — Intro always plays to the end

- The opening animation no longer has a skip option and plays even when the app's effects switch is off.

## 0.78.2 — 2026-12-25 — Intro for everyone, every time

- The opening animation plays each time the main address is opened, including for signed-in people, who then go to their workspace.

## 0.78.1 — 2026-12-25 — Intro logo slides into place

- At the end of the opening animation the logo moves to its place on the Home page while the page appears.

## 0.78.0 — 2026-12-25 — Opening animation on the Home page

- The logo assembles (book, steps, star), then the name, full form and tagline, then the Home page appears.
- Plays once per visit; tap, Skip or Escape ends it; left out for reduced motion, effects off and section links.

## 0.77.1 — 2026-12-25 — Phone top bar and long skill lists

- Signed-in screens no longer scroll sideways on phones (top bar).
- Staff skill drop-downs are grouped by field and have a filter box.
- Brought the 17 small library updates from #119 up to date.

## 0.77.0 — 2026-12-25 — First-step courses in My competency gaps

- Courses that teach a missing skill below the level a job role needs are now listed as "A first step" (migration 20270159000100, proposed design PD-04.5). The gap stays open.

## 0.76.0 — 2026-12-25 — Wider skills list and course suggestions

- 785 more skills in 21 new fields (`supabase/ops/extended_skill_catalogue.sql`); search box in My passport; skill lists no longer stop at 1,000.
- "Suggested for you" on the participant dashboard and Courses page (proposed design PD-18.2): fixed rules over Know Yourself answers, education, skills and the skills a course teaches.

## 0.75.0 — 2026-12-25 — Profile pop-up can be closed

- "Complete your profile" can now be closed (Project Authority's instruction). Enrolment and payment still need a complete profile.

## 0.74.2 — 2026-12-25 — Privacy wording and public Home page

- Privacy policy now covers the optional Know Yourself questionnaire.
- The "Development" label no longer shows on the public Home page.

## 0.74.1 — 2026-12-25 — Certificate signature title

- The default certificate picture now reads "Executive Chairman & Group CEO", matching the Home page (Project Authority's instruction).
- New CEO photograph on the Home page (#142).

## 0.74.0 — 2026-12-24 — PDF downloads; staff menus tidied

- "Download PDF" on the certificate and passport pages (made in the browser; Print is still there).
- The "Related modules" list is removed from the sidebar (Project Authority's instruction).

## 0.73.0 — 2026-12-24 — My competency gaps restored

- Back in the participant menu (Project Authority's instruction), now also listing the published programmes that develop the missing skills.
- No competency framework exists yet on stdp-dev, so the page shows an empty state until one is published.

## 0.72.3 — 2026-12-24 — Home page: social media links

- LinkedIn, Instagram and YouTube icons in Contact Us and the footer, linking to the official pages supplied by the Project Authority (open in a new tab). WhatsApp and X are not shown because no links were supplied.

## 0.72.2 — 2026-12-24 — Home page: Message from the CEO

- The message now opens with the Project Authority's own paragraph, unchanged, followed by three short paragraphs written from what START already says about itself (Know Yourself, Digital Skill Passport, verified progress). No figures, awards or claims about the Group.

## 0.72.1 — 2026-12-24 — Home page: About Us and Our Vision wording

- About Us now uses the Project Authority's own text, plus one sentence on the GIFT City presence (International Office and Domestic Office).
- New "Our Vision" section below About Us (his vision text unchanged) with a short note that the vision is also for students and young professionals; "Vision" added to the menu.
- The Message from the CEO is still a draft awaiting approval.

## 0.72.0 — 2026-12-24 — Interface polish: sign-in and dashboards

- Sign-in and sign-up forms sit in a soft glass card with a gentle entrance; the left panel points rise in one by one.
- Dashboards and tile grids (participant, admin, management, workspace, courses) animate in with a short stagger; dashboard cards and tiles lift slightly on hover.
- Page title underline grows in; buttons give press feedback; loading placeholders shimmer.
- All motion follows the effects toggle and the device's reduced-motion setting. No data, permission or routing changes.

## 0.71.0 — 2026-12-24 — New Home page

- The main address now opens a full Home page (header with About Us / CEO Message / Contact Us links, animated hero, About Us, Message from the CEO, Contact Us with both offices, footer with Privacy policy, Terms and addresses). Signed-in people still go straight to their workspace.
- Contact details as supplied by the Project Authority: info@swetark.com, +91 63527 30431, International Office (GIFT CITY) and Domestic Office (India).
- Subtle motion: content rises in on load, sections fade in as they are scrolled to, feature cards float gently; all of it is switched off for people who ask their device for reduced motion.
- Sign-in and sign-up pages have a "Home" link and a soft entrance.
- **Drafts awaiting approval:** the About Us text and the CEO message are drafts written only from what START already says (no figures, awards or quotes). The CEO photo is in (`src/assets/ceo.webp`, background removed, shown on the brand gradient); name "CA Swetang Pandya" and designation "Executive Chairman & Group CEO" as supplied by the Project Authority. No social-media links yet (URLs not supplied).
- Wording lives in `src/content/home.ts`.

## 0.70.1 — Home page and logo without a white panel (24 Dec 2026)

- The main address now opens a **Home page** with Sign in and Create an account (and a link for students of a partner university). People who are already signed in still go straight to their workspace. Before, the main address went straight to the sign-in form.
- On dark surfaces (sidebar, sign-in side panel) the logo is shown in a light version directly on the surface, with no white panel behind it. Light logo and icon files added. No database change.

## 0.70.0 — New Swetark START logo and colour theme (24 Dec 2026)

- New logo supplied by the Project Authority (book, steps and star with SWETARK START) replaces the old logo everywhere: sidebar, collapsed sidebar, sign-in and sign-up, legal pages and the browser icon. The full form (Swetark Talent Advancement, Recruitment & Transformation) and the tagline stay under it. On dark surfaces the logo sits on a white plate because its navy and teal need a light background.
- Colour theme changed from indigo and violet to the logo's teal (#075e5c), navy (#0c2944) and orange (#eb641b): buttons, links, focus rings, sidebar, banners and gradients. Status colours (success, warning, error) are unchanged. Certificate designs are not changed.
- Old logo files removed. No database change.

## 0.69.2 — Know Yourself: Skip on the last question (24 Dec 2026)

- Skip is now available on the very last question too; it marks the question skipped and returns to the module page (it was disabled there). The handover asks for Skip throughout. Test added. No database change.

## 0.69.1 — First live role grants (24 Dec 2026)

- Data only, no code change. Organisation Administrator granted to one person (kamlesh.wicasa@gmail.com) through People & roles, and the Global Professional Foundation Programme assigned to the same person on the new Programme assignments screen, both by the Project Authority's instruction. Checked with read-only queries; no live sign-in test as that person yet.

## 0.69.0 — Programme Administrator limited to assigned programmes (24 Dec 2026)

- Migration `20270158000100` (applied to stdp-dev on 24 Dec 2026 after the Project Authority's yes; PR #129 merged). Proposed design PD-01.13; answers given by the Project Authority.
- New table `programme_assignments` (status and history kept, nothing deleted), new sensitive right `programme.assign` (Super Administrator only) and a **Programme assignments** screen (`/admin/programme-assignments`) to assign and end programmes.
- A right held through any role other than Programme Administrator stays unrestricted. A Programme Administrator now acts only on assigned programmes (or ones they created, assigned automatically): enrolments, progress, results, exam chapters and question bank, course materials, schedules and bookings, remedial plans, nominations, faculty allocation, programme and course edits. 34 database functions and about 30 row policies were made programme-aware from their latest definitions; the Programme Administrator still sees every programme in lists.
- Not tied to one programme and unchanged: partnerships, faculty applications and tiers. Learning pathways and their steps now need an unrestricted right (Super, Group and Learning Administrator).
- Tests: DB test 81 (assignment rules, acting inside and outside an assignment, auto-assignment on create, ending, other roles unrestricted, audit); unit test for the screen. All earlier database tests still pass.

## 0.68.0 — Know Yourself, the applicant discovery questionnaire (24 Dec 2026)

- New module **Know Yourself** (START.AD, from the "Know Your Applicant" handover). Migration `20270157000100` (applied to stdp-dev on 24 Dec 2026 after the Project Authority's yes; PR #127 merged): version namespace `AD36` with version `AD36-V1` published, 8 sections, 36 questions and 225 answer options with their codes (AD01 to AD08). Tables are reached only through functions.
- Applicants (Participant, Student): a Know Yourself card on the dashboard right after login (name, completion %, progress bar, Continue My Profile button, reminder until 100% and encouragement at 100%, never a pop-up); page `/participant/know-yourself` shows the four-paragraph introduction on every visit, overall and per-section completion, last update date, and a question flow with Previous, Next, Skip and Save and Exit. Every tap is saved at once, any section can be opened in any order, resume goes to the first unanswered question, answers can be changed or removed, None-type answers cannot be combined with others, Other takes an optional 200-character description. Completion is answered questions / 36 x 100; skipped or removed answers do not count. Nothing else in the app waits for it.
- Administrators: `/admin/applicant-profiles` (also under Management): overview, search, completion range, characteristic filter by answer, per-person detail, people with similar interests and abilities (sections AD04 and AD05), how often each answer was chosen, and a logged Excel or CSV download. Only learners of the organisations where the person holds the right are visible; no e-mail or phone is shown or exported.
- Wording and options: `/admin/applicant-questionnaire` (draft, edit wording, add or remove answers, publish). Publishing retires the old version without deleting it; each person's answers carry across by question and answer code; earlier answers stay under the earlier version.
- Rights (Project Authority's answers): complete = Participant, Student (and Super Administrator); view = Super, Group, Organisation, Programme and Learning Administrator, Management and Executive User; export = Super, Group, Organisation Administrator; edit wording = Super, Group, Learning Administrator. No Employer, Institutional Partner, Participant or Student can see answers. AD06.01 (time contribution) allows several answers.
- Nothing here decides eligibility, matching, course allocation or remuneration. Answers are self-declared. No earlier detailed questionnaire exists in the app, so there was nothing to preserve; the separate namespace lets one be added later beside it.
- Tests: DB test 80 (rights, seed counts, answer rules, percentages, isolation between organisations, export log, version publish and carry-forward); unit tests for the card, page, logic, admin page and export sheets; e2e deep links.

## 0.67.0 — Rights review (24 Dec 2026)

- Decided by the Project Authority through the roles questionnaire. Migration `20270156000100` (applied to stdp-dev on 24 Dec 2026 after the Project Authority's yes; PR #126 merged): four roles retired with status only and history kept (Assessor, Auditor, Certification Officer, Commercial Administrator; nobody held them).
- Finance Officer takes over Commercial Administrator's work (Commercial workspace) and may approve credit notes and refunds. Tax rates shared by every organisation moved to their own right `commercial.shared_rates.manage`, held by the Super Administrator only, so the refund right does not widen it.
- Learning Administrator may design and revoke certificates (certificates are issued automatically): new rights `certification.design.manage`, `certification.revoke`, plus `certification.read`. Group Administrator and Super Administrator hold them too; the older `certification.manage` still works for issuing.
- Faculty get **My participants** (`/faculty/participants`, right `faculty.participants.read`): participants of the courses they are allocated to, with name, STDP ID and progress only (no e-mail or phone).
- Tests: DB test 79 (rights, retirement, faculty view, revoke and design, refusal for others); unit test for the new page. Test 09 now uses Finance Officer as its privileged role.
- Not built yet: limiting Programme Administrator to assigned programmes (about 48 functions and 32 policies need the check; planned as its own milestone).

## 0.66.1

- Docs only: migration `20270155000100` (organisation settings) is applied to stdp-dev and PR #124 is merged (24 Dec 2026, Project Authority's yes). Checked in the database: permission held by 3 roles, four contact columns present, function not executable by anonymous visitors, executable by signed-in users. Not yet tried by a person in a signed-in browser.

## 0.66.0 — Dashboards and settings for every role (24 Dec 2026)

- Finance, Commercial, Employer and Audit now open on their own dashboard with live counts (invoices by status, payments to reconcile, quotations sent, credit notes and refunds waiting, UPI payments to review; open and draft opportunities and applications; claims to confirm; audit changes in 24 hours and 7 days, deletions, student data downloads). Counts come from recorded rows only and respect row-level security. The Audit trail moved to `/audit/trail`; `/audit` is the dashboard.
- New page **My settings** (`/account/settings`, in the user menu) for everyone: account summary, profile completeness for learners, the e-mail copy switch, link to two-step verification, and "Sign out of my other devices".
- New page **Organisation settings** (`/admin/organisation-settings`) for Organisation Administrators (own organisation only), Group Administrators and the Super Administrator: display name, legal name, country, contact e-mail, phone, website and address. Code, type, parent and status are not editable. New migration `20270155000100` (proposed design PD-01.11): permission `admin.organisation.settings` (not privileged), four contact columns on `organisations`, and `update_organisation_details()` (active account, MFA when required, permission in that organisation). DB test 78. **The migration is not yet applied to stdp-dev; it needs the Project Authority's yes.** Until it is applied the page cannot load contact fields.
- New page **System health** (`/admin/system`, permission `automation.run`): read-only view of background jobs and the e-mail queue with a plain "needs attention" list (a job that is on but never ran or ended badly; failed e-mails).
- Tests: new unit tests for the settings pages, system health and its findings, staff workspaces; e2e deep links for the new routes.

## 0.65.1

- Docs only: migration `20270154000100` (complete profile before enrolling) is applied to stdp-dev and PR #122 is merged and published (24 Dec 2026). Checked in the database: review functions closed to administrators, approval notice trigger gone, `city` column present, 8 of 8 accounts incomplete until they use the pop-up. Not yet tried in the live app by a person.

## 0.65.0 — Complete profile before enrolling (23 Dec 2026)

- New mandatory profile (proposed design PD-02.9, the Project Authority's list): photo, full name, country, city, mobile number and e-mail. Education is optional and can list several institutes (saved as Skill Passport education entries).
- Everyone with a participant or student role sees a pop-up first after sign-in until the profile is complete; it cannot be closed (sign out is the only other way out). The same form is on My profile.
- The database refuses enrolment (`request_enrolment`) and UPI order creation until the profile is complete. New migration `20270154000100`: `profiles.city`, `private.profile_missing()`, `my_profile_missing()`, `complete_my_profile()`; photos use the existing private `profile-photos` bucket.
- Administrator profile approval (PD-13.9) is removed: the admin page, menu item and "waiting for approval" notices are gone; the review functions can no longer be called. Old approval columns stay for history; nothing is dropped.
- The student data download now has City, Profile complete, Photo given and Education columns instead of Region and Profile approval.
- The migration is not yet applied to stdp-dev. Until it is applied, enrolment keeps asking for the old approval; once applied, everyone, including existing members, must complete the pop-up before enrolling.

## 0.64.1

- Docs only: the student data download (20270152000100) and the developer panel (20270153000100) are applied to stdp-dev (23 Dec 2026, Project Authority's instruction). The one developer account was added; as that account, every active permission (66 of 66) is held and the developer status works; as Super Administrator, `am_i_developer()` is false and the developer status is refused (checked in a rolled-back test). Not yet opened in the live app by a person.

## 0.64.0 — Hidden developer panel (23 Dec 2026)

- New address `/developer` (proposed design PD-17.1, requested by the Project Authority): opens only for the one account on the developer list; for everyone else, signed in or not, Super Administrator included, it shows the ordinary "page not found". It is not in any menu, workspace switcher or module list.
- New migration `20270153000100`: table `developer_access` (the list; no access through the API, audited, no account added by the migration), `private.is_developer()`, `am_i_developer()`, `developer_system_status()`, `developer_lookup_person()`. `private.current_permission_grants()` now also gives a listed developer every active permission at platform level, so every existing permission check treats the developer as holding every right (privileged permissions still need MFA). Nobody can change their own role assignments, and no hard deletes of people, memberships, role assignments, documents or audit rows were added.
- The panel shows system status (counts, background jobs, applied database changes), a lookup of who holds which roles and permissions, links to every tool, and the student data download. Erasing test and draft data uses the existing programme delete (type the code; refused when learner records exist; recorded in the audit trail).
- DB test 76 (23 checks) and four route tests. The migration is not yet applied to stdp-dev, and the developer account has not been added: both need the Project Authority's yes.

## 0.63.0 — Student data download (23 Dec 2026)

- New Student data page under Management and Administration (proposed design PD-15.10): choose an organisation and download an Excel file (tabs Students, Enrolments, Exam results, Certificates) or one CSV per table. Profile fields, learning progress, sessions attended, results and certificates are included; payments, uploaded documents and ID card files are not.
- New migration `20270152000100`: permission `students.export` (Super Admin, Group Admin, Organisation Admin, Management Executive), log table `data_export_log` (every download is recorded and audited) and function `export_student_data`. The database checks the permission per organisation, an active account and MFA.
- New library `write-excel-file` (MIT) for the Excel file; text is always written as text, and CSV cells that start with a formula character are neutralised.
- DB test 75 (17 checks) and unit tests for the column layout. The migration is not yet applied to stdp-dev. More profile fields will be added once the Project Authority sends the list.

## 0.62.3

- The module list in the app now matches the module register document: M11 Adaptive Learning shows "Awaiting Approval" (Section 9E approval is not on file; the Project Authority chose to leave it as it is on 23 Dec 2026) and M14 Artificial Intelligence shows "Blocked" (no AI provider key added; the Project Authority chose not now). No functionality changed.

## 0.62.2

- Docs only: the daily progress snapshot job is applied, deployed and switched on at stdp-dev (23 Dec 2026, Project Authority's instruction).

## 0.62.1 — Staff open on their own workspace (23 Dec 2026)

- Found by testing nine staff roles on a throwaway local database with synthetic people: Assessor, Certification Officer, Auditor, Support Administrator, Faculty and Verification Officer opened on the participant dashboard because the participant role is listed before theirs. A person with a staff role now opens on that workspace; the participant workspace is one switch away. Programme and Learning Administrators and Management users already opened correctly.
- Same test: every dashboard figure counts without a permission error under each role's own access, other roles see none of a participant's documents, and none of the nine holds an Administration, finance or settings permission. No database change.

## 0.62.0 — Automatic daily progress snapshots (23 Dec 2026)

- New migration `20270151000100` (proposed design PD-10.7): background job `progress_snapshots` (starts switched off) and its daily run `progress_snapshots_run_due()` (service role only). It saves the same snapshots as the administrator's button, once per enrolment per day, so trends and estimated finish dates fill in by themselves.
- The `run-jobs` Edge Function knows the new job; the Jobs page lists it as "Daily progress snapshots". Needs the migration applied and `run-jobs` redeployed on stdp-dev, then a Super Administrator switches it on.

## 0.61.0 — Staff workspaces (23 Dec 2026)

- Learning, Faculty, Assessment, Certification, Verification, Audit and Support are now working workspaces (they said "not yet implemented"). Each opens on a dashboard of counted figures and lists the tools the person's permissions allow (proposed design PD-05.9).
- Staff roles no longer need the Administration workspace to use their tools: the shared pages under `/admin` also open from these workspaces (`RequireAnyWorkspace`); every page still checks its own permission. The Administration dashboard itself stays Administration-only.
- Faculty members get their profile page inside the Faculty workspace (`/faculty/profile`). No database change. The module register now states what is verified about the daily job schedule and the authenticator on `stdp-dev`.

## 0.60.0 — Management dashboard (23 Dec 2026)

- New page Management → Dashboard (now the first page of the Management workspace): headline counts, the "Needs attention" list and monthly column charts for six counted measures (people joined, enrolments started and completed, exam results passed, certificates issued, session places attended) for one organisation. All figures are counted from recorded data (proposed design PD-15.9); no estimates on this page.
- New accessible `BarChart` component (SVG with a screen-reader table); overview helpers moved to `src/features/management/`. No database change.

## 0.59.0 — Estimated finish date for courses (23 Dec 2026)

- New migration `20270150000100` (proposed design PD-10.6): `programme_progress_history(programme)` returns the recorded progress snapshots of a programme to people who may manage enrolments. DB test 73 (5 assertions).
- Learners (My learning) and administrators (Admin, Progress) see an **estimated** finish date worked out on screen from recorded snapshots (at least 3 points over 14 days). Labelled an estimate, never stored. Unit-tested (`finish-estimate.test.ts`).
- Limit: snapshots are still taken by an administrator, so estimates appear only after enough snapshots exist. An automatic daily snapshot job is the next step.
- Applied to stdp-dev on 23 Dec 2026 with the Project Authority's go-ahead (function present, anonymous access refused, signed-in access granted).

## 0.58.2

- Privacy policy and Terms pages: the Project Authority approved the wording (23 Dec 2026) and gave the contact address teamscspl2@swetark.com; the "Draft for review" note is removed. Retention periods other than the ID-card photo are still stated as being set.

## 0.58.1

- Docs only: decisions of 23 Dec 2026 recorded in HANDOFF and the go-live checklist (live database stays `stdp-dev`, no MCQ subject review, Google publishing dropped for now, e-mail sender later).

## 0.58.0 — Privacy policy and Terms pages (23 Dec 2026)

- New public pages `/privacy` and `/terms` (no sign-in), linked from sign-in and sign-up. They describe only what START does today (what is kept, who can see it, services used, ID-card photos deleted 6 months after the decision). **Draft for review**: shown on the page; not approved by the Project Authority or a lawyer. Retention periods other than the ID card and the contact address are still to be decided and are written as such. No migration.

## 0.57.4

- Module register: M02 to M10, M12 and M15 are now shown as **Developed** (features built and tested by machine, every screen opened in the live app on 22 Dec 2026). This is not "Tested" or "Approved for Production": those need the Project Authority's own hands-on check. M01, M11, M13, M14 and M16 stay as before. The remaining gaps are unchanged and listed in `MODULE_DEVELOPMENT_REGISTER.md`. The administration dashboard now lists Developed modules too.

## 0.57.3

- Docs only: `docs/deployment/GO_LIVE_CHECKLIST.md` (23 Dec 2026): what is pending and who must do it, how to assign roles, first-week order. Checked against the live database: 6 accounts, all jobs off, no authenticator set up. No code or database change.

## 0.57.2

- Live walk-through of about 75 screens as administrator (admin, management, finance, partner, employer, participant, account, audit, 404): all load, no console errors found. Screens that need an id in the address (exam attempts, mock-test runs, certificates, workspace pages) were not opened and remain untested live.
- Student status page now tells partner-university students they do not need an ID-card request (university e-mail sign-in or partner code instead).

## 0.57.1 — The partner code now joins students at once (22 Dec 2026)

- New migration `20270149000100` (proposed design PD-07.7, from the Project Authority's answer in chat; not an approved numbered decision). A student who enters the partner code, on the Courses page or at sign-up, becomes an approved partner student immediately and the partner's courses are free for them until the partnership ends. Before, an administrator had to approve each student.
- Unchanged: the partnership must be active and inside its term; an administrator can end a student with a reason and issue a new code (the old one stops working). A student an administrator declined or ended cannot rejoin with the code. Requests still waiting from before are approved when the person enters the code, or by an administrator. Administrators are told when someone joins.
- Wording on the Courses page, sign-up page and the partnership student panel is updated. New database tests (file 72); tests 68 to 71 adjusted.

## 0.57.0 — University e-mail domain joins partner students automatically (22 Dec 2026)

- New migration `20270148000100` (proposed design PD-07.6, from the Project Authority's request in chat; not an approved numbered decision). A partnership can list the e-mail domains of its university (for example `gujaratuniversity.ac.in`). A signed-in person whose **verified** e-mail ends in a listed domain becomes an approved partner student at once, with no administrator approval, and gets that partnership's courses free until the partnership ends.
- Safeguards: the e-mail must be confirmed; the partnership must be active and inside its term; public mail services (gmail.com and similar) are refused as a domain; a person an administrator declined or ended is never joined again automatically; an earlier waiting code request is approved by the domain; every automatic join is audited and marked "University e-mail". Joining with the code still needs approval.
- Screens: administrators set the domains on the partnership's student panel; the claim runs once after sign-in and tells the student; the student card explains the university e-mail route; the student list shows who joined by e-mail.
- New database tests (30 assertions); migrations are applied to stdp-dev only after approval.

## 0.56.3 — Partnership end date now carries to approved students (22 Dec 2026)

- New migration `20270147000100`: when a partnership's end date is changed, students already approved under it get the same end date. Before, their free access was fixed at the partnership end date seen on approval day, so extending a partnership did not extend it for them. Shortening works the same way. Pending, rejected and ended students are not touched. DB test 70 (10 assertions).

## 0.56.2 — Simpler participant and student view (22 Dec 2026)

- Participants and students no longer see **Module register**, **Related modules** or **My competency gaps** in the menu, and the "Coming to your workspace" card is gone from their dashboard. The My profile tile for competency gaps is removed too.
- Hidden, not deleted: the competency page and the module pages still exist and other roles see them as before. No database change.

## 0.56.1 — My profile page redesign (22 Dec 2026)

- **My profile** now opens with a banner showing your initials, name, participant ID, e-mail, phone, member-since date and account status. Personal details and Organisations and roles sit below it, and a set of tiles leads to the rest of your profile: Skill Passport, documents, competency gaps, student status, notifications and security. Tiles you have no permission for are not shown.
- No database change.

## 0.56.0 — Tile layout for learner pages (22 Dec 2026)

- New shared tile component. **Courses**, **My learning** and **Study material** now show tiles in a responsive grid (one column on a phone, two on a tablet, three on a wide screen) instead of one long list.
- Course tile: coloured band with the course code, a Free badge when it applies, short description, modules, and Enrol now. My learning tile: progress bar and four quick links (Study material, Mock tests, Final exam, Certificate). Study material tile: one per chapter with Open PDF.
- No database change. Admin tables and the other learner pages are unchanged.

## 0.55.1 — Add organisations from the Organisations page (21 Dec 2026)

- Admin → Organisations now has a **New organisation** form (name, permanent code, type, country, legal name) for people who may manage organisations, so a partner university can be added and then linked under Partnerships. No database change: the existing rules already allowed platform administrators to create organisations.

## 0.55.0 — Courses free for students who come through any partner university

- A new switch on a course (New course and Edit course): **Free for students who come through any partner university**. An approved partner student (joined with a partner code, approved by an administrator) of **any** active partnership, within its term, gets that course free. The course does not have to be linked to each university, so a new partner is covered at once. The earlier rule still works: a programme linked to a partnership is free for that partnership's students.
- Free means a zero-amount draft invoice (line "free through partner") and no UPI payment; the Courses page shows "Free through <partner>". Everyone else pays the fee. A pending, declined or ended student pays; an ended partnership gives nothing free.
- The first letters of the full name (**S**wetark **T**alent **A**dvancement, **R**ecruitment & **T**ransformation) are highlighted in gold in the sidebar and on the sign-in and sign-up screens.
- Migration `20270146000100_free_for_partner_students.sql` (new column `programmes.free_for_partners`, rule and "my free courses" updated); DB test 69 (14 assertions). Not tested with real students.

## 0.54.3 — Narrower sign-in panel, bigger sidebar logo, soft page background

- Sign-in and sign-up: the dark left panel is narrower (about a third of the width, at most 30 rem) and the logo a little smaller.
- After sign-in: the sidebar is a little wider (18 rem instead of 16 rem) and the logo is larger.
- The page background (right side, whole app) is no longer plain white or bright corner colours: a very light, soft cool-grey tint that fades slightly deeper towards the bottom. Cards stay white so they stand out. The "muted" grey was darkened a little so chips and table headers still show on the new tint. Presentation only.

## 0.54.2 — Swetark START logo on the sign-in and sign-up screens

- The sign-in and sign-up screens show the same logo lockup as the sidebar (logo, full name, gold line, tagline), with no background box: light letters on the dark left panel, the original dark-blue letters on the light page (phones). Presentation only.

## 0.54.1 — Swetark START logo in the sidebar (trial)

- The top-left of the sidebar shows the supplied Swetark START logo with the full name and the tagline under it, with **no background box**. On the dark sidebar the dark-blue letters of the logo are drawn light (star and swoosh keep their colours) and the text uses the sidebar colours. When the sidebar is collapsed, a small logo is shown.
- New images: `swetark-start-mark.png` (original colours, for light surfaces) and `swetark-start-mark-light.png` (for dark surfaces). The sign-in screens are unchanged. Presentation only; no database change.

## 0.54.0 — Partner students get the partner's courses free; passport and document screens tidied

- **Partner students (M07/M13, proposed design PD-07.5).** Every partnership now has a ten-character **partner code**. A student joins by typing it on the Courses page, or at sign-up (optional field; a link `/register?code=…` fills it in). The request is **pending** until a learning administrator approves it; nobody gets anything free by typing a code. Decline needs a reason (at least 5 characters); an administrator can end an approved student with a reason.
- **What becomes free:** only programmes linked to that partnership (active link), while the partnership is active and within its dates. The approval lasts until the partnership's end date (or has no end if none is set). Other courses stay paid. A free partner course drafts a zero invoice (line says "free through partner") and cannot be bought by UPI. Free-for-students courses for approved students work as before; the Courses page and the UPI gate now read one list ("my free programmes").
- **Screens:** a Partner code card on Courses (status of each link), "Free through <partner>" label on free courses, Students from this partner panel on Admin → Partnerships (code, copy code, copy sign-up link, new code, approve/decline/end) and on the Partner workspace (code and student names with status only, never e-mail).
- Passport: **Employer confirmation** and **Where you are based** removed from My Skill Passport (database untouched). Buttons redesigned in My Skill Passport and My documents (one clear primary button per section, outlined Download/Revise, a three-dots menu for secondary actions such as Withdraw and Remove).
- `supabase/ops/starter_industries_and_job_roles.sql` (28 industries, 48 job roles; run once, safe to repeat) so Employment preferences has industries and job roles to choose. **Not yet run on stdp-dev.**
- Migration `20270145000100_partner_students_free_courses.sql` (not yet applied to stdp-dev); DB test 68 (37 assertions); unit tests for the partner code. Not tested with real students.

## 0.53.0 — Documents and Skill Passport linked; six document categories; skills by field

- **One Documents section, two places.** My documents and My Skill Passport now show the same Documents section (one shared component reading the same records), so a file uploaded in one place is in the other.
- **Six categories**, in this order, each with examples of its own: Educational / qualification (MBA, BBA, B.Tech, marksheets …), Experience certificate (experience and relieving letters, internship, salary slips …), Professional document (membership and licences, portfolio, reference letter …), CV / Resume, Identity document, Other certifications (Tally, Excel, NSDC, IELTS …). Examples can be picked to fill the title. Older uploads in the `other` category show under Other certifications. No database change (the existing category values are used).
- **Linked to the passport.** A document in Educational, Experience, Professional or Other certifications has **Add to passport** (opens the passport entry form with the title and the file filled in); a passport entry shows its document with a Download button; a document shows "In your passport". The printable passport lists documents by category.
- **Skills by field.** In the passport, choose a field first (Communication and language, Computer and office tools, Finance and accounting, Data, IT, Sales and marketing, Management, HR, Operations, Customer service, Engineering, Healthcare, Education, Creative, Legal, Hospitality, Personal effectiveness), then the skill in it (for example Microsoft Excel, Microsoft PowerPoint). Skills show their field.
- **Starter skill catalogue** `supabase/ops/starter_skill_catalogue.sql` (17 fields, 144 skills; run once, safe to repeat). Not a migration, because master data is not pre-loaded (decision 10.85); it goes through the real lifecycle (proposed → under review → approved → active) with the Super Administrator as approver.
- Unit tests for the categories and the skill grouping.

## 0.52.0 — Course fee without tax, a tax field, and a total that goes to UPI

- Finance → Fees and tax, the UPI Prices tab and the course create/edit forms now show the same three fields: **Fee in rupees (without tax)**, **Tax** (a drop-down of the saved tax rates, or "No tax") and a read-only **Total**. The total (fee plus tax, to the paisa) is the UPI price the student pays.
- The fee row keeps the tax rate, its name and percent, and the total. A fee saved on the UPI tab or in a course is the same Finance fee.
- The UPI tax invoice splits the total at the stored rate (CGST and SGST half each, or IGST); it used to assume 18%. A 0% total shows no GST rows. The student sees "including X% GST" or no GST line.
- A draft invoice made from an enrolment starts with the fee's tax rate; its line is the fee without tax.
- A total under ₹1 (but not 0), or above ₹10,00,000, is refused for a rupee fee. 0 still means free and switches UPI off.
- Existing course fee that was linked to a UPI price (the ₹2 test course): the old ₹2.00 is now read as the total, so it becomes ₹1.69 + 18% GST = ₹2.00. Nothing a student pays or any issued invoice changes.
- Migration `20270144000100_fee_excl_tax_total.sql` (new columns on `programme_fees` and the UPI price, order and invoice tables; `set_programme_fee` takes a tax rate; GST split takes a rate); DB test 67 (25 assertions), test 65 updated; unit tests for the total, the split at any rate and the tax choice.
- Not tested with real UPI money.

## 0.51.1 — Leftover unpaid UPI orders are closed on enrolment

- When a person becomes enrolled (requested or active) in a course, their UPI order for that course that is still "awaiting payment" is closed (status expired). Orders sent for review or paid are never touched. The ones already left over are closed by the migration.
- Migration `20270143000100_close_leftover_upi_orders.sql`; DB test 66 (6 assertions).

## 0.51.0 — One course fee; free-for-students no longer asks for UPI payment

- **Free for students:** an approved student opening a course marked "free for students" now sees the normal free Enrol button, not the UPI "Enrol now · ₹…" payment. The database also refuses a UPI order from an approved student for such a course (`upi_trial_create_order`).
- **One fee, one number:** the fee saved under Finance → Fees and tax is also the UPI price (rupees, GST included); a fee of 0 switches the UPI price off; removing the rupee fee switches it off. Setting a price on the UPI page also writes the Finance fee (under the root organisation). A rupee fee under ₹1 (but not 0) or above ₹10,00,000 is refused. Fees in other currencies do not touch the UPI price.
- **Course creation and editing:** new "Course fee in rupees (GST included)" field (shown to people who may manage fees). It saves the fee, and so the UPI price.
- **Payment page:** the QR code and the UPI ID (with a Copy button) come first, with a tip for paying from the same phone; the "Open my UPI app" link is kept but explains that a "payment may fail as per UPI risk policy" alert is shown by the UPI app (Paytm Protect etc.) for payments to a personal account, not by this site.
- Migration `20270142000100_course_fee_upi_link.sql`; DB test 65 (27 assertions).

## 0.50.1 — Sign-in screen: full form, highlighted letters, tagline on top

- The full form again reads "Swetark Talent Advancement, Recruitment & Transformation" (the name stays START). The first letters S-T-A-R-T are highlighted (amber on the dark panel and sidebar, violet on light).
- On the sign-in, sign-up and password screens the START name and its full form (one line on screens 640 px and wider; it wraps on narrow phones) sit inside the height of the logo, and the tagline "From Potential to Global Professional Excellence" now sits directly below them at the top.
- The Sanskrit line at the bottom right is a solid logo orange and no longer cut off (the gradient text clip was removed and the line height increased).
- The certificate heading and browser tab title use the same full form.

## 0.50.0 — Name is now START; Sanskrit line on the sign-in screens

- The word "Swetark" is removed from the product name everywhere on screen. The name is **START**, with its full form "Talent Advancement, Recruitment & Transformation" shown beside it in large letters (sign-in, sign-up and password screens, sidebar, certificate heading, browser tab title, messages, PDF footers). The company still appears as "© Swetark Group" in the footer and "Swetark-certified / Swetark-verified" remain as the names of verification levels. Brand text is in `src/lib/brand.ts`.
- Bottom right of the sign-in screens: the Sanskrit line "कृत्स्नं विश्वं व्याप्नुहि", written as text (not a picture) in the Amita font (self-hosted via `@fontsource/amita`, Devanagari only) and coloured with the theme gradient.
- On narrow phones the Development badge now wraps below the brand instead of squeezing the full form.

## 0.49.1 — Bigger logo and name on the sign-in screens

- The logo and the SWETARK START name at the top left of the sign-in, sign-up and password screens are larger (logo about 2× taller, name about 2× bigger). The sidebar inside the app keeps its size.

## 0.49.0 — Renamed SWETARK START

- The product is now **SWETARK START** — Swetark Talent Advancement, Recruitment & Transformation — "From Potential to Global Professional Excellence" (was Swetark Talent Development Programme / STDP). Changed in the browser tab title, sidebar, sign-in and sign-up screens, certificates (heading), PDF footers, messages, the payment page name, the study-assistant prompt and the e-mail footer text. The brand text is in `src/lib/brand.ts`.
- Not changed on purpose: database and code names (`stdp-dev`, `stdp_id`), already issued identifiers and certificate numbers (`STDP-…`), calendar event IDs, the older handover and decision documents. The on-screen label "STDP ID" is now "Participant ID".
- Web address: the site is published from the GitHub repository name, so the address changes when the repository is renamed to `swetark-start` (new address https://swetark-group.github.io/swetark-start/). The Pages workflow now builds for that address.

## 0.48.0 — Question levels: Basic, Intermediate, Hard

- Every bank question now has a **level** (Basic, Intermediate or Hard). Existing questions, and questions uploaded without a level, are Intermediate.
- **Mock tests** (and "practise my mistakes") use **only Basic and Intermediate** questions. Hard questions never appear in a mock test; the student's "questions available" count leaves them out.
- The **final exam** draws only **Hard (60%) and Intermediate (40%)**, never Basic (a 100-question paper: 60 / 40). If the bank is short of one of the two, the other fills the gap; if Hard and Intermediate together are fewer than the exam size, the exam cannot be started (it is never padded with Basic) and the admin question bank shows a warning. Repeat attempts still avoid questions already seen.
- **New Excel template** (`public/templates/stdp-mcq-template.xlsx`, button "Excel template (.xlsx)") with a **level** column and a drop-down; CSV template and Word/PDF layout ("Level: Hard" line) have it too. A wrong level name stops the upload with the row number; a blank level becomes Intermediate with a notice.
- **Uploading again** does not duplicate questions, but a level given in the file is now applied to the question already in the chapter ("N already there (level updated)"). This is how the existing 400 questions can be given levels.
- Admin question bank shows the Basic / Intermediate / Hard counts and each question's level in the answer key; it now uploads Excel, Word and PDF as well as CSV. Students never see the level.
- Migration 20270141000100 (`question_level`, `draw_questions` with levels, `draw_final_questions`, `bank_level_counts`; replaces `start_mock_test`, `start_mock_test_from_mistakes`, `start_exam`, `import_chapter_questions`, `bank_answer_key`, `mock_chapters`); DB test 64; unit tests for levels and for the Excel template.

## 0.47.0 — Delete a course now erases its student records too

- **Delete course** (Super Administrator only) now deletes the course **together with** its enrolments, issued certificates, assessment results, exam attempts and answers, progress and snapshots, milestones, sessions with bookings and waitlist, faculty allocations, chapters, question banks, mock tests, assessments, fees, skills, pathway steps, nominations, partnership links, policies, KPI targets and UPI price. It no longer refuses because students depend on it.
- **Kept on purpose**: the audit trail (every deleted row is logged with its old data), and all issued, part-paid, paid or void invoices and UPI payment orders with GST invoices. They only lose the link to the deleted course/enrolment (the course name stays on the UPI order). Draft invoices are deleted. UPI orders still waiting for payment expire; ones waiting for review are rejected with "The course was deleted".
- The dialog first shows how many records will be erased (`programme_delete_impact`), warns that issued certificates stop verifying, and still needs the course code typed.
- Migration 20270140000100 (replaces `delete_programme`, adds `programme_delete_impact`, `upi_trial_orders.programme_id` now nullable); DB test 63 rewritten. Needs `platform.administer` (was `learning.manage`).

## 0.46.0 — Delete a course from Admin > Programmes

- **Admin > Programmes**: a **Delete course** button (for people who can manage the catalogue) with a box where the course code must be typed. A course is deleted completely, with its modules, chapters and question banks, mock tests, assessments' questions, fees, skills and UPI price, **only when no student records depend on it**. If anyone is or was enrolled, or a certificate, assessment result, exam attempt, remedial plan, payment order, nomination, progress record, session, faculty allocation, schedule, pathway, partnership, milestone, policy or KPI target uses it, the delete is refused with the reasons, and the person is told to Retire it (which hides the course from students and keeps all records). The delete is in the audit trail.
- Migration 20270138000100 (function `delete_programme`); DB test 63. Migration 20270139000100 fixes the refusal message (it showed "malformed array literal" for courses with results, sessions, attempts or similar).

## 0.45.0 — Temporary UPI payment trial (branch `upi-trial`, not merged)

- Optional, removable trial of paying for a programme by UPI with no payment gateway. A **Buy** button replaces the free Enrol button only for programmes that have a trial price; the student picks their state, pays the exact amount by QR or UPI link, enters the 12-digit UTR, and a Super Administrator approves or rejects it at **Admin > UPI payments (trial)**. Approval enrols the student at once and makes a GST invoice (CGST+SGST in the supplier's state, IGST otherwise; numbers INV/2026-27/0001 and so on). Unpaid orders expire after 24 hours.
- Two switches, both OFF by default: build-time `VITE_UPI_TRIAL_ENABLED` and the database switch. With both off the site behaves exactly as before.
- Everything is in `src/upi-payment/`, six new tables, one migration (20270134000100) and `supabase/ops/remove_upi_trial.sql`. Edits to existing files are marked `UPI-TRIAL START/END`. See `UPI_PAYMENTS.md`. DB test 61; unit tests for money and the UPI link. Not tested with real UPI money.
- **Part 2**: the Super Administrator uploads (and can replace) the payment QR image in the admin panel; the student presses Enrol now, sees that QR, enters name, amount, UTR and a payment screenshot and presses Send for verification; approval opens the course. An invoice of a course paid by an approved UPI order no longer shows "Fees not paid". Migration 20270135000100; test 62.
- **Fees not paid** (migration 20270136000100): invoices linked to a course enrolment no longer count as unpaid, because a course is paid before access. Invoices not linked to an enrolment still count. This is not trial-specific.
- **Made permanent (19 Dec 2026)**: UPI payments are now part of the product, on by default in the build (the database switch still decides whether students can start an order). Labels no longer say trial; `UPI_TRIAL_CHANGES.md` is now `UPI_PAYMENTS.md`. Migration 20270137000100 fixes "UPDATE requires a WHERE clause" in five settings/switch functions (UPI settings, QR, switch, and the online-payments switch).

<!-- UPI-TRIAL END -->

## 0.44.0 — Phase 78: online payment of issued invoices, Razorpay first (PD-13.15)

- **Participant > My invoices**: a **Pay now** button on an issued or part-paid INR invoice addressed to the person, when online payment is switched on. It opens Razorpay's payment window for the outstanding balance. The payment is recorded on the invoice by the system only after the provider confirms it (a signed confirmation checked against Razorpay, or Razorpay's signed webhook if the browser was closed). Nothing the browser says alone is trusted.
- **Finance > Online payments**: whether the keys are on the server, a Super Administrator's switch (default OFF), the webhook address to add in Razorpay, and every attempt. A payment that arrives for an invoice that can no longer take it (paid by hand meanwhile, void) is kept and flagged for review; a payment above what was outstanding is recorded and flagged. A wrong amount is refused.
- **Provider-neutral design**: records are generic (`online_payments`, provider and payment id on `payments`); only `supabase/functions/payments/razorpay.ts` knows Razorpay, so the provider can be changed later by writing a new adapter and adding its keys. Past payments keep their provider label.
- **Not built / limits**: INR only; only the addressee pays their own invoice (not on behalf of an organisation); no automatic refunds (refund in the provider dashboard, then record it); course fees at enrolment are not paid online yet; not tested against Razorpay (needs the account and test keys).
- Migration 20270133000100 (tables `online_payment_settings`, `online_payments`; `payments.provider` and `provider_payment_id`; functions `online_payments_enabled`, `set_online_payments_enabled`, `begin_online_payment`, `online_payment_set_order`, `online_payment_confirm`, `online_payment_failed`); new Edge Function `payments` (needs deploying, JWT check off for the webhook, does its own sign-in check); DB test 60; adapter unit tests.

## 0.43.0 — Phase 77: automatic draft invoices for subscriptions, as a background job (PD-13.14)

- **Finance > Subscriptions**: **Make automatic** (days to pay, 0 to 120) and **Stop automatic** on each active subscription. Nothing is automatic by default.
- New background job **Subscription draft invoices** (Admin > Background jobs; starts OFF). The daily 02:00 India time run drafts one invoice for each billing period that STARTS on or after the day the subscription was made automatic, once per period (the same guard as the manual button). **It only drafts: it never issues, sends or collects anything, and a person still has to issue each draft.** Earlier periods are never back-filled; raise those by hand. Due date = the later of the period start and the run day, plus the days to pay.
- The draft is made as the person who made the subscription automatic, who must still have the finance permission for that organisation; if not, no draft is made and the subscription shows why. A cancelled subscription is skipped. At most 200 drafts a run.
- The jobs page shows how many drafts the next run would make. Manual billing of periods is unchanged.
- Migration 20270132000100 (new columns on `subscriptions`; functions `set_subscription_auto_invoice`, `subscription_invoices_due_count`, `subscription_invoices_run_due`, internal `private.subscription_pending_periods`); Edge Function `run-jobs` updated (needs redeploying); DB test 59.

## 0.42.0 — Phase 76: automatic session reminders as a background job (PD-05.8)

- New background job **Session reminders** (Admin > Background jobs; starts OFF). The daily 02:00 India time run reminds everyone with a booked place the day before a scheduled session (the session's start falls on tomorrow's India date), once per session, in the app and with the same text as the manual reminder. Cancelled bookings and cancelled or past sessions get nothing. Nothing is sent by e-mail or SMS.
- The jobs page shows how many sessions tomorrow are still waiting for a reminder, so you can see the effect before switching the job on. A session created or booked after the run for its day gets no automatic reminder; a day missed while the job is off is not made up.
- The manual "send reminders" button is unchanged, except that only manual sends count toward its 12-hour limit, so an automatic reminder never blocks a manual one. The reminder log (`session_reminders`) now records the source (manual or automatic), and an automatic reminder has no sender.
- Migration 20270131000100; Edge Function `run-jobs` updated (needs redeploying); DB test 58.

## 0.41.0 — Phase 75: scheduled exports, saved inside the app (PD-16.2)

- **Management > Scheduled exports**: a person with management access saves a schedule for the management overview, the KPI scorecard or the geography report, weekly (a weekday) or monthly (day 1 to 28), up to 10 active schedules. "Save a copy now" makes a copy straight away; Stop and Resume change a schedule.
- A copy holds the exact figures the report showed that person when it was made (the same database functions, run as the owner, so nobody sees more than they may see). It is downloaded as CSV or PDF in the browser from the saved figures, the same layout as the manual downloads. Copies are never changed or removed. Only the owner sees their schedules and copies, not even a Super Administrator.
- The daily background job `scheduled_exports` (Admin > Background jobs; starts OFF) makes the copies due that day in India time, once per schedule per day. If the owner no longer has management access that day, no copy is made and the schedule shows why. A day missed while the job is off is not made up later.
- **Not built:** sending a copy by e-mail (needs the Resend setup), PDF/CSV files stored as files, copies of other reports (revenue recognition has no download yet).
- Migration 20270130000100 (tables `scheduled_exports`, `scheduled_export_files`; functions `create_scheduled_export`, `set_scheduled_export_active`, `run_scheduled_export_now`, `scheduled_exports_job_on`, `scheduled_exports_run_due`; adds the job to `background_jobs`); Edge Function `run-jobs` updated; DB test 57; unit test.

## 0.40.0 — Phase 74: student status renewal, ID card clean-up and background jobs (PD-13.13, PD-16.1)

- **Student status now lasts 12 months** (the 12 months is an assumption: the Project Authority asked for "status that has to be renewed" without a length). Approval sets an end date; the Student status page shows "valid until" and, in the last 30 days or after it ends, a renewal request with a new ID card. Students already approved are given 12 months from the migration. A student is told when their status is about to end.
- **ID card photos are deleted 6 months after the request is decided** (approved or rejected). The decision stays; the admin list shows "ID card photo removed on <date>". Pending requests are never touched.
- **Admin > Background jobs** (Super Administrator to switch on/off and run; anyone with automation access can read): two jobs, ID card clean-up and student status ending notices, each with an on/off switch (both start OFF), a "Run now" button, a count of cards waiting, and a run log. A daily schedule at 02:00 India time (pg_cron + pg_net, secret kept in Vault) is a separate one-off script, `supabase/ops/schedule_background_jobs.sql`, run on the database; it is not part of the migrations.
- Edge Function `run-jobs` (needs deploying); migration 20270129000100; DB test 56. Scheduled exports, automatic recurring invoices and reminders are NOT jobs yet (not approved).

## 0.39.0 — Phase 73: subscriptions and revenue recognition, by hand (PD-13.11, PD-13.12)

- **Finance > Subscriptions**: a finance user records a subscription (organisation, optional addressee, description, currency, amount each period, monthly / quarterly / half-yearly / yearly, start date, optional end date). Open **Periods** to see which billing periods have started and press **Create draft invoice** for each. A period can be invoiced once only; the draft is never issued automatically and still needs someone else to issue it. A subscription can be cancelled with a reason, which stops new periods; invoices already raised are untouched.
- **Finance > Revenue recognition**: for any period, shows per invoice and per currency how much counts as revenue before the period, in the period, and what is still deferred. The amount counted is the invoice before tax and after discount, reduced in proportion by approved credit notes. With a service period it is spread evenly day by day; without one it counts all on the issue date. Service periods can be set or cleared on any invoice (subscription invoices keep theirs). Draft and void invoices are left out; currencies are never mixed.
- Nothing is automatic (background jobs stay on hold), no payment gateway, no amount is built in. The recognition method is a proposed policy that finance must confirm, and the page is a report, not accounting entries.
- Migration 20270128000100 (tables `subscriptions`, `subscription_invoices`, `revenue_schedules`; functions `create_subscription`, `cancel_subscription`, `subscription_periods`, `create_subscription_invoice`, `set_revenue_schedule`, `clear_revenue_schedule`, `revenue_recognition`); DB test 55; unit tests.

## 0.38.0 — Phase 72: forecasting, labelled as an estimate (PD-15.8)

- On the KPI scorecard page, management users see a **Forecast (estimate)** section. Choose an organisation, one of the six counted measures and how much history to use (6, 12 or 24 months). The table lists the actual figure for each complete month, then three estimated months in italics marked "Estimate" with a "≈" sign.
- The estimate is one straight line fitted through the actual monthly counts and extended forward. It is worded as an estimate, not a recorded figure and not a promise. With fewer than 6 complete months of history it shows "Not enough history yet" and no numbers. The current unfinished month is never counted, months before the organisation existed are not shown as zero, and an estimate never goes below zero.
- Migration 20270127000100 (`kpi_monthly_history`, read-only); DB test 54 (including a check that each month equals the scorecard count); unit tests for the line fit.

## 0.37.0 — Phase 71: free-form KPI formulas (PD-15.7)

- On the KPI scorecard page, management users see a **Formula measures** section: each formula shows its working (first figure, second figure, result) for a period you choose (from the start of the year to today by default). Administrators with the KPI manage permission can **define a formula**: a first measure, one operation (÷, ×, +, −), a second measure or a number, and optionally × 100 as a percentage, for example exam results passed ÷ enrolments started × 100.
- Safe by design: only the six counted measures and four operations can be chosen; nothing typed is run as code. A division by zero shows "Not defined" rather than a made-up figure. A formula is removed and created again, not edited. No target can be set on a formula yet.
- Migration 20270126000100 (`kpi_formulas` table, `save_kpi_formula`, `retire_kpi_formula`, `kpi_formula_values`); DB test 53; unit tests. A consistency test proves the formula figures equal the scorecard figures. Proposed design.

## 0.36.0 — Phase 70: attempt settings screen and browser-tab icon (PD-08.9)

- Programme administrators with the assess-manage permission can change the number of attempts (1 to 20) and the days between attempts (0 to 365) for a programme's final exam, in the final exam settings under Assessment and certification. New function `set_exam_attempt_rules`; the defaults stay 3 attempts and 2 days. Migration 20270125000100; DB test 52.
- The browser-tab icon is now the orange S logo (PNG, 48 and 192 pixels) instead of the old blue square.

## 0.35.0 — Phase 69: three exam attempts, two days apart (PD-08.9)

- A final exam can be taken at most 3 times per person, with at least 2 days between attempts (from when the last attempt was submitted). After the third, or before the gap has passed, the database refuses a new attempt. Voided attempts do not count; enrolling again does not reset the count; a person who has passed still cannot retake. Mock tests stay unlimited.
- The numbers are two columns on each exam (`max_attempts` 3, `attempt_gap_days` 2), applied to every existing final exam; there is no screen to change them yet. New `my_exam_limits()` function.
- My exams shows "Attempts used: n of 3", when the next attempt opens, or that all attempts are used, and hides "Begin a new attempt" until it is allowed. The instructions page has one instruction for it, in the Project Authority's words (a student can take the final exam at most 3 times; at least 2 days must pass between attempts, counted from when the previous attempt was submitted), plus "attempt 2 of 3" (no "best score counts" wording; removed on request), and will not start an attempt that is not allowed.
- Migration 20270124000100; DB test 51 added and 3 tests updated; unit tests added. Proposed design; replaces unlimited attempts in PD-08.4.

## 0.34.0 — Phase 68: enrolment without administrator approval (PD-05.7)

- A person whose profile is approved (PD-13.9, unchanged) is enrolled as soon as they press **Enrol now** on the Courses page: the enrolment is active at once, recorded as automatic, and the draft invoice (PD-13.7) is still created. The programme capacity is now enforced at enrolment ("The programme is full"). Enrolling twice in the same programme is refused.
- The Enrolments page in Administration no longer has Approve or Decline; it lists enrolments, course progress and invoice drafting. Administrators are no longer sent an "enrolment requested" notification. Any enrolment still waiting was made active by the migration (none existed in stdp-dev).
- `decide_enrolment` is kept in the database but nothing calls it and it only works on a requested enrolment, which can no longer be created. Migration 20270123000100; DB test 50 added and 24 existing tests updated; browser journey updated. Proposed design; changes PD-05.2 on the Project Authority's instruction.

## 0.33.0 — Phase 67: exam instructions page (PD-08.8)

- "Begin exam" on My exams now opens an Instructions page: the number of questions, the time allowed, what the green, blue, red and unchanged question-number colours mean, and that the timer is in the top right corner (omitted for an untimed exam).
- "Start exam" on that page becomes clickable after five minutes. The wait continues if the page is reloaded (kept in the browser for up to an hour) and the exam clock only starts when Start exam is pressed. Each new attempt needs the reading time again.
- The page also tells the student: open book; one answer per question, saved as it is chosen and changeable until submit; how to move between questions; the total marks and **no negative marking** (confirmed by the Project Authority and by the scoring code, which only adds marks for correct answers); the pass mark and automatic certificate; a new attempt gives different questions (final exams drawn from the bank); closing or refreshing does not stop the clock (timed exams); one stable connection and one tab; warnings at 10, 5 and 1 minutes. An "I have read and understood these instructions" tick box must be ticked as well as the reading time before Start exam works.
- Reading time is a build setting (`VITE_EXAM_READ_SECONDS`, default 300); browser tests set it to 3 seconds. The wait is enforced on the screen only, not by the database. Front end only; unit tests and the browser journey updated. Proposed design.

## 0.32.0 — Phase 66: mark for review without answering (PD-08.7)

- In final exams and mock tests every question can be marked for review without answering it ("Mark for review without answering"). Its number turns red in the question list; blue still means answered and marked, green answered. The legend and screen-reader labels say so, and the final exam's submit confirmation counts questions marked for review and not answered.
- Front end only, no database change; unit tests added (palette and colour rule). Proposed design.

## 0.31.0 — Phase 65: exam timer (PD-08.6)

- Final exams: the existing countdown is now a fixed clock at the top of the screen that turns red in the last five minutes, warns at 10, 5 and 1 minutes and submits automatically at zero. Time is set per course in the course builder (blank = no limit); GC and GIFT CITY are set to 100 minutes.
- Mock tests: an optional "Timed" tick box with minutes (default one per question). The server keeps the clock and refuses answers once time is up; the screen submits automatically.
- Migration `20270122000100_mock_test_timer.sql` (`set_mock_test_timer`, changed `save_mock_answer`, `my_mock_tests` now returns the timer); DB test 49 (11 assertions; 1058 in all); unit tests for the timer and time format. Proposed design.

## 0.30.1 — Phase 64: draft invoices count as fees not paid

- A draft invoice with an amount above zero now also shows "Fees not paid" to staff, because the fee is due but not yet issued. The hover note says how many invoices are not yet issued. The amount is worked out as issuing would (lines, less discount, plus tax).
- The person is only told about invoices already issued to them, because they cannot see drafts.
- Migration `20270121000100_fees_not_paid_includes_drafts.sql` (drops and recreates `fees_not_paid()`, adds `private.invoice_amount_due`); DB test 48 now 10 assertions (1048 in all). Proposed design.

## 0.30.0 — Phase 63: "Fees not paid" against a person's name (PD-13.10)

- A red "Fees not paid" tag now appears beside a person's name on People, Enrolments, Progress and Certification (admin) and as a notice on their own My learning page. Hovering shows the balance due and the earliest due date, to people who may see finance figures.
- Counted: an issued or part-paid invoice whose balance is still above zero after payments, credit notes and refunds. Not counted: draft or void invoices and zero-amount invoices (free for students).
- Who sees it: the person, holders of commercial.read (with the amount), and holders of learning.enrolments.manage or admin.users.read (flag only, no amount).
- Migration `20270120000100_fees_not_paid.sql` (`fees_not_paid()`); DB test 48 (9 assertions; 1047 in all); unit test for the tag. Proposed design, not an approved decision.

## 0.29.1 — Phase 62: Swetark logo and a simpler cursor

- The Swetark logo supplied by the Project Authority replaces the temporary "S" tile at the top left of the sidebar and on the sign-in pages (background made transparent so it sits on the dark panel; kept in `src/assets/swetark-logo.png`).
- Cursor effect simplified to one small ring that trails the mouse and grows slightly over links and buttons. Removed: pointer glow, sparkle trail, click ripple, light on cards and the lift on hover. The sparkle on/off button stays.
- No database change.

## 0.29.0 — Phase 61: new look and cursor effects

- New colour theme (indigo and violet brand, cyan and amber accents), soft coloured page background, gradient buttons, gradient page titles, a deep-indigo sidebar with a highlighted active item, lifted cards and highlighted table rows on hover, and a short fade-in on every page.
- Cursor effects (mouse and trackpad only): a soft glow and a trailing ring that follow the pointer and grow over links and buttons, a sparkle trail, a ripple on click, and a light that follows the pointer across cards. The normal mouse pointer is never hidden and nothing blocks clicks.
- A sparkle button in the top bar turns the effects on and off (remembered per browser). They start off for people whose system asks for reduced motion, and are hidden when printing.
- No database change. Unit tests (150) and the 116 smoke tests pass.

## 0.28.0 — Phase 60: learning streak and "practise my mistakes" (PD-10.5, PD-11.3)

- My learning shows a day-streak card (days in a row, longest run, days with something submitted) counted only from the person's own submitted mock tests and exams (UTC days). Shown once there is any activity.
- Mock tests gain "Only questions I got wrong before": a test made from questions whose latest recorded answer (mock test or exam) was wrong; a question drops off once answered right. If none, a clear message.
- Migration `20270119000100_streak_and_mistakes_practice.sql`; DB test 47 (8 assertions; 1038 in all). Both are proposed designs, not approved decisions.

## 0.27.1 — Phase 59: administrators are told about new profiles waiting for approval

- Gap found while checking the flow: a new sign-up waited for approval but nobody was told. When a new person registers, administrators who may assign roles in their organisation now get a notification "New profile waiting for approval" linking to Profile approvals.
- Migration `20270118000100_pending_profile_notice.sql`; DB test 46 (4 assertions; 1030 in all). In-app notice only: e-mail is still on hold.

## 0.27.0 — Phase 58: PDF downloads of management reports (PD-15.6)

- Owner choice: "Download as PDF" next to "Download as CSV" on the Management overview, KPI scorecard and Geography report. A plain A4-landscape table with the title and date made, the header repeated on every page, the figures exactly as on screen. The PDF library (jsPDF) is loaded only when a PDF is downloaded, so the main app does not get larger.
- Unit tests (150). No migration. Scheduled exports are still not built (they need a background runner).

## 0.26.3 — Phase 57: honest module status

- The module registry listed the certificate-design, Courses page and profile-approval items under M13 by mistake; moved to M09 and M05.
- The module development register was dated 13 December and said migrations were not applied; updated, with a "Remaining gaps" table of what is not built and why. No module is marked complete.

## 0.26.2 — Phase 56: full learning-flow journey test

- New automated browser journey `@supabase full flow` (runs in the "Real Supabase stack" CI job, not on a laptop): sets up a course with a six-question bank and a final exam, a seeded participant requests enrolment on the Courses page, the enrolment is approved, My learning shows the course and its Study material link shows only that course, a mock test starts, the final exam is passed and the automatically issued certificate opens on its design.
- Setup and the administrator's decision call the same database functions the screens call; the participant steps are driven through the real screens. Course creation through the Course builder screen and sign-up with e-mail confirmation are NOT covered by this journey.
- Test only, no application change, no migration.

## 0.26.1 — Phase 55: course links open only that course

- Owner report: from My learning, Study material (and the other links) opened the material of every enrolled course. Each link now carries the course (`?course=<id>`), so Study material, Mock tests, Final exam and Certificate show only that course, with a "Showing only <course> · Show all my courses" line. The side-menu items still show all the person's courses.
- UI only, no migration. Unit test added (147). Exams are matched by course name because the exam list does not return the course id.

## 0.26.0 — Phase 54: certificate designs chosen in the admin panel (PD-09.7)

- Owner request: the certificate design is supplied by the Project Authority (navy and gold "Royal Prestige", same layout for every course) and an administrator can change the design later, even give each course its own.
- New admin page **Certificate designs** (permission `certification.manage`): list of designs with previews, **Make default**, **Change**, **Retire**; a **New design** editor (upload a PNG, JPG or WEBP picture up to 5 MB, then click on the picture to place the participant name, course name, date, and optionally the certificate number and a QR code; size and colour per item); and a table giving each course its own design or "Use the default design".
- Every certificate is drawn on its course's design (else the default): the picture with the participant's name, the course name and the issue date written on it. A revoked or expired certificate shows a "Not valid" mark. Print / save as PDF uses the same view.
- The supplied design ships with the app (`public/certificates/royal-prestige.webp`) and is the first default. Its picture is the file supplied by the Project Authority.
- Migration `20270117000100_certificate_designs.sql` (table, private bucket `certificate-designs`, RPCs); DB test 45 (15 assertions); unit 145; e2e 116.
- Open point: the layout is positioned from the supplied picture and checked on a local render; check a real certificate print once a student passes the final exam.

## 0.25.0 — Phase 53: Courses page, profile approval, automatic certificate (PD-13.9, PD-09.6)

- Owner request: all courses are visible to students in a separate **Courses** page, but nobody can enrol until an administrator approves their profile; **My learning** shows only the courses a person is enrolled in (with links to study material, mock tests, final exam and certificate).
- Owner answer: the approval is a general profile approval for everyone. New sign-ups are pending; accounts that existed before this change were approved by the migration. New admin page **Profile approvals** (approve in one click, reject with a reason). Approving a student request approves the profile too. The enrolment request is refused by the database until the profile is approved.
- Owner request: a certificate is issued **automatically** when the final exam is passed, with no administrator approval. The enrolment becomes completed and the participant is notified. The certificate design is still to be supplied; the plain placeholder layout stays and only the participant name, course name and date change.
- Migration `20270116000100_profile_approval_auto_certificate.sql`; DB test 44 (15 assertions); test 30 adjusted (after passing, no further attempt because the enrolment is completed); seed marks synthetic accounts approved. Unit 142 tests, e2e 114.
- Not tried against the live site yet: the whole flow with real people and real course papers.

## 0.24.2 — Phase 52: visible file boxes and a Word/PDF question template

- Owner request: every upload field ("Choose file / No file chosen") now has a visible dashed border, a filled "Choose file" button and a clear focus state (one global style in `globals.css`, so every present and future upload field gets it).
- Owner question answered in the app: the Course builder shows how a Word, PDF or text question file must look (numbered questions, options A–D, an `Answer: B` line, optional `Explanation:`, or an "Answer key" list) and has a "Word / PDF template" download next to the CSV/Excel template. The template's sample question is skipped on import. Unit test added. Scanned PDFs still cannot be read.

## 0.24.1 — Phase 51: student request = institution, course and ID card upload (PD-13.8, continued)

- Owner request: the Student status form has three fields only: school, college or university; course; and an ID card upload (JPG, PNG, WEBP or PDF, up to 5 MB). All three are required.
- The ID card goes to a private storage bucket (`student-ids`) under the uploader's own folder. Only the uploader and administrators who can review student requests can open it, through a short-lived link; the "View ID card" button is on Administration → Student requests. Files are never overwritten or deleted by people.
- The Student sign-up page no longer asks for the institution: a sign-up cannot attach a file before the e-mail is confirmed. It creates an ordinary account; the student then sends the three fields from Student status (Google sign-up lands there directly). The Phase 50 sign-up trigger is removed.
- Migration `20270115000100_student_id_card.sql`; DB test 43 extended (34 assertions). Open point for the Project Authority: ID cards are personal data and are kept indefinitely; a retention rule is needed before real use.

## 0.24.0 — Phase 50: courses free for students (PD-13.8)

- Owner request: keep courses free for students, charge everyone else. Each course has a "Free for students" tick box (Course builder: new and edit course).
- New "Student sign up" page (`/register/student`, same app and same sign-in): e-mail or Google; it records only the institution and creates a PENDING request. Existing accounts can ask on a new "Student status" page. Administrators with "Assign roles" review requests under Administration → Student requests; approving grants the Student role (nobody can approve themselves, and nothing in the browser can grant the role).
- An approved student's enrolment in a free-for-students course drafts a zero-amount invoice (as chosen by the owner); everyone else gets the fee as before. A fee must still be set for the others. Applies to enrolments approved from now on; existing invoices are not changed.
- Migration `20270114000100_student_free_courses.sql` (new table `student_requests`, `programmes.free_for_students`, request and review functions, sign-up trigger, invoice drafting updated); DB tests 28 new assertions. The administrator checks eligibility by hand (e.g. a student ID); the app does not verify documents.

## 0.23.5 — Phase 49: the template's sample row is never imported

- The CSV template's example row ("Sample question: which option is correct?") is now skipped by the importer, so leaving it in a file no longer adds a fake question. Applies to every upload type. No database change.

## 0.23.4 — Phase 48: tests default to 100 questions, 100 marks, pass mark 50

- Owner request: each test is 100 questions for 100 marks, pass mark 50. The final exam form (new and edit course) now starts at 100 questions and pass mark 50, and the mock test starts at 100 questions. Final exam scores were already scaled to a maximum of 100, so 100 questions at 1 mark each gives 100 marks. If a course has fewer than 100 questions, a test uses all it has. Administrators can still change the numbers per course. No database change.

## 0.23.3 — Phase 47: chapters are optional per course

- Owner request: some courses have chapters and some do not. New course now asks "Does this course have chapters?": Yes (how many, each with PDF and MCQs) or No (one PDF and one set of MCQs for the whole course). Edit course shows a course without chapters as "Study material and MCQs" (no chapter name, rename or remove), and still lets the administrator add chapters later.
- No database change: a course without chapters keeps its PDF and MCQs in one hidden chapter that carries the course's name (renaming the course renames it too). Final exam, mock tests and Study material work as before.

## 0.23.2 — Phase 46: MCQ upload accepts more file types

- Owner request: the MCQ upload (Course builder: new course and edit course) now accepts CSV, Excel (.xlsx), Word (.docx), text-based PDF and plain text (.txt), not only CSV.
- Excel and CSV use the template columns. Word, PDF and text use numbered questions, options A–F and an "Answer: B" line (an "Answer key" list at the end also works). Whatever is uploaded becomes the same editable text with the same live check, so the person reviews and corrects it before anything is saved. Nothing is guessed: a question with no recognisable answer is reported and skipped.
- Not supported, and the page says so: scanned or photographed PDFs (no text to read), old .xls and .doc files (save as .xlsx / .docx), files over 15 MB.
- The readers load only when a file is chosen, so the app's main download is unchanged. New dependencies: `read-excel-file`, `mammoth`, `pdfjs-dist` (free, no service). Tests use small synthetic sample files.

## 0.23.1 — Phase 45: publish from GitHub (GitHub Pages)

- Owner request: Netlify credits ran out, so the site is published from GitHub instead. New workflow `.github/workflows/pages.yml` builds the app on every push to `main` (or by hand from the Actions tab) and publishes it to GitHub Pages at `https://swetark-group.github.io/swetark-talent-development-programme/`.
- The app now works from a sub-path: Vite `base` (set by `VITE_BASE`) and the router basename; the build also writes `404.html` so deep links and the Google sign-in return address work. Normal local runs and CI are unchanged.
- Owner steps: Settings → Pages → Source = GitHub Actions; Supabase Site URL and Redirect URLs and the Google OAuth origin must use the new address. A private repository can publish Pages only on a paid GitHub plan.

## 0.23.0 — Phase 44: one-window course builder, study material and Google sign-in (PD-08.5)

- Administration → Course builder: create a course (details, how many chapters, each chapter's name, PDF and MCQ CSV, final exam, publish) in one window; open any course to rename chapters, replace PDFs, view/edit/remove questions, add chapters and change the final exam.
- Migration 0044 `20270113000100`: private `course-materials` bucket (PDF, 25 MB; managers upload, no overwrite or delete), chapter material columns, `set_chapter_material`, `rename_exam_chapter`, `replace_bank_question` (retire and record a corrected copy), `my_study_material`. 962 database assertions across 41 files.
- Participant page Study material: chapter PDFs of enrolled programmes only.
- Sign in with Google and Sign up with Google buttons (Supabase OAuth); they work once the Google provider is switched on in Supabase.
- Data reset on stdp-dev (not a code change): only the Super Administrator remained; the root organisation was renamed Swetark Talent Development and became the sign-up organisation; later all courses, questions and fees were removed at the owner's request.

## 0.22.3 — Phase 43: add chapters from the programme page

- Owner request: the administrator could only add chapters from Assessments. Administration → Learning → (a programme) now has a Chapters and modules card: list with question counts, add a chapter, remove a chapter (with confirmation), and a link to Assessments to upload each chapter's questions. Uses the existing chapter functions; shown to people with the assessment-manage permission. UI only, no database change.

## 0.22.2 — Phase 42: sidebar label clean-up

- "Related modules" in the sidebar no longer shows a clock icon and a planned-phase badge (e.g. P10) for modules that are built; it shows the module icon and the registry status in the tooltip. UI only, no database change.
- Supabase security advisor re-run after Phases 36–41: same findings as before (4 INFO RLS-no-policy, 1 anon-executable SECURITY DEFINER function by design for public certificate verification, 148 authenticated SECURITY DEFINER warnings, leaked-password protection off). Nothing new of a different kind.

## 0.22.1 — Phase 41: draft an invoice for an enrolment on request (PD-13.7)

- Found in the first browser test: an enrolment approved before the programme had a fee (or before Phase 39) never got a draft. Migration 0042 `20270111000100`: `draft_invoice_for_enrolment` (finance staff, active enrolment, no open invoice), sharing one drafting function with the approval trigger. 935 database assertions across 40 files.
- UI: a Draft invoice button on active enrolments (Administration → Enrolments), shown to finance staff.

## 0.22.0 — Phase 40: shared tax rates (PD-13.8)

- Migration 0041 `20270110000100`: `tax_rates.organisation_id` may be null (a rate for every organisation); `set_tax_rate` and `retire_tax_rate` accept it for a Super Administrator only; `set_invoice_tax`, `create_invoice_from_enrolment` and `create_quotation` accept shared rates. 920 database assertions across 39 files.
- UI: "Applies to" choice on Fees and tax; invoices and quotations offer shared rates; a hint when an organisation has no tax rates.

## 0.21.0 — Phase 39: invoice discounts and automatic draft invoices (PD-13.6, PD-13.7)

- Migration 0040 `20270109000100`: discount fields on invoices and `set_invoice_discount`; `issue_invoice` takes the discount off before tax; a trigger drafts an invoice (fee as the line, never issued automatically) when an enrolment is approved, notifying the organisation's finance staff. 902 database assertions across 38 files.
- UI: Discount controls, a draft preview and an issued breakdown on the invoice Details panel; participants see "includes a discount of …". 117 unit tests.

## Unreleased — stdp-dev data reset

- Environment data change only (no code or schema change): see HANDOFF.md, "stdp-dev data reset".

## 0.20.3 — Phase 38: void safeguards

- Invoices: Void asks for confirmation first (names the invoice), and the typed reason is cleared after a successful void. Found while reviewing the first browser test, where a correctly prepared draft was voided instead of issued. No database change.

## 0.20.2 — Phase 37: confirm before issuing an invoice without tax

- Invoices: when a tax rate exists for the organisation and the draft has none chosen, Issue asks "Issue without tax?" first (tax cannot be added after issue). Found in the first browser test. No database change.

## 0.20.1 — Phase 36: finance and navigation polish (from first browser test)

- Fees and tax: "Choose an organisation first" shown beside the disabled Save buttons.
- Invoices: Issue is disabled with an explanation on a draft addressed to the signed-in user (the database already refuses it; the page now says so before the click).
- Sidebar: "Planned modules" renamed "Related modules", with the tooltip saying "in development" instead of "not yet implemented". No database change.

## 0.20.0 — Phase 35: more KPI measures and session reminders (PD-15.5, PD-05.6)

- Migration 0039 `20270108000100`: KPI measures `enrolments_completed` and `sessions_attended`, optional programme scope (`set_kpi_target_scoped`, `kpi_progress`); `send_session_reminders` with a 12-hour guard. 874 database assertions across 37 files. The tests caught a null-handling hole in the first draft of the reminder permission check; it was fixed before release.
- UI: programme filter and new measures on the KPI page; Send reminders on the admin schedule.

## 0.19.0 — Phase 34: partner report (PD-07.4)

- Migration 0038 `20270107000100`: `partner_report()` counts per programme of the partner's own nominees (nominated, accepted, declined, withdrawn, enrolled, completed, certified). 861 database assertions across 36 files.
- UI: Report by programme card with CSV download on the partner workspace.

## 0.18.0 — Phase 33: interviews and management trends (PD-12.2, PD-15.4)

- Migration 0037 `20270106000100`: `interviews` with `schedule_interview` and `cancel_interview`; `management_snapshots` with `take_management_snapshot` (private to the person who took it). 858 database assertions across 36 files.
- UI: schedule or cancel interviews on shortlisted or offered applications; applicants see interviews and add them to a calendar; `/management/trends`.

## 0.17.0 — Phase 32: waiting list, remedial plans, saved searches (PD-05.5, PD-11.2, PD-12.1)

- Migration 0036 `20270105000100`: `session_waitlist` with `join_waitlist`, `leave_waitlist` and automatic promotion in `cancel_booking`; `remedial_plans` with assign, complete and withdraw; `saved_searches` with save and delete. 842 database assertions across 35 files.
- UI: join or leave a session waiting list and add a booked session to a calendar (.ics); Practice assigned card on the learning plan; `/admin/remedial-plans`; filters and saved searches on Opportunities.

## 0.16.0 — Phase 31: M13 fees, tax, quotations, credit notes, refunds (PD-13.1 to PD-13.5)

- Migration 0035 `20270104000100`: `programme_fees`, `tax_rates`, `quotations`, `credit_notes`, `refunds`; permission `commercial.credit.approve` (Super Administrator only); invoice status `credited`; `issue_invoice` adds tax; balances, `receivables_summary`, `management_overview`, `void_invoice` and `reverse_payment` are net of credits and refunds. No prices or rates are created. 821 database assertions across 34 files.
- UI: `/finance/pricing`, `/finance/quotations`, `/finance/adjustments`; tax choice and credit-note request on invoices; participants accept or decline quotations on My invoices. Subscriptions and revenue recognition are not built.

## 0.15.0 — Phase 30: M15 exports and action centre

- CSV download (formula-safe) of the management overview, KPI scorecard and geography report; a Needs-attention list on the overview. No database change.

## 0.14.0 — Phase 29: M11 learning plan and M15 KPI scorecards (PD-11.1, PD-15.3)

- Migration 0034: `my_weak_chapters`, `exam_chapter_breakdown`, `kpi_targets` with `set_kpi_target`, `retire_kpi_target`, `kpi_scorecard`; permission `management.kpi.manage` (super admin, group admin). 789 database assertions across 33 files.
- UI: `/participant/learning-plan`, chapter breakdown on exam results, `/management/kpi`. The Study assistant menu item is hidden until AI keys exist. M11 moves from Awaiting Approval to Development in Progress as a proposed design.

## 0.13.0 — Phase 28: M03 employer verification and geography (PD-03.8, PD-03.9)

- Migration 0033: `employer_verification_requests` and RPCs (request, withdraw, inbox, decide) recorded as `employer_verified` passport verifications; permission `passport.verify.employer` (employer role); `profiles.country_code`/`region`, `set_my_location`, `geography_report` (groups under 3 hidden). 776 database assertions across 32 files.
- UI: Employer confirmation and Where you are based cards on the passport; `/employer/verifications`; `/management/geography`.

## 0.12.1 — Phase 27: M08 automatic final exam and fresh papers on repeat (PD-08.5)

- Migration 0032: the drawn final exam is created automatically on the first question upload for a programme (100 questions, pass mark 50); `set_final_exam_settings`; a repeat attempt avoids questions already seen in that exam as far as the bank allows. 757 database assertions across 31 files.

## 0.12.0 — Phase 26: M08 chapter question banks, drawn final exams, mock tests (PD-08.4)

- Migration 0031: `exam_chapters`, bank questions per chapter, `draw_count` on assessments, per-attempt drawn papers, unlimited attempts until pass (best score is the current result), mock tests (`start_mock_test`, `mock_paper`, `save_mock_answer`, `submit_mock_test`, `mock_review`, `my_mock_tests`). Open book.
- UI: chapter bank admin (CSV per chapter, answer key, draw size), retake flow on My exams, `/participant/mock-tests`, green / blue / plain question navigator with Mark for review.
- 747 database assertions across 30 files. Pass mark and time limit are unconfirmed assumptions.

## 0.11.0 — Phases 21–25: Modules 6–10 extras (proposed designs, chosen by the Project Authority in chat)

- **M09 (PD-09.5):** public certificate verification at `/verify/<random code>`; QR now points there. Migration 0027.
- **M08 (PD-08.3):** question and option order shuffled per attempt (client-side, stable on reload).
- **M06 (PD-06.2):** faculty levels need a valid Faculty Academy certificate for Trainer/Master Trainer; history; no self-promotion. Migration 0028.
- **M07 (PD-07.3):** partner workspace `/partner`, nominations, contribution on joint programmes. Migration 0029.
- **M10 (PD-10.4):** progress weights, exceptions, stalled-learner reminder, snapshots and trend. Migration 0030.
- 709 database assertions across 29 files; migrations 0027–0030 applied to `stdp-dev`.

## 0.10.0 — Phase 20: M05 session booking and attendance

- Migration 0026: `session_bookings`, RPCs `book_session`, `cancel_booking`, `mark_attendance`, `session_seats`. Participants book and cancel on the Learning page; administrators and facilitators mark attendance on `/admin/schedule`. 656 database assertions.

## 0.9.0 — Phase 19: M01 e-mail outbox

- Migration 0025: `email_settings`, `email_outbox`, `private.notify` also queues an e-mail copy, RPCs `set_my_email_copy`, `email_can_send`, `email_queue_summary`. Edge Function `send-emails` (Resend). `/admin/email` queue screen with Send queued e-mails; opt-out switch on Notifications. 638 database assertions.

## 0.8.1 — Phase 18: M03 printable passport

- `/participant/passport/print`: printable passport summary (name, STDP ID, entries with verification status, skills grouped Swetark-certified / externally verified / self-declared). Browser Print, Save as PDF. No database change.

## 0.8.0 — Phase 17: M05 sessions and pathways

- Migration 0024: `course_sessions`, `learning_pathways`, `pathway_steps`, RPC `my_pathways`. Admin screen `/admin/schedule`; participant Learning page shows upcoming sessions and pathway progress. 624 database assertions.

## 0.7.0 — Phase 16: study assistant

- Migration 0023: `ai_requests` (own-read only) and RPCs `ai_begin_request` / `ai_finish_request` (participant only, no assistant during a live exam, 30 a day). Edge Function `supabase/functions/ai-assistant` (Claude or ChatGPT, keys only as Supabase secrets; returns "not switched on" when a key is missing). Screen `/participant/assistant`. M14 registry status changed from Blocked to Development in Progress. 604 database assertions.

## 0.6.0 — Phase 15: printable certificate

- `/participant/certification/:certificateId`: A4-landscape certificate with the holder name, programme, number, dates, status and a QR code (browser Print, Save as PDF). The QR opens the signed-in verification check; no personal data is returned. New dependency `qrcode` (MIT, runs in the browser, no external service). No database change.

## 0.5.1 — Phase 14: exam attempts admin

- Admin → Assessments now lists online exam attempts (participant, exam, status, marks, submitted time) and lets an assessor void a submitted attempt with a written reason so the participant can retake it. No database change.

## [0.5.0] — Unreleased — Phase 13: online MCQ exam (proposed design, not deployed)

### Added

- Migration 0022 (PD-08.2): multiple-choice questions per assessment, timed single attempt with saved answers, server-side scoring written as the normal assessment result, answer review after submitting, assessor can void an attempt for a retake. The answer key and explanations are not readable through the table API.
- Screens: My exams, exam player (question navigator, countdown, auto-submit at time limit, result and review), question import from CSV with template and answer-key view for managers.
- `public/_redirects` single-page-app fallback so any static host works; `docs/deployment/SHARING.md`.
- 46 new database assertions (`21_online_exam`; 592 in total), 6 unit tests for CSV parsing.

### Not built

- Random pools, shuffling, negative marking, proctoring, non-MCQ question types, exam analytics.

## [0.4.0] — Unreleased — Phases 04–05: competency and learning (proposed designs, not deployed)

Built under the Project Authority's instruction of 12 Dec 2026 to complete modules without waiting for wording. **PD-nn items are proposed designs, not approved numbered decisions.**

### Added

- Migration 0013 (PD-04): competency frameworks, required skill levels, skill relations, self-declared skill levels, `my_competency_gaps()` separating self-declared from verified.
- Migration 0014 (PD-05): programmes, courses, programme skill outcomes, enrolments (request / decide with capacity / withdraw), administrator-recorded course progress, `programme_suggestions()`.
- Screens: My competency gaps, My learning, Competency, Programmes, Enrolments.
- 47 new database assertions (`12_competency`, `13_learning`; 364 in total).

- Migration 0015 (PD-06 / PD-07): faculty applications and decisions, faculty skills, course allocations, visiting faculty, partnerships and programme links; screens Faculty, Faculty admin and Partnerships; 32 database assertions (`14`; 396 in total).
- Migration 0016 (PD-08 / PD-09): assessments and results (superseding corrections), certificates with eligibility checks, revocation, number verification, certified-skill snapshot; passport provenance `swetark_certified`; `my_competency_status()` (decision 6.3); 33 assertions (`15`; 429 in total).
- Migration 0017 (PD-10): programme milestones (derived or manual), milestone achievements, `my_progress()` / `programme_progress()` counts; screen Progress; 20 assertions (`16`; 449 in total).
- Migration 0018 (PD-12): employer opportunities and required skills, applications, per-employer consent (withdrawable, history kept), `talent_candidates()` / `candidate_match_detail()` limited to the employer's own required skills; Employer workspace; 36 assertions (`17`; 485 in total).
- Migration 0019 (PD-13): invoices, lines, manual payments, reversal, reconciliation by a second person, receivables summary; Finance and Commercial workspaces and My invoices; 36 assertions (`18`; 521 in total). No payment gateway.
- Migration 0020 (PD-11): administrator-run in-app reminders (preview + run, 7-day cool-down, append-only run log); screen Reminders; 13 assertions (`19`; 535 in total).
- Migration 0021 (PD-15): `management_overview()` counts of recorded data, scoped by permission; Management workspace overview; 11 assertions (`20`; 546 in total).

### Not done / limitations

- AI assistants (M14) stay BLOCKED (no approved AI provider); adaptive learning (M11) stays awaiting approval (Section 9E); no e-mail/SMS provider.
- Employer-level verification of passport claims (6.3) is NOT built: it needs a Project Authority rule on how an employer in another organisation may verify a person's claim.
- Refunds, credit notes, tax, pricing, quotations and revenue recognition are not built; no payment gateway (needs approval of a paid service).
- Migrations 0013–0019 are not yet applied to `stdp-dev`; screens not exercised in a browser.
- Learner-validated progress, schedules, pathways and faculty allocation belong to later phases.

## [0.3.0] — 2026-12-13 — Phase 03: participant passport (not deployed)

### Added

- Migration 0012 (decisions 6.1–6.8): passport entries with revisions; skills from approved master data; append-only field-wise verification (document / institution / Swetark; employer reserved); availability with history and a computed stale marker (`passport.availability_reconfirm_days`, default 90); employment preferences; five `passport.*` permissions.
- Screens: My passport (`/participant/passport`) and Passport review (`/passport-review`).
- 61 new database assertions (`11_passport`; 311 in total), 5 unit tests, 2 deep-link smoke tests.

### Not done / limitations

- Employer-verified, Swetark-certified skills and current competency status (6.3) wait for the Employer and Certification modules; 6.9 has no approved wording; no generated passport document.
- A person's passport belongs to their first active participant membership (one organisation); institution verification works for that organisation only.
- New screens not yet exercised in a browser against `stdp-dev`.

## [0.2.1] — 2026-12-12 — Phase 02 milestone 2: workflows, notifications, MFA, clean-up, import (not deployed)

### Added

- Migration 0010: in-app notifications; organisation invitations (existing people added directly, new e-mail addresses attached once the address is confirmed); approval-request engine with a `role_assignment` type (requester, approver and target must differ); master-data lifecycle notifications.
- Migration 0011: `admin.storage.cleanup` permission, append-only `storage_cleanup_log`, `list_orphan_uploads()`, `prepare_orphan_cleanup()`, storage policies limited to logged orphans.
- Screens: Invitations, Approvals, Orphan uploads, Notifications (bell + page), Security (authenticator-app enrolment) and a second-step `/verify-mfa`; master-data CSV import (max 500 rows, tested parser).
- 69 new database assertions (`09_workflows`, `10_orphan_cleanup`; 250 in total), 5 unit tests, deep-link smoke tests.

### Not done / limitations

- E-mail notifications: Supabase's built-in mailer sends authentication e-mails only; a provider (a new paid service) needs approval.
- TOTP must be enabled in the Supabase dashboard; MFA screens, clean-up removal through the Storage API and CSV import have not been exercised in a browser against `stdp-dev`.
- Decision 10.89 has no approved wording; R-03 stays open by the Project Authority's choice.

## [0.2.0] — 2026-12-12 — Phase 02 milestone 1: master data and configuration (not deployed)

### Added

- Migration 0007: governed master data (decisions 10.85–10.88) — nine type catalogue, records with permanent identifiers, lifecycle rules, stewards, aliases, duplicate detection, controlled merge, identifier resolution, append-only status history; five `masterdata.*` permissions.
- Typed, validated configuration (10.83–10.84): `admin_set_setting()` with mandatory reason; `audit_events.change_reason`.
- Migration 0008: covering indexes for every foreign key (clears the Supabase advisor warning). Migration 0009: advisor follow-ups (RLS init-plan, explicit deny policy).
- Screens: Administration → Master data (`/admin/master-data`) and Configuration (`/admin/settings`).
- 88 new database assertions (`07_master_data`, `08_configuration`), 14 new unit tests, two browser journeys.

### Changed

- Direct `UPDATE` of `system_settings.value` by API roles is revoked; use the RPC.
- Module register: M16 delivered list updated honestly (approval engine, notifications, bulk import not yet built).

## [0.1.1] — 2026-12-11 — GitHub and Supabase connected

### Added

- Private GitHub repository `swetark-group/swetark-talent-development-programme` with `main`, `develop`, `feature/phase-01-foundation`.
- Supabase `stdp-dev`: six migrations applied, history aligned to repository versions, synthetic seed loaded; 93/93 security assertions passed on the live database.
- `docs/deployment/ENVIRONMENTS.md`; `tests.denied_or_no_rows` test helper.

### Changed

- `src/types/database.types.ts` regenerated from the live Supabase schema (adds PostgREST version metadata; schema unchanged).
- Storage deletion test accepts Supabase's `storage.protect_delete` refusal as well as zero affected rows.
- Hosting/Vercel deployment deferred by Project Authority instruction.

## [0.1.0] — 2026-12-11 — Phase 01 foundation (local; not deployed)

### Added

- Vite + React 19 + TypeScript application with Tailwind CSS 4, shadcn/ui-style component library and design tokens (temporary text branding).
- Single-URL routing with deep-link-safe SPA configuration (`vercel.json`), route error boundary, 404, lazy-loaded pages and vendor chunking.
- Supabase integration (PKCE auth, typed client, environment validation that rejects secret keys).
- Authentication: registration, e-mail verification notice/resend, login, forgot/reset password, logout, session handling, account-status gate.
- Access model: organisations, profiles (permanent `STDP-########` ID), memberships, 24 provisional roles, 30 permissions, platform vs organisation scope, privileged roles, MFA switch.
- RLS on every table, column-level privileges, enforcement triggers (no self-assignment, privileged/platform role authority), `get_my_access_context()` and `admin_set_account_status()` RPCs.
- Append-only audit trail with immutable events.
- Central system settings (registration defaults, MFA requirement).
- Private storage buckets (participant documents, profile photos, organisation documents), document metadata with verification provenance and controlled deletion.
- Authenticated shell: collapsible sidebar, header, breadcrumbs, organisation/workspace switcher, notification-centre shell, user menu; role-based navigation; module register with honest status.
- Administration: dashboard (live counts only), people & roles (grant/revoke, suspend/reactivate with reasons), organisations, audit trail viewer.
- Participant: dashboard, profile editing, private document upload/download/withdraw.
- Synthetic seed data; SQL security test suite (93 assertions), Vitest suite (57 tests), Playwright smoke suite (24 runs), secret scanner, GitHub Actions CI, Dependabot.
- Permanent documentation set and imported handovers.
