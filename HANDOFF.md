# STDP Development Handover

**Updated:** 11 December 2026 — Phase 01 + GitHub and Supabase connection
**Repository:** `swetark-group/swetark-talent-development-programme` (private) · **Branch:** `feature/phase-01-foundation` · **Supabase:** `stdp-dev`
**Next session starts here.** Read `CLAUDE.md` first.

---

## 1. Project goal

Build the Swetark Talent Development Programme as **one** secure, enterprise web application at **one** permanent URL (proposed `https://stdp.swetark.com`), with one Supabase backend, one authentication system and one GitHub repository, progressively delivering 16 modules over 12 phases while preserving every approved business decision.

## 2. Current state (honest summary)

- **Phase 01 foundation is developed and tested.** Lint, typecheck, unit/integration (57), database security (93 assertions — locally **and on live Supabase**) and e2e smoke (24) suites pass.
- **GitHub: connected.** Private repository `swetark-group/swetark-talent-development-programme`; branches `main`, `develop`, `feature/phase-01-foundation` pushed and verified on the remote. See §13 for the pull request.
- **Supabase: connected.** Project `stdp-dev` (Swetark Group organisation, Free plan, region ap-southeast-2, PostgreSQL 17.12). All six migrations applied; migration history aligned with repository versions; synthetic seed loaded; the full 93-assertion security suite **passed on the live database**. Details: `docs/deployment/ENVIRONMENTS.md`.
- **Vercel / hosting: deliberately not used** (Project Authority instruction, 11 Dec 2026). No public URL exists; the app runs on a developer computer against `stdp-dev`.
- **CI on GitHub: all 4 jobs green** on PR #1 (quality; PostgreSQL + shim DB tests; Playwright smoke; full Supabase stack in Docker with migrations, seed, 93 DB assertions, type check and 4 authenticated browser journeys — participant sign-in & admin denial, org-admin people view isolation, multi-role workspace switch, session refresh & sign-out).
- **Not yet verified:** sign-up/reset e-mail delivery, browser document upload through the Storage API, and any browser use against the cloud `stdp-dev` project (this workspace cannot reach `*.supabase.co`). Run them locally (§14).
- Approved decisions from the handovers are registered with IDs; none were changed.

## 3. Active files (where things live)

| Concern | Files |
| --- | --- |
| Routing / single-URL app | `src/app/router.tsx`, `src/app/*.tsx`, `vercel.json` |
| Auth & guards | `src/features/auth/{AuthProvider,guards,schemas}.tsx?` |
| Access, workspaces, navigation | `src/features/access/{AccessProvider.tsx,access-utils.ts,workspaces.ts}` |
| Layout | `src/layouts/*` |
| Pages | `src/pages/{auth,admin,participant,audit,account,workspace,modules,system}/*` |
| Data access | `src/services/{admin,documents,profile}.ts` |
| Module register | `src/modules/registry.ts` ↔ `docs/development/MODULE_DEVELOPMENT_REGISTER.md` |
| Database | `supabase/migrations/20261211000100…0600_*.sql`, `supabase/seed.sql`, `supabase/config.jsonc` |
| DB tests | `supabase/tests/database/*.test.sql`, `supabase/tests/support/*`, `scripts/db-test.sh` |
| Generated types | `src/types/database.types.ts` |
| CI | `.github/workflows/ci.yml`, `.github/dependabot.yml` |

## 4. Changes made this session

Created the complete repository from scratch (no prior repository or code existed or was provided). See `CHANGELOG.md` [0.1.0] for the full list.

## 5. Decisions made

Business decisions: **none taken** — the handover decisions are recorded as approved, unchanged. Technical decisions TD-001 … TD-015 are listed in `docs/decisions/MASTER_DECISION_REGISTER.md` Part C. Items for Project Authority attention:

