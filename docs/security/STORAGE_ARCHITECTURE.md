# Storage Architecture

All application-managed files use **Supabase Storage** in **private** buckets. Files are never public, never committed to GitHub, and are downloaded only through short-lived signed URLs (60 seconds) issued after RLS checks.

## Buckets (migration `…0006_documents_and_storage.sql`)

| Bucket                   | Public | Size limit | Allowed types           | Path convention                           | Who can read                                                                       | Who can write                                        |
| ------------------------ | ------ | ---------- | ----------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `participant-documents`  | No     | 10 MB      | PDF, JPEG, PNG, WebP    | `<owner user id>/<uuid>-<sanitised name>` | Owner (active account); holders of `documents.read` in the document's organisation | Owner, own folder only. **No overwrite, no delete.** |
| `profile-photos`         | No     | 2 MB       | JPEG, PNG, WebP         | `<user id>/<file>`                        | Owner only                                                                         | Owner (insert/update/delete own folder)              |
| `organisation-documents` | No     | 25 MB      | PDF, images, DOCX, XLSX | `<organisation id>/<uuid>-<name>`         | `documents.read` in that organisation                                              | `documents.manage` in that organisation              |

Planned buckets (later phases): learning materials & training media (M05), assessment attachments & submissions (M08), certificates (M09), faculty and institutional documents (M06/M07), invoices & receipts (M13). Each will follow the same pattern: private, path-scoped, metadata in PostgreSQL.

## Metadata — `public.documents`

Ownership, organisation, category, original file name, MIME type, size, **verification status** (`submitted → under_review → verified | rejected`), verifier and time (set server-side), version and `supersedes_document_id` for version history, and lifecycle status (`active | superseded | withdrawn`).

Rules enforced in the database:

- Metadata can only be registered by the owner, in their own folder, **for an object that actually exists** in storage.
- Owners cannot change verification fields; verifiers cannot edit the owner's details; nobody verifies their own document.
- No hard deletion through the API. Owners _withdraw_ documents; the file and history remain.

## Upload flow

1. Client validates type and size (UX only).
2. Upload to `participant-documents/<uid>/<uuid>-<name>` with `upsert: false` — bucket limits and storage RLS are enforced server-side.
3. Insert `documents` metadata (RLS verifies folder ownership and object existence).
4. Verification officers in the same organisation can then read the file and record a decision.

Known limitation: if step 3 fails after step 2, an orphan object remains in the owner's folder (owners cannot delete). A scheduled clean-up job (service role, Edge Function) is a Phase 02 item.

## Controlled deletion and retention

Deletion of stored files is reserved for a governed, audited server-side process (service role) — to be designed with the retention policy (R-05). Until then nothing is deleted.

## Pre-production requirements (not yet implemented)

- **Malware scanning / quarantine:** route new uploads to a quarantine state and scan before making them available to reviewers (e.g. Edge Function + scanning service). Selecting any paid scanning service requires approval.
- **Retention schedule** per document category, legal-hold support, and erasure procedure (R-05).
- **Independent backup** of storage objects (Supabase database backups do not include storage objects).
- Content-type sniffing on the server (bucket MIME allow-lists check the declared type).
