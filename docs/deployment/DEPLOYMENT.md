# Deployment — Single-URL STDP on Vercel + Supabase

**Status (11 Dec 2026): NOT DEPLOYED.** The application, `vercel.json`, CI and these instructions are ready, but this session had no access to GitHub, Vercel or Supabase. No URL has been verified. Follow this guide once access is granted.

Target: one application at **`https://stdp.swetark.com`** (domain to be confirmed by Swetark Group), one Supabase backend per environment, one auth system, one repository (Master Instruction §21).

---

## 0. Prerequisites and approvals

| Item                                                                                               | Owner             | Notes                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Private GitHub repo `swetark-talent-development-programme` owned by the Swetark Group organisation | Swetark IT        | Grant the developer push access                                                                                                                                                                                                                                                                    |
| Supabase organisation with two projects: `stdp-dev`, `stdp-prod`                                   | Swetark IT        | Choose the region deliberately (data residency — e.g. Mumbai for India-first operation). Record the decision.                                                                                                                                                                                      |
| Vercel team with the GitHub repository connected                                                   | Swetark IT        |                                                                                                                                                                                                                                                                                                    |
| DNS access for `swetark.com`                                                                       | Swetark IT        | To add the `stdp` record                                                                                                                                                                                                                                                                           |
| Transactional e-mail (SMTP) provider                                                               | Swetark IT        | Supabase's built-in mailer is for development only and heavily rate-limited                                                                                                                                                                                                                        |
| **Plan approvals (paid services — Master Instruction §3)**                                         | Project Authority | Verify current vendor terms before choosing. Vercel's Hobby plan is restricted to non-commercial use, and Supabase's free tier lacks production features such as daily backups and may pause inactive projects, so production will very likely need paid plans. Do not subscribe without approval. |

## 1. GitHub

```bash
git remote add origin git@github.com:<swetark-org>/swetark-talent-development-programme.git
git push -u origin main
git push -u origin develop
```

Then in **Settings → Branches** protect `main` (require PR, require status checks `quality`, `database`, `e2e`, require review, block force-push) and `develop` (require PR + checks). Enable **secret scanning** and **push protection**.

## 2. Supabase (repeat for `stdp-dev`, then `stdp-prod`)

1. **Link and migrate** (from a trusted machine, never from CI with production credentials unless approved):
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push            # applies supabase/migrations/* in order
   ```
   - Development: you may load synthetic data with `psql "$DEV_DB_URL" -f supabase/seed.sql`.
   - **Production: never run `seed.sql`.**
2. **Exposed schemas** (Project Settings → API): keep `public` (and `graphql_public` if used). **Do not expose `private`.**
3. **Authentication → URL configuration**

   | Setting       | Development                                                                                                | Production                         |
   | ------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------- |
   | Site URL      | `https://stdp-dev.vercel.app` (or your dev domain)                                                         | `https://stdp.swetark.com`         |
   | Redirect URLs | `https://stdp-dev.vercel.app/**`, `https://*-<vercel-team-slug>.vercel.app/**`, `http://localhost:5173/**` | `https://stdp.swetark.com/**` only |

   The app sends users to `/login?verified=1` after e-mail verification and to `/reset-password` for recovery, built from `VITE_APP_URL`.

4. **Authentication → Providers → Email:** enable _Confirm email_; enable _Secure password change_; minimum password length **10**, requirement _lowercase, uppercase and digits_ (matches the client policy and `supabase/config.jsonc`).
5. **Authentication → SMTP:** configure the approved provider; set the sender to an `@swetark.com` address. Adjust the e-mail templates (confirm sign-up, reset password) with Swetark wording.
6. **Authentication → MFA:** enable TOTP. Leave `security.require_mfa_for_privileged_access` = `false` until administrators have enrolled (enrolment UI is a Phase 02 item), then set it to `true`.
7. **Storage:** buckets are created by migration `…0006`; confirm all three show **Private**.
8. **Bootstrap the first super administrator** (production and development):
   1. The designated administrator registers normally at the application URL and verifies their e-mail.
   2. An authorised operator runs in the SQL editor (postgres role):
      ```sql
      select private.bootstrap_super_admin('designated.admin@swetark.com');
      ```
      It refuses to run if an active super administrator already exists. All further roles are granted in the application (People & roles), and are audited.
