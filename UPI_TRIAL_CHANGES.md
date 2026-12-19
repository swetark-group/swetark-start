# UPI payment trial: what was added and how to remove it

This is a **temporary trial** of paying for a programme directly by UPI, with no payment gateway. It lives on branch `upi-trial`.
It was made so it can be switched off in one place, and removed completely. The backup point is the commit
`251d1ca90bf5cd7a9b10a3ad0b249e034b116da3` on `main` (the branch `upi-trial` started there).

## The switches (both OFF by default)

1. **Build switch** `VITE_UPI_TRIAL_ENABLED` (`true` to turn on). When it is not `true`, the trial pages, routes and menu items are not added
   and the Courses page shows the normal Enrol button.
2. **Database switch** `upi_trial_settings.enabled`, changed at **Admin > UPI payments (trial)** by a Super Administrator. When off, the
   database refuses to create orders.

With both off the site behaves exactly as it does today.

## Files created

Frontend (`src/upi-payment/`, all new):
`flag.ts`, `money.ts`, `money.test.ts`, `upiLink.ts`, `upiLink.test.ts`, `states.ts`, `types.ts`, `service.ts`, `StatusBadge.tsx`,
`UpiGate.tsx` (Buy button), `UpiOrderPage.tsx` (QR, pay button, UTR form, status), `UpiOrdersPage.tsx`, `UpiInvoicePage.tsx`,
`AdminUpiOrdersPage.tsx` (review, switch, settings, prices), `routes.tsx`, `nav.ts`.

Database and docs:

- `supabase/migrations/20270134000100_upi_trial.sql` (the only migration)
- `supabase/ops/remove_upi_trial.sql` (removal script; deletes data; never run automatically)
- `supabase/tests/database/61_upi_trial.test.sql`
- `UPI_TRIAL_CHANGES.md` (this file)

## Part 2 (20 Dec 2026): QR upload, payment proof, fees not paid

- Migration `20270135000100_upi_trial_qr_and_proof.sql`, test 62. New columns: `upi_trial_settings.qr_path`, `qr_name`; `upi_trial_orders.paid_name`,
  `paid_amount_paise`, `proof_path`, `proof_name`. New private storage bucket `upi-trial` (QR image under `qr/`, screenshots under the student's own folder).
  New functions `set_upi_trial_qr`, `clear_upi_trial_qr`, `upi_trial_submit_payment`; `upi_trial_order_json` and `upi_trial_create_order` replaced.
- The Super Administrator uploads and replaces the QR image at Admin > UPI payments (trial). The student enters name, amount, UTR and a screenshot, and presses
  Send for verification. The amount must equal the order amount.
- **Existing function changed (20270136, 19 Dec 2026):** `public.fees_not_paid()` no longer counts invoices linked to a course enrolment (a course is paid before access, so the invoice auto-drafted at enrolment is not a debt). Invoices not linked to an enrolment still count. This is no longer specific to the trial and stays after removal.

## Existing files changed (every edit is wrapped in `UPI-TRIAL START` / `UPI-TRIAL END`)

| File                                    | What changed                                                                                                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/router.tsx`                    | Two import lines, and two lines that add the trial routes (admin and participant) only when the build switch is on.                                                                  |
| `src/pages/participant/CoursesPage.tsx` | One import, and the existing "Enrol now" block is wrapped in `<UpiGate>`. With the switch off, `UpiGate` returns the block unchanged.                                                |
| `src/features/access/workspaces.ts`     | One import, and two spread lines adding the menu items (empty lists when the switch is off).                                                                                         |
| `.github/workflows/pages.yml`           | Sets `VITE_UPI_TRIAL_ENABLED: 'true'` for the published site (added 19 Dec 2026 so the trial can be tested). Set it to `'false'` or delete the marked lines to hide the trial again. |
| `.env.example`                          | `VITE_UPI_TRIAL_ENABLED=false`.                                                                                                                                                      |
| `HANDOFF.md`, `CHANGELOG.md`            | One marked entry each.                                                                                                                                                               |
| `src/types/database.types.ts`           | Regenerated; it now includes the `upi_trial_*` tables and functions. Regenerate again after removal (`npm run db:types`).                                                            |

## Database

Tables: `upi_trial_settings`, `upi_trial_prices`, `upi_trial_orders`, `upi_trial_utr_attempts`, `upi_trial_invoice_counters`,
`upi_trial_invoices`. Sequence: `private.upi_trial_order_seq`. Helpers in `private`: `upi_trial_state_ok`, `upi_trial_fy`,
`upi_trial_gst_split`, `upi_trial_expire_stale`, `upi_trial_order_json`. Public functions: `upi_trial_enabled`, `set_upi_trial_enabled`,
`set_upi_trial_settings`, `set_upi_trial_price`, `upi_trial_create_order`, `upi_trial_get_order`, `upi_trial_my_orders`,
`upi_trial_submit_utr`, `upi_trial_admin_orders`, `upi_trial_approve`, `upi_trial_reject`, `upi_trial_get_invoice`.

No column was added to any existing table. Approving an order creates or activates an ordinary row in `enrolments`, which is kept when the
trial is removed (the student keeps their access). All money is stored in whole paise.

## Packages and environment variables

- New packages: **none** (the QR code uses the `qrcode` package that was already installed).
- New environment variable: `VITE_UPI_TRIAL_ENABLED` (build time, not secret). The admin password is **not** an environment variable: the
  review page needs a Super Administrator sign-in, and the database checks it on every call.

## Rules built in

- The amount comes from the server price list, never from the browser. Prices and GST are whole paise.
- Taxable value = total x 100 / 118 rounded to the nearest paisa; GST = total - taxable. Same state as the supplier: CGST 9% + SGST 9%
  (an odd paisa goes to SGST); otherwise IGST 18%. Invoice number `INV/<financial year>/<4 digits>`, in sequence within each April to March year.
  SAC 999293.
- A UTR must be exactly 12 digits, cannot be used on another order (a rejected order keeps its UTR reserved), and an order allows at most
  5 attempts (failed attempts count). A UTR proves nothing by itself: check it in your bank app before approving.
- Access to the course only comes from an administrator's approval. Unpaid orders expire after 24 hours (applied when the order is next read).
- A student may have only one open order per programme, and cannot buy a programme they are already enrolled in.
- Do **not** give a trial programme a normal programme fee: the existing system would also draft an ordinary invoice when the student enrols.

## How to remove the trial

1. Stop using it: switch off at Admin > UPI payments (trial), and build without `VITE_UPI_TRIAL_ENABLED=true`. The site is then as before.
2. Remove the code: delete the `upi-trial` branch without merging, or, if it was merged, delete `src/upi-payment/` and remove each block between
   `UPI-TRIAL START` and `UPI-TRIAL END` in the files listed above, then run `npm run verify`.
3. Remove the data (this deletes orders and invoices, so take a copy and ask the Project Authority first): run
   `supabase/ops/remove_upi_trial.sql` on the database, delete migration 20270134000100 and test 61 from the repository only if it was never applied
   (an applied migration is kept in history; add a new migration that drops the objects instead), and run `npm run db:types`.
