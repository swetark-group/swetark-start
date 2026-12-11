# STDP Development Handover

**Updated:** 11 December 2026 — end of Phase 01 development session
**Branch:** `feature/phase-01-foundation` (local repository) · **Phase 01 commit:** `b42e28a`
**Next session starts here.** Read `CLAUDE.md` first.

---

## 1. Project goal

Build the Swetark Talent Development Programme as **one** secure, enterprise web application at **one** permanent URL (proposed `https://stdp.swetark.com`), with one Supabase backend, one authentication system and one GitHub repository, progressively delivering 16 modules over 12 phases while preserving every approved business decision.

## 2. Current state (honest summary)

- **Phase 01 foundation is developed and tested locally.** Application builds; lint, typecheck, unit/integration (57), database security (93 assertions) and e2e smoke (24) suites pass.
- **Nothing is deployed.** No live URL exists.
- **Blocked by platform access** (not by code):
  - **GitHub:** no GitHub account is linked to this workspace → no repository created, nothing pushed. Local Git repository with branches is ready.
  - **Supabase:** `supabase.com` is unreachable from the development workspace and Docker has no daemon → no project created, no live auth/storage testing. Migrations were verified on PostgreSQL 16 with a Supabase compatibility shim.
  - **Vercel:** `api.vercel.com` unreachable, no account access → no deployment.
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
| GitHub repository creation/push | No GitHub account linked to this workspace; `GH_TOKEN` in the environment is not valid for github.com | Owner links GitHub (claude.ai → Settings → Connectors) and grants access to the Swetark organisation repo, or pushes the delivered repository themselves |
| Supabase project / live testing | `supabase.com` blocked by workspace network policy; Docker daemon not running | Provide project access (or allow the domain) / run locally with Docker |
| Vercel deployment | `api.vercel.com` blocked; no account access | Provide Vercel access, or follow `docs/deployment/DEPLOYMENT.md` |
| `npx shadcn add …` | `ui.shadcn.com` blocked | Components written by hand in shadcn style (`components.json` kept for future CLI use) |
| `npx playwright install` | `cdn.playwright.dev` blocked | Tests run with installed Google Chrome (`PW_CHANNEL=chrome`); CI installs Chromium normally |
| First DB test run: 3 failures | (a) two tests silently inserted 0 rows because RLS hid target rows — tests fixed to use explicit IDs; (b) **real defect:** infinite RLS recursion between `documents` and `storage.objects` — fixed with `private.can_review_participant_object()` | Fixed; all pass |
| E2E secrets test false positive | Bundle legitimately contains the text "service_role" (the guard that rejects such keys) | Test now looks for real key material only |
| Registration UX | Password-mismatch message hidden while other fields invalid (Zod refinement ordering) | Refinement now runs with `when` |

## 9. Known issues and limitations

- Live Supabase behaviour (GoTrue e-mails, Storage API, PostgREST embedding used by admin screens, PostgreSQL 17) is **untested** until a Supabase stack is available. The `supabase-integration` CI job and `tests/e2e/supabase-journeys.spec.ts` cover this.
- A failed metadata insert after a successful upload leaves an orphan file (owners cannot delete) — clean-up job planned.
- Role catalogue and STDP ID format are provisional (R-01, R-02).
- `organisations.status` does not yet implement the 10.87 master-data lifecycle (R-03).
- Malware scanning, retention/erasure, CSP, backups of storage objects — pre-production items (`SECURITY.md`).
- Notification centre is a labelled shell; non-admin/participant workspaces are labelled shells.

## 10. Technical dependencies

Node ≥ 22.12 · React 19.3 · React Router 8.5 · Vite 8.4 · TypeScript 7.0 · Tailwind 4.3 · radix-ui 1.8 · TanStack Query 5 · React Hook Form 7 · Zod 4.6 · @supabase/supabase-js 2.120 · Supabase CLI 3.6 · Vitest 5.1 · Playwright 1.66 · oxlint · Prettier. `npm audit`: 0 vulnerabilities at install time.

## 11. Database changes

Six migrations (`supabase/migrations/20261211000100` … `0600`): foundation; identity & access (organisations, profiles, roles, permissions, role_permissions, organisation_memberships, membership_roles, system_settings); access control & RLS; audit; reference data & registration; documents & storage. Seeded reference data: 30 permissions, 24 roles, organisations `SWETARK-GROUP` (root) and `STDP-PARTICIPANTS`, four system settings, three private buckets. Synthetic seed adds `DEMO-UNIVERSITY` and seven `@stdp.test` accounts (local only). Not applied to any Supabase project.

## 12. Testing results (executed this session)

| Suite | Result |
| --- | --- |
| `npm run test:db` | 93/93 assertions passed (6 files; PostgreSQL 16.15 + shim; migrations applied from an empty database) |
| `npm test` | 57/57 passed (7 files) |
| `npm run test:e2e` | 24/24 passed (desktop + mobile, Chrome, production build) |
| `npm run lint` / `typecheck` / `build` / `format:check` / `secrets:check` | Passed |
| Authenticated e2e against Supabase, CI on GitHub | **Not executed** (access) |

## 13. GitHub commit reference

- Local repository only. Branches: `main` (initial empty commit), `develop`, `feature/phase-01-foundation` (all Phase 01 work).
- Phase 01 commit: `b42e28a661a1167bf9c993aac94a0082b6165e54` — *feat(phase-01): application, database, auth and governance foundation*; followed by a docs commit recording this reference.
- Base: `ca45e48` *chore: initialise STDP repository* (`main`, `develop`).
- **Remote: none. Nothing has been pushed. No PR exists.**

## 14. Next steps (in order)

1. **Grant access:** link GitHub (private repo under the Swetark Group organisation), Supabase organisation (projects `stdp-dev`, `stdp-prod`), Vercel team; confirm the domain `stdp.swetark.com`; approve plans.
2. Push `main`, `develop`, `feature/phase-01-foundation`; open PR → `develop`; confirm CI (including `supabase-integration`) is green; protect branches.
3. `supabase link` + `supabase db push` to `stdp-dev`; configure auth URLs, SMTP, password policy, MFA (DEPLOYMENT.md §2).
4. Import into Vercel, set environment variables per environment, deploy preview → verify with the §4 checklist.
5. Repeat for production, bootstrap the first super administrator, attach the domain, run the full verification checklist, then report the verified URL.
6. Supply exact wording for the approved decision ranges and resolve R-01 … R-08.
7. Start Phase 02.

**Next-session instruction:** "Read CLAUDE.md and HANDOFF.md. If platform access is now available, execute HANDOFF §14 steps 2–5 and report the verified URL; otherwise begin Phase 02 (Administration, Master Data and System Configuration) against decisions 10.83–10.89."
