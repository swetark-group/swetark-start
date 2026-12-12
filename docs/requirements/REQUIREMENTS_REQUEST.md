# What STDP needs from the Project Authority to finish every module

The handover says which decision ranges are approved but, apart from Section 6.1–6.8 and 10.83–10.88, **does not contain their wording**. Each module below can be built as soon as its wording is supplied. Please send the original approved proposal text (copy from the chat, a document, or a spreadsheet), with the decision numbers.

Status key: **Built** = in the app and tested · **Needs wording** = approved range exists, text missing · **Needs decision** = a business decision is required.

| Phase | Module | Status | What to send | Decision source named in the handover |
|---|---|---|---|---|
| 01–02 | M01 Administration, M16 Governance | Built (see HANDOFF) | **R-01** confirm the 24 role names and permissions; **R-02** confirm the person ID format `STDP-########`; **10.89** wording; **R-03** if organisations should follow the master-data lifecycle | MI §6–7, 10.83–10.89 |
| 03 | M02 Participant, M03 Skill Passport | Built, except below | Wording of **6.9** (geographical intelligence); decide how a person with several organisations gets one passport (TD-033) | 6.1–6.9 |
| 04 | M04 Skill and Competency Intelligence | Needs wording | Skill taxonomy and levels, competency model, gap rules, how skills relate to roles and programmes | not stated (6.3 touches competency status) |
| 05 | M05 Professional Learning | Needs wording | Programme / course / module structure, requirements, enrolment rules, delivery modes, practical work | 6.3861–6.4470 (Section 6I) is the nearest named range |
| 06 | M06 Faculty, M07 Institutional Partnerships | Needs wording | Faculty qualification and succession rules; partnership, nomination, agreement and licence rules | 6.3301–6.3860 (6H) and 6.3861–6.4470 (6I) |
| 07 | M08 Assessment, M09 Certification | Needs wording | Assessment types and grading, certification validity and renewal, certificate numbering and verification | not stated |
| 08 | M10 Progress, M11 Adaptive Learning | M10 needs wording; **M11 approval not evidenced** | Weighted progress and milestone rules; whether Section 9E is approved (**R-06**) | 9.901–9.1260 (9D); 9E |
| 09 | M12 Employer and Employment | Needs wording | Employer onboarding, opportunities, matching, what employers may see | 6.4–6.6 (availability, preferences, already built on the participant side) |
| 10 | M13 Commercial and Revenue | Needs wording and **finance sign-off** | Catalogue, pricing, orders, subscriptions, invoices, payments, refunds, tax; payment-provider choice (a new paid service) | 14.3241–14.3600 (14J) |
| 11 | M14 AI and Automation | Needs wording and **approval of an AI provider** | Which assistants, which data each may use, approval rules; an AI provider is a new paid service | 9D, 14J |
| 12 | M15 Management Intelligence | Needs wording | Definitions of every dashboard metric and who may see which | Section 6 (management dashboard) |
| all | Production readiness | Needs decisions | **R-05** privacy and compliance (DPDP Act 2023, GDPR), retention and erasure; **R-09** production region; hosting choice; production Supabase project (paid); e-mail provider (paid); backup and monitoring plan; domain `stdp.swetark.com` | Master Instruction §14–15 |

## How to send it
1. Paste or attach the text per decision range (any format: Word, PDF, spreadsheet, chat export).
2. Send one module at a time, in phase order, if that is easier. Phase 04 is next.
3. For each module, also say who approves and who verifies in practice (which role), so permissions match your organisation.

## What I will not do without it
Invent business rules, mark a module complete because a screen exists, or use real participant data in development.
