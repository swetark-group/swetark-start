# Module Development Register

**Updated:** 16 December 2026 — all migrations through 20270117 are applied to `stdp-dev` and the site is on GitHub Pages. Everything below is built under proposed designs (not approved numbered decisions). No module is complete; see "Remaining gaps" at the end.
**Rule:** a module or feature is never marked complete because a screen or navigation item exists. "Tested" below means automated tests were actually executed in this session; "Deployed" is used only after a verified live URL.
Keep in sync with `src/modules/registry.ts`.

## Module status

| Module | Name | Planned phase | Status |
| --- | --- | --- | --- |
| M01 | Application Administration | 01–02 | Development in Progress |
| M02 | Talent Registration and Participant Management | 01, 03 | Development in Progress |
| M03 | Digital Skill Passport | 03 | Development in Progress |
| M04 | Skill and Competency Intelligence | 04 | Development in Progress (proposed design) |
| M05 | Professional Learning Management | 05 | Development in Progress (proposed design) |
| M06 | Faculty Management | 06 | Development in Progress (proposed design) |
| M07 | Institutional and Knowledge Partnerships | 06 | Development in Progress (proposed design) |
| M08 | Assessment and Examination | 07 | Development in Progress (proposed design) |
| M09 | Certification Management | 07 | Development in Progress (proposed design) |
| M10 | Learning Progress and Milestone Management | 08 | Development in Progress (proposed design) |
| M11 | Adaptive Learning and Remedial Development | 08 | Awaiting Approval (9E not evidenced) |
| M12 | Employer and Employment Management | 09 | Development in Progress (proposed design) |
| M13 | Commercial and Revenue Management | 10 | Development in Progress (proposed design) |
| M14 | Artificial Intelligence and Automation | 11 | Blocked — AI provider not approved; administrator-run in-app reminders exist, and a daily job can send them automatically (starts switched off) |
| M15 | Management Intelligence | 12 | Development in Progress (proposed design) |
| M16 | Governance, Security and Compliance | 01–02 | Development in Progress |

## Phase 01 feature status

