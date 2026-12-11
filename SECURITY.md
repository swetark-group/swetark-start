# Security Policy — STDP

## Reporting

Report suspected vulnerabilities privately to the Swetark Group security contact (to be designated) — **not** in public issues or pull requests. Include steps to reproduce and affected URLs. Never include real participant data in a report.

## Controls in place (Phase 01)

| Area | Control |
| --- | --- |
| Authorisation | PostgreSQL Row Level Security on every `public` table; least-privilege table/column grants; `anon` has no table access; SECURITY DEFINER helpers with pinned `search_path` in a non-exposed `private` schema |
| Privilege escalation | Roles never accepted from sign-up; nobody changes own roles/memberships/status; privileged and platform roles need platform authority; DB triggers enforce rules even if a policy is misconfigured |
| Organisation isolation | Organisation-scoped permissions; tested across profiles, memberships, roles, audit, documents and storage |
| Accounts | Suspended/deactivated accounts lose all permissions immediately; reasons recorded |
| MFA | Switchable requirement of `aal2` for privileged permissions (enable after enrolment) |
| Audit | Append-only, trigger-written audit trail; immutable for every role |
| Files | Private buckets, path-scoped policies, size/MIME limits, signed URLs (60 s), no overwrite/delete via API |
| Secrets | Only the anon/publishable key reaches the browser; the app refuses a secret key; `.env*` ignored; secret scan in CI (`npm run secrets:check`) |
| Transport/headers | HTTPS (Vercel), HSTS, `X-Frame-Options: DENY`, `nosniff`, strict referrer and permissions policies |
| Dependencies | `npm audit` in CI; Dependabot weekly |
| Data | Synthetic data only in non-production; real data never committed |

Never disable RLS or other security controls to work around a development error.

## Before production (outstanding)

- Privacy and compliance assessment (e.g. India DPDP Act 2023; GDPR for international participants), retention schedule, erasure procedure (R-05)
- Administrator MFA enrolment and enabling `security.require_mfa_for_privileged_access`
- Malware scanning / quarantine for uploads
- Separate dev / preview / prod Supabase projects, backups (database **and** storage), restore test
- Content Security Policy tuned to the final Supabase domain
- Independent security review / penetration test
- Custom SMTP with SPF/DKIM/DMARC for `swetark.com`
