# CLAUDE.md — Permanent instructions for every STDP development session

SWETARK START — Swetark Talent Advancement, Recruitment & Transformation (formerly Swetark Talent Development Programme, STDP; renamed 19 Dec 2026 by the Project Authority; internal codename STDP is kept in the database and code) — Swetark Group. Project Authority: Swetang Pandya, Chairman and Group CEO.
One unified web application, one permanent URL (proposed `https://stdp.swetark.com`), one Supabase backend per environment, one auth system, one repository.

## Start of every session

1. Read `HANDOFF.md` (current state, blockers, next steps).
2. Read `docs/decisions/MASTER_DECISION_REGISTER.md` before touching business functionality.
3. Check `docs/development/MODULE_DEVELOPMENT_REGISTER.md` and `src/modules/registry.ts` for honest status.

## Non-negotiable rules

- **Never reopen, remove, simplify or modify an approved decision** without explicit authorisation. Preserve original decision IDs (e.g. 9.901–9.1260); the M01–M16 module numbering is software structure only.
- **Never invent approvals**, test results, deployments or integrations. Report blocked/untested items separately.
- **Never mark a module complete** because a screen or menu item exists.
- **No fake data presented as real** (no sample statistics on dashboards) and **no fake AI responses** presented as working integrations.
- **Synthetic data only** in development. Never commit real participant data, documents, `.env` files, keys, tokens or database exports.
- **Never expose** the Supabase `service_role` / secret key to the browser or any `VITE_` variable.
- Ask the Project Authority before: significant architectural changes, new paid services, sensitive access, destructive operations (dropping data, force-push, deleting branches).
- Do not ask for confirmation on routine development work.

## Stack (Master Instruction §3)

React 19 · TypeScript 7 · Vite 8 · Tailwind CSS 4 · shadcn/ui (Radix) · React Router 8 · TanStack Query 5 · React Hook Form + Zod 4 · Supabase (Postgres, Auth, Storage, Edge Functions, RLS) · Vitest · Playwright · Lucide · oxlint · Prettier. Hosting: Vercel.

## Commands

```bash
npm run dev            # http://localhost:5173 (needs .env.local — copy .env.example)
npm run verify         # lint + typecheck + unit tests + build + secret scan  ← run before every commit
npm run test:db        # migrations from clean DB + RLS/security tests (throwaway Postgres or DATABASE_URL)
npm run test:e2e       # Playwright smoke (PW_CHANNEL=chrome to use installed Chrome)
npm run db:start       # local Supabase (Docker)  ·  npm run db:reset  ·  npm run db:types
```

## Database conventions

- Every change is a new file in `supabase/migrations/` (`npx supabase migration new <name>`). Never edit an applied migration.
- Every `public` table: RLS enabled; `revoke all … from anon, authenticated` then grant precisely (column-level for updates); metadata trigger (`private.set_record_metadata`); audit trigger (`private.audit_row_change`) for governed data; tests in `supabase/tests/database/`.
- Security helpers live in `private` (never exposed). `SECURITY DEFINER` functions must `set search_path = ''` and fully qualify names.
- `private.has_permission(code, NULL)` means "anywhere" — guard nullable organisation ids.
- No hard deletes of people, memberships, role assignments, documents or audit rows. Use status + history.
- Regenerate `src/types/database.types.ts` after schema changes (`npm run db:types`).

## Frontend conventions

- Path alias `@/` → `src/`. Pages are lazy-loaded in `src/app/router.tsx`.
- Data access goes through `src/services/*` using the typed client from `src/lib/supabase.ts`.
- Forms: React Hook Form + Zod schemas in `features/*/schemas.ts`; use `FormField` for accessible labels/errors.
- Permission checks in the UI (`useAccess().can`, `canInOrganisation`, `canAssignRole`) are convenience only — the database is the authority. Keep `access-utils.ts` mirrors in sync with SQL rules.
- New module UI: add routes under the owning workspace, nav items in `features/access/workspaces.ts`, status in `modules/registry.ts`. Never create a separate site or login.
- Accessibility: labelled controls, keyboard-reachable, visible focus, `aria-*` on dynamic states; respect reduced motion.
- Temporary text branding until official assets arrive.

## End of every milestone

1. Review all modified files. 2. `npm run verify` and `npm run test:db` (and e2e when UI changed). 3. Update `HANDOFF.md`, `CHANGELOG.md`, module register, decision register. 4. Commit with a meaningful message on a feature branch. 5. Push and open a PR (when access exists). 6. Report branch, commit ID, PR URL and verify the remote contains the commit. Never claim a push that did not succeed. Never force-push.