- **TD-001** TypeScript 7 + oxlint (Vite's current default) instead of ESLint — typescript-eslint does not support TS 7 yet.
- **TD-002** `supabase/config.jsonc` (Supabase CLI v3 format) instead of `config.toml`.
- **Paid plans:** production will very likely need paid Vercel and Supabase plans (verify vendor terms) — **requires approval** (Master Instruction §3).

## 6. Completed development (Phase 01 tasks 1–32)

| # | Task | Result |
| --- | --- | --- |
| 1 | Inspect project files & repository | Two handover documents + §21 reviewed; no repository existed/was accessible |
| 2 | Import & organise handovers | `docs/handovers/` with confidentiality review |
| 3 | Repository structure | Done (local) |
| 4 | Permanent documentation | Done (all files listed in Master Instruction §12) |
| 5 | Application architecture | `docs/architecture/MASTER_ARCHITECTURE.md` |
| 6–9 | React/TS/Vite, Tailwind + shadcn/ui, routing, env templates | Done |
| 10 | Supabase client integration | Done (PKCE); **live connection untested** |
| 11–14 | Migration structure, core tables, migrations, RLS | Done; tested on PostgreSQL 16 |
| 15–19 | Auth/session, login, registration, forgot/reset password, protected routes | Done; tested with mocked Supabase; **live e-mail flows untested** |
| 20–25 | Layout, sidebar/header, admin & participant dashboards, role-based navigation, module navigation | Done; tested; visually reviewed |
| 26 | Private storage & policies | Done; policy logic tested on shim; **live Storage untested** |
| 27 | Synthetic seed | Done |
| 28 | Unit, integration, e2e testing | Done |
| 29 | GitHub Actions | Written; **not executed** (no GitHub) |
| 30 | Documentation updated | Done |
| 31 | Commit & push | **Committed locally; push blocked** |
| 32 | Phase 01 status & handover | This file |
| §21 | Single-URL architecture & Vercel deployment | Application side done; **deployment blocked** |

## 7. Pending development

- Connect platforms and deploy (see §12 Next steps).
- Phase 02 — Administration, master data (10.85–10.89), configuration UI (10.83–10.84), approval workflows, notifications, adding people to organisations/invitations, administrator MFA enrolment, orphan-upload clean-up job.

## 8. What failed and why

| Item | Cause | Resolution |
| --- | --- | --- |
| *(resolved)* GitHub push | Account linked 11 Dec 2026 | Pushed and verified |
| *(resolved)* Supabase project | Connector linked 11 Dec 2026 | Migrations applied via the Supabase connector |
| Connector recorded migrations under new timestamps | `apply_migration` assigns its own versions | History rows updated to repository versions (equivalent of `supabase migration repair`) so `supabase db push` stays consistent |
| Storage delete test failed on live Supabase | Supabase's `storage.protect_delete` trigger rejects direct SQL deletes (stricter than expected) | Test now accepts "refused" or "no rows" — both mean participants cannot delete (`tests.denied_or_no_rows`) |
| First CI run: 1 authenticated journey failed | Test assumed a cross-organisation person would be hidden, but every registrant also joins the participant community; then matched 'Student' in the person's name | Journey corrected to assert organisation-scoped roles and selector; app behaviour was correct |
| Removing temporary test helpers (`drop schema tests`) | Supabase asked for confirmation of a destructive statement; no answer within the time limit | **Pending:** re-run with approval. Harmless meanwhile (schema not exposed via API) |
| GitHub repository creation/push | No GitHub account linked to this workspace; `GH_TOKEN` in the environment is not valid for github.com | Owner links GitHub (claude.ai → Settings → Connectors) and grants access to the Swetark organisation repo, or pushes the delivered repository themselves |
| Supabase project / live testing | `supabase.com` blocked by workspace network policy; Docker daemon not running | Provide project access (or allow the domain) / run locally with Docker |
| Vercel deployment | `api.vercel.com` blocked; no account access | Provide Vercel access, or follow `docs/deployment/DEPLOYMENT.md` |
| `npx shadcn add …` | `ui.shadcn.com` blocked | Components written by hand in shadcn style (`components.json` kept for future CLI use) |
| `npx playwright install` | `cdn.playwright.dev` blocked | Tests run with installed Google Chrome (`PW_CHANNEL=chrome`); CI installs Chromium normally |
| First DB test run: 3 failures | (a) two tests silently inserted 0 rows because RLS hid target rows — tests fixed to use explicit IDs; (b) **real defect:** infinite RLS recursion between `documents` and `storage.objects` — fixed with `private.can_review_participant_object()` | Fixed; all pass |
| E2E secrets test false positive | Bundle legitimately contains the text "service_role" (the guard that rejects such keys) | Test now looks for real key material only |
| Registration UX | Password-mismatch message hidden while other fields invalid (Zod refinement ordering) | Refinement now runs with `when` |

## 9. Known issues and limitations

- Temporary `tests` schema still present on `stdp-dev` until the drop is approved (see §8).
- Supabase advisor (11 Dec 2026): *leaked-password protection disabled* (dashboard setting — enable if available on the plan); two SECURITY DEFINER RPCs callable by signed-in users (`get_my_access_context`, `admin_set_account_status`) — **intended**, both scope to the caller and enforce permissions; 15 informational unindexed audit-column foreign keys (`created_by`/`updated_by`/…) — add covering indexes in Phase 02.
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

Six migrations (`supabase/migrations/20261211000100` … `0600`): foundation; identity & access (organisations, profiles, roles, permissions, role_permissions, organisation_memberships, membership_roles, system_settings); access control & RLS; audit; reference data & registration; documents & storage. Seeded reference data: 30 permissions, 24 roles, organisations `SWETARK-GROUP` (root) and `STDP-PARTICIPANTS`, four system settings, three private buckets. Synthetic seed adds `DEMO-UNIVERSITY` and seven `@stdp.test` accounts (development only — local and `stdp-dev`). **Applied to Supabase `stdp-dev` on 11 Dec 2026** (history versions `20261211000100`–`0600`), seed loaded. Not applied to any production project (none exists).

## 12. Testing results (executed)

| Suite | Result |
| --- | --- |
| `npm run test:db` (local) | 93/93 assertions passed (PostgreSQL 16.15 + shim; migrations from an empty database) |
| Security suite on **live Supabase `stdp-dev`** (PostgreSQL 17.12, real auth/storage schemas) | **93/93 passed** — 01: 11, 02: 10, 03: 26, 04: 17, 05: 18, 06: 11 (each file rolled back; no test data left) |
| `npm test` | 57/57 passed |
| `npm run test:e2e` (smoke) | 24/24 passed (desktop + mobile) |
| lint / typecheck / build / format / secret scan | Passed |
| GitHub Actions CI on PR #1 (commit `02673b1`) | **4/4 jobs passed**, incl. real Supabase stack: 93/93 DB assertions, types match, 4/4 authenticated journeys |
| E-mail delivery, browser Storage uploads, browser use of cloud `stdp-dev` | **Not executed** — run locally (§14) |

## 13. GitHub reference

- Remote: `https://github.com/swetark-group/swetark-talent-development-programme` (private).
- `main` and `develop`: `ca45e48` *chore: initialise STDP repository*.
- `feature/phase-01-foundation`: Phase 01 `b42e28a`, handoff `b28d6f1`, Supabase connection commit (latest on the branch — see `git log`).
- Pull request **#1** `feature/phase-01-foundation → develop`: https://github.com/swetark-group/swetark-talent-development-programme/pull/1 — CI 4/4 green at `02673b1`.

## 14. Next steps (in order)

1. **Approve removal of the temporary test helpers** on `stdp-dev` (`drop schema tests cascade`).
2. **Supabase dashboard settings for `stdp-dev`** (Authentication): Site URL `http://localhost:5173`; Redirect URLs `http://localhost:5173/**`; Email → *Confirm email* ON, *Secure password change* ON; password minimum 10 with lowercase, uppercase and digits; MFA → TOTP enabled; *leaked password protection* ON if available; Data API exposed schemas = `public` (+ `graphql_public`) only.
3. **Run locally against `stdp-dev`:** create `.env.local` (`VITE_SUPABASE_URL=https://takvhbvanafujrpzjxep.supabase.co`, `VITE_SUPABASE_ANON_KEY=<sb_publishable_… key>`, `VITE_APP_URL=http://localhost:5173`, `VITE_APP_ENV=development`), `npm ci`, `npm run dev`; sign in with the synthetic accounts; run `E2E_SUPABASE=1 VITE_SUPABASE_URL=… VITE_SUPABASE_ANON_KEY=… npm run test:e2e -- --project=desktop`.
4. Register your own account, verify the e-mail, then make yourself super administrator once in the SQL editor: `select private.bootstrap_super_admin('<your e-mail>');` — note: the synthetic `superadmin@stdp.test` already holds that role on `stdp-dev`, so the function will refuse until that account's role is revoked; alternatively grant yourself roles while signed in as the synthetic super administrator.
5. Review and merge the PR into `develop` once CI is green; protect `main`/`develop` (Settings → Branches) and enable secret scanning + push protection.
6. Supply exact wording for the approved decision ranges and resolve R-01 … R-08.
7. Start Phase 02 (Administration, Master Data and System Configuration — decisions 10.83–10.89). Hosting/Vercel remains deferred until the Project Authority decides to deploy.

**Next-session instruction:** "Read CLAUDE.md and HANDOFF.md. Confirm `stdp-dev` dashboard settings and the local run (§14 steps 1–4), then begin Phase 02 against decisions 10.83–10.89. Do not deploy."
