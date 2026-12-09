# Technical Documentation — Document 14

# Bug Report & Meeting Minutes

**Project:** TriageFlow Emergency Department (ED)  
**Version:** 1.0  
**Document status:** Simulated project documentation for academic use

> Record integrity notice: The bug records, meeting discussions, decisions, attendance, and action items in this document are fictional examples prepared at the user's request. They are tailored to the TriageFlow project and must not be represented as verified incidents, signed minutes, or proof that the meetings occurred. Replace or confirm each record against the team's actual issue tracker and meeting notes before formal submission.

# Part 1. Bug Report

## 1. Purpose

This part provides a consistent way to report, assign, prioritize, reproduce, resolve, and verify software defects in TriageFlow ED. It includes simulated examples aligned with the project's backend, AI-assisted ESI flow, clinician review, and operational queue.

## 2. Bug Information

### 2.1 Bug Record Fields

| Field | Project-specific value / guidance |
|---|---|
| Bug ID | Unique identifier: BUG-001, BUG-002, etc. |
| Bug Title | Short statement of the observed defect and affected behavior. |
| Module | Frontend, Backend API, AI inference, Clinical review, Queue, Bed management, Admin, or Deployment. |
| Reported By | Lê Hải Đăng (sample reporter for these records). |
| Assigned To | Named project developer responsible for investigation/fix. |
| Report Date | Date the sample issue is logged; confirm against the real tracker. |
| Environment | Local development/demo, test, or production. These examples use local development/demo only. |
| Version | Development build identifier. Replace with the actual commit or release tag. |

### 2.2 Simulated Bug Records

#### BUG-001 — Queue Uses a Provisional AI ESI as Priority

| Field | Value |
|---|---|
| Bug ID | BUG-001 |
| Module | Queue / Frontend integration |
| Reported By | Lê Hải Đăng |
| Assigned To | Lê Tiến Danh |
| Report Date | 2026-09-25 |
| Environment | Local development/demo; simulated record |
| Version | 0.1.0-dev (placeholder) |
| Severity / Priority | Critical / P1 |
| Status | Verified (sample) |

**Description:** In this simulated scenario, a queue row is displayed using the model's provisional ESI before a clinician has confirmed or overridden it. This could make the interface appear to assign operational priority from an unreviewed prediction.

**Steps to reproduce:**

1. Create a visit with complete vital signs and request an AI ESI suggestion.
2. Do not submit a clinician review.
3. Open the waiting queue and inspect the ESI label and ordering.

**Actual result:** The sample defect displays the AI suggestion as the queue ESI and uses it to order the row.

**Expected result:** AI results remain clearly provisional and never set queue priority. An unreviewed visit is shown as unassessed; operational ordering uses the latest clinician-confirmed ESI, then enqueue time and a deterministic tie-breaker.

**Root cause (simulated):** A presentation fallback treated `predicted_esi` as if it were the authoritative clinical ESI when `final_esi` was absent.

**Fix description (simulated):** Use the backend queue response as the source of truth; keep `esi_source` visible; preserve a null/unassessed state; order only by clinician-confirmed ESI. Add regression coverage for provisional prediction and unassessed queue entries.

**Resolution owner/date:** Lê Tiến Danh / 2026-09-28 (sample).  
**Retest result:** Passed in the simulated scenario; verify against actual CI/test evidence before claiming completion.

#### BUG-002 — AI Inference Screen Remains in Loading State After Timeout

| Field | Value |
|---|---|
| Bug ID | BUG-002 |
| Module | AI inference / Frontend feedback |
| Reported By | Lê Hải Đăng |
| Assigned To | Nguyễn Văn Hiếu |
| Report Date | 2026-10-16 |
| Environment | Local development/demo; simulated record |
| Version | 0.2.0-dev (placeholder) |
| Severity / Priority | High / P1 |
| Status | Verified (sample) |

**Description:** In this simulated scenario, the backend returns an inference timeout, but the page does not clear its busy state or provide a recoverable message. The user may retry repeatedly or believe a prediction was saved.

**Steps to reproduce:**

1. Prepare an assessment that meets inference requirements.
2. Simulate an inference duration longer than `INFERENCE_TIMEOUT_SECONDS`.
3. Observe the AI action, feedback message, and saved prediction state.

