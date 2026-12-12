# Environments

| Environment | Status                                                         | Frontend                                                       | Backend                                                      | Data           |
| ----------- | -------------------------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------ | -------------- |
| Local       | Available                                                      | `npm run dev` → http://localhost:5173                          | Supabase `stdp-dev` (cloud) **or** local Supabase via Docker | Synthetic only |
| Development | **Live since 11 Dec 2026** (database only; no hosted frontend) | — (run locally)                                                | Supabase project `stdp-dev`                                  | Synthetic only |
| Preview     | Not created                                                    | Vercel previews (deferred)                                     | —                                                            | —              |
| Production  | Not created                                                    | Vercel → `stdp.swetark.com` (deferred; domain to be confirmed) | Supabase `stdp-prod` (not created)                           | Real, governed |

## Supabase `stdp-dev`

| Item               | Value                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------- |
| Organisation       | Swetark Group                                                                          |
| Project name       | `stdp-dev`                                                                             |
| Project ref        | `takvhbvanafujrpzjxep`                                                                 |
| API URL            | `https://takvhbvanafujrpzjxep.supabase.co`                                             |
| Region             | `ap-southeast-2` (Sydney). Choose the production region deliberately (data residency). |
| PostgreSQL         | 17.12                                                                                  |
| Plan               | Free (development)                                                                     |
| Migrations applied | `20261211000100` … `20261211000600` (history aligned with repository versions)         |
| Seed               | `supabase/seed.sql` synthetic accounts (`@stdp.test`) loaded                           |

Client keys: use the **publishable key** (`sb_publishable_…`) from _Project Settings → API Keys_ in `.env.local` as `VITE_SUPABASE_ANON_KEY`. It is public by design (protected by RLS) but is still kept out of Git. Never use the secret / `service_role` key in the browser.

### Security note on synthetic accounts

The synthetic accounts share a password that is written in this repository. `stdp-dev` is reachable from the internet, so anyone with repository access could sign in to it as the synthetic super administrator. This is acceptable only while `stdp-dev` contains synthetic data. **Never put real participant data in `stdp-dev`**, and never load `seed.sql` into production. Before inviting external testers, suspend or remove the synthetic privileged accounts.
