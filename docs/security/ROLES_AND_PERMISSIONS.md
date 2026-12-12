# Roles and Permissions

**Status:** Phase 01 · catalogue **provisional — subject to reconciliation (R-01)** with the approved handovers.
Tables below are generated from the migrated database (`supabase/migrations/…0005_reference_data_and_registration.sql`).

## Phase 02 additions (12 Dec 2026)

| Permission           | Privileged | Granted to                                                                                                   |
| -------------------- | ---------- | ------------------------------------------------------------------------------------------------------------ |
| `masterdata.read`    | No         | super_admin, group_admin, organisation_admin, programme_admin, learning_admin, verification_officer, auditor |
| `masterdata.propose` | No         | super_admin, group_admin, organisation_admin, programme_admin, learning_admin                                |
| `masterdata.manage`  | Yes        | super_admin, group_admin (platform scope only)                                                               |
| `masterdata.approve` | Yes        | super_admin, group_admin (platform scope only)                                                               |
| `masterdata.merge`   | Yes        | super_admin, group_admin (platform scope only)                                                               |

Master data is platform-wide, so `read`/`propose` are checked "anywhere" (any organisation) while `manage`/`approve`/`merge` require a platform-scope role. See TD-020.

## Principles

1. **One identity per person.** Credentials live in Supabase Auth (`auth.users`). Each person has one `profiles` row and one permanent STDP ID. Additional functions (faculty, employer, partner, …) are **additional roles on the same identity**, never extra accounts.
2. **Roles are granted per organisation membership.** `organisation_memberships` (person ↔ organisation) → `membership_roles` (role assignment with history) → `roles` → `role_permissions` → `permissions`.
3. **Two scopes.** _Organisation_ roles apply only inside that organisation. _Platform_ roles (`super_admin`, `group_admin`) apply everywhere and can only be held through the root organisation (`SWETARK-GROUP`).
4. **The database is the authority.** Every rule is enforced by PostgreSQL RLS policies, column privileges and triggers. The UI only hides what the database would refuse anyway.
5. **Separation of duties.** Nobody can change their own roles, memberships or account status — not even a super administrator (the first super administrator is created by a one-time operator bootstrap; see `docs/deployment/DEPLOYMENT.md`).
6. **Privileged roles** (`is_privileged`) can only be granted by holders of `admin.privileged_roles.assign` (platform level). Platform roles need `platform.roles.assign`.
7. **Registration grants only `participant`** in the configured default organisation. Anything else placed in sign-up metadata is ignored. A privileged default role in configuration is refused.
8. **Suspended / deactivated / pending accounts hold no permissions** — every permission check requires `account_status = 'active'`.
9. **Optional MFA gate.** When `security.require_mfa_for_privileged_access = true`, privileged permissions require an `aal2` (MFA) session.

## Who can grant what

| Action                                                     | Required authority                                                          | Additional rules                                                               |
| ---------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Grant/revoke a non-privileged organisation role            | `admin.roles.assign` in that organisation (or platform)                     | Not on yourself; membership must be active                                     |
| Maintain own passport                                      | `passport.self.manage` (participant, student, professional)                 | Own data only                                                                  |
| Read passports of an organisation                          | `passport.read` (organisation admin, verification officer, platform admins) | Organisation scope                                                             |
| Record document / institution / Swetark verification       | `passport.verify.document` / `.institution` / `.swetark`                    | Never on your own passport; employer level unavailable                         |
| Remove orphan uploads                                      | `admin.storage.cleanup` (platform; super/group admin)                       | Logged, orphans only                                                           |
| Request a privileged role                                  | `admin.roles.assign` in the organisation                                    | Not for yourself; a platform approver decides (never the requester)            |
| Grant/revoke a privileged organisation role                | `admin.privileged_roles.assign` (platform)                                  | Not on yourself                                                                |
| Grant/revoke a platform role                               | `platform.roles.assign` (platform)                                          | Only on root-organisation memberships; not on yourself                         |
| Add a person to an organisation / change membership status | `admin.memberships.manage` in that organisation                             | Not your own membership                                                        |
| Suspend / reactivate an account                            | `admin.users.manage` in an organisation the person belongs to               | Reason ≥ 5 chars; not yourself; privileged accounts need `platform.administer` |
| Change system settings                                     | `admin.settings.manage` (platform)                                          | Audited                                                                        |
| Create organisations                                       | `admin.organisations.manage` (platform)                                     | `org_code` and `is_root` are permanent                                         |
| Verify a document                                          | `documents.verify` in the document's organisation                           | Never your own document                                                        |

