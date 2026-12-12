# STDP Development Handover

**Updated:** 13 December 2026 — Phases 04–12 built on `feature/phases-04-12-modules` (proposed designs)
**Repository:** `swetark-group/swetark-talent-development-programme` (private) · **Working branch:** `feature/phase-02-master-data-config` (Phase 01 is on `main` and `develop`) · **Supabase:** `stdp-dev`
**Next session starts here.** Read `CLAUDE.md` first.

---

## 1. Project goal

Build the Swetark Talent Development Programme as **one** secure, enterprise web application at **one** permanent URL (proposed `https://stdp.swetark.com`), with one Supabase backend, one authentication system and one GitHub repository, progressively delivering 16 modules over 12 phases while preserving every approved business decision.

## 2.0 Phase 26 (M08, PD-08.4) — latest

Branch `feature/phase-26-exam-banks`, migration 0031 `20261231000100`, DB test 30 (747 assertions / 30 files). Chapter question banks, drawn final exams (`assessments.draw_count`), unlimited attempts until pass with best score current, mock tests, green/blue/plain navigator. **Unconfirmed assumptions:** pass mark 50 of 100, duration set by admin, even spread across chapters. Not browser-tested against `stdp-dev`. Still to build: M03 employer verification and geographical report.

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