9. **Backups:** confirm daily database backups / PITR per the approved plan. Storage objects are **not** included in database backups — schedule an independent object backup.

Collect for each environment: **Project URL** and **anon / publishable key** (Project Settings → API). **Never copy the `service_role` / secret key into Vercel or any `VITE_` variable.**

## 3. Vercel

1. **Add New → Project → Import** the GitHub repository. Framework preset: **Vite** (also declared in `vercel.json`). Build `npm run build`, output `dist`, install `npm ci`. Node.js 22.
2. **Git → Production Branch:** `main`. Every push to `main` deploys production; every PR and `develop` push creates a preview. (Optionally enable _Deployment Protection_ for previews.)
3. **Environment variables** (Settings → Environment Variables):

   | Variable                 | Production                       | Preview                                           | Development             |
   | ------------------------ | -------------------------------- | ------------------------------------------------- | ----------------------- |
   | `VITE_SUPABASE_URL`      | `stdp-prod` URL                  | `stdp-dev` URL                                    | `stdp-dev` URL          |
   | `VITE_SUPABASE_ANON_KEY` | `stdp-prod` anon/publishable key | `stdp-dev` key                                    | `stdp-dev` key          |
   | `VITE_APP_URL`           | `https://stdp.swetark.com`       | _(leave unset — the app uses the preview origin)_ | `http://localhost:5173` |
   | `VITE_APP_ENV`           | `production`                     | `preview`                                         | `development`           |

   These are **public** build-time values by design (protected by RLS). The app refuses to start if a secret key is supplied.

4. **Domains:** add `stdp.swetark.com`; create the DNS record Vercel shows (typically a `CNAME stdp → cname.vercel-dns.com`). HTTPS certificates are issued automatically. Redirect any `*.vercel.app` production alias to the custom domain if desired.
5. `vercel.json` already provides SPA rewrites (every route works on direct access/refresh) and security headers (HSTS, `X-Frame-Options: DENY`, `nosniff`, referrer and permissions policies).

## 4. Post-deployment verification (required before reporting a URL)

Run against the real URL and record results in `HANDOFF.md`:

- [ ] `https://stdp.swetark.com` serves over HTTPS with a valid certificate; HTTP redirects to HTTPS.
- [ ] Deep links load directly and after refresh: `/login`, `/register`, `/admin`, `/participant/documents`, `/workspace/faculty` (unauthenticated → `/login`).
- [ ] Response headers include HSTS, `X-Frame-Options`, `X-Content-Type-Options`.
- [ ] Register a test account → verification e-mail arrives → link returns to `/login?verified=1` → sign-in lands on `/participant` with an STDP ID.
- [ ] Forgot password → e-mail → `/reset-password` → new password works; old password fails.
- [ ] The bootstrapped super administrator reaches `/admin`, sees People & roles, can grant a role to _another_ person, cannot change their own roles.
- [ ] A participant gets _Access not permitted_ on `/admin`.
- [ ] Upload a PDF in _My documents_ → it lists as _submitted_ → download works via signed URL → another participant cannot see it.
- [ ] Audit trail shows the role grant and document events.
- [ ] Browser bundle contains no secret key (`npm run test:e2e` smoke check, or inspect network).
- [ ] Supabase dashboard: RLS enabled on all public tables (Database → Tables), `private` schema not exposed, storage buckets private.
- [ ] Remove/disable the test account afterwards (suspend via People & roles).

Only after all checks pass, report the verified URL.

## 5. Releasing changes

1. Feature branch → PR to `develop` (CI must pass) → preview deployment for review.
2. Apply new migrations to `stdp-dev` with `supabase db push`; re-run checks on the preview.
3. PR `develop` → `main`. **Before merging**, apply the same reviewed migrations to `stdp-prod` (backward-compatible migrations first; destructive changes only with approval and a backup).
4. Merge → Vercel deploys production. Users simply reload; nothing is installed.
5. Rollback: Vercel _Instant Rollback_ to the previous deployment. Database migrations are forward-only — write a corrective migration instead of editing applied ones.

## 6. Adding future modules

New modules are new routes, migrations and permissions inside this same application — the URL, login and backend never change. See `docs/architecture/MASTER_ARCHITECTURE.md` §4.
