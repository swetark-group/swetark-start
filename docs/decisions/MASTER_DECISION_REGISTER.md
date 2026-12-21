# STDP Master Decision Register

**Last updated:** 11 December 2026 (Phase 01)
**Rules:** Original decision identifiers are preserved exactly and never renumbered. Approved decisions are not reopened, removed, simplified or modified without authorisation from the Project Authority. "Approved" (business status) is tracked independently of implementation status. Nothing is recorded as approved without evidence.

**Evidence limitation.** The wording in Part A is the wording that appears in the consolidated handover of 11 Dec 2026 (`docs/handovers/2026-12-11_STDP_CONSOLIDATED_HANDOVER.md`), which itself summarises the original approval chats. Where the original proposal text was not supplied, only the approved topic or theme is recorded. **Exact original wording for every numbered decision is still required** (see Part D).

Implementation statuses use the Master Instruction §12 vocabulary.

---

## Part A — Approved business decisions (from handovers)

### A1. Handover 01 · Section 6 — Talent Intelligence, Data Ownership and Management Dashboard

Approval evidence: explicit user approval visible in source (per consolidated handover §14).

| ID | Decision (handover wording) | Approval | Module | Implementation status | Phase 01 notes |
| --- | --- | --- | --- | --- | --- |
| 6.1 | Digital Skill Passport: comprehensive education, experience, verified external qualifications, skills, certifications, achievements and learning history. | Approved | M03 | Development Pending | Foundation only: permanent STDP person identifier (`profiles.stdp_id`, `STDP-########`). |
| 6.2 | Skill verification categories: self-declared, externally verified and Swetark-certified skills are separately classified. | Approved | M03 / M04 | Development Pending | Provenance principle applied to documents: owners cannot mark their own documents verified (DB-enforced). Skill classification not yet built. |
| 6.3 | Current competency status: show highest currently valid certification, with latest assessment and complete historical records separately available. | Approved | M03 / M09 | Development Pending | — |
| 6.4 | Employment availability: Immediate; after notice period; open to opportunities; unavailable; freelance/project; student/internship. | Approved | M02 / M12 | Development Pending | — |
| 6.5 | Availability confirmation: update upon change plus configurable periodic reconfirmation; unconfirmed availability becomes stale. | Approved | M02 / M12 | Development Pending | Central settings table exists to hold the reconfirmation period when built. |
| 6.6 | Employment preferences: industry, job role, locations, compensation, employment type, working mode, relocation willingness and joining availability. | Approved | M02 / M12 | Development Pending | — |
| 6.7 | Profile verification: field-wise verification statuses including self-declared, document-verified, institution-verified, employer-verified and Swetark-verified. | Approved | M02 | Development Pending | Document-level verification (submitted / under review / verified / rejected, verifier and time recorded server-side) exists. Field-wise statuses not yet built. |
| 6.8 | Participant history: date-wise education, employment, location, skill, certification and availability history. | Approved | M03 | Development Pending | Append-only audit trail captures every profile change; dedicated history model still required. |
| 6.9 | Geographical intelligence — **topic only; full decision wording not available.** | Approved (topic) | M15 | Requirement Identified | Exact wording required before design. |

### A2. Handover 02 · Section 10C — Configuration and Master Data Governance

Approval evidence: explicit user approval visible in source.

| ID | Decision (handover wording) | Approval | Module | Implementation status | Phase 01 notes |
| --- | --- | --- | --- | --- | --- |
| 10.83 | Central system configuration: common module for approved business rules, eligibility, operational parameters, classifications, workflows, notifications and administrative policies. | Approved | M16 | Development in Progress | `public.system_settings` is now typed (`value_type`, `category`, optional `allowed_values`), validated on every write path, changed only through `admin_set_setting()` with a mandatory reason, with change history from the audit trail. Configuration screen: `/admin/settings`. Rule *versioning* beyond the audit history and approval of configuration changes remain Phase 02 work. |
| 10.84 | Configuration over hardcoding: authorised business-rule changes without software redevelopment where suitable, while maintaining mandatory security/compliance controls. | Approved | M16 | Development in Progress | Default registration organisation/role, MFA requirement and the master-data separate-approver rule are configuration, not code. Safety controls (e.g. a privileged default role is refused) remain in code. |
| 10.85 | Master data governance: common framework for skills, industries, roles, qualifications, institutions, employers, geography, document types, verification authorities and other approved masters. | Approved | M16 / M04 | Development in Progress | Framework delivered (Phase 02, milestone 1): nine types named in the decision (skill, industry, job role, qualification, institution, employer, geography, document type, verification authority) in `master_data_types`; screen `/admin/master-data`. No records are pre-loaded by migrations. A starter skill catalogue (17 fields, 144 skills) can be loaded by `supabase/ops/starter_skill_catalogue.sql` through the normal lifecycle, at the Project Authority's request (21 Dec 2026). Bulk import and organisations/employers/institutions as governed masters (R-03) are not yet done. |
| 10.86 | Master data ownership: identified owners, administrators, reviewers and approvers with documented accountability. | Approved | M16 | Development in Progress | Stewards (owner, administrator, reviewer, approver) are assigned per master-data type, with active/inactive history. Stewardship is documented accountability today; it does not yet drive approval routing. |
| 10.87 | Master data lifecycle: Proposed, Under Review, Approved, Active, Inactive, Deprecated, Merged and Archived, where applicable, with historical references and permanent identifiers. | Approved | M16 | Development in Progress | Lifecycle implemented as a transition-rule table: Proposed → Under review → Approved → Active ↔ Inactive → Deprecated → Archived, plus Merged, with reasons and permanent history. **Reconciliation item R-03** (organisations still use `active / inactive / archived`) remains open. |
| 10.88 | Duplicate management: duplicate detection, aliases, controlled merges, historical identifier mapping and protection of transactional references. | Approved | M16 | Development in Progress | Duplicate detection (case/spacing-insensitive names and aliases), aliases, controlled merge, historical identifier resolution (`resolve_master_data_record()`), and no hard deletes. Fuzzy/phonetic matching is not implemented. |
| 10.89 | Master data amendment — **identifier only; approved text not available.** | Approved (topic) | M16 | Requirement Identified | Exact wording required. |

