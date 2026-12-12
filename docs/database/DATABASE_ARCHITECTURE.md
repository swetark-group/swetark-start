# Database Architecture

**Platform:** Supabase PostgreSQL (local CLI targets PostgreSQL 17; migrations also verified on PostgreSQL 16).
**Source of truth:** `supabase/migrations/*.sql` — the database must always be reproducible from an empty database by applying these in order. No undocumented production changes.
**Types:** `src/types/database.types.ts` is generated (`npm run db:types`) — never edit by hand.

## Schemas

| Schema            | Exposed via Data API                    | Purpose                                                                                          |
| ----------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `public`          | Yes                                     | Application tables. **Every table has RLS enabled** (asserted by `01_schema_security.test.sql`). |
| `private`         | **No** — never add to "Exposed schemas" | Security functions, triggers, sequences, bootstrap.                                              |
| `auth`, `storage` | Managed by Supabase                     | Identities and file objects. STDP adds policies on `storage.objects` only.                       |

## Migrations (Phase 01)

| File                                                 | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261211000100_foundation.sql`                      | `private` schema, lifecycle enums, metadata trigger, helpers                                                                                                                                                                                                                                                                                                                                                                                                |
| `20261211000200_identity_and_access.sql`             | organisations, profiles, roles, permissions, role_permissions, organisation_memberships, membership_roles, system_settings                                                                                                                                                                                                                                                                                                                                  |
| `20261211000300_access_control_and_rls.sql`          | permission functions, enforcement triggers, column privileges, RLS policies, `get_my_access_context()`, `admin_set_account_status()`                                                                                                                                                                                                                                                                                                                        |
| `20261211000400_audit.sql`                           | append-only `audit_events` + audit triggers                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `20261211000500_reference_data_and_registration.sql` | permission & role catalogue, root organisations, settings, registration trigger, bootstrap                                                                                                                                                                                                                                                                                                                                                                  |
| `20261211000600_documents_and_storage.sql`           | `documents`, private buckets, storage policies                                                                                                                                                                                                                                                                                                                                                                                                              |
| `20261212000100_master_data_and_configuration.sql`   | **Phase 02** — `audit_events.change_reason`; typed/validated `system_settings` and `admin_set_setting()`; master data: `master_data_types`, `master_data_records`, `master_data_aliases`, `master_data_stewards`, `master_data_transition_rules`, `master_data_status_history`, `master_data_counters`; `master_data_transition()`, `master_data_merge()`, `find_master_data_duplicates()`, `resolve_master_data_record()`; five `masterdata.*` permissions |
| `20261212000200_foreign_key_indexes.sql`             | Covering index for every single-column foreign key in `public`                                                                                                                                                                                                                                                                                                                                                                                              |
| `20261212000300_master_data_policy_tuning.sql`       | RLS init-plan fix; explicit deny-all policy on `master_data_counters`                                                                                                                                                                                                                                                                                                                                                                                       |

### Master-data model (Phase 02)

Records carry a permanent identifier (`<PREFIX>-000001`, never reused or changed), a normalised name key for duplicate control, an optional parent (hierarchical types only), a lifecycle `status` and, once merged, `merged_into_id`. `status`, `identifier` and `merged_into_id` are not client-writable: status changes go through `master_data_transition()` / `master_data_merge()`, and a trigger additionally rejects any status change not listed in `master_data_transition_rules` (so SQL console edits are held to the same lifecycle). Aliases, stewards and history are retired or appended, never deleted.

## Entity model

```
auth.users 1───1 profiles (stdp_id: STDP-########, account_status)
                    │
                    │ 1..*
            organisation_memberships ───* organisations (org_code, is_root, parent)
                    │ 1..*
              membership_roles (status active|revoked, granted_by, revoked_by, history)
                    │ *..1
                  roles (scope platform|organisation, is_privileged, default_workspace)
                    │ *..*  role_permissions
                permissions (code area.object.action, module_code, is_privileged)

documents (owner → profiles, organisation → organisations, bucket_id/object_path → storage.objects)
system_settings (key → jsonb value)                audit_events (append-only, no FKs)
```

## Identifier strategy

| Kind                    | Example                                   | Rule                                                                                                 |
| ----------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Technical               | `uuid` primary keys (`gen_random_uuid()`) | Never exposed as business identifiers; never reused                                                  |
| Person (business)       | `STDP-00000042`                           | `private.stdp_person_number_seq`, no cycle, immutable (no update privilege) — format subject to R-02 |
| Organisation (business) | `SWETARK-GROUP`                           | `^[A-Z0-9][A-Z0-9-]{1,39}$`, unique, immutable (no update privilege)                                 |
| Role / permission codes | `organisation_admin`, `admin.users.read`  | Unique, immutable catalogue keys                                                                     |

## Integrity and history rules

- `ON DELETE RESTRICT` on every reference to people, organisations and roles; people are deactivated, assignments revoked — never deleted.
- `membership_roles`: one _active_ assignment per (membership, role) (partial unique index); revoked rows are immutable.
- `created_at/created_by` are immutable; `updated_at/updated_by` maintained by `private.set_record_metadata()` from `auth.uid()`.
- `audit_events` records INSERT/UPDATE/DELETE with before/after JSON and changed fields for: organisations, profiles, roles, role_permissions, organisation_memberships, membership_roles, system_settings, documents. Update/delete of audit rows raises an error for every role.
- Effective periods (`effective_from` / `effective_to`) on memberships and role assignments are honoured by every permission check.

## Data categories

| Category           | Tables                                                                        |
| ------------------ | ----------------------------------------------------------------------------- |
| Master / reference | roles, permissions, role_permissions, organisations                           |
| Configuration      | system_settings                                                               |
| Transactional      | profiles, organisation_memberships, membership_roles, documents               |
| Historical         | audit_events (plus revoked assignments and withdrawn documents kept in place) |

## Security functions (`private` schema)

| Function                                                      | Purpose                                                                           |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `current_account_active()`                                    | Caller's profile is `active`                                                      |
| `current_permission_grants()`                                 | Effective (organisation, permission, scope) set for the caller                    |
| `has_permission(code, org)` / `has_platform_permission(code)` | Policy predicates (`org = null` means "anywhere" — always guard nullable org ids) |
| `is_org_member(org)` / `can_read_profile(user)`               | Visibility predicates                                                             |
| `can_assign_role(membership, role)`                           | Role-grant authority (self-assignment, privileged and platform rules)             |
| `mfa_satisfied()`                                             | `aal2` check when the MFA setting is on                                           |
| `can_review_participant_object(path)`                         | Storage read access derived from document metadata (avoids RLS recursion)         |
| `bootstrap_super_admin(email)`                                | One-time first super administrator (postgres role only)                           |

All are `SECURITY DEFINER` with `search_path = ''` (asserted by tests) and scoped strictly to `auth.uid()`.

## RLS policies (generated from the database)

| Schema.table                    | Policy                               | Command | Roles         |
| ------------------------------- | ------------------------------------ | ------- | ------------- |
| public.audit_events             | `audit_events_select`                | SELECT  | authenticated |
| public.documents                | `documents_insert`                   | INSERT  | authenticated |
| public.documents                | `documents_select`                   | SELECT  | authenticated |
| public.documents                | `documents_update`                   | UPDATE  | authenticated |
| public.membership_roles         | `membership_roles_insert`            | INSERT  | authenticated |
| public.membership_roles         | `membership_roles_select`            | SELECT  | authenticated |
| public.membership_roles         | `membership_roles_update`            | UPDATE  | authenticated |
| public.organisation_memberships | `memberships_insert`                 | INSERT  | authenticated |
| public.organisation_memberships | `memberships_select`                 | SELECT  | authenticated |
| public.organisation_memberships | `memberships_update`                 | UPDATE  | authenticated |
| public.organisations            | `organisations_insert`               | INSERT  | authenticated |
| public.organisations            | `organisations_select`               | SELECT  | authenticated |
| public.organisations            | `organisations_update`               | UPDATE  | authenticated |
| public.permissions              | `permissions_select`                 | SELECT  | authenticated |
| public.profiles                 | `profiles_select`                    | SELECT  | authenticated |
| public.profiles                 | `profiles_update_own`                | UPDATE  | authenticated |
| public.role_permissions         | `role_permissions_select`            | SELECT  | authenticated |
| public.roles                    | `roles_select`                       | SELECT  | authenticated |
| public.system_settings          | `system_settings_select`             | SELECT  | authenticated |
| public.system_settings          | `system_settings_update`             | UPDATE  | authenticated |
| storage.objects                 | `stdp_profile_photos_delete`         | DELETE  | authenticated |
| storage.objects                 | `stdp_organisation_documents_insert` | INSERT  | authenticated |
| storage.objects                 | `stdp_participant_documents_insert`  | INSERT  | authenticated |
| storage.objects                 | `stdp_profile_photos_insert`         | INSERT  | authenticated |
| storage.objects                 | `stdp_organisation_documents_select` | SELECT  | authenticated |
| storage.objects                 | `stdp_participant_documents_select`  | SELECT  | authenticated |
| storage.objects                 | `stdp_profile_photos_select`         | SELECT  | authenticated |
| storage.objects                 | `stdp_profile_photos_update`         | UPDATE  | authenticated |

## Working with migrations

```bash
npx supabase migration new <descriptive_name>   # create
npm run test:db                                  # apply all to a throwaway Postgres + run RLS tests
npm run db:reset                                 # local Supabase: re-apply migrations + seed (Docker)
npm run db:types                                 # regenerate TypeScript types
npx supabase db push                             # apply to a LINKED remote project (dev/preview first; never unreviewed to production)
```

Every new table must: enable RLS, revoke default privileges from `anon`/`authenticated` and grant precisely, add audit + metadata triggers where governed, and add tests in `supabase/tests/database/`.