| Feature | Module | Status | Evidence |
| --- | --- | --- | --- |
| React/TS/Vite app, Tailwind v4, shadcn/ui components, routing | — | Tested (build, unit, e2e) | `npm run build`, Vitest, Playwright |
| Environment templates and validation (refuses secret keys) | M16 | Tested | `src/lib/env.test.ts` |
| Supabase client integration (PKCE) | — | Developed; backend live (`stdp-dev`); browser integration to be verified locally | Mocked in tests |
| Migration structure + 6 migrations | M01/M16 | Tested on PostgreSQL 16 + shim **and applied + tested on Supabase `stdp-dev`** | 93 assertions on each |
| Organisation / profile / membership / role / permission model | M01 | Tested (database) | `03`, `04` DB tests |
| RLS + column privileges + enforcement triggers | M16 | Tested (database) | `01`–`06` DB tests |
| Append-only audit trail | M16 | Tested (database) | `06_audit_and_context.test.sql` |
| Central system settings (registration, MFA switch, separate approver) | M16 | Tested (database); configuration screen developed, **not yet exercised in a browser against `stdp-dev`** | `02`, `03`, `08` DB tests |
| Master-data framework: lifecycle, stewards, aliases, duplicates, merge (10.85–10.88) | M16 | Tested (database, 76 assertions); screen developed, browser journey written but **only run by CI** | `07` DB tests, `tests/e2e/supabase-journeys.spec.ts` |
| Notifications, invitations, role-approval workflow (TD-025…027) | M01 | Tested (database, 55 assertions); screens developed, **not exercised in a browser against `stdp-dev`** | `09` DB tests |
| Orphan-upload clean-up (TD-028) | M16 | Tested (database, 14 assertions); Storage-API removal **untested** | `10` DB tests |
| Master-data CSV import | M16 | Parser unit-tested; dialog **not exercised in a browser** | `csv.test.ts` |
| Authenticator-app (TOTP) enrolment and step-up screens | M01/M16 | Developed; **untested** (needs TOTP enabled in the Supabase dashboard) | — |
| E-mail notifications | M01 | **Blocked** — needs an approved provider | — |
| Participant passport: entries, revisions, skills, field-wise verification (6.1, 6.2, 6.7, 6.8) | M03 | Tested (database, 61 assertions with availability and preferences); screens developed, **not exercised in a browser against `stdp-dev`** | `11` DB tests, `labels.test.ts` |
| Availability with stale marker; employment preferences (6.4–6.6) | M02 | Tested (database); screens **not exercised in a browser** | `11` DB tests |
| Employer verification; Swetark-certified skills; competency status (6.3); geographical intelligence (6.9) | M03 | **Blocked** — depends on Employer / Certification modules or missing wording | — |
| Foreign-key covering indexes | M16 | Tested (database) | `08` DB test |
| Self-registration → profile + participant role | M02 | Tested (database trigger; UI with mocked client) | `02_registration`, `routing.test.tsx` |
| Login, registration, forgot/reset password, e-mail verification notice, logout | M01 | Tested with mocked Supabase; **live e-mail flows untested** | `routing.test.tsx`, e2e smoke |
| Protected routes, account-status gate | M01 | Tested | `routing.test.tsx`, e2e smoke |
| Authenticated layout (collapsible sidebar, header, breadcrumbs, notification centre shell, user menu) | M01 | Tested (render/e2e); visually reviewed | screenshots in session |
| Role-based navigation and workspace switching (one identity, many workspaces) | M01 | Tested | `access-utils.test.ts`, `routing.test.tsx` |
| Administrator dashboard (live counts, recent audit, build status) | M01/M15 | Developed; data queries untested against live DB | — |
| People & roles (list, grant/revoke role, suspend/reactivate) | M01 | Developed; DB rules tested; UI flow untested against live DB | `03` DB tests |
| Organisations list | M01 | Developed | — |
| Audit trail viewer | M16 | Developed | — |
| Participant dashboard | M02 | Tested (render, mocked) | `routing.test.tsx` |
| Profile page (name, phone) | M02 | Developed; DB rules tested | `03` DB tests |
| Private document upload/list/download/withdraw | M02 | Developed; storage/RLS rules tested on shim; **live Storage untested** | `05_storage_and_documents` |
| Module register and per-module status pages | — | Tested | `registry.test.ts` |
| Synthetic seed data | — | Tested (applied in every DB test run) | `supabase/seed.sql` |
| GitHub Actions CI (quality, database, e2e, Supabase integration) | — | Pushed; runs on the pull request | `.github/workflows/ci.yml` |
| Vercel configuration (SPA rewrites, headers) | — | Developed; **Deferred** — no deployment by Project Authority decision | `vercel.json`, e2e smoke |
| Notification management | M01 | Development Pending (Phase 02) | Shell only, labelled |
| Adding existing people to organisations / invitations | M01 | Development Pending (Phase 02) | Labelled in UI |
| Administrator MFA enrolment UI | M01 | Development Pending | DB gate exists (off) |
| Malware scanning / quarantine | M16 | Development Pending (pre-production) | — |

## Remaining gaps (16 December 2026)

Nothing here is hidden behind a screen; each item needs a decision or an outside service before it can be built honestly.

| Module | Gap | Why it is not built |
| --- | --- | --- |
| M01 / M16 | E-mail notifications | Provider not approved (Resend on hold) |
| M13 | Payment gateway | Razorpay online payment of issued invoices built in Phase 78 (PD-13.15) but needs the Project Authority to create the account and add the keys; not yet tested against Razorpay. Provider not final. Subscriptions (by hand) and a revenue recognition report were built in Phase 73 (PD-13.11, PD-13.12); automatic draft invoices for subscriptions, as a background job that starts switched off, in Phase 77 (PD-13.14) |
| M14 | AI assistant live with a provider; SMS and WhatsApp; background jobs | Keys not added; providers not chosen. A background job framework (switch, Run now, log) with two jobs was built in Phase 74 under proposed design PD-16.1; scheduled exports saved inside the app followed in Phase 75 (PD-16.2) and automatic in-app session reminders in Phase 76 (PD-05.8); automatic recurring invoices and reminders as jobs are not approved |
| M11 | Machine-learned recommendations, adaptive difficulty | Not chosen; the approved wording for 9E is not evidenced |
| M10 | Forecasting | Forecasts would be estimates; not chosen |
| M12 | Job-board syndication | Not chosen |
| M15 | Scheduled exports; free-form KPI formulas | Needs a background runner; not chosen |
| M16 | Decision 10.89; authenticator-app screens not exercised in a browser | Wording unavailable; needs the Supabase MFA setting |
| All | Real-use testing in the browser against `stdp-dev` (Course builder, student sign-up, ID card, certificate print) | Only automated tests were run; the learning flow journey passes in CI (Phase 56) |