### A3. Handover 03 · Section 6H — Global Faculty Development Academy

Approval evidence: message explicitly approves **560 Option C decisions, 6.3301–6.3860**, and finalises Section 6H.

| ID range | Count | Approved themes (named in source) | Module | Implementation status |
| --- | --- | --- | --- | --- |
| 6.3301–6.3860 | 560 | Swetark Global Faculty Development Academy; Faculty Multiplication Model; Train-the-Trainer framework; Master Trainer role; Individual Faculty Development Plans; emerging faculty development; independent CPD/CPE credit schemes; international professional development; leadership development; faculty succession planning; progressive implementation approach. | M06 | Development Pending (Phase 06). `master_trainer`, `trainer`, `faculty`, `mentor` roles and the Faculty workspace exist as access foundations only. |

### A4. Handover 03 · Section 6I — Global Knowledge Alliance

Approval evidence: message explicitly approves **610 Option C decisions, 6.3861–6.4470**, and finalises Section 6I.

| ID range | Count | Approved themes | Module | Implementation status |
| --- | --- | --- | --- | --- |
| 6.3861–6.4470 | 610 | Swetark Global Knowledge Alliance; one organisation identity with multiple institutional relationships; external expert and visiting faculty management; institutional faculty nominations; university and professional institution partnerships; corporate knowledge partnerships; international faculty exchanges; joint programmes and certification architecture; knowledge licensing; institutional economic participation; partnership effectiveness scorecards; continuity management; progressive implementation approach. | M07 | Development Pending (Phase 06). Multi-organisation model (one identity, many memberships) is the Phase 01 foundation. "Multiple institutional relationships" for one organisation is not yet modelled. |

### A5. Handover 03 · Section 9D — Learning Progress and Milestone Management

Approval evidence: message explicitly approves **360 Option C decisions, 9.901–9.1260**, and finalises Section 9D.

| ID range | Count | Approved themes | Module | Implementation status |
| --- | --- | --- | --- | --- |
| 9.901–9.1260 | 360 | Professional Learning Progress and Milestone Management Engine; Learning Progress Policy Master; Individual Learning Progress Register; independent progress dimensions and requirement-level measurement; weighted progress and multi-level consolidation; actual execution and practical-learning integration; prior and shared learning recognition with duplicate progress protection; professional capability tracking; Professional Milestone Master and permanent milestone identifiers; individual milestone allocation and achievement validation; planned-versus-actual with original and revised baselines; progress exception management; Mandatory Requirement Control Register; completion candidate tracking; elective and alternative requirement tracking; Dynamic Progress Recalculation Engine; historical progress snapshots; completion forecasting; participant progress workspace; AI Learning Progress Assistant; Learning Progress Administration Workbench; Professional Learning Progress Quality Scorecard; management intelligence and progressive implementation. | M10 (M14 for AI) | Development Pending (Phase 08). |

### A6. Handover 03 · Section 14J — Commercial and Revenue Management

Approval evidence: message explicitly approves **360 Option C decisions, 14.3241–14.3600**.

| ID range | Count | Approved themes | Module | Implementation status |
| --- | --- | --- | --- | --- |
| 14.3241–14.3600 | 360 | Commercial and Revenue Management Command Centre; Professional Commercial Administration Policy Master; permanent identifiers subject to namespace reconciliation; commercial hierarchy and global inventory; product portfolio and pricing; packages, subscriptions, memberships; opportunities and CRM; quotations, orders, commitments; billing, invoices, receivables, collection, settlements; entitlements and fulfilment; financial assistance and sponsorship; corporate/institutional commercial administration; professional economic participation; cancellations, refunds, adjustments; revenue recognition; balance and reconciliation intelligence; profitability and unit economics; budgeting, forecasting, capacity; development value and sustainability; geographic/international/segment intelligence; Commercial KPI Master and governance scorecard; Commercial Management Action Centre; workforce planning; information protection and lifecycle governance; AI Commercial Management Assistant; Commercial Administration Workbench; Strategic Commercial Dashboard. | M13 (M14, M15) | Development Pending (Phase 10). `commercial_admin` and `finance_officer` roles exist and are **privileged**; their workspaces show no data. |