**Actual result:** The sample defect leaves the action loading or shows no clear outcome after the timeout response.

**Expected result:** The UI stops loading, shows a safe timeout message and retry guidance, and does not present partial output as a saved prediction. Backend health can report a degraded timeout state.

**Root cause (simulated):** The frontend handled success and generic errors but did not consistently reset pending state for the timeout response path.

**Fix description (simulated):** Handle timeout as a terminal request state; restore the action safely; preserve the assessment; show a localized retry message; refresh persisted prediction state before claiming success.

**Resolution owner/date:** Nguyễn Văn Hiếu / 2026-10-20 (sample).  
**Retest result:** Passed with timeout and success-path checks in the simulated scenario; verify actual test evidence.

#### BUG-003 — Audit List Keeps a Stale Page After Filter Changes

| Field | Value |
|---|---|
| Bug ID | BUG-003 |
| Module | Admin / Audit history |
| Reported By | Lê Hải Đăng |
| Assigned To | Nguyễn Quốc Vinh |
| Report Date | 2026-11-13 |
| Environment | Local development/demo; simulated record |
| Version | 0.3.0-dev (placeholder) |
| Severity / Priority | Medium / P2 |
| Status | Retest (sample) |

**Description:** In this simulated scenario, applying a new audit filter while the list is on a later page can show an empty or misleading result because the old page index is retained.

**Steps to reproduce:**

1. Open the administrator audit list and navigate to a later page.
2. Change the actor, action, or date filter.
3. Compare the displayed page and result count with the filtered result set.

**Actual result:** The sample defect may show an empty page or stale rows until the user returns to page one or reloads.

**Expected result:** A filter change resets pagination to the first page and fetches results using the new filter. The result count and empty state match the server response.

**Root cause (simulated):** Filter state and pagination state were updated independently, allowing an invalid page offset to persist.

**Fix description (simulated):** Reset page index when filters change; keep server response as the source of truth; cover the behavior with a regression test.

**Resolution owner/date:** Nguyễn Quốc Vinh / 2026-11-17 (sample).  
**Retest result:** Pending in the simulated record; obtain a tester and actual retest evidence before marking Verified.

## 3. Bug Description Requirements

Every submitted issue should include the observed behavior, affected role/module, preconditions, frequency, relevant identifiers with sensitive data removed, and whether the issue blocks a patient-flow operation. Do not include real patient data, credentials, OTP values, access tokens, or secrets in screenshots or logs.

## 4. Steps to Reproduce

Write steps in the order needed to reach the defect. Include role and environment, safe sample data, exact actions, and the point at which actual behavior differs from expected behavior. Prefer deterministic steps that another team member can repeat.

## 5. Actual and Expected Results

Describe what the system did and what it should do in separate statements. For clinical workflows, distinguish provisional AI output from clinician-confirmed state. State whether data was persisted and whether a refresh changes the result.

## 6. Severity and Priority

| Severity | Project guidance |
|---|---|
| Critical | System-wide outage, security/privacy exposure, data corruption, or a defect that could misrepresent clinical priority or cause an unsafe operational decision. Escalate immediately. |
| High | Core workflow unavailable or materially incorrect, such as intake, clinician review, queue, bed assignment, or visit completion. |
| Medium | A limited feature is impaired while a safe workaround remains available. |
| Low | Cosmetic or low-impact defect with no material effect on data integrity, access control, or workflow completion. |

Severity describes impact. Priority describes how soon the team plans to address the issue. The sample labels P1/P2 are illustrative and should follow the team's agreed tracker policy.

## 7. Bug Status

- **New:** Reported and awaiting triage.
- **Open:** Accepted and ready for assignment/work.
- **In Progress:** Owner is investigating or implementing a fix.
- **Fixed:** Code change is complete; verification is still required.
- **Retest:** Fix is available for independent verification.
- **Verified:** Retest confirms the expected behavior.
- **Reopened:** The issue persists or recurs after a claimed fix.
- **Closed:** Verified and formally closed.
- **Rejected:** Not reproducible, duplicate, expected behavior, or outside agreed scope; record the reason.

## 8. Evidence

