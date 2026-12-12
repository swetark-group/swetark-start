# Production readiness — what stands between this build and real use

**Updated:** 12 December 2026. Honest status after Phases 01–12. Nothing here is deployed; no public URL exists.

## 1. Evidence that exists

- Local PostgreSQL 16 database suite (546 assertions, 20 files), unit tests, lint, typecheck, build and secret scan pass.
- Earlier phases ran green in CI against a real Supabase stack (Phases 01–03).
- Phases 04–12 (PR #7, merged to `main` as `d374735`) ran green in all four CI jobs, including the real-Supabase job (migrations, seed, 546 assertions).
- Migrations 0013–0021 are applied to `stdp-dev` (history versions match the repository). Advisors show only the intended SECURITY DEFINER RPC warnings, the dashboard leaked-password setting, and an INFO that `reminder_log` has RLS and no policy by design (written only by the reminder functions). The database tests were NOT run on the live `stdp-dev` itself.

## 2. Not verified (must be done before anyone relies on the system)

| Item                                                       | Why it matters                                                                                                    |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Browser walkthrough of every new screen against `stdp-dev` | Screens compile and have smoke deep links only; no end-to-end journey was exercised in a browser against Supabase |
| Sign-up / password-reset e-mail delivery                   | Supabase's built-in mailer is rate-limited and not for production                                                 |
| MFA enrolment and step-up                                  | Needs TOTP enabled in the Supabase dashboard                                                                      |
| Browser document upload via Storage                        | Not exercised                                                                                                     |
| Leaked-password protection                                 | Dashboard setting (Supabase advisor warning)                                                                      |

## 3. Decisions and approvals needed from the Project Authority

1. **Review every PD-nn** in `docs/decisions/MASTER_DECISION_REGISTER.md` — they are proposed, not approved, and may conflict with approved wording in the handovers (§6H faculty, §6I partnerships, §9, §14J commercial).
2. **Paid services** (each needs approval before use): e-mail provider (notifications, authentication e-mail at volume), AI provider (M14), payment gateway (M13), production Supabase project/plan.
3. **Section 9E approval** (adaptive learning, M11) and **6J** status (R-06).
4. **Privacy and compliance** (R-05): DPDP Act 2023 / GDPR, retention periods, erasure procedure, the consent model for employers (PD-12), and whether participant data may be shared across organisations.
5. **Production Supabase region** (R-09) and domain `stdp.swetark.com` (R-08), then deployment (Vercel was deliberately deferred).
6. Multi-organisation passports (TD-033) and employer-level verification rule.
7. Finance review of PD-13 (invoice numbering, reconciliation separation, tax handling) before any real money is recorded.

## 4. Known limitations of this build

- Refunds, credit notes, tax, pricing, subscriptions, quotations, revenue recognition: not built. Payments are manual records; no gateway.
- Reminders are in-app and administrator-run; nothing runs in the background (no pg_cron, no e-mail).
- Management overview shows counts only: no KPI master, scorecards, trends or exports.
- No generated certificate/passport PDF; no public certificate verification page (verification needs a signed-in account).
- Faculty: no Train-the-Trainer curriculum or accreditation; partnerships: no nominations or joint programmes.
- Data is synthetic. Do not enter real participant data until items in §2 and §3 are closed.
