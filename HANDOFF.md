# STDP Development Handover

**Updated:** 18 December 2026 — see the newest entries below (Phases 70–73 status first). Older text: Phases 04–12 built on `feature/phases-04-12-modules` (proposed designs)
**Repository:** `swetark-group/swetark-talent-development-programme` (private) · **Working branch:** `feature/phase-02-master-data-config` (Phase 01 is on `main` and `develop`) · **Supabase:** `stdp-dev`
**Next session starts here.** Read `CLAUDE.md` first.

**30 Dec 2026 — Certificate tile layout (branch `feat/certificate-tile-layout`; NOT live: needs a yes to merge).** CHANGELOG 0.95.3. Course name in the band, status beside "Open certificate"; the number stays on the certificate itself. No database change.

**30 Dec 2026 — Star button and "Development" label removed (#184, merged and published; not tried on the live site).** CHANGELOG 0.95.2. The live site still runs on `stdp-dev`; only the label is gone. No database change.

**30 Dec 2026 — Cursor ring removed (#182, merged and published; not tried on the live site).** CHANGELOG 0.95.1. `CursorEffects.tsx` and its styles deleted; the header button now only switches motion effects. No database change.

**30 Dec 2026 — Certificates as pictures (#180, merged and published; not tried on the live site).** PA-30-08, CHANGELOG 0.95.0. No database change. Checked in a local render with made-up data at desktop and phone width; not tried on the live site. Only GPFP had an issued certificate on stdp-dev (read-only count).

**30 Dec 2026 — Question level mix hidden from participants (#178, merged and published; not tried on the live site).** PA-30-07, CHANGELOG 0.94.1. No database change. Read-only count on stdp-dev after the upload: GPFP 1,800 questions in 18 chapters, GIFTIFSC 2,013, DPEO 1,508. Offered, not yet answered: remove the internal "Proposed design PD-…" notes from participant pages.

**30 Dec 2026 — Any course code; no MCQ limit (#176, merged and published; not tried on the live site).** With the Project Authority's yes, migration 20270164000100 was APPLIED to stdp-dev (version fixed; checked: new code rule and unique index present, signed-in users may update the code, anon may not). Publish and CI succeeded. PA-30-05/06. Read-only check of stdp-dev before the change: GPFP, GIFTIFSC and DPEO each have their book and cover and NO questions (their uploads hit the old 1,000 limit). Database timing on a throwaway Postgres: about 0.8 s per 250 questions at 6,000 in one chapter. Note: a question whose text is already in the same chapter is skipped, which matters now that a whole book is one chapter. A mock test still takes at most 200 questions and a final exam at most 500.

**30 Dec 2026 — Book could not be saved (#174, merged and published; not tried on the live site).** The Project Authority uploaded a single PDF for GPFP and it did not appear. Read-only check of stdp-dev: nothing had arrived; GPFP has no active chapters. Cause: the whole-course form in Course builder kept its save button disabled (it required a chapter name it does not show). Fixed, with a unit test and a local browser walk. No database change. CHANGELOG 0.93.1. Includes the note from #173.

**30 Dec 2026 — Full mock and one-book courses (#172, merged and published).** PA-30-01 to 04, PD-08.10, CHANGELOG 0.93.0. With the Project Authority's yes, migration 20270163000100 was APPLIED to stdp-dev (version fixed; checked: bucket 50 MB with PDF and JPEG, anon cannot run the new functions). Publish and CI succeeded. NOT looked at on the live site, with a real book, or on a real phone. The full mock shows Hard questions with answers in its review, and the final exam draws from the same Hard questions (told to the Project Authority; no answer yet). Seen in the audit trail: 16 GPFP chapters were removed on 30 Dec (05:35 UTC) from the administrator account, leaving 2 (told to the Project Authority; nothing changed by Claude). The user manual does not yet describe these changes.

**27 Dec 2026 — Contact address (#170, merged and published; checked on the live Privacy and Terms pages).** PA-27-04: Privacy and Terms give automation@swetark.com. No database change. The sign-in account teamscspl2@gmail.com is unchanged. **Decided the same day by the Project Authority:** the home page "Contact us" keeps info@swetark.com; no Opportunities item is added to the participant menu. Do not raise either again unless asked.

**27 Dec 2026 — Guide on phones and employer list (#168, merged and published).** PA-27-01 to 03, CHANGELOG 0.92.0. With the Project Authority's yes, migration 20270162000100 was APPLIED to stdp-dev (version fixed; grants unchanged). Live check on desktop as administrator: Take the tour shows "Step 1 of 5", Next, Previous and the cross work. Not tried live: a real phone, the participant tour, the employer list (no consents or opportunities exist). The user manual was updated for the new menus and guide and sent in chat (27 Dec; not in the repository). Noticed then: the participant Opportunities page (`/participant/opportunities`, where consent to an employer is given) has no menu item or link, so participants cannot reach it from the app; put to the Project Authority, who said no (27 Dec).

**26 Dec 2026 — Menu and screen changes, 16 items (#166, merged and published).** See CHANGELOG 0.91.0. With the Project Authority's yes, migration 20270161000100 was APPLIED to stdp-dev (version fixed; checked: row security on, anon cannot run the new functions). Publish and CI succeeded. Seen on the live site signed in as an administrator, view only: the new menu, Organisations, Programmes and GPFP participants with progress. NOT tried live: the participant screens, passport review, certificate tabs, and any saving action. Open, to put to the Project Authority: (1) employer candidate search only returns people with an availability record, which can no longer be set, and the "reconfirm availability" reminder now points at a removed card; (2) Programme Administrators see progress but not exam results (no `assessment.record`); (3) removing Invitations leaves self-registration as the only way to join an organisation; (4) nothing in the app marks a document itself as verified, so "Document-verified" rarely appears. The user manual describes the old menus. #165 (live guide) is merged and published.

**26 Dec 2026 — Live guide replaces the card tour (branch `feature/live-guide`; not live until merged).** The Project Authority asked for the tutorial to be live: press the step's button, do it, and the next step appears where it happens. Code: `src/features/tour/` (`Coach`, `LiveGuide`, `VisitorGuide`, `guide-steps`). Accounts that already saw the card tour see the guide only through "Take the tour". Walked through in a local render with made-up data at desktop and phone width; NOT tried on the live site. The user manual's tour section (sent in chat) describes the old card tour. #164 (certificates in My passport) is merged and published.

**26 Dec 2026 — START certificates in My passport (this branch; not yet merged).** Asked for by the Project Authority. Read-only from `certificates` (`useStartCertificates`); nothing is copied into passport entries. Note: deleting a course also erases its certificates (approved behaviour of `delete_programme`), so they leave the passport too. #163 (first-time tour) is merged and published.

**26 Dec 2026 — First-time tour (this branch; not yet merged).** Asked for by the Project Authority: `src/features/tour/` (auth `user_metadata.tour_seen`, seeded test accounts carry it). A user manual PDF was made and sent to him in chat (not in the repository). #162 (no wait before the final exam) is merged and published. Noted while writing the manual: START has no e-mail sender of its own, so e-mail sign-up confirmation may not reach outsiders; Google sign-in is the reliable route.

**26 Dec 2026 — Five-minute wait before the final exam removed (this branch).** On the Project Authority's instruction (PD-08.8 updated). It was a screen-only wait; no database change. #161 is merged and published.

**26 Dec 2026 — Journey cut to four steps (this branch).** On the Project Authority's instruction "Practise" and "Earn a certificate" left the student journey; those pages are unchanged. The entry below (#160) is merged and published.

**26 Dec 2026 — Student pages show only the person's own records (#160, live).** The Project Authority reported one course appearing three times for kamlesh.wicasa@gmail.com: that account holds Super Administrator, RLS lets it read everyone's rows, and the student pages did not filter by person. They now call `listMy*` functions (`own-records.test.ts` guards this). Also: after the entry below, the restored GPFP was replaced by a new course (18 chapters) whose code was `START`; on his instruction the code was changed to `GPFP` on stdp-dev. **To tell him / confirm:** that account's Super Administrator role lets it see and delete everything.

**26 Dec 2026 — Delete course fixed (#159, live); GPFP restored without its questions.** Migration 20270160000100 applied to stdp-dev with the Project Authority's yes (version fixed; function body matches the file). GPFP was deleted through `delete_programme` with his yes, then he said only the questions were to be removed, so everything else was restored from `audit_events` with the original ids and dates (20 chapters with PDFs, 3 enrolments of which 2 active, exam, fee, skills, partnership, nomination, draft invoices). GPFP is `retired`, as before, with 0 questions; new questions to come from him. A CSV of the old 284 questions was given to him (not committed).

**26 Dec 2026 — Smoother phone animation (#158, live).** The Project Authority reported glitches and lag on his phone and asked for the full form and tagline to be taken out of the opening animation. #157 repainted a fixed screen from script; the phone page is now an ordinary scrolling page (`useScrollStory.ts`, `story.ts`) with light fades. He also asked to use Higgsfield: it is not connected, needs his paid account, and makes video clips, so it was not used (told to him). Checked in emulated phones only.

**26 Dec 2026 — Home page on phones: scroll-linked (#157, live).** The Project Authority found the section-per-scroll effect (#156, now live) not proper on mobile and asked for the third HTML sample (content appears as far as one scrolls) on phones only. `HomePage` picks `StoryHome` (phones, `usePhone`) or `DeckHome` (everything else); the timeline is `src/features/home/story.ts`, painting in `useScrollStory.ts`; shared parts are in `src/pages/home/`. Checked in emulated phone screens with touch events, not on a physical phone. No database change.

**26 Dec 2026 — Home page: one section at a time (#156, live).** The Project Authority approved the second HTML sample (a whole section per scroll, flying logo) without its five dots; he rejected a word-by-word scroll version. Code: `src/pages/home/HomePage.tsx`, `src/features/home/{deck,useDeck,useLogoFlight,useFitPanels}.ts`, the `.deck-*` block in `globals.css`. The menu shows from 1024px (was 768px) so the full logo has room. #155 (student dashboard) is live.

**26 Dec 2026 — Student dashboard with a journey (branch `feature/student-dashboard`, not live until merged).** The Project Authority asked for light colour, animation and interaction on the participant side, from a student's point of view. A first colourful version was judged too much; he asked for it simpler. Participant pages now sit on one soft tint with white cards and a single accent colour; the dashboard has a greeting card with a progress ring and next step, and a tappable six-step journey (`src/features/student-home/`). Every step is marked from the person's own records; a record that cannot be read claims nothing. No database change.

**26 Dec 2026 — Shorter participant menu (#154, live):** Project Authority's instruction. My profile only in the top-right menu; My documents inside My passport (Upload documents button; the old address redirects there); Learning plan page removed (old address, used by "practice assigned" notices, opens Mock tests); My exams has two sections, Mock tests and Final exam. Judgement call, reported to the Project Authority: trainer-assigned practice (PD-11.2) moved to Mock tests so it is not lost; "Chapters to revise" and the plan's skill-gap list are gone (gaps remain under My competency gaps). No database change. Publish succeeded; signed-in screens NOT yet seen on the live site (the connected Chrome is signed out).

**26 Dec 2026 — Home sections as boxes (#153, live):** asked for by the Project Authority so the sections flow instead of reading as separate bands. Layout only. Checked in local renders at desktop and phone width and by e2e tests. Seen on the live site on desktop: the intro plays (effects switch off in that browser) and the boxes show.

**25 Dec 2026 — Intro always plays to the end (#152, live):** the Project Authority asked for it to show for everyone and to have no skip option (button, tap and Escape removed). The app's effects switch no longer stops it; the device's reduced-motion setting still does (CLAUDE.md), as do section links. Total length about 5 seconds, on every load of `/`. Publish succeeded; NOT yet seen playing on the live site (the connected Chrome was unreachable).

**25 Dec 2026 — Intro for everyone (#151, live):** asked for by the Project Authority (it did not show in their normal Chrome window, where they are signed in). Plays on every load of `/`, signed in or not; not on moving around inside the app. Still left out for reduced motion (CLAUDE.md), effects off and section links. The signed-in path is covered by a routing unit test, not yet seen on the live site. #150 (logo slides into place) is live. After publishing: the connected Chrome had the app effects switched off (saved in that browser), so the intro did not play there; it has NOT yet been seen playing on the live site.

**25 Dec 2026 — Intro logo slides into place (branch `feature/intro-logo-slide`):** asked for by the Project Authority: at the end of the opening animation the logo moves to its place on the Home page while the page appears; skipping still just fades. Checked in local renders (desktop and phone, landing position matches) and by e2e tests. Seen on the live site on desktop: the intro plays (effects switch off in that browser) and the boxes show.

**25 Dec 2026 — Opening animation on Home (#149, live):** asked for by the Project Authority: logo animation, then name, then Home. The layers `src/assets/intro-*.png` are cut from the supplied light logo, not redrawn. Plays once per browser session on `/` only. Checked in a local render at desktop, phone and landscape phone sizes and by e2e tests; Publish job succeeded; NOT yet seen on the live site (the connected Chrome is signed in, so it goes past Home).

**25 Dec 2026 — Every-screen check, long skill lists, library update (#148, live):** 90 routes opened at 390 px and 1280 px in a local render with made-up data and all permissions. Found: every signed-in screen scrolled sideways on phones (top bar), now fixed; the only remaining finding is `/developer` showing "Page not found" to a non-developer (intended). The four staff skill drop-downs are grouped by field with a filter box (`SkillSelect`), covered by a unit test but not tried signed in before merge. The 17 minor and patch updates of #119 are included. Checks: verify (335 unit tests), format, e2e (158) with the updates; database tests (1809 assertions) with the updates. This replaces the sideways-scroll "Open" point below. After publishing, the Competency screen was opened signed in on the live site: the filter box and skill list appear. NOT tried live: filtering or adding a skill, the other three drop-downs, the phone top bar.

**25 Dec 2026 — First-step courses and GIFT CITY skills (#147, live):** migration 20270159000100 (`programme_first_steps`, PD-04.5 proposed) APPLIED to stdp-dev with the Project Authority's yes, version fixed, anon cannot run it. Eight IFSC-related skills added to GIFT CITY (code STDP) at level 1, drafted by Claude without course content and approved by the Project Authority; correct them if the course teaches otherwise. This replaces the "Open" points below about GIFT CITY and GPFP suggestions. NOT tested signed in on the live site. Next: own domain (address and DNS access needed), e-mail sender, check Google sign-in is public.

**25 Dec 2026 — Skills list and course suggestions (#146, live):** PD-18.2 (proposed). Extended catalogue loaded into stdp-dev with the Project Authority's yes: 929 skills in 38 fields, all active (names checked against the script by checksum; the audit trail shows the Super Administrator account as approver). Also live: the profile pop-up can be closed (#145) and the Privacy page changes (#144). NOT tested: suggestions and skill search signed in on the live site. Open: GIFT CITY has no skills, so it is never suggested; GPFP skills are level 1, so My competency gaps never suggests it (a "first step" listing was proposed, not yet answered); slight sideways scroll on a 390 px screen (top bar, Employment availability card). The Project Authority reports that they tested the course-to-certificate path earlier; stdp-dev held no certificate on 25 Dec.

**25 Dec 2026 — Checks of the live site and database:** public Home, Privacy and Sign in pages and the new certificate picture load on the live site. The three jobs switched on last ran on 24 Dec at 20:30 UTC with status ok. Security advisor: no error-level findings; leaked password protection is off; the one public function (certificate check) is intended; the signed-in function and no-policy table warnings match the RPC design but were not reviewed one by one. NOT tested: any signed-in journey on the live site. Repository is now `swetark-group/swetark-start` and `main` is the working branch (the lines below that say otherwise are old).

**24 Dec 2026 — Home page and light logo (branch `feature/home-page-light-logo`):** `/` is now a public Home page (`src/pages/auth/HomePage.tsx`) with Sign in and Create an account; signed-in people are redirected to `/app` by `RedirectIfAuthenticated`. The logo on dark surfaces is a recoloured light version (`swetark-start-logo-light.png`, `swetark-start-icon-light.png`), no white plate. Checked in a local render with synthetic data and by tests; Publish job succeeded; NOT yet seen on the live site (the connected Chrome is signed in, so it goes past Home).

**24 Dec 2026 — New logo and theme (branch `feature/new-logo-theme`):** new Swetark START logo and a teal, navy and orange colour theme (tokens in `src/styles/globals.css`, logo in `BrandMark.tsx`, files `src/assets/swetark-start-logo.png` and `swetark-start-icon.png`, favicons regenerated). Checked in a local render with synthetic data (sign-in and dashboard, desktop and mobile, collapsed sidebar). NOT checked: every other screen in the new colours, printed or e-mailed material that may carry the old logo (certificate templates, e-mails), and the live site until the change is merged.

**24 Dec 2026 — Know Yourself audit (branch `fix/know-yourself-skip-last`):** the module was checked against the handover's 12 acceptance criteria with a local render using synthetic data on desktop (1280 px) and mobile (390 px): 32 of 32 checks passed (dashboard card, reminder, introduction, resume, skip, save and exit, exclusive None, Other text, no sideways scroll). One gap fixed: Skip was disabled on the last question. The render mocked the database, so database rules rest on test 80. NOT tested: the live app with a real applicant sign-in, and the admin screens hands-on.

**24 Dec 2026 — First live role grants (Project Authority's instruction, done in the Project Authority's Chrome while signed in as Super Administrator):** Organisation Administrator granted to kamlesh.wicasa@gmail.com (Swetark Talent Development) through People & roles; that person already held Participant, Student and Programme Administrator (Programme Administrator since 24 Dec 2026, granted by someone other than this session). The Programme assignments screen was used live: Global Professional Foundation Programme assigned to the same person (1 active assignment, source assigned; GIFT CITY not assigned). Both confirmed by read-only database checks. NOT tested: signing in as that person to confirm a Programme Administrator opens only assigned programmes (covered by database test 81 only); the sign-in card cannot be used in Chrome and the desktop app is not available. The Super Administrator was signed out of that Chrome during the attempt and must sign in again. Role grants are still pending for everyone else (run sheet). Note: the Grant role dialog preselects Super Administrator (first in the list); check the selection before granting.

**24 Dec 2026 — Programme Administrator limited to assigned programmes (branch `feature/programme-admin-scope`):** built as PD-01.13 (proposed). Migration 20270158000100 APPLIED to stdp-dev on 24 Dec 2026 (PR #129 merged; checked: table with row security and no direct grants, right held by Super Administrator only, 35 functions and 28 policies programme-aware, 0 assignments). Nobody holds the Programme Administrator role yet, so applying it changes no one's access today. Not yet tried by the Project Authority.

**24 Dec 2026 — Know Yourself questionnaire (branch `feature/know-your-applicant`, stacked on `feature/rights-review`):** the "Know Your Applicant" handover is built (PD-18.1, proposed). Migration 20270157000100 APPLIED to stdp-dev on 24 Dec 2026 (PR #127 merged; seed checked: 8 sections, 36 questions, 225 options, RLS on all six tables, no direct grants). Not yet tried by the Project Authority. Open points: the Programme Administrator limit to assigned programmes is still to do (about 48 functions and 32 policies; own milestone); no sign-in has been tested live for the new screens; admin export file layout to be checked by the Project Authority.

**24 Dec 2026 — Rights review (branch `feature/rights-review`):** roles questionnaire answered by the Project Authority. Migration 20270156000100 APPLIED to stdp-dev on 24 Dec 2026 (PR #126 merged): retires Assessor, Auditor, Certification Officer and Commercial Administrator (status only), gives Finance Officer the Commercial workspace and refund approval (shared tax rates moved to `commercial.shared_rates.manage`, Super Administrator only), gives Learning Administrator certificate design and revoke, gives Faculty a "My participants" page. Still to do from the same answers: Programme Administrator limited to assigned programmes (large change, own milestone), then the Know Yourself questionnaire with the chosen roles (view: internal staff and Management; export: Super, Group, Organisation Administrator; edit wording: Super, Group, Learning Administrator; AD06.01 allows several answers).

**24 Dec 2026 — Dashboards and settings for every role (branch `feature/role-dashboards-settings`):** Finance, Commercial, Employer and Audit have dashboards (live counts; Audit trail now at `/audit/trail`); My settings at `/account/settings`; Organisation settings at `/admin/organisation-settings` (PD-01.11, proposed); System health at `/admin/system` (PD-16.2, proposed). Migration 20270155000100 (permission `admin.organisation.settings`, four contact columns on `organisations`, `update_organisation_details`) is APPLIED to stdp-dev (24 Dec 2026, Project Authority's yes) and PR #124 is merged. Next: role assignment (run sheet).

**23 Dec 2026 — Remaining modules, decisions asked of the Project Authority:** M11 (9E approval): leave as is. M13 revenue recognition: finance confirms later. M14 AI and M01 Resend e-mail: no keys now. Decision 10.89 wording: not available. So no further build is possible on M01, M11, M13, M14, M16 until those inputs arrive; the in-app module list now shows M11 Awaiting Approval and M14 Blocked, as the register document already did.

**23 Dec 2026 — Progress snapshot job live on stdp-dev:** migration 20270151000100 applied, `run-jobs` redeployed (version 5), and the job `progress_snapshots` switched ON by the Project Authority's instruction. Background jobs now ON: student status ending notices, session reminders, progress snapshots; OFF: ID card clean-up, scheduled exports, subscription invoices. First run is the daily schedule at 20:30 UTC. Estimated finish dates need at least 3 snapshots over 14 days or more.

**23 Dec 2026 — Complete profile before enrolling (branch `feature/profile-completion`):** PD-02.9 (proposed) replaces profile approval PD-13.9. Migration 20270154000100 is APPLIED to stdp-dev (24 Dec 2026, Project Authority's yes) and PR #122 is merged and published. All 8 current accounts count as incomplete, so every learner (participant or student role) sees the pop-up at next sign-in; the Super Admin account holds no participant role and does not. Not yet tried in the live app by a person (photo upload, enrolment after completing).

**23 Dec 2026 — Developer panel (branch `feature/developer-panel`):** hidden `/developer` page (PD-17.1, proposed). Migration 20270153000100 is applied to stdp-dev and the one developer account (the e-mail the Project Authority named) is on `public.developer_access`; checked in a rolled-back test (66 of 66 permissions; Super Admin refused). Not yet opened in the live app by a person. Student data download (PR #118, migration 20270152000100) is merged and applied to stdp-dev.

**23 Dec 2026 — Student data download (branch `feature/student-export`):** Management and Admin can download student data as Excel or CSV (PD-15.10, proposed; migration 20270152000100 NOT yet applied to stdp-dev; needs the Project Authority's yes). Extra profile fields: Project Authority will send the list later. Next: hidden developer panel at `/developer` (only sutharkamlesh839@gmail.com, Super Admin excluded).

**23 Dec 2026 — Staff role test (branch `fix/staff-default-workspace`):** nine staff roles tested on a throwaway local DB (synthetic people). Fixed: staff roles now open on their own workspace, not the participant dashboard. Not yet tested by a real person holding these roles on stdp-dev.

**23 Dec 2026 — Automatic progress snapshots (branch `feature/auto-progress-snapshot`):** job `progress_snapshots` (PD-10.7, proposed), migration 20270151000100, `run-jobs` updated. Apply the migration to stdp-dev, redeploy `run-jobs`, then switch the job on (Admin, Background jobs) only with the Project Authority's yes.

**23 Dec 2026 — Staff workspaces (branch `feature/learning-dashboard`):** Learning, Faculty, Assessment, Certification, Verification, Audit and Support workspaces now have a counted-figures dashboard and their tools (proposed design PD-05.9, no database change). `/admin/*` tool pages open from these workspaces via `RequireAnyWorkspace`. Not yet tested by a person holding these roles (none assigned yet).

**23 Dec 2026 — Management dashboard (branch `feature/management-dashboard`):** new Management → Dashboard page (headline counts, needs-attention list, six monthly column charts from `kpi_monthly_history`), proposed design PD-15.9, no database change. M15 stays **Developed** (not Tested or Approved for Production).

---

## 1. Project goal

Build the Swetark Talent Development Programme as **one** secure, enterprise web application at **one** permanent URL (proposed `https://stdp.swetark.com`), with one Supabase backend, one authentication system and one GitHub repository, progressively delivering 16 modules over 12 phases while preserving every approved business decision.

## 2.00000000000000000000000000000000000000 Status at 22 December 2026 (read this first)

**Repository** is now `swetark-group/swetark-start`; the live site is https://swetark-group.github.io/swetark-start/ (GitHub Pages, publishes on every push to `main`; Netlify is not wanted). `main` is at PR #102 (626df1f). Everything below is merged and the site is published.

**Merged since 21 Dec (PRs #88 to #98):** fee excluding tax + tax + total for UPI (#88); Documents linked to the Skill Passport, six document categories, skills by field (#89); passport tidy-up, partner students, role retirement (#90); Swetark START logo in sidebar and sign-in, narrower sign-in panel, soft page background (#91 to #93); "free for students who come through any partner university" switch on a course, gold START initials (#94); New organisation form in Admin > Organisations (#95); tile layout for Courses, My learning and Study material (#96); My profile redesign with section tiles (#97); the participant and student view no longer shows Module register, Related modules, My competency gaps or the dashboard "Coming to your workspace" card (#98; hidden, not deleted).

**Applied to stdp-dev with the Project Authority's yes:** migrations 20270142 to 20270146 (20270145 = partner students; 20270146 = `programmes.free_for_partners`), the starter skills catalogue (17 fields, 144 skills), industries (28) and job roles (48), and six roles set inactive (professional, trainer, master_trainer, mentor, examiner, recruiter; reversible).

**Course data on stdp-dev (not in the repository):** `GPFP` Global Professional Foundation Programme, published, 20 chapters, all 20 study-material PDFs uploaded (chapter 7 was losslessly recompressed from 11.7 MB to 137 KB, same text and pixels), no fee, free for partner students. **No MCQs uploaded yet** (mock tests and the final exam have no questions for GPFP). The chapter 18 PDF cover says "Course 17" (typo in the book). The study-material PDFs are not committed.
Partnership: Gujrat University (university, active, 21 Dec 2026 to 21 Jan 2027, partner code 6D7EB5BD1D), GPFP linked as "sponsored". No student has joined yet. The organisation name was corrected to Gujarat University.

**Not tried by a person in the live app:** the partner-code sign-up and approval path, the tile pages and the My profile page as a participant, the New organisation form, UPI payments with real money. Local and CI checks pass.

**GPFP questions (22 Dec 2026):** 281 AI-drafted multiple-choice questions (99 Basic, 104 Intermediate, 78 Hard; 13 to 15 per chapter) were loaded into GPFP on stdp-dev through `import_chapter_questions`. They live only in the database and need the Project Authority's review (some chapter texts were noisy).

**Partner joining (22 Dec 2026):** two routes, both free and with no approval. (1) University e-mail domain (PD-07.6, migration 20270148, merged in PR #101 and applied to stdp-dev): `gujaratuniversity.ac.in` is set on the Gujarat University partnership. (2) Partner code (PD-07.7, migration 20270149, merged in PR #102 and applied to stdp-dev): joins at once. Partner students end on the partnership end date (21 Jan 2027).

**Go-live (23 Dec 2026):** see `docs/deployment/GO_LIVE_CHECKLIST.md` for the full list of what only the Project Authority can do (Google app to Production, custom SMTP, authenticator, fees and GST, privacy decisions, MCQ review, production project and backups) and for assigning roles. 3 weak MCQs were rewritten on 22 Dec (old versions kept inactive).

**Background jobs (23 Dec 2026):** `student_status_expiry_notice` and `session_reminders` switched ON on stdp-dev with the Project Authority's go-ahead ("do complete all"); the other three stay OFF. Runs daily at 02:00 India time; not yet seen to run.

**Module status (23 Dec 2026):** M02 to M10, M12 and M15 set to Developed at the Project Authority's request after an honest review (built, machine-tested, screens opened live; NOT Tested or Approved for Production). M01, M13, M16 in progress; M11 awaiting approval; M14 blocked.

**Privacy and Terms (23 Dec 2026):** public pages at `/privacy` and `/terms` (`src/pages/system/LegalPages.tsx`). Wording approved by the Project Authority on 23 Dec 2026 (no lawyer review claimed); contact teamscspl2@swetark.com; retention periods other than the ID card are still to be set.

**Decisions 23 Dec 2026 (chat):** stdp-dev stays the live database; no subject review of the MCQs; authenticator set up on the Super Administrator (verified in the database); fees set by the Project Authority; Google publishing dropped for now (Testing mode, e-mail registration instead); sign-up e-mail sender postponed (Resend cannot use a Gmail address; Gmail SMTP or an owned domain are the options). Privacy and Terms pages merged as drafts (PR #108).

**Forecasting (23 Dec 2026, branch `feature/forecasting`):** estimated finish date per course for learners and administrators (PD-10.6, proposed). Migration 20270150000100 applied to stdp-dev on 23 Dec 2026 with the Project Authority's go-ahead. Needs at least 3 progress snapshots over 14 days; snapshots are still admin-run (an automatic daily snapshot job is the follow-up). KPI forecasting from monthly history already existed (PD-15.8).

**Open items:** extend the Gujrat University end date if the pilot runs longer; add staff roles for the pilot (only the Super Administrator exists); add a GST rate under Finance > Fees and tax; test Google sign-in at the new address. Still on hold: SMS, WhatsApp, e-mail provider, study assistant (AI keys), payment gateway, job-board syndication, adaptive learning, decision 10.89.

## 2.0000000000000000000000000000000000000 Partner students and passport tidy-up (21 Dec 2026, branch passport-partners-roles) — SUPERSEDED, see the status above

Built and tested locally (since merged and applied): migration 20270145 (partner code, partnership_students, approval, free partner courses, invoice and UPI rules), DB test 68, screens (Courses code card, sign-up field, Admin → Partnerships panel, Partner workspace), passport cleanup, `supabase/ops/starter_industries_and_job_roles.sql`. Waiting on the Project Authority: yes to merge, yes to apply the migration and the ops script; which duplicate roles to retire (none retired yet); the logo file and an empty repo name for the logo test copy (backup branch `backup/2026-12-21-before-logo` exists).

## 2.00000000000000000000000000000000000 Delete course (19 Dec 2026)

Branch `admin-delete-course`. Admin > Programmes has a **Delete course** button (type the code to confirm). `delete_programme` (migration 20270138) deletes a course and its own content only when no student records depend on it; otherwise it refuses and says to Retire. APPLIED to stdp-dev on 19 Dec 2026 with the Project Authority's yes (`schema_migrations` version fixed). Migration 20270139 (fix of the refusal message, an array-append bug) is APPLIED to stdp-dev (19 Dec 2026, with the Project Authority's yes). Both courses now on stdp-dev (MS, SCS) have enrolments, so they cannot be deleted; use Retire. Not tried by a person in the live app.

**Update 19 Dec 2026 (branch `delete-course-with-records`)**: at the Project Authority's request, Delete course now erases the course AND its enrolments, certificates, results, attempts, sessions etc. (migration 20270140000100, test 63). Invoices, payments, UPI orders and the audit trail are kept (unlinked from the course). Super Administrator only. The dialog shows counts first. NOT yet applied to stdp-dev: needs the Project Authority's yes. Not tried by a person in the live app.

**Question levels (19 Dec 2026, branch `question-difficulty-levels`)**: questions carry Basic / Intermediate / Hard. Mock tests use only Basic + Intermediate; the final exam is 60% Hard / 40% Intermediate, never Basic (the Project Authority's decision of 19 Dec 2026). New Excel template with a level drop-down in `public/templates/`. Migration 20270141000100, DB test 64. NOT yet applied to stdp-dev: needs the Project Authority's yes. The existing 400 questions on stdp-dev are all Intermediate until the file with levels is uploaded again. The 60/40 split is a constant in `private.draw_final_questions` (not yet a setting). Proposed design, not an approved numbered decision.

**Renamed SWETARK START (19 Dec 2026, branch `rename-swetark-start`)**: on-screen name, full title and tagline changed (`src/lib/brand.ts`). The Pages workflow now uses base `/swetark-start/`: it only works AFTER the GitHub repository is renamed to `swetark-start`. After the rename: update Supabase Auth > URL Configuration (Site URL and Redirect URLs) to https://swetark-group.github.io/swetark-start/, check Google sign-in, and update any bookmarks. Internal names (stdp-dev, stdp_id, STDP-… identifiers) are unchanged.

<!-- UPI-TRIAL START -->

## 2.0000000000000000000000000000000000 UPI payments (began as a trial, made permanent 19 Dec 2026)

Branch `upi-trial` (backup point = main at commit 251d1ca9). NOT merged. Migration 20270134 APPLIED to stdp-dev on 19 Dec 2026 with the Project Authority's yes (6 tables with row-level security, 12 functions, `schema_migrations` version fixed); database switch OFF, no UTR or order yet. The Project Authority approved the plan ("yes do it") on 19 Dec 2026; merging and switching on need a separate yes. Razorpay (Phase 78) is skipped for now (no PAN). Everything is listed in `UPI_PAYMENTS.md`, including how to remove it. Before a real test: set UPI ID, business name, GSTIN, address and state at Admin > UPI payments (trial), set a programme price (Rs 1 for a test), switch on in the app and run the site with `VITE_UPI_TRIAL_ENABLED=true`. A trial programme must not also have a normal programme fee (a draft invoice would be made on enrolment). Not tested with real UPI money; the invoice format needs an accountant's check.
Part 2 (20 Dec 2026, branch `upi-trial-qr-proof`): QR upload by the Super Administrator, payment screenshot, name and amount from the student, and `fees_not_paid()` skips invoices of UPI-paid enrolments. Migration 20270135 APPLIED to stdp-dev on 19 Dec 2026 with the Project Authority's yes (3 new functions, private bucket `upi-trial`, 4 new order columns, `schema_migrations` version fixed). Not yet tried by a person in the live app.
Made permanent on 19 Dec 2026 at the Project Authority's request: no trial wording, build switch ON by default, still not an approved decision ID (proposed design). Migration 20270137 (adds `where id` to five settings updates; the hosted database refuses an UPDATE without WHERE) is APPLIED to stdp-dev (19 Dec 2026, with the Project Authority's yes; all five functions checked, `schema_migrations` version fixed). Not yet tried by a person in the live app.
<!-- UPI-TRIAL END -->

## 2.000000000000000000000000000000000 Phase 78 (online payment of invoices, Razorpay first)

Branch `feature/phase-78-online-payments`. NOT applied to stdp-dev and NOT merged until the Project Authority says yes. Before merging: (1) apply migration 20270133 to stdp-dev (two new tables, `provider` and `provider_payment_id` columns on `payments`, six functions; nothing dropped); (2) deploy the new Edge Function `payments` with **verify_jwt OFF** (so Razorpay can call the webhook; the function checks the sign-in itself and the webhook signature). **Needs the Project Authority**: create a Razorpay account, add secrets RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET in the Supabase dashboard (never in chat), add the webhook address shown at Finance > Online payments (events payment.captured, order.paid, payment.failed), start with TEST keys, then a Super Administrator switches the Pay now button on. **Not tested against Razorpay** (no keys): the signature checks and webhook reading are unit tested with known values, the database side has tests, but a real test payment must be tried with test keys and a test card. The checkout script is loaded from checkout.razorpay.com when someone presses Pay now. INR only; addressee pays own invoice; refunds manual; provider not final (design PD-13.15, proposed).

## 2.000000000000000000000000000000000 Phase 77 (automatic draft invoices for subscriptions)

Branch `feature/phase-77-subscription-invoice-job`, PR #70. DONE on stdp-dev with the Project Authority's yes (18 Dec 2026): migration 20270132 applied (`schema_migrations` version fixed; 3 functions, 6 new columns on `subscriptions`, fifth job row OFF, 0 subscriptions automatic) and Edge Function `run-jobs` redeployed (version 4). A daily call from the database after the redeploy was accepted (jobs are off, so nothing ran). NOT yet tried: making a subscription automatic, switching the job on, a real draft run. The steps below were the plan before it was done: (1) apply migration 20270132 to stdp-dev (adds six columns and a check to `subscriptions`, a fifth job row, drops and re-adds the check on `background_jobs.job_key`; may show an Allow prompt); (2) redeploy Edge Function `run-jobs`. The Phase 74 daily call already runs all jobs. The job starts OFF and no subscription is automatic until a finance user switches it. **Money-related, so check before switching on**: it only makes DRAFT invoices (a person still issues them), as the person who switched the subscription on, never back-fills earlier periods, at most 200 per run. Design PD-13.14 (proposed). The finance policy on revenue recognition (Phase 73) still needs finance to confirm. Not tried by a person in the live app.

## 2.000000000000000000000000000000000 Phase 76 (automatic session reminders)

Branch `feature/phase-76-session-reminder-job`, PR #69. DONE on stdp-dev with the Project Authority's yes (18 Dec 2026): migration 20270131 applied (`schema_migrations` version fixed; 3 functions present, `source` column present, fourth job row added and OFF) and Edge Function `run-jobs` redeployed (version 3). A daily call from the database after the redeploy was accepted (jobs are off, so nothing ran). NOT yet tried: switching the job on, a real reminder run. The steps below were the plan before it was done: (1) apply migration 20270131 to stdp-dev (drops and re-adds the check on `background_jobs.job_key`, adds a fourth job row, makes `session_reminders.sent_by` nullable, adds a `source` column and a unique index so a session gets one automatic reminder, replaces `send_session_reminders` so only manual sends count toward its 12-hour limit; may show an Allow prompt); (2) redeploy Edge Function `run-jobs`. The Phase 74 daily call already runs all jobs. The job starts OFF; a Super Administrator switches it on at Admin > Background jobs after seeing "sessions tomorrow still waiting". Design PD-05.8 (proposed): in-app reminders only, the day before (India date), once per session, no e-mail or SMS. Not tried by a person in the live app.

## 2.000000000000000000000000000000000 Phase 75 (scheduled exports saved inside the app)

Branch `feature/phase-75-scheduled-exports`, PR #68. DONE on stdp-dev with the Project Authority's yes (18 Dec 2026): migration 20270130 applied (`schema_migrations` version fixed; 5 functions, 2 tables with row-level security on, third job row added and OFF) and Edge Function `run-jobs` redeployed (version 2). The daily call was tested again from the database after the redeploy (see below for the result). NOT yet tried: creating a schedule in the app, Save a copy now, a real daily run with the job on. The steps below were the plan before it was done: (1) apply migration 20270130 to stdp-dev (adds two tables, five functions, a third row in `background_jobs`; it drops and re-adds the check on `background_jobs.job_key`, which may show an Allow prompt); (2) redeploy Edge Function `run-jobs` (it now knows the `scheduled_exports` job). No new schedule script is needed: the daily 02:00 India time call from Phase 74 runs all jobs. The job starts OFF; a Super Administrator switches it on at Admin > Background jobs. Design PD-16.2 (proposed): copies are JSON snapshots in `scheduled_export_files`, made by running the existing report functions as the schedule's owner (the daily function sets the caller identity for each schedule inside the database transaction, only inside the service-role function). CSV and PDF are made in the browser from the saved figures. Not built: e-mail delivery, revenue recognition copies. Not tried by a person in the live app; the daily run can only be tested after deploy.

## 2.000000000000000000000000000000000 Phase 74 (student renewal, ID card clean-up, background jobs)

Branch `feature/phase-74-id-card-cleanup-renewal`, PR #67. DONE on stdp-dev with the Project Authority's yes (18 Dec 2026): migration 20270129 applied (`schema_migrations` version fixed), Edge Function `run-jobs` deployed (verify_jwt on), pg_cron and pg_net switched on, Vault secret `cron_secret` created inside the database, schedule `stdp-run-jobs` set for 20:30 UTC (02:00 India time) using the public anon key. Tested from the database: a call with the right secret returned 200 with no jobs run (both jobs are OFF); a wrong secret returned 401. NOT yet tested: Run now from the app, and a real card removal (2 cards are stored, none is old enough yet). The steps below were the plan before it was done: (1) apply migration 20270129 to stdp-dev (adds `student_requests.id_card_removed_at`, tables `background_jobs` and `background_job_runs`, 12 functions; replaces `review_student_request` and `request_student_status`; sets 12-month end dates on existing student roles); (2) deploy Edge Function `run-jobs` (verify_jwt on); (3) run `supabase/ops/schedule_background_jobs.sql` once on stdp-dev after putting in the project URL and publishable key (creates pg_cron, pg_net, a random Vault secret and the 02:00 India time schedule). Both jobs start OFF; a Super Administrator checks "waiting to be removed" at Admin > Background jobs and switches them on. ASSUMPTION: student status lasts 12 months (the Project Authority gave only "renewed" and "delete the photo after 6 months"). Proposed designs PD-13.13 and PD-16.1. The Edge Function and the schedule can only be tested after deployment. Deleting a photo cannot be undone. Not tried by a person in the live app. Still not jobs: scheduled exports, automatic recurring invoices, reminders (not approved).

## 2.000000000000000000000000000000000 Status of Phases 70 to 73 (18 December 2026)

All four database changes are applied to stdp-dev, in order, with the Project Authority's go-ahead: 20270125 (attempt settings), 20270126 (KPI formulas), 20270127 (forecasting history), 20270128 (subscriptions and revenue recognition). `schema_migrations` carries the repository versions. Pull requests #61 to #64 are merged to `main` and the GitHub Pages site was published from the last merge. Checked on stdp-dev afterwards: all 12 new functions exist and the four new tables have row-level security on. NOT yet tried by a person in the live app. Still on hold: payment gateway, study assistant, SMS and messages, Resend e-mail, background jobs (which also block scheduled exports and automatic recurring invoices). Not built: job-board syndication, adaptive learning, decision 10.89, leaked-password protection (a Supabase dashboard setting), authenticator-code sign-in screens never tried in a browser. The "apply BEFORE merging" lines in the Phase 70 to 73 entries below are now done.

## 2.000000000000000000000000000000000 Phase 73 (subscriptions and revenue recognition)

Migration 20270128 (apply to stdp-dev BEFORE merging; three new tables and seven functions, nothing dropped; it needs the commercial tables, which already exist). Manual only: `subscription_periods` lists the periods that have started; `create_subscription_invoice` drafts one invoice per period (once only, via `create_invoice`) and sets its service period. `revenue_recognition(start, end)` is a report: basis = subtotal minus discount, scaled down by approved credit notes / total; straight-line by day over the service period, or all on the issue date; draft and void excluded; zero-amount invoices left out. Needs finance to confirm the policy. Proposed designs PD-13.11 and PD-13.12, not approved. Not tried by a person in the live app. Automatic recurring invoices need background jobs (on hold).

## 2.000000000000000000000000000000000 Phase 72 (forecasting)

Migration 20270127 (apply to stdp-dev BEFORE merging; one new read-only function, nothing dropped; apply 20270125 and 20270126 first because it calls `private.kpi_measure_value`). `kpi_monthly_history(org, measure, months)` returns the actual count for each complete calendar month (3 to 24), starting no earlier than the month the organisation was created. The straight-line estimate itself is worked out on screen in `features/management/forecast.ts` and is never stored. Needs at least 6 months of actual history; until then the screen says so. Proposed design PD-15.8, not an approved decision. Not tried by a person in the live app yet; the database is young so it will show "Not enough history" for now.

## 2.000000000000000000000000000000000 Phase 71 (free-form KPI formulas)

Migration 20270126 (apply to stdp-dev BEFORE merging; new table and functions, nothing dropped; apply Phase 70's migration 20270125 first). `private.kpi_measure_value` repeats the counts of `kpi_progress` (a DB test proves they agree; if either changes, change both). UI in `src/features/management/KpiFormulas.tsx`, shown on the KPI scorecard page. Proposed PD-15.7. Not yet: targets on formulas, editing a formula, forecasting (Phase 72).

## 2.000000000000000000000000000000000 Phase 70 (attempt settings screen and tab icon)

Migration 20270125 (apply to stdp-dev BEFORE merging; adds `set_exam_attempt_rules`, nothing dropped). Settings sit with the other final exam settings in ChapterBank. Favicon replaced with the logo. This is the first of four phases the Project Authority asked for on 18 Dec 2026 (70 attempt settings and icon, 71 free-form KPI formulas, 72 forecasting, 73 subscriptions and revenue recognition, all manual: automatic recurring invoices need background jobs, which are on hold). Not requested: orange theme, Netlify replacement. Zero-amount invoices stay "issued" (decided).

## 2.000000000000000000000000000000000 Phase 69 (three exam attempts, two days apart)

Migration 20270124 (apply to stdp-dev BEFORE merging; it replaces `start_exam` and adds `my_exam_limits()` and two columns, no drop). The limit is checked in `start_exam` per person and exam. In stdp-dev the test student kamlesh.wicasa@gmail.com already has 4 GC attempts (passed) and 5 gift city attempts (not passed), so that account is at the limit on gift city until the Project Authority decides what to do with those test attempts (voiding them is a data change that needs approval). Proposed PD-08.9, replacing unlimited attempts in PD-08.4.

## 2.000000000000000000000000000000000 Phase 68 (enrolment without approval)

Migration 20270123 (apply to stdp-dev BEFORE merging; it replaces `request_enrolment` and activates any waiting enrolments, none existed). Enrolment is active at once; profile approval (PD-13.9) is unchanged; capacity is enforced at enrolment. Front end: AdminEnrolmentsPage lost Approve/Decline, CoursesPage button is "Enrol now". `decide_enrolment` kept but unused. Proposed PD-05.7, changing PD-05.2 on the Project Authority's request.

## 2.000000000000000000000000000000000 Phase 67 (exam instructions page)

`ExamInstructionsPage.tsx` at `/participant/exams/:assessmentId/instructions`; My exams "Begin exam" goes there and the old confirm dialog was removed. `VITE_EXAM_READ_SECONDS` (default 300) is set to 3 in `playwright.config.ts` only. The five-minute wait is a screen rule: a determined student could still call `start_exam` directly; enforcing it in the database is possible if wanted. Proposed PD-08.8. The Project Authority asked for all suggested extra instructions (open book, answers saved automatically, navigation, marks and no negative marking, pass mark and certificate, retakes, do not leave the page, stable connection and one tab, warnings) plus an "I have read and understood" tick box, and said the screen-only five-minute rule should stay as it is (no database enforcement).

## 2.000000000000000000000000000000000 Phase 66 (mark for review without answering)

Front end only: `question-mark.ts`, `QuestionPalette.tsx` (red state), exam and mock pages. Review marks are still kept in the student's browser only (not in the database), so they do not follow a student to another device. Proposed PD-08.7.

## 2.000000000000000000000000000000000 Phase 65 (exam timer)

Migration 20270122 (apply to stdp-dev BEFORE merging; it drops and recreates `my_mock_tests()`, expect the Allow prompt). `src/features/exam/ExamTimer.tsx` is shared by the final exam and mock tests. Final exam durations for GC and GIFT CITY set to 100 minutes directly in stdp-dev (data, not a migration); new courses still default to no limit unless set in the course builder. Phase 64 (drafts count as unpaid) follows it.

## 2.000000000000000000000000000000000 Phase 64 (drafts count as fees not paid)

Migration 20270121 (apply to stdp-dev BEFORE merging; it drops and recreates `fees_not_paid()`, so expect the Allow prompt). Staff see drafts with an amount as unpaid; the person does not. Replaces the Phase 63 note that drafts are not counted.

## 2.000000000000000000000000000000000 Phase 63 ("Fees not paid")

Migration 20270120 (apply to stdp-dev BEFORE merging), DB test 48. `fees_not_paid()` RPC; `src/features/commercial/` (FeesNotPaidBadge, OwnFeesNotice, hook) used on four admin pages and My learning. Drafts are not counted as unpaid (they have not been issued to the person); change in the RPC if wanted. Proposed PD-13.10.

## 2.000000000000000000000000000000000 Phase 62 (logo, simpler cursor)

Logo in `src/assets/swetark-logo.png` used by `BrandMark`. Cursor reduced to one ring (`CursorEffects.tsx`, `.fx-ring` in globals.css). Favicon is now the logo (Phase 70, `public/favicon-48.png` and `favicon-192.png`); before that it was the old one; no official brand guide supplied.

## 2.000000000000000000000000000000000 Phase 61 (new look and cursor effects)

Styling only: tokens and effect classes in `src/styles/globals.css`; `src/features/effects/` (CursorEffects, EffectsToggle, effects-preference); button, card, sidebar, page header, brand mark and auth layout restyled. No migration. Not yet seen by the Project Authority on the live site; colours are a first proposal and easy to change in `:root`.

## 2.000000000000000000000000000000000 Phase 60 (streak and mistakes practice)

Migration 20270119 (apply to stdp-dev BEFORE merging), DB test 47. `my_activity_streak()` and `start_mock_test_from_mistakes()`; card on My learning and a checkbox on Mock tests. Proposed PD-10.5 and PD-11.3. Not yet tried by a person in the live app.

## 2.000000000000000000000000000000000 Phase 59 (pending profile notice)

Migration 20270118 (apply to stdp-dev BEFORE merging), DB test 46. Trigger on `membership_roles` notifies approvers when a participant registers with a pending profile.

## 2.00000000000000000000000000000000 Phase 58 (PDF reports)

`src/lib/pdf.ts` (jsPDF, lazy-loaded) and PDF buttons on three management pages. PD-15.6 PROPOSED. Not opened in a PDF viewer by a person yet.

## 2.00000000000000000000000000000001 Phases 53–57 (16 December 2026)

- **Phase 53** (PR #44): Courses page; profile approval before enrolment (`profiles.approval_status`, admin page Profile approvals; existing accounts approved by the migration; seed users approved in `supabase/seed.sql`); passing the FINAL exam issues the certificate automatically (`private.auto_issue_certificate` called from `private.finish_exam`). Migration 20270116. PD-13.9, PD-09.6 PROPOSED.
- **Phase 54** (PR #45): certificate designs. Table `certificate_designs`, private bucket `certificate-designs`, admin page Certificate designs, `CertificateView` draws on the chosen design. First design: `public/certificates/royal-prestige.webp` (supplied by the Project Authority). Migration 20270117. PD-09.7 PROPOSED.
- **Phase 55** (PR #46): My learning links carry `?course=<id>`; Study material, Mock tests, Exams, Certification filter by it.
- **Phase 56** (PR #47): `@supabase full flow` journey in `tests/e2e/supabase-journeys.spec.ts` (runs in the CI job "Real Supabase stack"; cannot run on the dev machine, no Docker).
- **Phase 57** (PR #48): module registry fixed; "Remaining gaps" table in `docs/development/MODULE_DEVELOPMENT_REGISTER.md`.
- Applied to stdp-dev: everything through 20270117. Not tried by a person in the live app: the Course builder, student sign-up and ID card, certificate print.

## 2.000000000000000000000000000 Phase 52 (file boxes, Word/PDF template)

UI only, no migration. Global `input[type=file]` style in `src/styles/globals.css`; `TEXT_TEMPLATE` in `src/features/exam/free-text.ts`; "Word / PDF template" button and layout help in `QuestionsCsv.tsx`.

## 2.00000000000000000000000000 Phase 51 (student ID card)

Student request now needs institution, course and an ID card file (private bucket `student-ids`, migration 20270115000100, test 43 extended). Apply the migration to stdp-dev before merging. Sign-up trigger removed. DECISION NEEDED from the owner: how long ID cards are kept (no deletion exists in the app). Not tried by the owner in the live app.

## 2.0000000000000000000000000 Phase 50 (free for students)

Free-for-students courses (PD-13.8, proposed): migration 20270114000100 + test 43, services/students.ts, StudentStatusPage, AdminStudentRequestsPage, `/register/student`, tick box in the Course builder. Must be applied to stdp-dev before merging (check list_migrations). Not tried by the owner in the live app. Zero-amount invoices, once issued, stay "issued" (the status becomes paid only for amounts above 0): decide with the owner whether to auto-close them. Administrators approve by hand (e.g. a student ID); the app does not verify documents.

## 2.000000000000000000000000 Phase 49 (sample row)

Importer skips the template sample row (`SAMPLE_QUESTION` in `src/features/exam/csv.ts`). UI/parse only.

## 2.00000000000000000000000 Phase 48 (test defaults)

Defaults only (UI): final exam 100 questions / pass 50, mock test 100 questions. Scores are scaled to 100 by the database. No migration.

## 2.0000000000000000000000 Phase 47 (optional chapters)

Courses may have chapters or not (Course builder: new and edit). Implemented in the UI only, no migration: a course without chapters = exactly one chapter named like the course (`isWholeCourse` in `question-text.ts`). Unit-tested; not yet tried by the owner in the live app.

## 2.000000000000000000000 Phase 46 (MCQ file types)

MCQ upload in the Course builder reads CSV, .xlsx, .docx, text-based PDF and .txt (`src/features/course-builder/read-questions-file.ts`, free-text parser `src/features/exam/free-text.ts`). Unit-tested with synthetic sample files; not yet tried by the owner in the live app with their own question papers. PDF/Word layout must be numbered questions, options A–D, "Answer: X"; other layouts will report what could not be read. Google sign-in confirmed working by the owner (existing Google client in Supabase; test user teamscspl2 only while the Google app is in Testing mode).

## 2.00000000000000000000 Phase 45 (GitHub Pages)

Hosting moved from Netlify (credits exhausted; the old Netlify site stays live but cannot be redeployed) to GitHub Pages via `.github/workflows/pages.yml`. Address: https://swetark-group.github.io/swetark-talent-development-programme/ . Needs the owner to set Settings → Pages → Source: GitHub Actions (cannot be done through the session's API access), and a GitHub plan that allows Pages on a private repository (otherwise the repository must be made public: owner decision). Supabase Site URL / Redirect URLs and the Google OAuth JavaScript origin must be updated to the new address. Verified locally in Chrome under the sub-path (login, register, verify, not-found, Google button); not yet verified on the live Pages address.

## 2.0000000000000000000 Phase 44 (course builder, Google sign-in)

Built on top of Phase 43 (PR #34 is superseded by this PR). Administration → Course builder (`/admin/course-builder`); Study material page for participants; Google buttons on sign-in and sign-up. Migration 0044 applied to stdp-dev. stdp-dev data now: one user (teamscspl2), one organisation (Swetark Talent Development, code SWETARK-GROUP, sign-ups join it), no programmes, courses, fees or invoices; 2 tax rates remain. Owner still has to switch on the Google provider in Supabase (Authentication, Providers) with a Google Cloud OAuth client, and add the redirect URL. Not browser-tested: the builder, PDF upload and read, Google sign-in. The "invoice enrolled people" change is parked in a git stash (branch feature/phase-43-invoice-enrolled-addressees).

## 2.000000000000000000 Phase 43 (chapters on the programme page)

UI only. Administration → Learning → programme: Chapters and modules card (add, list with question counts, remove). Chapters belong to a programme (exam_chapters.programme_id), not to a course row; questions are still uploaded under Assessments. Not browser-tested. The separate "invoice enrolled people" change (migration 20270112000100) is parked in a git stash on branch feature/phase-43-invoice-enrolled-addressees at the owner's request; it will need renumbering as Phase 44 if resumed.

## 2.00000000000000000 Phase 42 (sidebar labels)

UI only. The sidebar "Related modules" list no longer shows a clock and a P-number badge for built modules. Security advisor re-run: no new kinds of finding (148 authenticated SECURITY DEFINER warnings, expected for the RPC design; leaked-password protection still off, the owner must turn it on in Supabase Authentication settings).

## 2.0000000000000000 Phase 41 (Draft invoice button)

Owner screenshot showed an active enrolment with no invoice: it was approved before the Phase 39 trigger existed. Migration 0042 `20270111000100` adds `draft_invoice_for_enrolment(enrolment)` and a shared private drafter used by the trigger. The button is on Administration → Enrolments for finance staff. Only a draft is created. Not browser-tested.

## 2.000000000000000 Phase 40 (shared tax rates)

Migration 0041 `20270110000100` (PD-13.8): a tax rate with no organisation applies to every organisation; only a Super Administrator (permission `commercial.credit.approve`) can set or retire one. The Tax box on an invoice or quotation lists shared and the organisation's own rates. The migration contains `alter column ... drop not null`, which the Supabase connector may ask the owner to confirm. Not browser-tested.

## 2.00000000000000 Phase 39 (invoice discounts and automatic draft invoices)

Migration 0040 `20270109000100` (PD-13.6, PD-13.7): per-invoice discount (percent or amount, optional reason, before tax) and a draft invoice created when an enrolment is approved. The fee is the enrolment organisation's if set, otherwise the latest active fee for the programme in any organisation; the invoice belongs to the fee's organisation. Self-registered participants belong to "STDP Participant Community", so the fee can sit under Swetark Group and still be used. The manual New draft invoice form still lists only members of the chosen organisation, which is why a community participant is not offered there. Only a draft is created: finance staff add a discount or tax and issue it (someone other than the addressee). The migration must be applied to stdp-dev before the new build is deployed. Not browser-tested.

## 2.0000000000000 stdp-dev data reset (14 Dec 2026, owner request)

All users except `teamscspl2@gmail.com` (Super Administrator) were deleted from stdp-dev, with their memberships, profiles, invoices, enrolments, exam attempts/answers/results, notifications, queued e-mails, the AI request and the invitation. Kept: organisations, programme, course and 60 questions, fees and tax rate, roles, permissions, master data and the audit log (immutable; now 580 rows). Rows created by deleted users were re-attributed to teamscspl2 inside the same transaction, with the `set_record_metadata` triggers switched off for that step only and confirmed enabled afterwards. Invoice numbering restarted at INV-2026-000001. The seven `@stdp.test` demo accounts no longer exist in stdp-dev (they remain in the local seed). To test other roles, register accounts via Create account and assign roles in Administration. The reviewer must register again. One programme fee (INR 999, STDP Participant Community) looks like a test entry and is for the owner to remove.

## 2.000000000000 Phase 38 (void safeguards)

Owner test: a draft with GST set was voided (reason typed by the owner) instead of issued. Void reasons are kept per invoice, so they do not carry across drafts. Void now asks for confirmation and clears the reason on success. As of the last check no invoice has been issued with tax in stdp-dev; all are void.

## 2.00000000000 Phase 37 (issue-without-tax confirmation)

Owner test: INV-2026-000001 was issued without GST because the optional Tax box in Details was left empty; the database behaved correctly (tax is fixed at issue). Issue now asks for confirmation when a tax rate exists and none is chosen. Tax is still never defaulted (accounting decision stays with the owner). The test invoice should be voided and re-issued with tax.

## 2.0000000000 Phase 36 (finance and navigation polish)

First owner browser test (Finance workspace, 14 Dec 2026): Finance shows in the workspace switcher; fee, tax rate and draft invoice (GST 5% on INR 2500) worked; issuing an invoice addressed to yourself is refused by design (separation of duties). Polish only, no database change: hint beside disabled Save buttons, Issue disabled with a reason on own-addressed drafts, sidebar "Planned modules" renamed "Related modules". Still not browser-tested: every other workspace.

## 2.000000000 Phase 35 (M15, M05)

Migration 0039 `20270108000100`: KPI measures and programme scope (PD-15.5), manual session reminders (PD-05.6). The old `kpi_scorecard()` and `set_kpi_target()` remain in the database but the app now uses `kpi_progress()` and `set_kpi_target_scoped()`. Still not built: payment gateway, AI, SMS, Resend, subscriptions and revenue recognition, passport PDF download. Not browser-tested.

## 2.00000000 Phase 34 (M07)

Migration 0038 `20270107000100`: partner report (PD-07.4), counts only for the partner's own nominees. The Project Authority chose to leave subscriptions and revenue recognition for later and to build nothing else this round. Not browser-tested.

## 2.0000000 Phase 33 (M12, M15)

Migration 0037 `20270106000100`: interviews (PD-12.2) and manual management snapshots with a trend page (PD-15.4). Snapshots are not automatic and are private to the person who saved them. Not built: custom KPI formulas, server-generated passport PDF, partner reporting beyond nominations, job-board syndication. Not browser-tested.

## 2.000000 Phase 32 (M05, M11, M12)

Migration 0036 `20270105000100`: session waiting list (PD-05.5), trainer-assigned remedial plans (PD-11.2), saved opportunity searches (PD-12.1). Resend e-mail is on hold at the Project Authority's request. Not browser-tested.

## 2.00000 Phase 31 (M13)

Migration 0035 `20270104000100`: price list, tax rates, quotations, credit notes, refunds (PD-13.1 to PD-13.5). The Project Authority entered no prices; administrators type fees and tax rates under Finance > Fees and tax. Credit notes and refunds are approved by a Super Administrator only, never the requester. Not built: subscriptions, revenue recognition, payment gateway. Not browser-tested.

## 2.0000 Phase 29 (M11, M15)

Migration 0034 `20270103000100`: learning plan (PD-11.1) and KPI scorecards (PD-15.3). Study assistant menu item hidden. SMS left for later. Open dependabot PRs #2-#4 not reviewed.

## 2.000 Phase 28 (M03)

Migration 0033 `20270102000100`: employer verification (PD-03.8) and geography report (PD-03.9). Employer users need the `employer` role in an employer organisation. Not browser-tested.

## 2.00 Phase 27 (M08, PD-08.5)

Migration 0032 `20270101000100`: automatic final exam from the bank; repeat attempts avoid seen questions. Pass mark 50% confirmed by the Project Authority. `teamscspl2@gmail.com` holds Super Administrator in `stdp-dev` (granted 12 Dec 2026 on the Project Authority's request).

## 2.0 Phase 26 (M08, PD-08.4) — latest

Branch `feature/phase-26-exam-banks`, migration 0031 `20261231000100` (applied to `stdp-dev`), DB test 30 (747 assertions / 30 files). Chapter question banks, drawn final exams (`assessments.draw_count`), unlimited attempts until pass with best score current, mock tests, green/blue/plain navigator. **Unconfirmed assumptions:** pass mark 50 of 100, duration set by admin, even spread across chapters. Not browser-tested against `stdp-dev`. Still to build: M03 employer verification and geographical report.

## 2a. Phases 04–12 (13 Dec 2026) — read this first

Built on branch `feature/phases-04-12-modules` (from `main` at `51ad4a3`) at the Project Authority's instruction of 12 Dec 2026 to complete the modules without waiting for wording. **Every design is recorded as PD-nn in the decision register as PROPOSED — none is an approved numbered decision.** They need the Project Authority's review and, where the original handovers hold approved wording (§6H/§6I/§9/§14J etc.), reconciliation with it.

| Phase | Module(s)     | Migration             | DB test | What exists                                                                                |
| ----- | ------------- | --------------------- | ------- | ------------------------------------------------------------------------------------------ |
| 04    | M04           | 0013 `20261214000100` | 12      | frameworks, required levels, self-declared levels, gap analysis                            |
| 05    | M05           | 0014 `20261214000200` | 13      | programmes, courses, skill outcomes, enrolment + capacity, progress, suggestions           |
| 06    | M06, M07      | 0015 `20261215000100` | 14      | faculty applications/allocation, partnerships                                              |
| 07    | M08, M09      | 0016 `20261216000100` | 15      | assessments, certificates, `swetark_certified` provenance, current competency status (6.3) |
| 08    | M10           | 0017 `20261217000100` | 16      | milestones, progress counts                                                                |
| 09    | M12           | 0018 `20261218000100` | 17      | opportunities, consent, applications, consented talent matching                            |
| 10    | M13           | 0019 `20261219000100` | 18      | invoices, manual payments, reconciliation, receivables                                     |
| 11    | M14 (partial) | 0020 `20261220000100` | 19      | administrator-run in-app reminders                                                         |
| 12    | M15           | 0021 `20261221000100` | 20      | management overview (counts of recorded data)                                              |

**Tests (local PostgreSQL 16 + shim):** 546 database assertions in 20 files pass; unit tests, lint, typecheck, build and secret scan pass (`npm run verify`).

**Deliberately NOT built / blocked:** AI assistants (M14 — no approved AI provider, a paid service); adaptive learning (M11 — Section 9E approval not evidenced); e-mail/SMS/WhatsApp (no provider); payment gateway, refunds, credit notes, tax, revenue recognition; employer-level verification of passport claims; KPI master/scorecards/trends; certificate PDF/QR; geographical intelligence (6.9, no wording); Train-the-Trainer academy.

**Status of these phases (12 Dec 2026):** PR #7 merged to `main` (`d374735`), CI green. Migrations 0013–0021 applied to `stdp-dev` and history versions renamed to the repository versions; advisors re-run (only intended warnings). **Not done:** types regenerated from the cloud (committed types come from the local DB), DB tests on the live `stdp-dev`, browser walkthrough. See `docs/deployment/PRODUCTION_READINESS.md` for everything that stands between this and real use.

---

## 2. Current state (honest summary)

**Phase 03 (13 Dec 2026) — Participant passport, branch `feature/phase-03-participant-passport`:** migration 0012 applied to `stdp-dev` (history version `20261213000100`); decisions 6.1, 6.2 (without Swetark-certified), 6.4–6.8 built: passport entries with revisions, skills from approved master data, field-wise verification, availability with stale marker and history, employment preferences. Screens: `/participant/passport`, `/passport-review`. 311 database assertions pass locally (61 new). **Not exercised in a browser against `stdp-dev`.** Not built: employer verification, Swetark-certified skills, current competency status (6.3), geographical intelligence (6.9, no wording), generated passport document. See TD-029…TD-033.

**Phase 02 (12 Dec 2026) — developed and tested locally; milestone 1 pushed (PR #5); milestone 2 committed locally until pushed (check `git log` / §13):**

- _Milestone 1 — master data (10.85–10.88) and configuration (10.83–10.84):_ nine types, permanent identifiers, 10.87 lifecycle, stewards, aliases, duplicate detection, controlled merge, status history; typed settings changed only via `admin_set_setting()` with a reason. Screens: Administration → Master data, Configuration.
- _Milestone 2 — workflows and safeguards:_ in-app notifications (bell + `/notifications`); invitations (`/admin/invitations`: existing people are added directly, new e-mail addresses are attached once the address is confirmed); approval workflow (`/admin/approvals`: organisation administrators request a privileged role, a platform administrator decides; requester, approver and target must all differ); orphan-upload clean-up (`/admin/storage-cleanup`, permission `admin.storage.cleanup`, logged, orphans only, removal through the Storage API); master-data CSV import (≤500 rows); authenticator-app enrolment (`/account/security`) and second step (`/verify-mfa`).
- _Database:_ migrations 0007–0011 applied to `stdp-dev` (history versions renamed to the repository versions). Advisors: only the intended SECURITY DEFINER RPCs (each checks authority inside) and leaked-password protection (dashboard setting) remain.
- _Tests:_ 250 database assertions pass on PostgreSQL 16 + shim (files 01–10); 76 unit tests; 38 smoke e2e tests; lint, typecheck, build and secret scan pass. **The DB tests were NOT run on the live `stdp-dev`**; the `supabase-integration` CI job runs them on a real stack. **Not exercised in a browser against Supabase:** the new journeys, MFA enrolment/step-up (needs TOTP enabled in the dashboard), Storage-API removal of orphans, CSV import, notification polling.
- _Not done:_ **e-mail notifications** — Supabase's built-in mailer sends authentication e-mails only; a provider is a new paid service and needs the Project Authority's approval. Decision 10.89 has no approved wording. R-03 stays open (Project Authority's choice).

**Phase 01 summary (unchanged):**

- **Phase 01 foundation is developed and tested.** Lint, typecheck, unit/integration (57), database security (93 assertions — locally **and on live Supabase**) and e2e smoke (24) suites pass.
- **GitHub: connected.** Private repository `swetark-group/swetark-talent-development-programme`; branches `main`, `develop`, `feature/phase-01-foundation` pushed and verified on the remote. See §13 for the pull request.
- **Supabase: connected.** Project `stdp-dev` (Swetark Group organisation, Free plan, region ap-southeast-2, PostgreSQL 17.12). All six migrations applied; migration history aligned with repository versions; synthetic seed loaded; the full 93-assertion security suite **passed on the live database**. Details: `docs/deployment/ENVIRONMENTS.md`.
- **Vercel / hosting: deliberately not used** (Project Authority instruction, 11 Dec 2026). No public URL exists; the app runs on a developer computer against `stdp-dev`.
- **CI on GitHub: all 4 jobs green** on PR #1 (quality; PostgreSQL + shim DB tests; Playwright smoke; full Supabase stack in Docker with migrations, seed, 93 DB assertions, type check and 4 authenticated browser journeys — participant sign-in & admin denial, org-admin people view isolation, multi-role workspace switch, session refresh & sign-out).
- **Not yet verified:** sign-up/reset e-mail delivery, browser document upload through the Storage API, and any browser use against the cloud `stdp-dev` project (this workspace cannot reach `*.supabase.co`). Run them locally (§14).
- Approved decisions from the handovers are registered with IDs; none were changed.

## 3. Active files (where things live)

| Concern                        | Files                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| Routing / single-URL app       | `src/app/router.tsx`, `src/app/*.tsx`, `vercel.json`                                          |
| Auth & guards                  | `src/features/auth/{AuthProvider,guards,schemas}.tsx?`                                        |
| Access, workspaces, navigation | `src/features/access/{AccessProvider.tsx,access-utils.ts,workspaces.ts}`                      |
| Layout                         | `src/layouts/*`                                                                               |
| Pages                          | `src/pages/{auth,admin,participant,audit,account,workspace,modules,system}/*`                 |
| Data access                    | `src/services/{admin,documents,profile}.ts`                                                   |
| Module register                | `src/modules/registry.ts` ↔ `docs/development/MODULE_DEVELOPMENT_REGISTER.md`                 |
| Database                       | `supabase/migrations/20261211000100…0600_*.sql`, `supabase/seed.sql`, `supabase/config.jsonc` |
| DB tests                       | `supabase/tests/database/*.test.sql`, `supabase/tests/support/*`, `scripts/db-test.sh`        |
| Generated types                | `src/types/database.types.ts`                                                                 |
| CI                             | `.github/workflows/ci.yml`, `.github/dependabot.yml`                                          |

## 4. Changes made this session

Created the complete repository from scratch (no prior repository or code existed or was provided). See `CHANGELOG.md` [0.1.0] for the full list.

## 5. Decisions made

Business decisions: **none taken** — the handover decisions are recorded as approved, unchanged. Technical decisions TD-001 … TD-015 are listed in `docs/decisions/MASTER_DECISION_REGISTER.md` Part C. Items for Project Authority attention:

- **TD-001** TypeScript 7 + oxlint (Vite's current default) instead of ESLint — typescript-eslint does not support TS 7 yet.
- **TD-002** `supabase/config.jsonc` (Supabase CLI v3 format) instead of `config.toml`.
- **Paid plans:** production will very likely need paid Vercel and Supabase plans (verify vendor terms) — **requires approval** (Master Instruction §3).

## 6. Completed development (Phase 01 tasks 1–32)

| #     | Task                                                                                             | Result                                                                      |
| ----- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| 1     | Inspect project files & repository                                                               | Two handover documents + §21 reviewed; no repository existed/was accessible |
| 2     | Import & organise handovers                                                                      | `docs/handovers/` with confidentiality review                               |
| 3     | Repository structure                                                                             | Done (local)                                                                |
| 4     | Permanent documentation                                                                          | Done (all files listed in Master Instruction §12)                           |
| 5     | Application architecture                                                                         | `docs/architecture/MASTER_ARCHITECTURE.md`                                  |
| 6–9   | React/TS/Vite, Tailwind + shadcn/ui, routing, env templates                                      | Done                                                                        |
| 10    | Supabase client integration                                                                      | Done (PKCE); **live connection untested**                                   |
| 11–14 | Migration structure, core tables, migrations, RLS                                                | Done; tested on PostgreSQL 16                                               |
| 15–19 | Auth/session, login, registration, forgot/reset password, protected routes                       | Done; tested with mocked Supabase; **live e-mail flows untested**           |
| 20–25 | Layout, sidebar/header, admin & participant dashboards, role-based navigation, module navigation | Done; tested; visually reviewed                                             |
| 26    | Private storage & policies                                                                       | Done; policy logic tested on shim; **live Storage untested**                |
| 27    | Synthetic seed                                                                                   | Done                                                                        |
| 28    | Unit, integration, e2e testing                                                                   | Done                                                                        |
| 29    | GitHub Actions                                                                                   | Written; **not executed** (no GitHub)                                       |
| 30    | Documentation updated                                                                            | Done                                                                        |
| 31    | Commit & push                                                                                    | **Committed locally; push blocked**                                         |
| 32    | Phase 01 status & handover                                                                       | This file                                                                   |
| §21   | Single-URL architecture & Vercel deployment                                                      | Application side done; **deployment blocked**                               |

## 7. Pending development

- Connect platforms and deploy (see §12 Next steps).
- Phase 02 open items: e-mail notifications (provider needs approval), wording for decision 10.89, R-03 (left open), browser verification of the MFA, clean-up and import screens against `stdp-dev`.

## 8. What failed and why

| Item                                                  | Cause                                                                                                                                                                                                                                              | Resolution                                                                                                                                               |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| _(resolved)_ GitHub push                              | Account linked 11 Dec 2026                                                                                                                                                                                                                         | Pushed and verified                                                                                                                                      |
| _(resolved)_ Supabase project                         | Connector linked 11 Dec 2026                                                                                                                                                                                                                       | Migrations applied via the Supabase connector                                                                                                            |
| Connector recorded migrations under new timestamps    | `apply_migration` assigns its own versions                                                                                                                                                                                                         | History rows updated to repository versions (equivalent of `supabase migration repair`) so `supabase db push` stays consistent                           |
| Storage delete test failed on live Supabase           | Supabase's `storage.protect_delete` trigger rejects direct SQL deletes (stricter than expected)                                                                                                                                                    | Test now accepts "refused" or "no rows" — both mean participants cannot delete (`tests.denied_or_no_rows`)                                               |
| First CI run: 1 authenticated journey failed          | Test assumed a cross-organisation person would be hidden, but every registrant also joins the participant community; then matched 'Student' in the person's name                                                                                   | Journey corrected to assert organisation-scoped roles and selector; app behaviour was correct                                                            |
| Removing temporary test helpers (`drop schema tests`) | Supabase asked for confirmation of a destructive statement; first prompt timed out                                                                                                                                                                 | **Resolved 11 Dec 2026:** removed with the Project Authority's approval; verified absent; no test data left                                              |
| GitHub repository creation/push                       | No GitHub account linked to this workspace; `GH_TOKEN` in the environment is not valid for github.com                                                                                                                                              | Owner links GitHub (claude.ai → Settings → Connectors) and grants access to the Swetark organisation repo, or pushes the delivered repository themselves |
| Supabase project / live testing                       | `supabase.com` blocked by workspace network policy; Docker daemon not running                                                                                                                                                                      | Provide project access (or allow the domain) / run locally with Docker                                                                                   |
| Vercel deployment                                     | `api.vercel.com` blocked; no account access                                                                                                                                                                                                        | Provide Vercel access, or follow `docs/deployment/DEPLOYMENT.md`                                                                                         |
| `npx shadcn add …`                                    | `ui.shadcn.com` blocked                                                                                                                                                                                                                            | Components written by hand in shadcn style (`components.json` kept for future CLI use)                                                                   |
| `npx playwright install`                              | `cdn.playwright.dev` blocked                                                                                                                                                                                                                       | Tests run with installed Google Chrome (`PW_CHANNEL=chrome`); CI installs Chromium normally                                                              |
| First DB test run: 3 failures                         | (a) two tests silently inserted 0 rows because RLS hid target rows — tests fixed to use explicit IDs; (b) **real defect:** infinite RLS recursion between `documents` and `storage.objects` — fixed with `private.can_review_participant_object()` | Fixed; all pass                                                                                                                                          |
| E2E secrets test false positive                       | Bundle legitimately contains the text "service_role" (the guard that rejects such keys)                                                                                                                                                            | Test now looks for real key material only                                                                                                                |
| Registration UX                                       | Password-mismatch message hidden while other fields invalid (Zod refinement ordering)                                                                                                                                                              | Refinement now runs with `when`                                                                                                                          |

## 9. Known issues and limitations

- Supabase advisor (11 Dec 2026): _leaked-password protection disabled_ (dashboard setting — enable if available on the plan); two SECURITY DEFINER RPCs callable by signed-in users (`get_my_access_context`, `admin_set_account_status`) — **intended**, both scope to the caller and enforce permissions; 15 informational unindexed audit-column foreign keys (`created_by`/`updated_by`/…) — add covering indexes in Phase 02.
- Synthetic accounts on `stdp-dev` use a password stored in the repository — keep `stdp-dev` synthetic-only (`docs/deployment/ENVIRONMENTS.md`).
- Live Supabase behaviour (GoTrue e-mails, Storage API, PostgREST embedding used by admin screens, PostgreSQL 17) is **untested** until a Supabase stack is available. The `supabase-integration` CI job and `tests/e2e/supabase-journeys.spec.ts` cover this.
- A failed metadata insert after a successful upload leaves an orphan file (owners cannot delete) — clean-up job planned.
- Role catalogue and STDP ID format are provisional (R-01, R-02).
- `organisations.status` does not yet implement the 10.87 master-data lifecycle (R-03).
- Malware scanning, retention/erasure, CSP, backups of storage objects — pre-production items (`SECURITY.md`).
- Notification centre is a labelled shell; non-admin/participant workspaces are labelled shells.

## 10. Technical dependencies

Node ≥ 22.12 · React 19.3 · React Router 8.5 · Vite 8.4 · TypeScript 7.0 · Tailwind 4.3 · radix-ui 1.8 · TanStack Query 5 · React Hook Form 7 · Zod 4.6 · @supabase/supabase-js 2.120 · Supabase CLI 3.6 · Vitest 5.1 · Playwright 1.66 · oxlint · Prettier. `npm audit`: 0 vulnerabilities at install time.

## 11. Database changes

Nine migrations (0007–0009, added 12 Dec 2026, are summarised in `CHANGELOG.md` [0.2.0]; `20261212000100` master data + configuration, `…0200` foreign-key indexes, `…0300` policy tuning). The first six (`supabase/migrations/20261211000100` … `0600`): foundation; identity & access (organisations, profiles, roles, permissions, role_permissions, organisation_memberships, membership_roles, system_settings); access control & RLS; audit; reference data & registration; documents & storage. Seeded reference data: 30 permissions, 24 roles, organisations `SWETARK-GROUP` (root) and `STDP-PARTICIPANTS`, four system settings, three private buckets. Synthetic seed adds `DEMO-UNIVERSITY` and seven `@stdp.test` accounts (development only — local and `stdp-dev`). **Applied to Supabase `stdp-dev` on 11 Dec 2026** (history versions `20261211000100`–`0600`), seed loaded. Not applied to any production project (none exists).

## 12. Testing results (executed)

| Suite                                                                                        | Result                                                                                                       |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `npm run test:db` (local)                                                                    | 93/93 assertions passed (PostgreSQL 16.15 + shim; migrations from an empty database)                         |
| Security suite on **live Supabase `stdp-dev`** (PostgreSQL 17.12, real auth/storage schemas) | **93/93 passed** — 01: 11, 02: 10, 03: 26, 04: 17, 05: 18, 06: 11 (each file rolled back; no test data left) |
| `npm run test:db` after Phase 02 milestone 1                                                 | **181/181** assertions passed (PostgreSQL 16.15 + shim) — new: `07_master_data` 76, `08_configuration` 12    |
| `npm test`                                                                                   | 71/71 passed (was 57)                                                                                        |
| `npm run test:e2e` (smoke)                                                                   | 28/28 passed (desktop + mobile, installed Chrome)                                                            |
| lint / typecheck / build / format / secret scan                                              | Passed                                                                                                       |
| GitHub Actions CI on PR #1 (commit `02673b1`)                                                | **4/4 jobs passed**, incl. real Supabase stack: 93/93 DB assertions, types match, 4/4 authenticated journeys |
| E-mail delivery, browser Storage uploads, browser use of cloud `stdp-dev`                    | **Not executed** — run locally (§14)                                                                         |

## 13. GitHub reference

- Remote: `https://github.com/swetark-group/swetark-talent-development-programme` (private).
- `main` and `develop`: `ca45e48` _chore: initialise STDP repository_.
- `feature/phase-01-foundation`: Phase 01 `b42e28a`, handoff `b28d6f1`, Supabase connection commit (latest on the branch — see `git log`).
- Pull request **#1** `feature/phase-01-foundation → develop`: https://github.com/swetark-group/swetark-talent-development-programme/pull/1 — CI 4/4 green at `02673b1`.

## 14. Next steps (in order)

1. ~~Remove temporary test helpers~~ — done 11 Dec 2026.
2. **Supabase dashboard settings for `stdp-dev`** (Authentication): Site URL `http://localhost:5173`; Redirect URLs `http://localhost:5173/**`; Email → _Confirm email_ ON, _Secure password change_ ON; password minimum 10 with lowercase, uppercase and digits; MFA → TOTP enabled; _leaked password protection_ ON if available; Data API exposed schemas = `public` (+ `graphql_public`) only.
3. **Run locally against `stdp-dev`:** create `.env.local` (`VITE_SUPABASE_URL=https://takvhbvanafujrpzjxep.supabase.co`, `VITE_SUPABASE_ANON_KEY=<sb_publishable_… key>`, `VITE_APP_URL=http://localhost:5173`, `VITE_APP_ENV=development`), `npm ci`, `npm run dev`; sign in with the synthetic accounts; run `E2E_SUPABASE=1 VITE_SUPABASE_URL=… VITE_SUPABASE_ANON_KEY=… npm run test:e2e -- --project=desktop`.
4. Register your own account, verify the e-mail, then make yourself super administrator once in the SQL editor: `select private.bootstrap_super_admin('<your e-mail>');` — note: the synthetic `superadmin@stdp.test` already holds that role on `stdp-dev`, so the function will refuse until that account's role is revoked; alternatively grant yourself roles while signed in as the synthetic super administrator.
5. Review and merge the PR into `develop` once CI is green; protect `main`/`develop` (Settings → Branches) and enable secret scanning + push protection.
6. Supply exact wording for the approved decision ranges and resolve R-01 … R-08.
7. Phase 02 build is complete apart from the open items in §7. Next: confirm CI is green on PR #5, verify the new screens in a browser against `stdp-dev` (enable TOTP first), then decide on e-mail notifications. Hosting/Vercel remains deferred.

**Next-session instruction:** "Read CLAUDE.md and HANDOFF.md. Confirm CI is green for PR #5, then work through the open Phase 02 items in §7. Do not deploy."

## Phases 04–12 (branch `feature/phases-04-12-modules`, merged in PR #7)

- Built under proposed designs PD-04…PD-15 (not approved numbered decisions). Migrations 0013–0021 are applied to `stdp-dev`; regenerate types from the cloud when convenient.
- Next: Phase 06 (M06 faculty, M07 partnerships) through Phase 12 per the plan.

## Phase 13 — Online MCQ exam (12 Dec 2026, branch `feature/phase-13-online-exam`)

- Migration 0022 (PD-08.2, proposed): MCQ questions per assessment, timed single attempt, saved answers, database scoring into the normal assessment result, review after submit, assessor void for retake. 592 database assertions pass locally; CI to confirm.
- Screens: `/participant/exams` (list), `/participant/exams/:attemptId` (exam, result, review); question import (CSV) inside `/admin/assessments`.
- **Not exercised in a browser against Supabase** (this workspace cannot reach `*.supabase.co`). Needs a walkthrough: import → publish → enrol → approve → take exam → result.
- Content: the course and MCQs come from the Project Authority as a file; none are invented. CSV columns: `question, option_1…option_6, correct, marks, explanation`.
- Sharing a link: see `docs/deployment/SHARING.md` (free Vercel plan cannot deploy a private org repo; paid or other host needed).

## Course 01 loaded into stdp-dev (post PR #9 / #8 merge)

- PRs #8 and #9 merged to `main`. Migration 0022 applied to `stdp-dev`.
- Loaded into `stdp-dev` through `import_exam_questions`: programme `GPFP` (Global Professional Foundation Programme, published), Course 01, and assessment "Course 01: Final MCQ Exam (60 questions)" (published, 60 questions, 60 correct options). Source: the two PDFs supplied by the Project Authority; CSV kept in `docs/content/course01_mcq.csv`.
- **Assumptions, not source facts:** max score 100, pass mark 50, time limit 60 minutes. The MCQ PDF states no official pass threshold. The Project Authority should confirm or change them in Admin → Assessments.
- A participant sees the exam only when enrolled and approved on the programme.
- Hosting: Project Authority chose a free host (not Vercel Pro). Host not yet connected; see `docs/deployment/SHARING.md`.
- Still not exercised in a browser against `stdp-dev`; advisors not re-run after 0022.

## Phase 14 — Exam attempts admin (branch `feature/phase-14-exam-attempts-admin`)

- New `src/features/exam/ExamAttempts.tsx` in `/admin/assessments`: attempts list and "Void for retake" (needs `assessment.record`; the database refuses voiding your own attempt). Uses existing `listAttempts` / `void_exam_attempt`; no migration.
- `stdp-dev` advisors re-run after 0022: 69 SECURITY DEFINER RPC warnings (all intended, authority checked inside each function; 8 are the exam RPCs), leaked-password protection off (dashboard setting), `reminder_log` INFO (deliberate). Nothing new or unexpected.
- Deployment: Netlify project `swetark-stdp` exists (free team); a pre-built zip was delivered for drag-and-drop because the workspace cannot reach Netlify and build variables could not be set (403). Future code changes need a fresh build and redeploy. Demo reviewer account `amitraval27101997@gmail.com` is enrolled in GPFP.
- Still not exercised in a browser against `stdp-dev` by Claude.

## Phase 16 — Study assistant (branch `feature/phase-16-ai-assistant`)

- Project Authority decisions (12 Dec 2026): hold payments; e-mail through **Resend**; SMS provider **undecided**; AI assistance through **Claude and ChatGPT**; no personal data sent to providers.
- Built: migration 0023 (applied to `stdp-dev`, history `20261223000100`), Edge Function `ai-assistant` (deployed to `stdp-dev`, verify_jwt on), `/participant/assistant`. See `docs/deployment/AI_ASSISTANT.md`.
- **Off until the project owner adds `ANTHROPIC_API_KEY` (and `OPENAI_API_KEY` + `OPENAI_MODEL`) as Supabase secrets.** Never tested against a live provider.
- Next: e-mail notifications through Resend (needs a Resend account, a verified sending domain and an API key from the owner).

## Phase 15 — Printable certificate (branch `feature/phase-15-certificate-print`)

- `CertificateView` (+ `links.ts`: `verifyUrlFor`, `isCertificateValid`), `CertificatePage`, route `participant/certification/:certificateId`, print CSS in `globals.css`. `CertificationPage` links each certificate and auto-verifies `?verify=<number>`. Dependency added: `qrcode` + `@types/qrcode`.
- Deliberately NOT built: public (signed-out) verification. `verify_certificate` requires sign-in by design; exposing it to anonymous users is a privacy decision for the Project Authority (what may be shown to an employer or the public).
- No server-side PDF; the browser prints to PDF. Unit tests added; the printed layout was not visually checked in a browser.

## Phase 17 — M05 sessions and pathways (branch `feature/phase-17-sessions-pathways`)

- Migration 0024 applied to `stdp-dev` (history `20261224000100`). `/admin/schedule` (needs `learning.manage`), participant Learning page cards. Not yet: seat booking, attendance, calendar export. Advisory pathways are a design choice awaiting your approval (PD-05.3).
- Project Authority instruction (12 Dec 2026): complete modules M01–M05; ask only for decisions. Remaining plan: M03 printable passport, M01 e-mail outbox (Resend, inert until key), then review of M02/M04 gaps.

## Phase 18 — M03 printable passport (same branch/PR #14)

- `PassportPrintPage`, `print-utils.ts` (grouping, tested), link from `/participant/passport`. Not built: employer verification (needs a decision on how employers verify claims), geographical intelligence (6.9, no wording), server-made PDF.

## Phase 19 — M01 e-mail outbox (same branch/PR #14)

- Migration 0025 applied to `stdp-dev` (history `20261225000100`); Edge Function `send-emails` deployed. Needs owner secrets `RESEND_API_KEY`, `RESEND_FROM`, `APP_URL` (see `docs/deployment/EMAIL.md`). SMS still undecided.
- Because `private.notify` now queues e-mail rows, every future notification is queued; rows older than 48 hours are skipped at send time.

## Phase 20 — M05 session booking and attendance (same branch/PR #14)

- Migration 0026 applied to `stdp-dev` (history `20261226000100`). Performance advisor: only "unused index" INFO (nothing has used them yet).
- Not built (M05): waiting list, calendar export, session reminders. M02 and M04 have no unblocked work left; their gaps are approval of the proposed wording (PD-04) and decisions on employer verification and geographical intelligence.

## Phases 21–25 — Modules 6–10 extras

- Branch `feature/phase-21-modules-6-10`. Migrations 0027–0030 applied to `stdp-dev` (history versions set). All designs are PROPOSED (PD-09.5, PD-08.3, PD-06.2, PD-07.3, PD-10.4); the Project Authority chose "use my proposals" / the options in chat, but has not approved wording.
- Public verify page: `/verify/:code`; the sequential certificate number never verifies publicly.
- Not built: negative marking, attempt limits, short-answer questions (not chosen); forecasting, streaks, learner-validated progress; a separate Faculty Academy portal.
- Not verified: nothing in phases 21–25 has been run in a browser against `stdp-dev`.

## START name and Sanskrit line (0.50.0)

- Product name on screen is now **START** (no "Swetark" in the name); full form "Talent Advancement, Recruitment & Transformation". Constants in `src/lib/brand.ts` (`BRAND_NAME`, `BRAND_FULL_NAME`, `BRAND_TAGLINE`, `BRAND_SANSKRIT`).
- Sanskrit line bottom right of `AuthLayout`, text in Amita (`@fontsource/amita/devanagari-700.css`, imported in `src/main.tsx`), gradient fill from `--gradient-brand`.
- Unchanged: issued identifiers (`STDP-…`), DB/code names, edge functions `ai-assistant` / `send-emails` (repo text updated earlier, not redeployed).

- 0.50.1: `BrandMark` (`large`) renders logo + START + one-line full form (container-query font size) inside the logo height, then the tagline; `FullForm` highlights the S-T-A-R-T initials. `BRAND_FULL_NAME` is again 'Swetark Talent Advancement, Recruitment & Transformation'. Sanskrit line is solid orange (`oklch(0.6 0.19 45)`), line-height 1.9.

## Course fee and UPI price linked (0.51.0)

- `programme_fees` (INR) and `upi_trial_prices` now move together through `private.sync_upi_price_from_fee` / `private.sync_fee_from_upi_price`, called from `set_programme_fee`, `retire_programme_fee` and `set_upi_trial_price`. The fee typed is treated as the GST-inclusive price a student pays by UPI.
- Free-for-students: `UpiGate` takes `freeForStudents` and checks `myStudentStatus`; the server rule is in `upi_trial_create_order`.
- UPI "may fail as per UPI risk policy" (Paytm Protect) is a UPI-app rule for payments to a personal account through a payment link. The page now leads with the QR / UPI ID. The lasting fix is a merchant (business) UPI ID or QR, which needs a business registration; not done.
- Needs applying to stdp-dev after the Project Authority approves: migration 20270142000100.
- 2026-12-20/21: on the Project Authority's instruction the stdp-dev data was cleared (5 people, COURSE 1 and its questions, invoices, UPI orders, GST rates) with a one-off script, not a migration; audit trail kept, UPI invoice counter kept. Storage files may remain.

- 0.51.1: trigger `enrolments_close_leftover_upi_orders` (function `private.close_leftover_upi_orders`) expires an `awaiting_payment` UPI order when the same person enrols in the same course (e.g. a free-for-students enrolment made after an order was started).

## Fee without tax, tax and total (0.52.0)

- The fee is entered without tax; the tax is one of the saved rates (Finance → Fees and tax, add a GST rate first; the rate list is empty after the clean-up); the total (fee plus tax) is the UPI price. Same three fields in Finance, the UPI Prices tab and the course forms (`src/features/course-builder/FeeFields.tsx`; arithmetic in `src/upi-payment/money.ts` mirrors the database).
- Migration `20270144000100_fee_excl_tax_total.sql`. Rounding note: a fee saved from the older "UPI price in paise" path stores the exact total, so a fee of 211.86 shown with 18% (249.99 on recomputing) keeps total 250.00 until it is saved again from the form.
- Status: built and tested locally; applied to stdp-dev only after the Project Authority's yes (see the latest PR).

## Documents and Skill Passport linked (0.53.0)

- `src/features/documents/` (categories + shared `DocumentsPanel`) is used by `/participant/documents` and by My Skill Passport. Six categories with their own examples; `other` (older uploads) shows under Other certifications. No schema change.
- Skills: `src/features/passport/skills.ts` groups the approved skill catalogue by field (a record with children is a field; only skills can be claimed). Starter catalogue: `supabase/ops/starter_skill_catalogue.sql` (17 fields, 144 skills), to be run once on each Supabase project after the Project Authority's yes; until it is run the skill list is empty (as before).
- Not built: students proposing a skill that is not in the list; document type master data (10.85 `document_type`) is not used for the categories.

## Home page (24 Dec 2026, 0.71.0)

- `/` is now a full public landing page (`src/pages/home/HomePage.tsx`, wording in `src/content/home.ts`), outside `AuthLayout`, wrapped by `RedirectIfAuthenticated`.
- About Us and Our Vision carry the Project Authority's own text (24 Dec 2026) plus two short added sentences (GIFT City presence; students) he approved on review. The CEO message opens with his own paragraph; the other paragraphs are written by Claude and shown to him for approval. CEO photo supplied (`src/assets/ceo.webp`, cut out); name "CA Swetang Pandya", designation "Executive Chairman & Group CEO" (the supplied image showed two lines; the longer one used, change in `src/content/home.ts` if wrong). Social links pending URLs.
- Next planned: animated polish of sign-in and signed-in dashboards (scope chosen by the Project Authority: Home, sign-in, then dashboards).

## Interface polish (24 Dec 2026, 0.72.0)

- Sign-in card, staggered entrances (`.stagger` utility in `globals.css`), hover lift, shimmer skeletons, growing title underline. Pure CSS/class changes; no logic changes.
- Next candidates: remaining workspace pages (tables, forms) and the sidebar; only on the Project Authority's instruction.

- Social links (0.72.3): LinkedIn, Instagram, YouTube in `src/content/home.ts` (`contact.social`). WhatsApp and X still waiting for links.

- 0.73.0: My competency gaps restored for participants with programme suggestions. Needs at least one active competency framework (none on stdp-dev on 24 Dec 2026) and programmes mapped to skills.

- 0.74.0: certificate and passport PDF download (`src/lib/dom-pdf.ts`, html-to-image + jsPDF), checked with synthetic data only. Sidebar "Related modules" removed. Open: the default certificate picture says "Chairman & Group CEO"; the Home page says "Executive Chairman & Group CEO".

- 25 Dec 2026 (stdp-dev data, approved by the Project Authority): 5 active competency frameworks (JR-ACCOUNTS-EXEC, JR-FINANCIAL-ANALYST, JR-COMPLIANCE-OFFICER, JR-BUSINESS-ANALYST, JR-DATA-ANALYST; 24 requirements, weight 1) and 8 GPFP programme skills at level 1 (level chosen by Claude, not in the approved draft; skills based on chapter titles). GIFT CITY has none. PRs #141 and #142 merged.
