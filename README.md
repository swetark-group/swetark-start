# SWETARK START — Swetark Talent Advancement, Recruitment & Transformation

_From Potential to Global Professional Excellence._ Renamed on 19 Dec 2026 from "Swetark Talent Development Programme (STDP)". Internal names (database `stdp-dev`, `stdp_id` columns, `STDP-…` identifiers and certificate numbers) are unchanged.

A unified, enterprise talent-development platform for **Swetark Group**: professional identity and Digital Skill Passport, verification, competency intelligence, learning, assessment, certification, employment opportunities, faculty and institutional partnerships, commercial operations and management intelligence — delivered as **one web application at one URL** (proposed `https://stdp.swetark.com`).

> **Status:** Phase 01 (foundation) developed and tested; Supabase development backend `stdp-dev` live. Not deployed (hosting deferred). See [`HANDOFF.md`](HANDOFF.md) and [`docs/deployment/ENVIRONMENTS.md`](docs/deployment/ENVIRONMENTS.md).

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · shadcn/ui · React Router · TanStack Query · React Hook Form + Zod · Supabase (PostgreSQL + RLS, Auth, Storage, Edge Functions) · Vitest · Playwright · Vercel.

## Getting started

**Quickest path (shared dev backend):** copy `.env.example` to `.env.local`, set `VITE_SUPABASE_URL=https://takvhbvanafujrpzjxep.supabase.co` and `VITE_SUPABASE_ANON_KEY` to the `stdp-dev` publishable key (Supabase → Project Settings → API Keys), then `npm ci && npm run dev`.

**Fully local stack (Docker):**

**Requirements:** Node.js ≥ 22.12, npm; Docker (for the local Supabase stack); optionally PostgreSQL 15+ client/server binaries for `npm run test:db` without Docker.

```bash
npm ci
cp .env.example .env.local          # fill in values (see below)
npm run db:start                    # local Supabase in Docker; prints API URL and anon key
npm run db:reset                    # apply migrations + synthetic seed
npm run dev                         # http://localhost:5173
```

Local sign-in accounts (synthetic): `participant@stdp.test`, `orgadmin@stdp.test`, `superadmin@stdp.test`, `faculty@stdp.test` (multi-role), `verifier@stdp.test` — password `Stdp-Local-Dev-2026!`. Local e-mails (verification, password reset) appear in the Supabase mail viewer at http://127.0.0.1:54324.

### Environment variables

| Variable                 | Purpose                                                             |
| ------------------------ | ------------------------------------------------------------------- |
| `VITE_SUPABASE_URL`      | Supabase project URL (local: `http://127.0.0.1:54321`)              |
| `VITE_SUPABASE_ANON_KEY` | **Anon / publishable** key only — never the service-role/secret key |
| `VITE_APP_URL`           | Public base URL used in auth e-mail links                           |
| `VITE_APP_ENV`           | `development` \| `preview` \| `production` (no on-screen label)     |

Without Supabase configuration the app shows a _Configuration required_ screen instead of failing.

## Scripts

| Command                             | Does                                                                                    |
| ----------------------------------- | --------------------------------------------------------------------------------------- |
| `npm run dev` / `build` / `preview` | Develop, build, serve the build                                                         |
| `npm run verify`                    | Lint + typecheck + unit tests + build + secret scan                                     |
| `npm test`                          | Vitest unit and integration tests                                                       |
| `npm run test:db`                   | Applies every migration to a clean throwaway PostgreSQL and runs the RLS/security suite |
| `npm run test:e2e`                  | Playwright smoke tests (desktop + mobile). `PW_CHANNEL=chrome` uses installed Chrome    |
| `npm run db:types`                  | Regenerate `src/types/database.types.ts` from the local Supabase schema                 |
| `npm run secrets:check`             | Scan files for keys, tokens and credentials                                             |

## Repository structure

```
src/            application (app, layouts, pages, features, components, services, modules, lib, types)
supabase/       config.jsonc, migrations/, seed.sql (synthetic), tests/ (SQL security tests + helpers), functions/
tests/e2e/      Playwright specs
scripts/        db-test.sh, check-secrets.sh
docs/           handovers, requirements, decisions, architecture, database, security, development, testing, deployment
.github/        CI workflow, Dependabot, PR template
```

Deviation from the Master Instruction layout, justified: Supabase CLI v3 writes `supabase/config.jsonc` (not `config.toml`); `src/test/` holds shared test setup.

## Documentation

- [`HANDOFF.md`](HANDOFF.md) — current state, blockers, next steps
- [`CLAUDE.md`](CLAUDE.md) — permanent development rules
- [`docs/decisions/MASTER_DECISION_REGISTER.md`](docs/decisions/MASTER_DECISION_REGISTER.md) — approved decisions and IDs
- [`docs/requirements/MASTER_REQUIREMENTS.md`](docs/requirements/MASTER_REQUIREMENTS.md)
- [`docs/architecture/MASTER_ARCHITECTURE.md`](docs/architecture/MASTER_ARCHITECTURE.md)
- [`docs/database/DATABASE_ARCHITECTURE.md`](docs/database/DATABASE_ARCHITECTURE.md)
- [`docs/security/ROLES_AND_PERMISSIONS.md`](docs/security/ROLES_AND_PERMISSIONS.md) · [`STORAGE_ARCHITECTURE.md`](docs/security/STORAGE_ARCHITECTURE.md) · [`SECURITY.md`](SECURITY.md)
- [`docs/development/MODULE_DEVELOPMENT_REGISTER.md`](docs/development/MODULE_DEVELOPMENT_REGISTER.md)
- [`docs/testing/TEST_STRATEGY.md`](docs/testing/TEST_STRATEGY.md)
- [`docs/deployment/DEPLOYMENT.md`](docs/deployment/DEPLOYMENT.md)

© Swetark Group. Private and confidential.