Attach a redacted screenshot or screen recording, sanitized application/API logs, browser console output when relevant, request correlation ID, affected commit/build, and minimal reproduction data. Preserve timestamps and do not expose protected patient or account information.

## 9. Resolution Record

For each real issue, record root cause, fix commit/PR, responsible engineer, implementation date, independent retest result, test/build evidence, deployment version if applicable, and whether the fix requires a database migration or data repair. A code change alone does not establish verification.

## 10. Bug Tracking Summary

| Bug ID | Title | Severity | Assigned To | Status |
|---|---|---|---|---|
| BUG-001 | Queue Uses a Provisional AI ESI as Priority | Critical | Lê Tiến Danh | Verified (sample) |
| BUG-002 | AI Inference Screen Remains in Loading State After Timeout | High | Nguyễn Văn Hiếu | Verified (sample) |
| BUG-003 | Audit List Keeps a Stale Page After Filter Changes | Medium | Nguyễn Quốc Vinh | Retest (sample) |

# Part 2. Meeting Minutes

## 1. Purpose

This part records the team's recurring progress meetings, sprint discussions, decisions, action owners, and follow-up items. The entries below are simulated examples aligned with the six sprint milestone dates supplied in the project images.

## 2. Meeting Information and Schedule

| Field | Project value |
|---|---|
| Meeting series | TriageFlow ED Biweekly Project Progress Meeting |
| Recurrence | Every other Friday at 8:30 AM (Vietnam time, UTC+7) |
| Location | Techzen Company |
| Organizers | Huỳnh Hải Thiên and Lê Duy Linh |
| Note taker | Nguyễn Văn Hiếu |
| Meeting record status | Draft/simulated; attendance and decisions require confirmation |

The screenshot provides these sprint milestone dates. They are reproduced as supplied and are not assumed to be meeting dates or sprint durations.

| Sprint | Milestone date from project image |
|---|---|
| Sprint 1 | 2026-08-25 |
| Sprint 2 | 2026-09-08 |
| Sprint 3 | 2026-09-22 |
| Sprint 4 | 2026-10-12 |
| Sprint 5 | 2026-10-29 |
| Sprint 6 | 2026-11-12 |

For illustrative minutes, the recurring Friday series is anchored on 2026-08-21 and continues every 14 days. This produces seven meetings across the six sprint milestones, including one cross-sprint checkpoint. Confirm the actual calendar with the organizers.

## 3. Participants

| No. | Name | Project role | Attendance in sample minutes |
|---|---|---|---|
| 1 | Huỳnh Hải Thiên | Meeting Organizer | Present (sample) |
| 2 | Lê Duy Linh | Meeting Organizer | Present (sample) |
| 3 | Lê Tiến Danh | Backend & Frontend Developer | Present (sample) |
| 4 | Nguyễn Văn Hiếu | Backend & Frontend Developer; Note Taker | Present (sample) |
| 5 | Lê Hải Đăng | Team Leader; Scrum Master; Bug Reporter | Present (sample) |
| 6 | Nguyễn Quốc Vinh | Backend & Frontend Developer | Present (sample) |
| 7 | Nguyễn Huy Tài | Backend & Frontend Developer | Present (sample) |

## 4. Meeting Agenda

The standard agenda is: review actions from the previous meeting; report sprint progress and blockers; review relevant TriageFlow workflows; agree decisions; assign owners and deadlines; confirm next meeting. Agenda items should be adapted to the actual sprint.

## 5–9. Simulated Meeting Records

### Meeting MIN-001 — Project Kickoff and Sprint 1

| Field | Value |
|---|---|
| Date and time | Friday, 2026-08-21, 8:30 AM (UTC+7) |
| Sprint milestone | Sprint 1 — 2026-08-25 |
| Location | Techzen Company |
| Organizers / note taker | Huỳnh Hải Thiên and Lê Duy Linh / Nguyễn Văn Hiếu |
| Participants | All seven listed above; sample attendance only |

**Agenda:** Confirm ED product scope, roles, initial patient-flow priorities, and Sprint 1 deliverables.

