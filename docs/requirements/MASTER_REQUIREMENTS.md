# STDP Master Requirements

**Sources:** `docs/handovers/` (consolidated handover; Master Instruction Phase 01 §1–§20; §21).
**Companion:** approved business decisions with IDs are in `docs/decisions/MASTER_DECISION_REGISTER.md`. This file organises requirements by area and distinguishes **Approved** (evidenced business decisions), **Directed** (Project Authority instruction) and **Proposed** (engineering proposal awaiting confirmation).

## 1. Product scope (Approved / Directed)

STDP is a unified, AI-enabled professional talent ecosystem — **not merely an LMS** — covering registration, permanent professional identity and Digital Skill Passport, verification, competency intelligence, development planning, theoretical and practical learning, progress and milestones, assessment and certification, employment opportunities, continuing professional development and recertification, faculty development, institutional alliances, commercial and revenue operations, governance, configurable master data, management dashboards and AI-assisted workflows, nationally and internationally.

## 2. Platform requirements (Directed — §3, §8–§11, §21)

| #    | Requirement                                                                                                                            | Phase 01 status                                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| P-01 | Single unified web application, single permanent URL, single Supabase backend, single auth system, single repository                   | Application implemented; deployment blocked (access)           |
| P-02 | Common login/registration; role-based dashboard after sign-in; workspace switching without extra accounts                              | Implemented                                                    |
| P-03 | All routes work on direct access/refresh; responsive on desktop/laptop/tablet/mobile                                                   | Implemented; tested (Playwright desktop + mobile)              |
| P-04 | Vercel deployment with dev/preview/prod, HTTPS, custom domain, auth redirect URLs, controlled production branch                        | Configuration prepared; execution blocked (access)             |
| P-05 | Supabase Auth: registration, e-mail verification, login, recovery/reset, logout, sessions, account status, MFA provision               | Implemented in app; e-mail delivery requires live project/SMTP |
| P-06 | Privileged roles never self-assignable                                                                                                 | Implemented and tested                                         |
| P-07 | PostgreSQL with UUIDs, business IDs, RI, lifecycle, audit, effective dating, migrations reproducible from clean DB, generated TS types | Implemented for Phase 01 entities; tested                      |
| P-08 | Private Supabase Storage with policies, metadata, signed URLs, controlled deletion; malware scanning before production                 | Implemented except scanning                                    |
| P-09 | GitHub as permanent record; protected main; PR workflow; CI                                                                            | Repository and CI prepared locally; GitHub blocked (access)    |
| P-10 | Security from day one (RLS everywhere, least privilege, isolation tests, no secrets in frontend, audit, synthetic data only)           | Implemented and tested                                         |

## 3. Functional requirements by module

Business requirements with approval evidence are referenced by decision ID. Items without evidence are **Proposed** and must be reconciled before build.

| Module                      | Requirement areas                                                                                                                  | Approval evidence                       | Target phase          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- | --------------------- |
| M01 Administration          | Organisations, users, roles/permissions, approval workflows, audit, notifications                                                  | Directed (§6)                           | 01–02                 |
| M02 Participants            | Registration, profiles, education, employment, preferences (6.6), availability (6.4–6.5), documents, field-wise verification (6.7) | Approved 6.4–6.7                        | 01, 03                |
| M03 Skill Passport          | Permanent identity (6.1), provenance classes (6.2), current competency (6.3), history (6.8)                                        | Approved 6.1–6.3, 6.8                   | 03                    |
| M04 Skills & Competency     | Skill/industry/job-role masters (10.85), frameworks, gap analysis                                                                  | Approved 10.85 (masters); rest Directed | 04                    |
| M05 Learning                | Programmes, courses, curricula, pathways, theoretical/practical learning                                                           | Directed                                | 05                    |
| M06 Faculty                 | Global Faculty Development Academy                                                                                                 | Approved 6.3301–6.3860                  | 06                    |
| M07 Partnerships            | Global Knowledge Alliance                                                                                                          | Approved 6.3861–6.4470                  | 06                    |
| M08 Assessment              | Configuration, banks, exams, evaluation                                                                                            | Directed                                | 07                    |
| M09 Certification           | Master, issuance, validity, renewal, revocation; current vs historical (6.3)                                                       | Approved 6.3; rest Directed             | 07                    |
| M10 Progress & Milestones   | Progress engine                                                                                                                    | Approved 9.901–9.1260                   | 08                    |
| M11 Adaptive & Remedial     | Gaps, remediation, pathways                                                                                                        | **Not evidenced (9E)**                  | 08 (pending approval) |
| M12 Employers               | Opportunities, matching, placements; availability/preferences                                                                      | Approved 6.4–6.6; rest Directed         | 09                    |
| M13 Commercial              | Commercial and revenue management                                                                                                  | Approved 14.3241–14.3600                | 10                    |
| M14 AI                      | Assistants with human approval for consequential actions; no fake AI                                                               | Directed; AI assistants named in 9D/14J | 11                    |
| M15 Management intelligence | Dashboards, KPI master, scorecards; geographic intelligence (6.9)                                                                  | Approved 6.9 (topic)                    | 12                    |
| M16 Governance              | Central configuration (10.83–10.84), master data governance (10.85–10.89), audit, backups                                          | Approved 10.83–10.89                    | 01–02                 |

## 4. Critical acceptance criteria (from consolidated handover §13)

1. Skill Passport distinguishes claim provenance and certificate validity.
2. Profile revisions preserve history and evidence. _(Phase 01: audit trail on profiles.)_
3. Stale availability does not erase prior status.
4. Master-data merges preserve IDs and relational integrity.
5. Users cannot approve their own restricted master-data or financial changes. _(Phase 01: enforced for roles, memberships, account status, document verification.)_
6. Milestones never double-count reused achievements.
7. Original plan baselines remain retrievable after revision.
8. Certification shows current status separately from expired/historical.
9. Orders, invoices, payments, entitlements, refunds and balances reconcile.
10. AI outputs are traceable to permissions and records; suggestions never bypass approval.
11. Dashboard metrics are defined and reconciled with source records. _(Phase 01: admin dashboard shows only live counts — no sample data.)_

## 5. Duplicates, conflicts and gaps identified

| Type          | Finding                                                                                                       | Handling                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Duplicate     | Employment availability/preferences appear under M02, M03 and M12                                             | Single data owner (M02/M03 participant record); M12 consumes it               |
| Duplicate     | AI assistants named in 9D (progress) and 14J (commercial) and as M14                                          | M14 provides the shared AI platform; feature assistants live in their modules |
| Overlap       | "Organisation identity with multiple institutional relationships" (6I) vs Phase 01 single `organisation_type` | Phase 06 must add a relationship model; organisation identity stays single    |
| Conflict risk | 10.87 lifecycle states vs Phase 01 `record_status` (active/inactive/archived)                                 | Reconciliation item R-03                                                      |
| Gap           | Exact wording for 1,890+ approved decisions                                                                   | R-04                                                                          |
| Gap           | Privacy/compliance regime, retention, erasure                                                                 | R-05                                                                          |
| Gap           | Approval status of 6J and 9E                                                                                  | R-06                                                                          |
| Gap           | Brand assets; production domain confirmation                                                                  | R-07, R-08                                                                    |
