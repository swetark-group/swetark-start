# Sharing a working copy with reviewers

**Status (12 Dec 2026):** nothing is deployed. The app is a static single-page build (`npm run build` → `dist/`) that talks to the Supabase project `stdp-dev`. Any static host works; `vercel.json` (Vercel) and `public/_redirects` (Netlify, Cloudflare Pages) are both in the repo.

## What blocks the free Vercel plan

Vercel's Hobby plan does not deploy **private repositories owned by a GitHub organisation** (the repo is `swetark-group/…`, private), and Hobby is for personal, non-commercial use. A shared link through Vercel therefore needs **Vercel Pro** (a paid service — needs Project Authority approval) or a different host.

| Route                                               | Cost                                                            | Notes                                                                   |
| --------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Vercel Pro, import the GitHub repo                  | Paid                                                            | Zero code change; `vercel.json` already present                         |
| Cloudflare Pages or Netlify, import the GitHub repo | Free tiers exist (check their current terms for commercial use) | Uses `public/_redirects`; build `npm run build`, output `dist`, Node 22 |
| Temporary tunnel from a developer laptop            | Free                                                            | `npm run dev` plus a tunnel tool; link stops when the laptop is off     |

## Settings for any host

Environment variables (build time):

- `VITE_SUPABASE_URL` = `https://takvhbvanafujrpzjxep.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = the `sb_publishable_…` key (publishable; never the service-role key)
- `VITE_APP_URL` = the final site URL
- `VITE_APP_ENV` = `development` (keeps the environment badge visible)

Supabase dashboard (Authentication → URL configuration): add the site URL and `<site URL>/**` to Redirect URLs, otherwise e-mail links (confirm, reset) point at localhost.

## Before the link goes to anyone

- `stdp-dev` holds **synthetic data only**. The synthetic accounts share one password that is written in the repository. Anyone who has the link and that password can sign in, including as super administrator. Create a separate account (or change the synthetic passwords) before sharing.
- Do not put real participant data in `stdp-dev`.
- Tell reviewers it is a development build.

## Chosen direction: free static host (Cloudflare Pages or Netlify)

The Project Authority asked for a free host. The app is a static Vite build, so either works with the same settings: build `npm run build`, output `dist`, Node 22, SPA fallback from `public/_redirects`. Connect the GitHub organisation repo in the host dashboard (the Project Authority does this). Free-tier terms for commercial use have not been verified here; check them before relying on it for real operations.
After the URL exists, add it and `<URL>/**` under Supabase Auth → URL Configuration → Redirect URLs.