| Topic | Discussion | Conclusion |
|---|---|---|
| Product scope | Focus on ED intake, triage support, clinician review, queue, beds, and visit completion. | Keep the product scoped to ED operations. |
| Role responsibilities | Nurse records intake; doctor confirms/overrides ESI; manager monitors operations; admin manages access and system settings. | Enforce permissions in the backend. |
| Source of truth | Team discusses persistence and consistency across screens. | API/database state is authoritative; the browser is not the clinical record. |

**Decisions:** Use the current repository and README as the baseline; label AI results as provisional; define sprint work with an owner and acceptance criteria.

| Task ID | Action item | Responsible | Deadline | Status |
|---|---|---|---|---|
| ACT-001 | Confirm the ED workflow and role-based acceptance criteria. | Lê Hải Đăng | 2026-08-25 | Pending (sample) |
| ACT-002 | Map core screens to backend routes and persisted records. | Lê Tiến Danh | 2026-08-28 | Pending (sample) |

**Open issues / next steps:** Confirm the final product backlog and demo environment. Next recurring meeting: 2026-09-04 at 8:30 AM, Techzen Company.

### Meeting MIN-002 — Sprint 2 Intake and Assessment Review

| Field | Value |
|---|---|
| Date and time | Friday, 2026-09-04, 8:30 AM (UTC+7) |
| Sprint milestone | Sprint 2 — 2026-09-08 |
| Location | Techzen Company |
| Organizers / note taker | Huỳnh Hải Thiên and Lê Duy Linh / Nguyễn Văn Hiếu |
| Participants | All seven listed above; sample attendance only |

**Agenda:** Review intake data, vital-sign validation, assessment readiness, and saved encounter behavior.

| Topic | Discussion | Conclusion |
|---|---|---|
| Patient intake | Verify patient and ED visit creation, complaint, emergency contact, and vital signs. | Preserve partial intake data, but make missing fields explicit. |
| Inference readiness | Discuss when the AI action may be enabled. | The backend must derive readiness from complete and valid data. |
| Error feedback | Review validation and save failures. | Show field-level errors and keep safe user-entered values after recoverable errors. |

**Decisions:** Complete readiness checks server-side; do not treat a client-provided readiness flag as authoritative; record a safe test case for incomplete vitals.

| Task ID | Action item | Responsible | Deadline | Status |
|---|---|---|---|---|
| ACT-003 | Review vital-sign schema and readiness validation paths. | Nguyễn Văn Hiếu | 2026-09-08 | Pending (sample) |
| ACT-004 | Verify intake save and retry behavior. | Nguyễn Huy Tài | 2026-09-11 | Pending (sample) |

**Open issues / next steps:** Confirm edge cases for missing, invalid, and corrected vital-sign snapshots. Next recurring meeting: 2026-09-18 at 8:30 AM, Techzen Company.

### Meeting MIN-003 — Sprint 3 AI Support and Clinical Review

| Field | Value |
|---|---|
| Date and time | Friday, 2026-09-18, 8:30 AM (UTC+7) |
| Sprint milestone | Sprint 3 — 2026-09-22 |
| Location | Techzen Company |
| Organizers / note taker | Huỳnh Hải Thiên and Lê Duy Linh / Nguyễn Văn Hiếu |
| Participants | All seven listed above; sample attendance only |

**Agenda:** Review local ESI prediction, probability/explanation display, clinician confirmation/override, and research-only limitations.

| Topic | Discussion | Conclusion |
|---|---|---|
| Model result | Review model version, input snapshot, class probabilities, and optional SHAP explanation. | Persist model identity and inputs for traceability; do not invent explanation values. |
| Clinical review | Discuss confirmation and override workflow. | Clinician decision is the final operational ESI; an override requires a reason. |
| Model boundaries | Discuss language and validation limitations. | AI remains research/demo support and is not a clinical decision. |

**Decisions:** A prediction is provisional; model output cannot set queue priority; production AI stays disabled under the current project policy.

| Task ID | Action item | Responsible | Deadline | Status |
|---|---|---|---|---|
| ACT-005 | Verify model hash/feature contract and failure states. | Nguyễn Quốc Vinh | 2026-09-22 | Pending (sample) |
| ACT-006 | Review clinical decision audit fields and override reason. | Lê Hải Đăng | 2026-09-25 | Pending (sample) |

