# TriageFlow ED

# USER INTERFACE DESIGN DOCUMENT

**Document purpose:** Project-specific UI/UX reference for the TriageFlow Emergency Department system.
**Design source:** [TriageFlow — Full UI/UX Design System in Figma](https://www.figma.com/design/58kuwNszm92d88NB5MmeKm/TriageFlow-%E2%80%94-Full-UI-UX-Design-System?node-id=1-135)
**Product scope:** Emergency Department (ED) operations; browser-based web application.

> This document combines the Figma design board with the current application routes, README, implementation, and CSS tokens. The Figma board is the visual reference. The current code and project requirements define implemented behavior. Where they differ, the difference is called out instead of presenting a design-only screen as a delivered feature.

## 1. Introduction

### 1.1 Purpose

This document describes the user interface, design conventions, screen responsibilities, and interaction rules for TriageFlow ED. It helps the project team design, implement, review, and maintain a consistent interface across the nurse, doctor, manager, and administrator workspaces.

### 1.2 Scope

The product supports the Emergency Department patient journey: registration, triage assessment, clinician review, queue coordination, ED bed assignment, and disposition when the ED visit ends. It also includes role-based access, staff administration, audit history, alerts, and research-model administration.

The product is an ED operations application. It is not a hospital-wide HIS/EMR, inpatient, ICU, medication, billing, or insurance system. The ESI model is a research/demo aid; it does not replace clinical judgment. A provisional AI prediction must remain visually distinct from a clinician-confirmed ESI.

### 1.3 Design Objectives

- Make each role's next action easy to find while keeping access limited to its permissions.
- Keep patient, visit, triage assessment, queue, bed, and disposition information consistent across workspaces.
- Make AI status, provisional results, clinical confirmation, and override reasons visibly distinct.
- Show loading, empty, validation, error, and success states for important workflows.
- Support desktop, tablet, and mobile use without horizontal overflow or inaccessible controls.
- Use the Figma design as the intended visual reference while keeping documented behavior aligned with the current API and database source of truth.

## 2. Interface Conventions

### 2.1 Roles and Platforms

The application is a responsive web app. Users access a role-specific workspace after signing in. The backend enforces authorization for protected actions; hiding a control in the interface is not an authorization boundary.

| Role | Workspace | Main responsibilities | Access notes |
|---|---|---|---|
| Nurse | `/{role}/...` (`/nurse`) | Register a patient/ED visit, enter triage information and vital signs, request an AI suggestion when eligible, and coordinate care. | Intake permission is required. |
| Doctor | `/{role}/...` (`/doctor`) | Review the ED queue and patient history, inspect AI explanation when available, and confirm or override ESI with a reason. | Clinical ESI confirmation/override belongs to the clinician workflow. |
| Manager | `/{role}/...` (`/manager`) | Monitor ED dashboard, queue, beds, alerts, and staffing information. | May administer staff groups where authorized; does not receive production clinical decision permissions. |
| Admin | `/{role}/...` (`/admin`) | Manage staff accounts and access, review audit history and system/model status, and navigate authorized workspaces. | Production Admin cannot confirm ESI or complete clinical disposition actions. Admin clinical permissions are limited to development/test configuration. |

Supported responsive review sizes are 1440 × 1000 (desktop), 834 × 1112 (tablet), and 390 × 844 (mobile), as recorded in the Sprint 5 acceptance review. Layouts should reflow to a single column on small screens and avoid horizontal scrolling.

### 2.2 Main Workflow

1. A staff member signs in and is directed to an authorized workspace.
2. A nurse registers a patient and ED visit, records the presenting complaint and required clinical information, and saves the assessment.
3. The nurse requests an AI ESI suggestion only when the required vital signs are complete and valid. The result is provisional and includes model status, probabilities, and SHAP explanation when available.
4. A doctor reviews the patient, confirms or overrides ESI, and records the required reason for an override. The queue uses the confirmed clinical priority, not an unconfirmed AI suggestion.
5. Authorized staff coordinate the ED queue and bed assignment. Bed and queue changes are persisted and reflected in the shared workspace.
6. A clinician completes the ED visit by recording a disposition. The visit leaves the active queue and its bed is released as part of the operation.
7. Managers monitor operational indicators and alerts. Administrators manage accounts, access, audit records, and the research-model selection/status.

### 2.3 Design References

Primary source: [TriageFlow — Full UI/UX Design System (Figma)](https://www.figma.com/design/58kuwNszm92d88NB5MmeKm/TriageFlow-%E2%80%94-Full-UI-UX-Design-System?node-id=1-135).

The Figma board overview exposes 14 design frames. The following inventory maps the visible frames to the project workflows and current implementation. Frame labels retain an ellipsis where the Figma overview itself truncates the title.

| Figma frame | Project screen/workflow | Current project mapping |
|---|---|---|
| 01 — Auth & Login | Sign in and session entry | `/dang-nhap` |
| 02 — Nurse Intake & CCC… | Patient registration and triage intake | Nurse/Admin intake routes under `/{role}/tiep-nhan/...` |
| 03 — Nurse & Manager Bed… | ED bed map and assignment | `/{role}/giuong` |
| 04 — Doctor Queue & SH… | Doctor queue and clinical review | `/doctor/hang-doi`, `/doctor/luot-cap-cuu/{visit_code}` |
| 05 — ED Manager Live Op… | ED operational dashboard | `/manager/bang-dieu-khien` |
| 06 — Admin AI Model Switch… | Research-model selection, validation, hash/status | `/admin/mo-hinh-ai` |
| 07 — Admin Email Campaign… | Email campaign administration shown on the Figma board | **Design reference only:** email campaigns are not part of the current ED product scope documented in `README.md`; do not treat this frame as an approved feature without a product decision. Account and OTP email delivery remain in scope. |
| 08 — Staff Portal & Account… | Staff account and access administration | `/admin/nguoi-dung`, staff profile routes, password flows |
| 09 — Forgot & Reset Pass… | Password recovery and reset | `/quen-mat-khau` and the associated OTP/reset flow |
| 10 — Nurse Triage Queue… | Nurse triage and patient queue | `/{role}/hang-doi`, intake and visit detail |
| 11 — Doctor AI Support &… | AI support, medical history, and clinician review | `/doctor/ho-tro-ai`, `/doctor/luot-cap-cuu/{visit_code}` |
| 12 — ED Manager Critical… | ED alerts and time-sensitive operational monitoring | `/{role}/canh-bao` where authorized; confirm the complete frame title/content in Figma before adding new behavior. |
| 13 — Admin Staff Directory… | Staff directory and staff groups | `/admin/nguoi-dung` and staff profile/group routes |
| 14 — Admin Audit Logs &… | Administrative audit history | `/admin/nhat-ky` |

The Figma board includes screens that may represent design exploration or a broader template. The email campaign frame is explicitly outside the currently documented ED workflow. Other truncated frame titles should be opened in Figma before using their exact names in a presentation or requirements baseline.

### 2.4 Design Specifications

- Use the frame ID and screen name from Figma when recording a screen review. Keep Figma links at the frame level when the exact node link is available.
- Document each screen's purpose, role, route, required data, primary actions, validation, loading/empty/error/success states, and access restrictions.
- Use Vietnamese for the current application interface text. Keep domain labels consistent: ED visit, triage assessment, confirmed ESI, provisional AI suggestion, queue, bed, and disposition.
- Keep the source data and clinical state in the backend/API. Do not document local browser storage as the source of truth.
- Do not expose demo credentials, real patient data, passwords, OTP values, or private session details in screenshots or design annotations.

## 3. Design System

### 3.1 Color Palette

The active UI token values below are taken from `frontend/src/app/globals.css`. The Figma board visually uses a clinical teal accent with dark navigation, light content surfaces, and high-contrast status colors. The implementation currently defaults to a light teal sidebar; review this difference against the Figma frames when finalizing visual parity.

| Token / color | Hex value | Usage |
|---|---|---|
| Ink | `#102A2E` | Main text and foreground |
| Muted ink | `#5B7378` | Secondary text |
| Clinical teal | `#0F6B6D` | Primary actions, links, and selected states |
| Deep teal | `#0A4F52` | Stronger primary emphasis |
| Mist | `#E7F1F1` | Secondary surface and selected backgrounds |
| Surface | `#F7FBFB` | Main page background |
| Line | `#C9D9D9` | Borders and dividers |
| Urgent | `#C62828` | Urgent/destructive emphasis |
| ESI 1 | `#B71C1C` | Highest acuity / immediate priority |
| ESI 2 | `#E65100` | High acuity |
| ESI 3 | `#F9A825` | Moderate acuity |
| ESI 4 | `#2E7D32` | Lower acuity |
| ESI 5 | `#1565C0` | Lowest acuity |
| Sidebar default | `#F2F8F8` | Current implementation's light navigation surface |

ESI colors must always appear with a text label or accessible name; never rely on color alone. Do not use green or blue to imply a clinician decision unless the accompanying status text confirms it.

### 3.2 Typography

| Text style | Current implementation | Usage |
|---|---|---|
| UI/body | Segoe UI, Arial, sans-serif | Forms, tables, labels, and general text |
| Display/heading | Segoe UI, Arial, sans-serif | Page and section headings |
| Monospace | Cascadia Code, Consolas, monospace | Identifiers and technical values where needed |

An older prototype note lists Sora and IBM Plex Sans. The active `globals.css` declares Segoe UI/Arial, so use the active token unless the Figma/UI implementation is intentionally updated and agreed by the team.

### 3.3 Spacing and Layout

- Use the existing Tailwind spacing scale, workspace container, shared cards, and responsive grid utilities.
- Keep forms grouped by patient identity, emergency contact, visit/arrival, and clinical assessment.
- Use dense tables for queue, staff, and audit data, with responsive alternatives for narrow screens.
- The active radius token is `0.625rem` (10 px); use shared component radius utilities rather than one-off values.
- Avoid horizontal overflow. At small viewport widths, stack panels and actions vertically and allow tables to use an accessible compact/list treatment.

### 3.4 Icons and Illustrations

Use the existing Lucide React icons and custom navigation icons in the frontend. Icons must accompany visible labels or accessible names for critical actions. Use illustrations only where they clarify a state; do not use decorative imagery that competes with patient or queue information.

### 3.5 UI Components

#### 3.5.1 Buttons

Use shared Button variants for primary, secondary, destructive, and quiet actions. Provide disabled and busy states. High-impact operations such as completing an ED visit or overriding ESI must state the consequence and require the appropriate confirmation/reason.

#### 3.5.2 Input Fields

Use shared labeled inputs and schema validation. Show field-level errors next to the field, preserve the entered values after a recoverable error, and associate instructions/errors programmatically with the input.

#### 3.5.3 Cards

Use cards to group patient summaries, KPI values, model status, and workflow panels. Keep their heading and action hierarchy consistent.

#### 3.5.4 Navigation

Use the shared role-aware sidebar and header. Highlight the active location, expose only authorized navigation items, and retain a usable collapsed/mobile navigation state.

#### 3.5.5 Dialogs and Modals

Use dialogs for focused confirmations or short decisions. Include a clear title, explicit cancel/confirm actions, keyboard support, and focus handling. Do not make a dialog the only place where a critical clinical warning is communicated.

#### 3.5.6 Other Components

- **ESI badge:** show the ESI level and whether it is provisional or clinician-confirmed.
- **Queue row/card:** show patient/visit identity, confirmed priority, waiting time, and current state.
- **Bed tile:** show bed code, zone, occupancy, and relevant patient/ESI summary without relying on color alone.
- **Model status panel:** show active model, version/hash status, readiness/degraded state, and latest safe error detail.
- **Feedback banner/toast:** use clear loading, success, warning, and error language with accessible status roles.

## 4. Interface Design

### 4.1 Authentication and Account Recovery

**Figma references:** Frames 01 and 09.
**Routes:** `/dang-nhap`, `/quen-mat-khau`, and the password reset/change flow.

The login screen authenticates staff against the backend. The browser session uses an httpOnly cookie; access tokens must not be stored in localStorage. Password recovery uses a time-limited email OTP. A newly provisioned staff account must change its temporary password at first login.

| Field/action | Type | Design requirement | Target/behavior |
|---|---|---|---|
| Email/username | Text input | Persistent label; validate required format | Submit login or recovery request |
| Password | Password input | Mask input; support reveal only if designed accessibly | Submit credentials; show safe failure message |
| OTP | One-time code input | Clearly show expiry and resend state | Verify recovery request |
| Sign in / Continue | Primary button | Busy and disabled states | Route user to authorized workspace |
| Forgot password | Link/button | Accessible name and focus state | Open recovery flow |

Never include real credentials, OTPs, or active session values in design screenshots.

### 4.2 Nurse Intake and Triage

**Figma references:** Frames 02 and 10.
**Routes:** Nurse intake under `/nurse/tiep-nhan/...`; patient, queue, and visit routes under the role workspace.

The nurse workflow captures patient and ED visit information, emergency contact, chief complaint, arrival details, and triage assessment/vital signs. Save the real assessment before requesting AI. The AI action remains disabled until required inputs are complete and valid. An AI result is provisional and must not set queue priority before clinician confirmation.

| Data/action | Design requirement | Target/behavior |
|---|---|---|
| Patient identity | Group name and patient identifiers with clear labels | Create or select the patient record |
| Emergency contact | Mark primary contact and relationship | Save a contact linked to the patient |
| Visit/arrival | Record complaint, arrival time, and transport/visit details | Create the ED visit |
| Vital signs | Show units, valid range, and field-level validation | Save the triage assessment; incomplete data cannot request AI |
| Request AI | Explain eligibility and show busy/error state | Return a provisional ESI suggestion when model is available |
| AI result | Separate suggested level, probabilities, and SHAP availability | Display as research/demo support only |

### 4.3 Doctor Queue, Patient Review, and AI Support

**Figma references:** Frames 04 and 11.
**Routes:** `/doctor/hang-doi`, `/doctor/ho-tro-ai`, and `/doctor/luot-cap-cuu/{visit_code}`.

The doctor sees the ED queue and can open a visit to review complaint, medical history, vital signs, assessment, and any AI result. Queue ordering uses confirmed clinical priority and waiting time. The doctor may confirm the AI suggestion, override it with a required reason, or record a manual ESI when permitted by the workflow. The displayed state must make the source of the ESI obvious.

| Screen element | Required information/behavior |
|---|---|
| Queue | Confirmed ESI, arrival/waiting time, visit status, and patient identity |
| Patient history | Relevant medical history and current visit assessment, with missing data made explicit |
| AI explanation | Probabilities and SHAP details when available; show unavailable/degraded state without fabricated explanation |
| Confirm/override | Require the selected final ESI; require a reason for override; record the clinician decision |
| Refresh/realtime | Reflect saved server state and safely handle reconnect or stale data |

### 4.4 ED Beds and Care Coordination

**Figma references:** Frames 03 and 05.
**Routes:** `/{role}/giuong`, `/{role}/hang-doi`, and patient/visit details.

Bed and queue views support ED zones: Resus, Acute, and Observation. Project documentation describes beds G01–G20. The live application must display the persisted bed state, not a separate demo-only localStorage record. Occupied, available, cleaning, reserved, and maintenance states must be distinguishable by text/icon as well as color where those states are enabled.

| Interaction | Design requirement | Target/behavior |
|---|---|---|
| Select bed | Show bed code, zone, and current state | Prevent selecting an unavailable bed |
| Assign/reassign | Confirm patient/visit and destination bed | Persist assignment and update queue/bed views |
| Release bed | Make the consequence clear | Release only through an authorized workflow |
| Complete visit | Require a disposition and authorized clinician action | Complete visit and release the bed transactionally |

### 4.5 Manager Dashboard and ED Alerts

**Figma references:** Frames 05 and 12.
**Routes:** `/manager/bang-dieu-khien`, `/manager/canh-bao`, and authorized queue/bed views.

The manager dashboard presents current operational indicators: waiting patients, queue state, average waiting time where available, ED bed occupancy, ESI distribution, staff/alert summaries. Critical alerts must show severity, affected visit/resource where authorized, timestamp, and whether the alert is active, read, or resolved. Do not suggest a hospital-wide view; the product scope is ED operations.

### 4.6 Administrator: Model, Staff, and Audit

**Figma references:** Frames 06, 08, 13, and 14.
**Routes:** `/admin/mo-hinh-ai`, `/admin/nguoi-dung`, staff profile/group routes, and `/admin/nhat-ky`.

- **AI model administration:** show registered local models, active selection, version/hash/contract validation, readiness/degraded status, and research-only guardrails. Production keeps AI triage disabled until the model is approved for that environment.
- **Staff administration:** support staff directory search/filter/pagination, staff profile, role/access management, account status, and audit visibility. Account access and clinical job role are separate concepts where the project data model distinguishes them.
- **Audit history:** show actor, action, target, outcome, and event time. Do not show passwords, OTPs, tokens, or unnecessary patient details.
- **Workspace switching:** only show authorized workspaces. Production Admin must not be given ESI confirmation or disposition controls.

### 4.7 Figma Screen Outside Current ED Scope

Frame 07 is titled “Admin Email Campaign…” in the Figma board and displays an email-campaign management screen. The current product requirements describe transactional emails for account provisioning and OTP recovery, but do not define marketing/campaign management. Keep this screen as a Figma reference only until the product scope explicitly includes it.

## 5. Navigation Flow

### 5.1 Overall Navigation Flow

```text
Unauthenticated user
    → /dang-nhap
    → backend authentication
    → role-authorized workspace
        Nurse: intake → assessment → provisional AI support → queue/bed coordination
        Doctor: queue → patient review → confirm/override ESI → disposition
        Manager: dashboard → queue/beds → alerts/staff overview
        Admin: staff/accounts → model status/selection → audit → authorized workspace
```

### 5.2 User Flow

Each role should land on its own operational dashboard and see a consistent route hierarchy. Shared patient/visit details should preserve the visit context when moving between queue, bed, and triage screens. An unauthorized route must be rejected by the backend and redirected or shown an access-denied state in the frontend.

### 5.3 Screen Transition

- Successful login routes to the user's permitted workspace; expired/invalid sessions return to `/dang-nhap`.
- Saving intake opens or returns to the saved visit/assessment state; failures preserve user-entered values when safe.
- AI failure/timeout leaves saved assessment data intact and does not create a prediction record.
- Confirmed ESI updates the queue state. An unconfirmed AI suggestion does not promote or reprioritize a patient.
- Disposition completes the visit, removes it from active queue views, and releases the bed in the same transaction.
- Realtime reconnect refreshes the authoritative server snapshot; the UI must not display stale state as confirmed.

## 6. Responsive Design

### 6.1 Supported Screen Sizes

The recorded responsive review targets are desktop 1440 × 1000, tablet 834 × 1112, and mobile 390 × 844. Test additional viewport sizes when a layout change affects a breakpoint.

### 6.2 Mobile Layout

- Collapse the sidebar into a usable mobile navigation control.
- Stack cards, forms, and primary actions vertically; prevent clipped labels and horizontal page overflow.
- Keep controls touch-friendly. The project UI note specifies a 44 px minimum target, and the test suite checks touch interaction.
- Convert dense tables to a readable compact/list pattern where necessary.

### 6.3 Tablet Layout

Use a reduced-column grid and preserve the patient/visit context while navigating. Bed maps and queue panels may share a row only when text remains readable and controls remain touch-accessible.

### 6.4 Desktop Layout

Use the role-aware sidebar, header, and shared workspace container. Dashboard cards and data tables may use multi-column layouts while preserving a clear visual priority for urgent/confirmed clinical states.

## 7. Interaction and Validation

### 7.1 User Interactions

Use explicit action labels such as “Save assessment,” “Confirm ESI,” “Assign bed,” and “Complete ED visit.” For actions that change clinical or operational state, show the current value and the result of the action before confirmation. Busy controls must not submit duplicate mutations.

### 7.2 Input Validation

Validate external input on the server and in the UI. Show unit/range requirements for vital signs, required-field state for patient/visit information, and a mandatory reason when ESI is overridden. A missing value must not be silently interpreted as a normal value or an ESI level.

### 7.3 System Feedback

Every primary flow must represent loading, success, empty, validation error, permission error, service error, and degraded realtime/AI states as relevant. Messages should explain what happened and give a safe next action. Do not show raw stack traces, SQL errors, secrets, or unfiltered patient payloads.

## 8. Accessibility and Usability

### 8.1 Accessibility Requirements

- Use semantic headings, form labels, tables, and landmarks.
- Provide keyboard operation, visible focus, accessible names, and programmatic error/status announcements.
- Maintain readable contrast and do not encode ESI, bed state, urgency, or success by color alone.
- Keep controls usable at touch sizes and support zoom/reflow without hiding required information.

### 8.2 Usability Guidelines

- Keep current role, patient/visit identity, ESI source, and workflow status visible where a decision is made.
- Use consistent labels and terminology across nurse, doctor, manager, and admin views.
- Confirm destructive or consequential actions and preserve entered data after recoverable errors.
- Keep AI suggestion, clinician decision, and persisted operational state visually separate.

## 9. Localization

### 9.1 Supported Languages

The current application interface is primarily Vietnamese. This project document is in English. Any additional UI language requires an agreed translation and review plan.

### 9.2 Localization Guidelines

- Use concise Vietnamese labels familiar to ED staff; keep API codes and clinical abbreviations out of user-facing copy unless explained.
- Keep units visible for vital signs and use consistent date/time and number formatting across screens.
- Allow text expansion in translated labels and preserve screen-reader labels when visible text is abbreviated.
- Do not hard-code untranslated messages in API error handling; map safe error codes to localized UI text.

## 10. Design Review and References

### 10.1 Design Review

Review each Figma frame against its current route and role permissions. For an implementation review, check desktop/tablet/mobile layouts, keyboard/touch operation, loading/error/empty/success states, and consistency of patient/queue/bed state. The Sprint 5 acceptance review records responsive and feedback checks for the main workflow.

### 10.2 Known Issues and Pending Decisions

- Earlier Sprint 0 prototype notes described demo login and browser localStorage. Those assumptions do not describe the current product: authentication is backend-managed and API/database state is authoritative.
- The Figma board's visual treatment includes dark navigation in some frames, while the active CSS default uses a light teal sidebar. Confirm the intended sidebar appearance and align the implementation/design tokens before calling the visual system final.
- Frame 07 email campaign management is not in the current ED product requirements.
- The overview truncates several frame titles. Use the linked Figma canvas to verify the full frame name and detailed interactions before citing them as approved requirements.
- AI triage is not approved for clinical production. The UI must continue to communicate its research/demo status and human-review requirement.

### 10.3 References

- [TriageFlow — Full UI/UX Design System (Figma)](https://www.figma.com/design/58kuwNszm92d88NB5MmeKm/TriageFlow-%E2%80%94-Full-UI-UX-Design-System?node-id=1-135)
- [Project overview, roles, workflows, and implementation status](../../README.md)
- [Current UI token values](../../frontend/src/app/globals.css)
- [Role-aware workspace shell and navigation](../../frontend/src/features/ed/shell.tsx)
- [Existing ED UI flowchart](FLOWCHART.md)
- [Sprint 5 responsive and interaction acceptance review](../testing/SPRINT5_ACCEPTANCE_REVIEW.md)
- [API documentation](../api/API_DOCUMENTATION.md)
- [Project database schema](../database/DATABASE_SCHEMA.md)