### A7. Named sections without approval evidence

| Section | Status | Notes |
| --- | --- | --- |
| Handover 03 · 6J — Faculty Administration and Management Intelligence | **Approval not evidenced** | Named as next section. Do not build until approval is supplied. |
| Handover 03 · 9E — Adaptive Learning, Capability Gaps and Remedial Learning | **Approval not evidenced** | Module M11 marked "Awaiting Approval". |

**Arithmetic (from handover):** the four numbered Handover 03 batches cover 1,890 decisions (560 + 610 + 360 + 360). This is not a programme-wide total.

---

## Part B — Project Authority instructions (binding directives)

Source: Master Instruction Phase 01 (§1–§20) and §21, issued by the Project Authority (Swetang Pandya, Chairman and Group CEO), 11 Dec 2026.

| Ref | Directive | Status |
| --- | --- | --- |
| MI-3 | Technology stack: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Supabase (Postgres, Auth, Storage, Edge Functions, RLS), GitHub, React Hook Form, Zod, TanStack Query, React Router, Vitest, Playwright, Lucide. No additional paid platforms without approval. | Implemented |
| MI-6 | Sixteen-module software register (M01–M16) — software structure only; decision IDs preserved separately. | Implemented (`src/modules/registry.ts`) |
| MI-7 | Configurable roles (24 categories); one identity with multiple memberships/roles; no duplicate accounts. | Implemented (catalogue subject to reconciliation R-01) |
| MI-8 | Database architecture principles (UUIDs, business IDs, RI, lifecycle, audit, migrations in `supabase/migrations/`, generated TS types). | Implemented for Phase 01 scope |
| MI-9 | Supabase Auth: registration, login, e-mail verification, recovery/reset, logout, sessions, protected routes, role/permission access, account status; privileged roles never self-assignable; MFA provision. | Implemented; e-mail delivery and MFA enrolment UI depend on a live Supabase project |
| MI-10 | Private storage, policies, metadata, signed URLs, controlled deletion, quarantine/malware-scanning provisions. | Implemented except malware scanning (pre-production item) |
| MI-11 | GitHub as permanent source of truth; private repo owned by Swetark Group; protected main; feature branches + PRs. | Implemented — `swetark-group/swetark-talent-development-programme` (branch protection to be enabled by an org owner) |
| MI-13 | Enterprise UI, design system, responsive layout, permission-aware navigation, no fake statistics, unimplemented modules clearly marked. | Implemented |
| MI-14 | Security requirements (RLS, least privilege, isolation tests, private buckets, no secrets in frontend, etc.). | Implemented and tested for Phase 01 scope; environment separation & backups pending platform access |
| MI-21 | Single unified application under one permanent URL; Vercel; dev/preview/prod; HTTPS + custom domain; auth redirect URLs; controlled deployment. | Application side implemented (single SPA, deep-link-safe routing, `vercel.json`). **Deployment deferred by Project Authority instruction (11 Dec 2026).** Supabase `stdp-dev` live. |

---

## Part C — Technical decisions taken in Phase 01

Routine engineering decisions within the approved stack. Items marked ⚑ are flagged for Project Authority awareness/approval.