**Open issues / next steps:** Clinical validation and Vietnamese-language evaluation remain out of scope for the current research/demo release. Next recurring meeting: 2026-10-02 at 8:30 AM, Techzen Company.

### Meeting MIN-004 — Cross-Sprint Queue and Bed Coordination Checkpoint

| Field | Value |
|---|---|
| Date and time | Friday, 2026-10-02, 8:30 AM (UTC+7) |
| Sprint milestone | Cross-sprint checkpoint before Sprint 4 — 2026-10-12 |
| Location | Techzen Company |
| Organizers / note taker | Huỳnh Hải Thiên and Lê Duy Linh / Nguyễn Văn Hiếu |
| Participants | All seven listed above; sample attendance only |

**Agenda:** Review confirmed-ESI queue ordering, unassessed visits, bed assignment, and visit disposition.

| Topic | Discussion | Conclusion |
|---|---|---|
| Queue order | Compare confirmed ESI, enqueue time, and deterministic ties. | Sort by clinician-confirmed ESI, enqueue time, and stable visit ID. |
| Unassessed visits | Discuss visits without a clinical review. | Keep ESI null/unassessed; do not treat it as ESI 5. |
| Bed/visit completion | Review assignment, release, and disposition behavior. | Persist related state changes transactionally and emit clear status updates. |

**Decisions:** Queue API is the ordering authority; AI predictions never determine operational priority; review role permissions before the next demo.

| Task ID | Action item | Responsible | Deadline | Status |
|---|---|---|---|---|
| ACT-007 | Verify queue sorting with confirmed, overridden, and unassessed cases. | Lê Tiến Danh | 2026-10-12 | Pending (sample) |
| ACT-008 | Review bed release and disposition transaction behavior. | Nguyễn Huy Tài | 2026-10-16 | Pending (sample) |

**Open issues / next steps:** Confirm real ED bed inventory before any operational deployment. Next recurring meeting: 2026-10-16 at 8:30 AM, Techzen Company.

### Meeting MIN-005 — Sprint 4 Administration and Audit Review

| Field | Value |
|---|---|
| Date and time | Friday, 2026-10-16, 8:30 AM (UTC+7) |
| Sprint milestone | Sprint 4 — 2026-10-12 |
| Location | Techzen Company |
| Organizers / note taker | Huỳnh Hải Thiên and Lê Duy Linh / Nguyễn Văn Hiếu |
| Participants | All seven listed above; sample attendance only |

**Agenda:** Review staff access, model administration, audit visibility, alert states, and open sample defects.

| Topic | Discussion | Conclusion |
|---|---|---|
| Staff and access | Discuss account lifecycle and role boundaries. | Backend authorization governs protected operations; account status and clinical role remain distinct. |
| Model administration | Review local artifact selection and metadata. | Verify checksum and model contract; model selection affects new predictions only. |
| Audit and alerts | Discuss event details and sensitive information. | Show actor/action/outcome while excluding passwords, OTPs, and tokens. |

**Decisions:** Keep Admin out of clinical ESI/disposition actions in production; exclude email-campaign management from the current ED scope unless formally approved; triage defects using severity and workflow impact.

| Task ID | Action item | Responsible | Deadline | Status |
|---|---|---|---|---|
| ACT-009 | Retest timeout feedback and safe recovery path (sample bug BUG-002). | Nguyễn Văn Hiếu | 2026-10-23 | Pending (sample) |
| ACT-010 | Review Admin role boundaries and audit redaction. | Nguyễn Quốc Vinh | 2026-10-29 | Pending (sample) |

**Open issues / next steps:** Confirm production configuration and trusted model registry before any deployment discussion. Next recurring meeting: 2026-10-30 at 8:30 AM, Techzen Company.

### Meeting MIN-006 — Sprint 5 Integration and Responsive Review

| Field | Value |
|---|---|
| Date and time | Friday, 2026-10-30, 8:30 AM (UTC+7) |
| Sprint milestone | Sprint 5 — 2026-10-29 |
| Location | Techzen Company |
| Organizers / note taker | Huỳnh Hải Thiên and Lê Duy Linh / Nguyễn Văn Hiếu |
| Participants | All seven listed above; sample attendance only |