## Workspaces

A workspace is a role-based area of the single application. People with several roles switch workspaces from the header without signing in again.

| Workspace                                                                                                                                           | Required permission            | Phase 01 state                                             |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------- |
| Administration (`/admin`)                                                                                                                           | `admin.workspace.access`       | **Implemented** — dashboard, people & roles, organisations |
| Participant (`/participant`)                                                                                                                        | `participant.workspace.access` | **Implemented** — dashboard, profile, documents            |
| Audit trail (`/audit`)                                                                                                                              | `audit.read`                   | **Implemented** — read-only audit viewer                   |
| Management, Learning, Faculty, Assessment, Certification, Verification, Employer, Partner, Commercial, Finance, Audit, Support (`/workspace/<key>`) | `<key>.workspace.access`       | Workspace shell only; clearly marked _not yet implemented_ |

## Role catalogue

| Role code               | Role                          | Scope        | Privileged | Default workspace | Permissions                                                                                                                                                                      |
| ----------------------- | ----------------------------- | ------------ | ---------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `super_admin`           | Super Administrator           | platform     | Yes        | admin             | _all permissions_                                                                                                                                                                |
| `group_admin`           | Group Administrator           | platform     | Yes        | admin             | _all except_ `platform.administer`, `platform.roles.assign`                                                                                                                      |
| `organisation_admin`    | Organisation Administrator    | organisation | Yes        | admin             | `admin.memberships.manage`, `admin.organisations.read`, `admin.roles.assign`, `admin.users.manage`, `admin.users.read`, `admin.workspace.access`, `audit.read`, `documents.read` |
| `management_executive`  | Management and Executive User | organisation | No         | management        | `admin.organisations.read`, `management.workspace.access`                                                                                                                        |
| `programme_admin`       | Programme Administrator       | organisation | No         | learning          | `admin.users.read`, `learning.workspace.access`                                                                                                                                  |
| `learning_admin`        | Learning Administrator        | organisation | No         | learning          | `admin.users.read`, `learning.workspace.access`                                                                                                                                  |
| `participant`           | Participant                   | organisation | No         | participant       | `documents.self.manage`, `participant.workspace.access`, `profile.self.manage`                                                                                                   |
| `student`               | Student                       | organisation | No         | participant       | `documents.self.manage`, `participant.workspace.access`, `profile.self.manage`                                                                                                   |
| `professional`          | Professional                  | organisation | No         | participant       | `documents.self.manage`, `participant.workspace.access`, `profile.self.manage`                                                                                                   |
| `faculty`               | Faculty                       | organisation | No         | faculty           | `faculty.workspace.access`, `profile.self.manage`                                                                                                                                |
| `trainer`               | Trainer                       | organisation | No         | faculty           | `faculty.workspace.access`, `profile.self.manage`                                                                                                                                |
| `master_trainer`        | Master Trainer                | organisation | No         | faculty           | `faculty.workspace.access`, `profile.self.manage`                                                                                                                                |
| `mentor`                | Mentor                        | organisation | No         | faculty           | `faculty.workspace.access`, `profile.self.manage`                                                                                                                                |
| `assessor`              | Assessor                      | organisation | No         | assessment        | `assessment.workspace.access`                                                                                                                                                    |
| `examiner`              | Examiner                      | organisation | No         | assessment        | `assessment.workspace.access`                                                                                                                                                    |
| `verification_officer`  | Verification Officer          | organisation | No         | verification      | `admin.users.read`, `documents.read`, `documents.verify`, `verification.workspace.access`                                                                                        |
| `certification_officer` | Certification Officer         | organisation | No         | certification     | `certification.workspace.access`                                                                                                                                                 |
| `employer`              | Employer                      | organisation | No         | employer          | `employer.workspace.access`                                                                                                                                                      |
| `recruiter`             | Recruiter                     | organisation | No         | employer          | `employer.workspace.access`                                                                                                                                                      |
| `institutional_partner` | Institutional Partner         | organisation | No         | partner           | `partner.workspace.access`                                                                                                                                                       |
| `commercial_admin`      | Commercial Administrator      | organisation | Yes        | commercial        | `commercial.workspace.access`                                                                                                                                                    |
| `finance_officer`       | Finance Officer               | organisation | Yes        | finance           | `finance.workspace.access`                                                                                                                                                       |
| `auditor`               | Auditor                       | organisation | No         | audit             | `admin.organisations.read`, `admin.users.read`, `audit.read`, `audit.workspace.access`                                                                                           |
| `support_admin`         | Support Administrator         | organisation | No         | support           | `admin.users.read`, `support.workspace.access`                                                                                                                                   |

