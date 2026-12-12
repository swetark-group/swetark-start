# Test Strategy and Results

## Phase 02 update (12 Dec 2026)

Database suite now has 8 files / 181 assertions: `07_master_data` (lifecycle, separate approver, hierarchy, aliases, duplicates, merge, identifier mapping, steward rules, privacy of rejected proposals, database-level guards) and `08_configuration` (typed validation, mandatory reason, audit reason, revoked direct update, foreign-key index coverage). Unit tests: 71. Two authenticated browser journeys were added to `tests/e2e/supabase-journeys.spec.ts` and are executed by the `supabase-integration` CI job only.

## Layers

| Layer                                                  | Tool                               | Location                              | Command                           | Needs                                                               |
| ------------------------------------------------------ | ---------------------------------- | ------------------------------------- | --------------------------------- | ------------------------------------------------------------------- |
| Database security & integrity                          | SQL assertions (`tests.*` helpers) | `supabase/tests/database/*.test.sql`  | `npm run test:db`                 | PostgreSQL 15+ binaries **or** `DATABASE_URL`                       |
| Unit                                                   | Vitest                             | `src/**/*.test.ts`                    | `npm test`                        | —                                                                   |
| Integration (router + guards + forms, mocked Supabase) | Vitest + Testing Library           | `src/app/routing.test.tsx`            | `npm test`                        | —                                                                   |
| End-to-end smoke (production build, no backend)        | Playwright (desktop + Pixel 7)     | `tests/e2e/smoke.spec.ts`             | `npm run test:e2e`                | Chromium (`npx playwright install chromium`) or `PW_CHANNEL=chrome` |
| End-to-end authenticated journeys                      | Playwright `@supabase`             | `tests/e2e/supabase-journeys.spec.ts` | `E2E_SUPABASE=1 npm run test:e2e` | Local Supabase (`supabase start && supabase db reset`)              |

Database tests run every statement **as the impersonated user** (role `authenticated` + JWT claims, exactly like PostgREST), inside transactions that are rolled back.

## What the database tests prove

- RLS is enabled on every public table; `anon` has no table privileges; no `DELETE` privilege for API users; privileged profile columns are not updatable; every SECURITY DEFINER function pins `search_path`.
- Registration creates a linked profile with a permanent STDP ID and **only** the participant role — roles injected into sign-up metadata are ignored; a misconfigured privileged default role is refused.
- Participants cannot grant themselves any role, change account status, join the root organisation, edit catalogues or settings, or edit others' profiles.
- Organisation admins can grant non-privileged roles to _others_ in _their_ organisation only; cannot self-grant, grant privileged/platform roles, create organisations, or act in another organisation.
- Revocations are recorded and immutable; assignments cannot be deleted.
- Organisation data isolation across profiles, memberships, audit events and documents; anonymous access is refused; suspension removes all access immediately.
- Storage: owner-folder-only uploads, no cross-user reads, reviewer access derived from document metadata within the organisation, no deletes, malformed organisation paths cannot widen access.
- Verification provenance: owners cannot verify their own documents; verifier identity/time are set server-side.
- Audit events record the acting user, cannot be forged, edited or deleted (even by privileged DB sessions).
- MFA switch: with the setting on, `aal1` sessions lose privileged permissions and `aal2` sessions keep them.

## Results — 11 December 2026 (this session)

| Suite                                                   | Result                                                                                                                                                                               | Environment                                                                                                         |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Database (`npm run test:db`)                            | **93 / 93 assertions passed** (6 files)                                                                                                                                              | Throwaway PostgreSQL 16.15 cluster + Supabase compatibility shim                                                    |
| Unit + integration (`npm test`)                         | **57 / 57 tests passed** (7 files)                                                                                                                                                   | Node 22, jsdom                                                                                                      |
| E2E smoke (`npm run test:e2e`)                          | **24 / 24 passed** (12 specs × desktop + mobile)                                                                                                                                     | Production build via `vite preview`, Google Chrome                                                                  |
| Database security suite on **live Supabase `stdp-dev`** | **93 / 93 passed** (6 files)                                                                                                                                                         | Supabase PostgreSQL 17.12, real `auth` and `storage` schemas, run via the Supabase connector; each file rolled back |
| E2E authenticated journeys                              | **4/4 passed in CI** against a local Supabase stack (Docker); not yet run against cloud `stdp-dev`                                                                                   | GitHub Actions                                                                                                      |
| CI workflow on PR #1                                    | **4/4 jobs passed** (commit `02673b1`) — quality, PostgreSQL+shim DB tests, Playwright smoke, full Supabase stack (93/93 DB assertions, types match, **4/4 authenticated journeys**) | GitHub Actions, `ubuntu-latest`                                                                                     |
| Lint / typecheck / build / secret scan                  | Passed                                                                                                                                                                               | —                                                                                                                   |

Verified on real Supabase: migrations on PostgreSQL 17, auth trigger behaviour, RLS/column privileges, storage policies (via SQL). Supabase additionally blocks direct SQL deletes from storage (`storage.protect_delete`); the test accepts either refusal or zero rows. Still untested from a browser: GoTrue e-mail flows, Storage API uploads (bucket MIME/size limits, signed URLs) and the PostgREST queries used by the admin screens. The `supabase-integration` CI job covers these once GitHub is connected.
