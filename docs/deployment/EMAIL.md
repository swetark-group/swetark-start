# E-mail through Resend — switching it on

Status: code deployed to `stdp-dev` (Edge Function `send-emails`, migration 0025). **Off until you add the secrets. Not tested against Resend.** Design PD-01.2 is proposed, not an approved numbered decision.

## How it works

- Every notification also queues an e-mail copy, unless the person turned copies off (Notifications page).
- An administrator with `automation.run` presses **Send queued e-mails** (Admin → E-mail). Nothing runs in the background.
- Queued items older than 48 hours are skipped, so enabling e-mail later never sends a flood of old messages.
- The e-mail contains the notification title, text and a link back into the app. No documents, scores or passport records.

## What you do (the owner)

1. Create a Resend account and **verify your sending domain** (a DNS change at your domain provider).
2. Create an API key in Resend (sending access only).
3. In Supabase → Edge Functions → Secrets add: `RESEND_API_KEY`, `RESEND_FROM` (for example `STDP <no-reply@yourdomain>`), `APP_URL` (the site address, for example `https://swetark-stdp.netlify.app`).
4. Optional, for sign-up and password-reset e-mails: Supabase → Authentication → SMTP Settings → custom SMTP with Resend's SMTP details. This is a dashboard setting; it lifts Supabase's built-in e-mail limits.
   Never paste the key into chat, the repo or a `VITE_` variable.

## Not done

- SMS and WhatsApp (provider undecided).
- Delivery tracking (bounces, opens): Resend reports them in its own dashboard.