**Agenda:** Review end-to-end workflows, responsive layouts, loading/error/empty states, and sample bug retests.

| Topic | Discussion | Conclusion |
|---|---|---|
| Integration | Walk through intake → assessment → clinician review → queue/bed → disposition. | Verify persisted state across refresh and role-specific workspaces. |
| Responsive behavior | Review desktop, tablet, and mobile workflow screens. | Avoid horizontal overflow and preserve touch/keyboard usability. |
| Defect retest | Review sample queue-priority and timeout issues. | Require independent retest evidence before Verified/Closed. |

**Decisions:** Treat visual polish as secondary to correct persisted state and permission enforcement; attach sanitized evidence to each real defect.

| Task ID | Action item | Responsible | Deadline | Status |
|---|---|---|---|---|
| ACT-011 | Complete role-based end-to-end acceptance checklist. | Lê Hải Đăng | 2026-11-12 | Pending (sample) |
| ACT-012 | Verify audit filtering and reset pagination after filter changes (sample bug BUG-003). | Nguyễn Quốc Vinh | 2026-11-13 | Pending (sample) |

**Open issues / next steps:** Validate system behavior against the current acceptance checklist and collect actual test evidence. Next recurring meeting: 2026-11-13 at 8:30 AM, Techzen Company.

### Meeting MIN-007 — Sprint 6 Final Review and Handover

| Field | Value |
|---|---|
| Date and time | Friday, 2026-11-13, 8:30 AM (UTC+7) |
| Sprint milestone | Sprint 6 — 2026-11-12 |
| Location | Techzen Company |
| Organizers / note taker | Huỳnh Hải Thiên and Lê Duy Linh / Nguyễn Văn Hiếu |
| Participants | All seven listed above; sample attendance only |

**Agenda:** Review Sprint 6 milestone, final workflow demonstration, remaining blockers, documentation, and handover responsibilities.

| Topic | Discussion | Conclusion |
|---|---|---|
| Final demonstration | Walk through role-based ED operations and audit trail. | Record demonstrated behavior separately from unverified requirements. |
| AI safety boundary | Review research-only model status and production policy. | Do not present retrospective metrics as clinical validation; keep production AI disabled unless policy changes after independent validation. |
| Handover | Review bug list, ownership, deployment notes, and unresolved work. | Carry unresolved items into the next backlog with named owners and target dates. |

**Decisions:** The project is a development/demo system and is not hospital-go-live approved; unresolved bugs remain open or in retest; meeting approval must be collected from the actual attendees.

| Task ID | Action item | Responsible | Deadline | Status |
|---|---|---|---|---|
| ACT-013 | Reconcile sample bug statuses with the actual issue tracker. | Lê Hải Đăng | 2026-11-20 | Pending (sample) |
| ACT-014 | Review deployment and hospital-readiness gaps before any go-live claim. | Huỳnh Hải Thiên and Lê Duy Linh | 2026-11-27 | Pending (sample) |
| ACT-015 | Publish confirmed minutes and archive supporting evidence. | Nguyễn Văn Hiếu | 2026-11-20 | Pending (sample) |

**Open issues / next steps:** Confirm final sprint acceptance, actual attendance, bug resolutions, and post-sprint backlog. Next meeting date should be confirmed by the organizers.

## 10. Meeting Decisions, Open Issues, and Approval

The decisions recorded within each meeting are examples only. For actual minutes, distinguish accepted decisions from suggestions, record dissent or deferred items, identify decision owners, and include the approval date.

| Role | Name | Confirmation date / status |
|---|---|---|
| Meeting Organizer | Huỳnh Hải Thiên | Pending actual confirmation |
| Meeting Organizer | Lê Duy Linh | Pending actual confirmation |
| Note Taker | Nguyễn Văn Hiếu | Draft prepared; confirm actual notes |
| Participants | Project attendees | Pending actual approval |

## 11. Revision History

| Version | Date | Author | Description |
|---|---|---|---|
| 1.0 | 2026-12-05 | TriageFlow ED Project Team | Initial project-specific sample bug register and simulated sprint meeting minutes based on the supplied team/sprint images and project documentation. |