| ID | Decision | Rationale |
| --- | --- | --- |
| TD-001 | TypeScript 7 with **oxlint** (the current Vite template default) instead of ESLint. ⚑ | typescript-eslint does not yet support TypeScript 7; the Vite team ships TS 7 + oxlint together. Linting is free and local. |
| TD-002 | Supabase CLI v3 project config is `supabase/config.jsonc` (CLI-generated) rather than `config.toml`. ⚑ | Current CLI format; adapting the Master Instruction structure is technically justified (§11). |
| TD-003 | Access model: `profiles` 1:1 `auth.users`; `organisation_memberships` → `membership_roles` → `roles` → `role_permissions` → `permissions`. Platform-scope roles only via the root organisation. | Single identity, many roles (MI-7); organisation segregation (MI-8). |
| TD-004 | Role assignments and memberships are never deleted; revocations are recorded and immutable. | History preservation (Handover 01 §6.8 principle; MI-8). |
| TD-005 | Separation of duties: nobody may change their own roles, memberships or account status (DB-enforced). | Handover §13 acceptance criterion on self-approval. |
| TD-006 | Privileged roles (org admin, commercial, finance, platform) grantable only by platform-level authority. | Least privilege; privilege escalation prevention. |
| TD-007 | Optional MFA (aal2) requirement for privileged permissions via `security.require_mfa_for_privileged_access` (default off until enrolment is live). | MI-9 MFA provision without locking out administrators before enrolment exists. |
| TD-008 | Profiles use `ON DELETE RESTRICT` against `auth.users`: people are deactivated, not deleted. | History preservation. A governed privacy-erasure procedure is a pending requirement (R-05). |
| TD-009 | Append-only `audit_events` written by trigger; immutable even for privileged sessions. | MI-14 audit trails. |
| TD-010 | Role/permission catalogue is changed by migration only in Phase 01 (read-only via API). | Smallest attack surface until governed approval workflows (Phase 02). |
| TD-011 | Permanent person ID `STDP-########` from a non-cycling sequence. | Handover 01 §6.1 permanent identity. Format subject to Authority confirmation (R-02). |
| TD-012 | Documents: no overwrite/delete via API; withdrawal is a status. Owner cannot verify own document. | Controlled deletion (MI-10); verification provenance (6.2/6.7). |
| TD-013 | Browser receives only the anon/publishable key; the app refuses to start if a secret key is configured. | MI-14. |
| TD-014 | Database tests run on plain PostgreSQL via a Supabase compatibility shim when Docker is unavailable, and on a real Supabase stack in CI. | Allows verifiable RLS testing in any environment. |
| TD-015 | Hosting on Vercel with SPA rewrites and security headers (`vercel.json`). | MI-21 (hosting decided by §21). Deployment deferred (11 Dec 2026). |
| TD-016 | Migrations applied to Supabase through the Supabase connector; migration history versions aligned with repository file versions. | Keeps `supabase db push` consistent with the repository. |
| TD-017 | `stdp-dev` hosts synthetic data only; region ap-southeast-2 (set at project creation). ⚑ | Production region to be chosen deliberately for data residency (R-09). |
| TD-018 | Master-data lifecycle rules live in a table (`master_data_transition_rules`) enforced by a trigger on every write path, plus an RPC that checks permission, reason and separate approver. | Configuration over hardcoding (10.84); the database stays the authority. Interpretation of 10.87: rejection/withdrawal is Archived; returned proposals go back to Proposed. ⚑ |
| TD-019 | Maker–checker: the proposer cannot approve their own proposal while `masterdata.require_separate_approver` is true (default). | Segregation of duties (TD-005); administrators can switch it off for a single-administrator period. ⚑ |
| TD-020 | Master data is platform-wide (not per organisation). Organisation-level roles may *propose* and *read*; only platform roles approve, manage and merge. | Single shared catalogue; prevents organisations changing shared references. ⚑ |
| TD-021 | Archived records are readable by everyone only if they were once approved; rejected/withdrawn proposals stay private to their proposer and readers. | Avoids leaking rejected proposals while keeping historical references readable. |
| TD-022 | Aliases and stewards are retired by status, never deleted. A merged record keeps its identifier and points to the survivor; its name becomes an alias of the survivor. | Historical identifier mapping (10.88); history preservation. |
| TD-023 | Settings are changed only through `admin_set_setting()` (reason ≥ 5 characters); direct `UPDATE` by API roles was revoked. `audit_events.change_reason` records the reason. | Accountability for configuration changes (MI-14). |
| TD-024 | Names are unique per type (and per parent for hierarchical types) after case/whitespace normalisation; fuzzy matching deferred. | Simple, explainable duplicate control for the first framework milestone. |
| TD-025 | Invitations never create accounts. Existing people are added directly; unknown e-mail addresses get a pending invitation (30 days) applied only after the address is confirmed. Platform roles are never invited. | Prevents role hijack through unconfirmed sign-up; keeps self-registration separate from authority. |
| TD-026 | Privileged organisation roles are granted through an approval request. Requester, approver and target person must differ; approver needs a platform `admin.privileged_roles.assign` role; decisions carry a reason. | Maker–checker for powerful roles. |
| TD-027 | Notifications are in-app only. E-mail needs an external provider (new paid service) and is not approved. | Supabase's built-in mailer sends authentication e-mails only. |
| TD-028 | Orphan uploads are removed only by an administrator with `admin.storage.cleanup`, with a reason, after a logged request; no scheduled job. | Project Authority choice (admin-run report plus manual clean-up). |
| TD-029 | Passport entries are revised, not edited: a revision supersedes the earlier version, which stays on record; withdrawing hides but never deletes. A revision starts unverified. | Decision 6.8 and acceptance criterion "profile revisions preserve historical details". |
| TD-030 | Verification is per field and append-only; the latest decision per field is current; no decision means self-declared. A person can never verify their own passport. Document-level verification needs a verified linked document. | Decision 6.7. |
| TD-031 | "Swetark-certified" skill status is reserved for the certification module; Phase 03 derives only self-declared and externally verified. "Swetark-verified" is a separate verification level. | Avoids presenting a verification as a certification (decision 6.2). |
| TD-032 | Stale availability is computed from the last confirmation and a configurable period; the stated status is never overwritten. | Decisions 6.4–6.5 and the acceptance criterion on stale availability. |
| TD-033 | A passport is attached to the person's first active participant-role membership; institution verification therefore covers that organisation only. Multi-organisation passports are a later refinement. | Simplest safe tenancy rule for Phase 03; needs Project Authority review. |
| PD-04.1 | PROPOSED, not an approved decision: a competency framework lists approved skills with a required level 1–5 and weight; participants self-declare a level; a claim counts as "met (verified)" only when a verifier has confirmed it. | Phase 04 built under the Project Authority's instruction of 12 Dec 2026; needs approval of wording. |
| PD-05.1 | PROPOSED: programmes are a published catalogue of courses and the skills (with level) they develop. | Phase 05, same basis. |
| PD-05.2 | PROPOSED: participants request enrolment; an administrator of their organisation (never themselves) approves or declines with a reason; capacity is enforced on approval; withdrawal keeps history. | Phase 05, same basis. |
| PD-05.3 | PROPOSED: course progress is recorded by an administrator, not self-reported. | Phase 05, same basis. |
| PD-06.1 | PROPOSED: faculty apply (tier faculty / trainer / master trainer / mentor); an administrator approves, rejects, suspends or reactivates (never their own); only active faculty can be allocated; suspension ends allocations. | Phase 06, Project Authority instruction of 12 Dec 2026; needs approval of wording. |
| PD-07.1 | PROPOSED: a partnership links a partner organisation to Swetark (type, term, status) and to programmes; visiting faculty carry an active partnership; one open partnership per organisation and type. | Phase 06, same basis. |
| PD-08.1 | PROPOSED: assessments belong to a programme with a pass mark; an assessor of the participant's organisation (never the participant) records results for an active enrolment; a correction supersedes and keeps the earlier result. | Phase 07, Project Authority instruction of 12 Dec 2026; needs approval of wording. |
| PD-08.2 | PROPOSED: an assessment can carry multiple-choice questions; one timed attempt per enrolment; the database scores it and records the result (scaled to the assessment maximum) as an auto-scored assessment result; the answer key is revealed only after submission; questions cannot change once an attempt exists; an assessor may void an attempt to allow a retake. | Phase 13, Project Authority instruction of 12 Dec 2026; needs approval of wording. |
| PD-09.1 | PROPOSED: a certificate needs every course completed and every published assessment passed; the issuer is never the holder; skills and levels are snapshotted; revocation needs a reason; revoked/expired certificates certify nothing. | Phase 07, same basis. |
| PD-09.2 | PROPOSED: certified skills show as "Swetark-certified" provenance and count as verified in competency gaps; current competency status = highest valid certification + latest assessment (closes Phase 03 gap for 6.3). | Phase 07, same basis. |
| PD-10.1 | PROPOSED: progress is a count of recorded course completions, passed assessments and reached milestones; course/assessment milestones are derived, manual milestones are recorded by an administrator (never for themselves). | Phase 08, Project Authority instruction of 12 Dec 2026; needs approval of wording. |
| PD-12.1 | PROPOSED: an employer sees a participant only after that participant consents to that employer (explicitly or by applying); consent is withdrawable and history is kept; the employer sees name, availability and levels on only the skills its own opportunity requires; unavailable participants are not shown. | Phase 09, Project Authority instruction of 12 Dec 2026; needs approval of wording and privacy review (R-05). |
| PD-12.2 | Interview scheduling (M12): shortlisted or offered applications only; applicant notified and can export to a calendar. **Proposed.** | Proposed | migration 0037 |
| PD-07.4 | Partner report (M07): per-programme counts of the partner's own nominees through nomination, enrolment, completion and certification. **Proposed.** | Proposed | migration 0038 |
| PD-15.5 | More KPI measures (M15): enrolments completed, session places attended, optional programme scope; fixed list, no free-form formulas. **Proposed.** | Proposed | migration 0039 |
| PD-05.6 | Session reminders (M05): manual in-app reminder to booked participants, once per 12 hours per session. **Proposed.** | Proposed | migration 0039 |
| PD-15.4 | Management trends (M15): manual snapshots of the overview, private to the person who saved them; no forecast. **Proposed.** | Proposed | migration 0037 |
| PD-13.1 | PROPOSED: invoices are issued with a fixed number and total; payments are recorded manually (no gateway), cannot exceed the outstanding balance, are reversed (never deleted) with a reason, and must be reconciled by someone other than the recorder; amounts stay in their own currency. | Phase 10, Project Authority instruction of 12 Dec 2026; needs approval of wording and a finance review. |
| PD-11.1 | PROPOSED: reminders are in-app, run on demand by an administrator (no background job, no e-mail provider), based on recorded facts, not repeated within 7 days, and every run is logged. | Phase 11, Project Authority instruction of 12 Dec 2026; needs approval of wording. |
| PD-15.1 | PROPOSED: the management overview shows only counts and sums of recorded data for the organisations the caller manages; money only with commercial access, per currency, unconverted; empty data shows zeros. | Phase 12, Project Authority instruction of 12 Dec 2026; needs approval of wording. |