## Permission catalogue

| Permission                       | Module | Privileged | Description                                                    |
| -------------------------------- | ------ | ---------- | -------------------------------------------------------------- |
| `admin.memberships.manage`       | M01    | No         | Add people to the organisation and change membership status.   |
| `admin.organisations.manage`     | M01    | Yes        | Create and update organisations.                               |
| `admin.organisations.read`       | M01    | No         | View organisation records.                                     |
| `admin.privileged_roles.assign`  | M01    | Yes        | Grant or revoke privileged organisation roles.                 |
| `admin.roles.assign`             | M01    | No         | Grant or revoke non-privileged organisation roles.             |
| `admin.users.manage`             | M01    | Yes        | Suspend, reactivate or deactivate accounts.                    |
| `admin.users.read`               | M01    | No         | View people and their memberships/roles.                       |
| `admin.workspace.access`         | M01    | No         | Open the administration workspace.                             |
| `platform.administer`            | M01    | Yes        | Full platform administration authority.                        |
| `platform.roles.assign`          | M01    | Yes        | Grant or revoke platform-scope roles (root organisation only). |
| `support.workspace.access`       | M01    | No         | Open the support workspace.                                    |
| `documents.manage`               | M02    | No         | Upload organisation-level documents.                           |
| `documents.read`                 | M02    | No         | Read documents submitted within the organisation.              |
| `documents.self.manage`          | M02    | No         | Upload and manage own documents.                               |
| `documents.verify`               | M02    | No         | Record document verification decisions.                        |
| `participant.workspace.access`   | M02    | No         | Open the participant workspace.                                |
| `profile.self.manage`            | M02    | No         | Edit own personal profile fields.                              |
| `verification.workspace.access`  | M02    | No         | Open the verification workspace.                               |
| `learning.workspace.access`      | M05    | No         | Open the learning/programme administration workspace.          |
| `faculty.workspace.access`       | M06    | No         | Open the faculty workspace.                                    |
| `partner.workspace.access`       | M07    | No         | Open the institutional partner workspace.                      |
| `assessment.workspace.access`    | M08    | No         | Open the assessment workspace.                                 |
| `certification.workspace.access` | M09    | No         | Open the certification workspace.                              |
| `employer.workspace.access`      | M12    | No         | Open the employer workspace.                                   |
| `commercial.workspace.access`    | M13    | Yes        | Open the commercial workspace.                                 |
| `finance.workspace.access`       | M13    | Yes        | Open the finance workspace.                                    |
| `management.workspace.access`    | M15    | No         | Open the management intelligence workspace.                    |
| `admin.settings.manage`          | M16    | Yes        | Change central system settings.                                |
| `audit.read`                     | M16    | No         | Read audit events.                                             |
| `audit.workspace.access`         | M16    | No         | Open the audit workspace.                                      |

## Synthetic test accounts (local development only)

Created by `supabase/seed.sql`; password `Stdp-Local-Dev-2026!`. The `.test` domain cannot receive e-mail. Never create these in production.

| E-mail                | Roles                                                                        | Purpose                                              |
| --------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| superadmin@stdp.test  | super_admin (root) + participant (STDP-PARTICIPANTS)                         | Platform administration                              |
| orgadmin@stdp.test    | organisation_admin + participant (STDP-PARTICIPANTS)                         | Organisation administration                          |
| participant@stdp.test | participant                                                                  | Ordinary participant                                 |
| faculty@stdp.test     | participant + faculty                                                        | Multi-role / workspace switching                     |
| verifier@stdp.test    | participant + verification_officer (STDP-PARTICIPANTS)                       | Document verification                                |
| uniadmin@stdp.test    | organisation_admin (DEMO-UNIVERSITY); participant-community membership ended | Cross-organisation isolation                         |
| unistudent@stdp.test  | student (DEMO-UNIVERSITY) + participant (STDP-PARTICIPANTS)                  | Cross-organisation isolation; multiple organisations |
