# Changelog

All notable changes to STDP. Format: [Keep a Changelog](https://keepachangelog.com/); versions follow SemVer while pre-1.0.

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
