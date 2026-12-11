# Changelog

All notable changes to STDP. Format: [Keep a Changelog](https://keepachangelog.com/); versions follow SemVer while pre-1.0.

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