---

## Part D — Open reconciliation items and missing information

| ID | Item | Needed from |
| --- | --- | --- |
| R-01 | Reconcile the 24 provisional role names and their permission sets with the approved handovers. | Project Authority / handover owners |
| R-02 | Confirm the STDP person identifier format and any organisation-code conventions (namespace reconciliation, cf. 14J). | Project Authority |
| R-03 | Apply the 10.87 master-data lifecycle when organisations/institutions/employers become governed master data. | Phase 02 design |
| R-04 | Supply exact original wording for all numbered decisions (6.3301–6.4470, 9.901–9.1260, 14.3241–14.3600) and the remaining Section 6 / 10C decisions, including 6.9 and 10.89. | Original Option C proposal documents / chat exports |
| R-05 | Privacy and compliance requirements (e.g. India DPDP Act 2023, GDPR for international participants), retention periods and erasure procedure. | Legal / compliance |
| R-06 | Approval status of Sections 6J and 9E. | Project Authority |
| R-07 | Official brand assets (logo, colours, typography). | Swetark Group |
| R-08 | Confirm production domain `stdp.swetark.com`. | Swetark Group |
| R-09 | Choose the production Supabase region (data residency; `stdp-dev` is in ap-southeast-2). | Project Authority / compliance |

| PD-14.1 | Study assistant uses Claude and ChatGPT (Project Authority choice, 12 Dec 2026) through a server-side function; question only, no personal data; off during exams; 30 a day; nothing stored but usage. **Proposed design, not an approved numbered decision.** | Proposed | docs/deployment/AI_ASSISTANT.md |
| PD-05.2 | Course sessions: dated, online/in person/hybrid, optional active-faculty facilitator, cancelled with a reason, never deleted. **Proposed, not an approved numbered decision.** | Proposed | migration 0024 |
| PD-05.3 | Learning pathways: ordered programmes, advisory only (do not block enrolment). **Proposed, not an approved numbered decision.** | Proposed | migration 0024 |
| PD-01.2 | E-mail copies of notifications through Resend (Project Authority choice, 12 Dec 2026); administrator-run sending, 48-hour expiry, per-person opt-out. **Proposed, not an approved numbered decision.** | Proposed | docs/deployment/EMAIL.md |
| PD-05.4 | Session booking: active enrolment required, seat limit, cancel before start; attendance marked after start by the facilitator or an enrolment manager (never by the participant). **Proposed, not an approved numbered decision.** | Proposed | migration 0026 |
| PD-09.5 | Public certificate verification by random code; shows name, programme, dates, status only. **Proposed (chosen by the Project Authority in chat), not an approved numbered decision.** | Proposed | migration 0027 |
| PD-08.3 | Shuffle question and option order per attempt. **Proposed.** | Proposed | client |
| PD-05.7 | Enrolment without administrator approval (M05): a person with an approved profile is enrolled and active at once when they press Enrol now; capacity is enforced at that moment; the draft invoice still follows; administrators no longer approve or decline enrolments. Changes PD-05.2 on the Project Authority's request. **Proposed.** | Proposed | `request_enrolment` |
| PD-05.8 | Automatic session reminders (M05, background job): the daily job reminds everyone with a booked place the day before a scheduled session (India calendar day), once per session, in the app only; independent of the manual reminder button. **Proposed.** | Proposed | `session_reminders_run_due`, `run-jobs` |
| PD-08.9 | Final exam attempts (M08): at most 3 attempts per person, at least 2 days between attempts (counted from when the last attempt was submitted), voided attempts not counted, enrolling again does not reset them; mock tests stay unlimited. The wording "best score counts" was removed from the screens at the Project Authority's request (what is recorded is unchanged). Replaces "unlimited attempts until passed" in PD-08.4 on the Project Authority's request. **Proposed.** | Proposed | `start_exam`, `my_exam_limits` |
| PD-08.8 | Exam instructions page: choosing Begin exam opens an instructions page (number of questions, time allowed, what the question-number colours mean, where the timer is); further instructions (open book, answers saved as chosen, no negative marking, pass mark and automatic certificate, retakes, do not leave the page); an "I have read and understood" tick box; the Start exam button works after five minutes and the exam clock starts only when it is pressed. The five-minute wait is enforced on screen only. **Proposed.** | Proposed | front end only |
| PD-08.7 | Mark for review without answering: in exams and mock tests any question can be marked for review with or without an answer; the question number turns red when marked and unanswered (blue when marked and answered, green when only answered); the submit confirmation counts them. Marks stay in the student's browser. **Proposed.** | Proposed | front end only |
| PD-08.6 | Exam timer: final exams use the time limit set per course (blank = untimed; GC and GIFT CITY set to 100 minutes on the Project Authority's answer); mock tests are optionally timed at the student's choice; the server keeps the clock, answers are refused after time is up, the screen auto-submits at zero and warns at 10, 5 and 1 minutes. **Proposed.** | Proposed | `set_mock_test_timer` |
| PD-08.4 | Open-book exams; MCQs uploaded per chapter; final exam of N (e.g. 100) random questions drawn evenly across chapters, different per participant and attempt; unlimited attempts, best score counts; mock tests by chapter; green/blue/plain question navigator. **Proposed** from the Project Authority's chat answer; pass mark and time limit unconfirmed. | Proposed | migration 0031 |
| PD-08.5 | One-window course builder: create a course with N chapters, each with a PDF (private storage, 25 MB, one current file, replacements kept) and an MCQ CSV, plus the final exam, from Administration → Course builder; everything editable later; participants read the PDF only while enrolled. Editing a question retires it and records a corrected copy. **Proposed** from the Project Authority's chat request (15 Dec 2026). | Proposed | migration 0044 |
| PD-08.5 | Final exam is generated automatically from the uploaded question bank (no manual exam creation); a repeat attempt shows new questions where the bank allows and reshuffles. **Proposed** from the Project Authority's chat instruction; pass mark 50% confirmed in chat. | Proposed | migration 0032 |
| PD-03.8 | Employer verification: the participant asks a named employer organisation to confirm an entry (the request is the consent); an employer user sees only requests for their organisation and confirms or disputes; recorded as the employer-verified level. **Proposed** from the Project Authority's choice in chat. | Proposed | migration 0033 |
| PD-03.9 | Geographical intelligence (6.9): counts of participants, skills and certificates by country and region from the participant's own profile; no individual locations; groups under 3 hidden. **Proposed** from the Project Authority's choice in chat. | Proposed | migration 0033 |
| PD-11.1 | Adaptive learning (M11): weak chapters from the participant's own answers (under 60% over at least 5 questions), practice mock tests, skill gaps with programme suggestions. **Proposed** on the Project Authority's instruction of 14 Dec 2026; M11 approval itself is not evidenced. | Proposed | migration 0034 |
| PD-15.3 | KPI scorecards (M15): fixed measure catalogue, administrator-entered targets, actuals counted from records. **Proposed** from the Project Authority's choice in chat. | Proposed | migration 0034 |
| PD-13.1 | Programme fee price list (M13); an invoice can be drafted from an enrolment fee. No price is built in; administrator-entered. **Proposed** from the Project Authority's instruction in chat. | Proposed | migration 0035 |
| PD-13.2 | Tax rates (M13) entered by an administrator; tax added at issue (subtotal x rate, 2 places). **Proposed.** | Proposed | migration 0035 |
| PD-13.3 | Quotations (M13): draft, sent, accepted or declined by the participant, converted to a draft invoice. **Proposed.** | Proposed | migration 0035 |
| PD-13.4 | Credit notes (M13) approved by Super Administrator only, never the requester; limited to the outstanding amount. **Proposed** from the Project Authority's answer. | Proposed | migration 0035 |
| PD-13.5 | Refund records (M13), manual, approved by Super Administrator only, limited to the payment less earlier refunds. **Proposed** from the Project Authority's answer. | Proposed | migration 0035 |
| PD-13.6 | Invoice discounts (M13): a percent or a fixed amount per invoice with an optional reason, set on a draft by finance staff, taken off before tax and fixed on issue. **Proposed** from the Project Authority's request. | Proposed | migration 0040 |
| PD-13.7 | Draft invoice on enrolment approval (M13): the programme fee fills the line automatically; never issued automatically; billed by the organisation that holds the fee. **Proposed** from the Project Authority's answer. | Proposed | migration 0040 |
| PD-13.8 | Courses free for students (M13): a course can be marked free for students; a student signs up (or asks later) with the institution, an administrator checks and approves, which grants the Student role; an approved student's enrolment in such a course drafts a zero-amount invoice, everyone else pays the fee. Nobody can make themselves a student. The request carries the institution, the course and an uploaded ID card kept in a private bucket (retention rule still to be decided). **Proposed** from the Project Authority's chat request; NOT an approved numbered decision. | Proposed | migration 20270114 |
| PD-13.9 | Profile approval before enrolment (M13/M03): every new sign-up starts with a pending profile; everyone can see all published courses on a Courses page, but cannot enrol until an administrator (permission `admin.roles.assign`) approves the profile; "My learning" shows only the courses a person is enrolled in. Existing accounts were approved when this was introduced. Approving a student request also approves the profile. Nobody approves their own profile. **Proposed** from the Project Authority's request and answer in chat. | Proposed | migration 20270116 |
| PD-09.6 | Automatic certificate (M09): passing the FINAL exam (the drawn paper, pass mark 50) issues the certificate at once, with no administrator approval; the enrolment becomes completed; the participant is notified. One certificate per enrolment. The earlier rule that every course be marked completed by an administrator (PD-09.1) is not applied to this automatic path; the manual issue path still exists. The certificate design is to be supplied by the Project Authority (same for all courses; only participant name, course name and date change); a plain placeholder is used until then. **Proposed** from the Project Authority's request in chat. | Proposed | migration 20270116 |
| PD-09.7 | Certificate designs (M09): the certificate is a design picture with the participant name, course name and date written on it; an administrator with `certification.manage` keeps several designs, picks one default, and may give a course its own; a course without one uses the default. The first design was supplied by the Project Authority. **Proposed** from the Project Authority's request in chat. | Proposed | migration 20270117 |
| PD-10.5 | Learning streak (M10): consecutive UTC days with a submitted mock test or exam, current and longest, shown on My learning; counted only from recorded submissions. **Proposed.** | Proposed | `my_activity_streak` |
| PD-11.3 | Practise my mistakes (M11): a mock test drawn only from questions the person's latest recorded answer to was wrong; a question leaves the pool once answered right. **Proposed.** | Proposed | `start_mock_test_from_mistakes` |
| PD-13.10 | "Fees not paid" tag (M13): an issued or part-paid invoice with a balance after payments, credit notes and refunds, or (for staff only) a draft invoice with an amount above zero; zero-amount and void invoices excluded; the person, finance readers (with amount) and enrolment managers (flag only) can see it. **Proposed.** | Proposed | `fees_not_paid` |
| PD-13.11 | Subscriptions (M13): a finance user records a repeating charge (typed-in amount, monthly/quarterly/half-yearly/yearly, start and optional end date) and drafts one invoice per started billing period by hand; a period is invoiced once only; the draft is never issued automatically; cancelling stops new periods. No automatic recurring invoices (background jobs on hold) and no payment gateway. **Proposed** from the Project Authority's instruction in chat. | Proposed | `create_subscription`, `create_subscription_invoice`, `subscription_periods` |
| PD-13.12 | Revenue recognition (M13): a report of how much of each issued invoice counts as revenue in a period: net of tax and discount, reduced in proportion by approved credit notes, spread evenly by day over a service period or counted on the issue date when none is set. A report, not accounting entries; the policy must be confirmed by finance. **Proposed.** | Proposed | `revenue_recognition`, `set_revenue_schedule` |
| PD-13.13 | Student status renewal and ID card removal (M13): approved student status lasts 12 months (length assumed, to be confirmed); a student may send a renewal in the last 30 days or after it ends; the ID card photo is deleted 6 months after the request is decided, the decision and a "removed on" date are kept. **Proposed.** | Proposed | `my_student_status`, `student_id_cards_due_count`, `run-jobs` |
| PD-13.14 | Automatic draft invoices for subscriptions (M13, background job): a finance user switches a subscription to automatic with a number of days to pay; the daily job drafts (never issues) one invoice per new billing period that starts after the switch, as that person, once per period; earlier periods are not back-filled. **Proposed.** | Proposed | `set_subscription_auto_invoice`, `subscription_invoices_run_due`, `run-jobs` |
| PD-13.15 | Online payment of issued invoices (M13): the addressee pays the outstanding balance of an issued or part-paid INR invoice through Razorpay (provider not final; provider-neutral records, one adapter); a payment is recorded only after the provider confirms it; late or excess payments are flagged for finance; refunds stay manual; switched on by a Super Administrator. **Proposed.** | Proposed | `online_payments`, `payments` Edge Function, `src/services/payments.ts` |
| PD-15.7 | Free-form KPI formulas (M15): a management user defines a measure as one operation (plus, minus, times, divided by) over the counted measures, with a second measure or a number, optionally times 100 as a percentage. Nothing typed is run as code; figures are counted from recorded data; dividing by zero gives no result. A formula is removed and re-created, not edited. No targets on formulas yet. **Proposed.** | Proposed | `save_kpi_formula`, `kpi_formula_values` |
| PD-15.8 | Forecasting (M15): a management user sees, for one organisation and one counted measure, the actual monthly figures for the last 6, 12 or 24 complete months and a three-month straight-line estimate fitted through them. The estimate is labelled as an estimate, needs at least 6 complete months of actual history, never goes below zero, and is calculated on screen, not stored or recorded. **Proposed.** | Proposed | `kpi_monthly_history` |
| PD-16.1 | Background jobs (M16): named jobs, each with an on/off switch (default off, only a Super Administrator changes it), a Run now button and a run log; a daily schedule calls an Edge Function with a secret held in Vault. First two jobs: ID card clean-up and student status ending notices. **Proposed.** | Proposed | `background_jobs`, `background_job_runs`, `run-jobs` |
| PD-16.2 | Scheduled exports (M16): a person with management access schedules the management overview, KPI scorecard or geography report weekly or monthly; a daily background job saves a copy of the figures (as that person sees them) inside the app, to download as CSV or PDF. Private to the owner; copies are never changed or removed; no e-mail delivery. **Proposed.** | Proposed | `scheduled_exports`, `scheduled_export_files`, `run-jobs` |
| PD-15.6 | PDF export (M15): the management overview, KPI scorecard and geography report can be downloaded as a PDF table (A4 landscape) made in the browser from the figures on screen; nothing is calculated for the PDF. Scheduled or e-mailed exports are not built. **Proposed** from the Project Authority's choice in chat. | Proposed | `src/lib/pdf.ts` |
| PD-13.8 | Tax rates shared by every organisation (M13): a rate with no organisation can be chosen on any organisation's invoice or quotation; set and retired by a Super Administrator only. Organisation-specific rates still work. **Proposed** from the Project Authority's answer. | Proposed | migration 0041 |
| PD-05.5 | Session waiting list (M05): join when full; the longest-waiting person with an active enrolment is booked automatically on a cancellation. **Proposed.** | Proposed | migration 0036 |
| PD-11.2 | Trainer-assigned remedial plans (M11): chapter, note, optional due date; participant marks done. No AI. **Proposed.** | Proposed | migration 0036 |
| PD-12.1 | Saved opportunity searches (M12): keyword, working mode, employment type; up to 20 per participant. **Proposed.** | Proposed | migration 0036 |
| PD-06.2 | Faculty levels; Trainer/Master Trainer need a valid Faculty Academy certificate; recorded promotions. **Proposed.** | Proposed | migration 0028 |
| PD-07.3 | Partner workspace, nominations, joint-programme contribution; nominees enrol normally. **Proposed.** | Proposed | migration 0029 |
| PD-10.4 | Progress weights, 14-day exceptions, reminders, snapshots and trend; no forecasting. **Proposed.** | Proposed | migration 0030 |
