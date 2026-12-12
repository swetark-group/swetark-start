# STDP Master Architecture

## 1. Shape of the system

STDP is **one** web application at **one** permanent URL (proposed `https://stdp.swetark.com`, to be confirmed), backed by **one** Supabase project per environment, with **one** authentication system and **one** GitHub repository (Master Instruction §21).

```
                ┌──────────────────────────── Browser (any device) ───────────────────────────┐
                │  React 19 SPA  ·  React Router 8  ·  TanStack Query  ·  Tailwind + shadcn/ui │
                │  /login /register …   /admin/*   /participant/*   /audit   /workspace/:key   │
                └───────────────┬───────────────────────────────────────────────┬─────────────┘
                                │ HTTPS (anon/publishable key + user JWT)       │ static assets
                ┌───────────────▼──────────────────────┐            ┌───────────▼───────────┐
                │ Supabase (per environment)           │            │ Vercel                │
                │  Auth (GoTrue)   – identities, MFA   │            │  CDN + SPA rewrites   │
                │  PostgREST       – public schema API │            │  security headers     │
                │  PostgreSQL      – RLS, triggers     │            │  preview per PR       │
                │  Storage         – private buckets   │            └───────────────────────┘
                │  Edge Functions  – privileged jobs   │ (none yet)
                └──────────────────────────────────────┘
```

There is no custom application server. All authorisation is enforced **inside PostgreSQL** (RLS, column privileges, SECURITY DEFINER functions, triggers). Privileged operations that cannot be expressed safely as RLS (e.g. bulk clean-up, integrations, AI calls) will be Supabase Edge Functions using the service role — never the browser.

## 2. Frontend structure (`src/`)

| Folder               | Responsibility                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `app/`               | App root, providers, router, route error boundary, workspace routing                                                |
| `layouts/`           | Auth layout; authenticated shell (sidebar, header, breadcrumbs, workspace switcher, notification centre, user menu) |
| `features/auth/`     | Session provider, route guards, Zod form schemas                                                                    |
| `features/access/`   | Access context provider, workspace definitions, pure permission helpers (mirrors of DB rules for UX)                |
| `pages/`             | Route-level screens (auth, admin, participant, audit, account, workspace, modules, system)                          |
| `components/ui/`     | shadcn/ui-style primitives (Radix-based)                                                                            |
| `components/common/` | Shared app components (page header, states, status badges, form field, brand)                                       |
| `services/`          | Typed data access to Supabase (admin, documents, profile)                                                           |
| `modules/`           | Module register (M01–M16) with honest status                                                                        |
| `lib/`               | Env validation, Supabase client, query client, utilities                                                            |
| `types/`             | Generated database types, access-context types                                                                      |

Authenticated pages are code-split per route; vendor code is split into long-lived `react`, `supabase` and `vendor` chunks.

## 3. Identity, access and workspaces

1. Supabase Auth issues a session (PKCE flow).
2. The app calls `rpc('get_my_access_context')` → profile, memberships, roles and effective permissions per organisation.
3. The **active selection** (organisation membership + workspace) is resolved from the person's stored choice or their highest-ranked role, and persisted per user in `localStorage`.
4. Route guards: `RequireAuth` → `RequireActiveAccount` → `RequireWorkspace` / `RequirePermission`. These are UX; the database independently refuses anything unauthorised.
5. The **workspace switcher** lists every (organisation, workspace) pair the person holds — one identity, many workspaces.

## 4. Module integration model

Every functional module (M01–M16) is added **inside this application**:

- data: new migrations in `supabase/migrations/`, new RLS tests in `supabase/tests/database/`;
- permissions: new rows in the permission catalogue mapped to roles;
- UI: new routes under the owning workspace (or `/workspace/<key>`), navigation items in `features/access/workspaces.ts`, status in `modules/registry.ts`.

No module gets a separate site, subdomain or login.

## 5. Module relationships (planned)

```
M16 Governance (config, master data, audit) ─┬─> every module
M01 Administration (orgs, people, roles) ────┤
M02 Participants ──> M03 Skill Passport <── M04 Skills & Competency masters
          │                 ▲    ▲
          ▼                 │    └── M09 Certification <── M08 Assessment
M05 Learning ──> M10 Progress & Milestones ──> M11 Adaptive (pending approval)
   ▲   ▲
   │   └── M06 Faculty <──> M07 Institutional partnerships
   │
M12 Employers & opportunities <── M03 (availability, preferences, verified skills)
M13 Commercial & revenue ──> entitlements for M05/M08/M09; finance reconciliation
M14 AI assistants ── read-only over permissioned data; human approval for consequential actions
M15 Management intelligence ── reads governed KPIs from all modules
```

## 6. Environments

| Environment | Frontend                                        | Backend                            | Data           |
| ----------- | ----------------------------------------------- | ---------------------------------- | -------------- |
| Local       | `npm run dev` (localhost:5173)                  | `supabase start` (Docker)          | Synthetic seed |
| Development | Vercel (`develop` branch)                       | Supabase project `stdp-dev`        | Synthetic only |
| Preview     | Vercel preview per pull request                 | `stdp-dev` (or Supabase branching) | Synthetic only |
| Production  | Vercel production (`main`) → `stdp.swetark.com` | Supabase project `stdp-prod`       | Real, governed |

See `docs/deployment/DEPLOYMENT.md`.
