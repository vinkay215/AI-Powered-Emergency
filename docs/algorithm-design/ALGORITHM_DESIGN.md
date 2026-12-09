# Technical Documentation — Document 13

# Algorithm Design

**Project:** TriageFlow Emergency Department (ED)  
**Version:** 1.0  
**Status:** As implemented in the repository; research-only AI inference

## 1. Purpose

This document describes the data-processing and decision-support algorithms implemented in TriageFlow ED. It records their inputs, outputs, control flow, error behavior, and performance characteristics so that the project team can review and maintain them consistently.

The documented algorithms are derived from the current backend, model adapter, repository queries, project README, and model evaluation reports. Where a behavior is a safety constraint rather than a model capability, it is identified as such.

## 2. Scope

This document covers four project algorithms:

1. Assessment readiness and vital-sign snapshot selection.
2. Local AI ESI inference and SHAP explanation.
3. Clinician review and confirmation/override of ESI.
4. Operational queue ordering using the latest clinician-confirmed ESI.

It does not specify a clinical triage protocol, diagnose patients, assign care autonomously, or establish clinical validity of the model. Bed assignment and visit disposition are transactional workflows; they are covered here only where they affect the queue or prediction state.

## 3. Algorithm Overview

| Algorithm ID | Algorithm Name | Description | Related Feature | Priority | Implementation Status |
|---|---|---|---|---|---|
| ALG-13-01 | Inference Readiness Gate | Determines whether the latest assessment has a complete, valid set of required inputs before inference. | Nurse intake and triage | Critical | Implemented |
| ALG-13-02 | Local ESI Prediction | Runs a locally stored, hash-checked model; validates its output; records a provisional ESI, class probabilities, model identity, input snapshot, and optional SHAP factors. | Research/demo AI support | Critical | Implemented; research-only; disabled by policy in production |
| ALG-13-03 | Clinical ESI Review | Records a clinician's final ESI as confirmed, overridden, or manually entered, with a reason where required. | Doctor review | Critical | Implemented |
| ALG-13-04 | ED Queue Ordering | Orders waiting visits by the latest clinician-confirmed ESI, then enqueue time, then stable visit ID. | Doctor/manager queue | Critical | Implemented |

## 4. Input and Output Specification

### 4.1 ALG-13-01 — Inference Readiness Gate

| Attribute | Specification |
|---|---|
| Inputs | Assessment, chief complaint, and vital-sign records with timestamps and validation status. Required measurements are temperature, heart rate, respiratory rate, SpO₂, systolic blood pressure, diastolic blood pressure, and pain score. |
| Output | `ready` boolean and reason codes; only a ready assessment may proceed to inference. |
| Constraints | Required values must be present and valid. A client-supplied readiness flag does not override missing or invalid data. The latest vital snapshot governs readiness. |
| Assumptions | The backend receives normalized units and schema-validated values. Clinical plausibility and unit correctness remain upstream validation responsibilities. |

### 4.2 ALG-13-02 — Local ESI Prediction

| Attribute | Specification |
|---|---|
| Inputs | A complete vital-sign snapshot and chief complaint. Model feature contract: `temperature_c`, `heart_rate_bpm`, `respiratory_rate_bpm`, `spo2_percent`, `systolic_bp_mmhg`, `diastolic_bp_mmhg`, `pain_score`, `chief_complaint`. |
| Output | Predicted ESI class 1–5, probability for each class, confidence equal to the selected class probability, optional SHAP explanation, latency, model version, artifact SHA-256, and persisted input snapshot. |
| Constraints | Exactly five finite, non-negative class probabilities whose sum is approximately 1. Only trusted local artifacts with matching report checksum and compatible feature/class contract may load. One prediction is allowed per assessment. Concurrency is bounded to two inference workers; timeout is configured by `INFERENCE_TIMEOUT_SECONDS` (default 15 seconds). |
| Assumptions | The locally bundled model artifacts and reports are trusted project assets. Model output is provisional research/demo support and is not a clinical decision or probability of clinical correctness. |

### 4.3 ALG-13-03 — Clinical ESI Review

| Attribute | Specification |
|---|---|
| Inputs | Visit, latest prediction if applicable, clinician identity, decision type, final ESI (1–5), and reason for an override/manual decision. |
| Output | Persisted clinical decision and audit event; the decision becomes the authoritative ESI source for operational queue ordering. |
| Constraints | A stale prediction cannot be reviewed as if it were current. Override/manual decisions require a reason. Production Admin has no clinical decision permission. |
| Assumptions | Authorization and request validation occur before the repository operation. Database transaction controls persistence. |

### 4.4 ALG-13-04 — ED Queue Ordering

| Attribute | Specification |
|---|---|
| Inputs | Waiting queue entries, non-completed visits, latest clinician decision for each visit, enqueue time, and visit ID. |
| Output | Bounded list (default limit 200) with queue position, confirmed ESI or unassessed state, wait duration, and display priority score. |
| Constraints | Sort key is `(latest_confirmed_esi_or_6, enqueued_at, visit_id)` ascending. AI predictions never set operational priority. Missing clinician ESI is unassessed and sorts after ESI 1–5; it is not relabeled ESI 5. |
| Assumptions | Database timestamps are normalized to UTC before elapsed-time calculations. The queue is an operational worklist, not a clinical protocol. |

## 5. Algorithm Logic

### 5.1 Inference Readiness Gate

1. Load the assessment and associated vital-sign snapshots.
2. Validate the latest snapshot against the vital-sign schema.
3. Reject if the assessment is not ready, the latest snapshot is incomplete/invalid, or any required field is missing.
4. Return `ready=true` only when all required information is available and valid.
5. Never infer readiness solely from a frontend flag.

### 5.2 Local ESI Prediction

1. Reject when AI is disabled by policy.
2. Load the assessment and its visit; reject missing records.
3. Reject if a prediction already exists for this assessment.
4. Validate readiness and select the latest complete vital snapshot.
5. Build the exact eight-feature model input snapshot.
6. Acquire one of two non-blocking inference slots; return busy if all slots are occupied.
7. Run the selected local model under the configured timeout.
8. Validate output shape, finiteness, non-negativity, class set, and probability sum.
9. Set `predicted_esi` from the model's predicted class; set confidence to that class probability. Generate SHAP explanation when possible; otherwise return an explicit unavailable status.
10. Persist the result with feature snapshot, model name/version, artifact SHA-256, latency, probabilities, and explanation; record audit and publish update events.
11. Return the saved prediction. This result remains provisional until clinician review.

### 5.3 Clinical ESI Review

1. Load and lock the visit; load the latest prediction when the review references one.
2. Reject if the referenced prediction is stale.
3. Validate final ESI and decision type; require a reason for override or manual entry according to the API contract.
4. Persist the clinician decision and audit record.
5. Use the final clinician decision, rather than the prediction, as the source for queue priority.

### 5.4 ED Queue Ordering

1. Select active waiting queue entries whose visits are not completed.
2. For each visit, obtain the latest clinician decision by decision timestamp.
3. Map confirmed ESI 1–5 to its numeric sort key; map no decision to 6 (unassessed).
4. Sort ascending by ESI key, enqueue timestamp, and visit ID for deterministic ties.
5. Apply the configured result limit after ordering.
6. Calculate non-negative whole waiting minutes from enqueue time to current UTC time.
7. Return positions and display fields. The display score is `(ESI or 6) × 100 − min(waiting_minutes, 99)`; this score is descriptive and does not override the SQL ordering or define a clinical protocol.

## 6. Processing Flow

### 6.1 ESI Support and Clinical Review

1. Start with the assessment and its latest vital-sign snapshot.
2. If readiness validation fails, return the validation reason. If it passes, build the eight-feature model snapshot.
3. Run the local model. On a busy, timeout, or inference error, return a safe error without saving a partial prediction.
4. On valid output, persist a provisional prediction and its model/input metadata.
5. A clinician confirms, overrides, or manually records the final ESI.
6. Order the operational queue using the latest clinician-confirmed ESI.

### 6.2 Pseudocode — Prediction

```text
function predict_assessment(assessment_id):
    require AI policy enabled
    assessment = load_assessment(assessment_id) or NOT_FOUND
    visit = load_visit(assessment.visit_id) or NOT_FOUND
    if prediction_exists(assessment_id): return CONFLICT

    snapshot_vitals = latest_complete_vitals(assessment)
    if not assessment.ready or snapshot_vitals is missing:
        return NOT_READY

    input = map_to_model_contract(snapshot_vitals, assessment.chief_complaint)
    slot = acquire_inference_slot_without_waiting()
    if slot unavailable: return AI_BUSY

    result = run_local_model(input, configured_timeout)
    validate_five_class_probabilities(result)
    explanation = explain_with_SHAP_or_mark_unavailable(result)
    persist_prediction_and_audit(input, result, explanation, model_hash)
    return provisional_prediction
```

### 6.3 Pseudocode — Queue Ordering

```text
function list_waiting_queue(limit=200):
    rows = waiting_entries_for_non_completed_visits()
    for row in rows:
        row.confirmed_esi = latest_clinician_decision(row.visit_id)
        row.sort_esi = row.confirmed_esi if present else 6
    rows.sort_by(sort_esi ASC, enqueued_at ASC, visit_id ASC)
    return first(limit, rows)
```

## 7. Complexity Analysis

| Algorithm | Time Complexity | Space Complexity | Performance Notes |
|---|---|---|---|
| ALG-13-01 Readiness | O(V) for V vital snapshots inspected; current implementation validates the assessment's supplied snapshots. | O(1) additional state beyond input records. | Keep the assessment snapshot bounded; validate the latest snapshot on write and re-check on inference. |
| ALG-13-02 Prediction | Model-dependent. Numeric work is bounded by the model feature count; text work scales with complaint length and fitted vocabulary/vectorizer. SHAP can be comparable to or more expensive than inference. | Model-dependent; each concurrent request creates a small feature frame and explanation data. Model artifacts are resident memory. | Two concurrent workers, non-blocking admission, and a request timeout cap service wait. Actual p50/p95 latency must be measured on deployment hardware. |
| ALG-13-03 Review | O(1) application work plus indexed database reads/writes; exact cost depends on transaction and indexes. | O(1) application state. | Keep stale-prediction and authorization checks in the same transaction boundary as persistence. |
| ALG-13-04 Queue | Database sorting is approximately O(N log N) for N eligible entries absent a usable index/order plan; query planner and indexes determine actual cost. | O(L) response materialization for result limit L, plus database sort workspace. | Sorting occurs in SQL before limit. Verify query plan and indexes as production queue volume grows. |

These are asymptotic estimates, not measured service-level guarantees. The repository does not provide a benchmark baseline for production-scale patient volume.

## 8. Test Cases

| Test Case ID | Input / Scenario | Expected Output | Description |
|---|---|---|---|
| TC-01 | Assessment includes all required valid vital signs and non-empty complaint. | `ready=true`; prediction returns ESI 1–5 and five valid probabilities. | Happy path for readiness and model inference. |
| TC-02 | Client sets readiness true but latest vital snapshot is missing or incomplete. | Inference rejected with `ASSESSMENT_NOT_READY` / not-ready reason; no prediction persisted. | Backend must not trust client readiness. |
| TC-03 | Model returns NaN, negative, wrong-count, or non-normalized probabilities. | Output rejected; model is marked unavailable/degraded; no invalid prediction persisted. | Protects result contract. |
| TC-04 | A second prediction is requested for the same assessment. | Conflict `PREDICTION_ALREADY_EXISTS`. | Enforces one prediction per assessment. |
| TC-05 | Two inference slots are occupied by concurrent requests. | Additional request fails fast with `AI_BUSY` (503). | Verifies bounded worker admission. |
| TC-06 | Model exceeds configured inference deadline. | Timeout response (504); health reports degraded/timeout state. | Verifies timeout and safe failure. |
| TC-07 | Clinician overrides a provisional ESI and supplies a reason. | Final ESI and reason are saved; queue uses the confirmed value. | Prediction does not override clinician decision. |
| TC-08 | Queue contains ESI 2 and ESI 4 confirmed visits plus a visit with no clinician decision. | ESI 2 first, ESI 4 next, unassessed last; ties use enqueue time then visit ID. | Ensures deterministic, clinically governed queue ordering. |

## 9. Error Handling

| Condition | Handling |
|---|---|
| AI disabled by environment policy | Return `AI_DISABLED_BY_POLICY`; do not invoke a model. |
| Assessment or visit missing | Return not-found error; do not create prediction. |
| Assessment incomplete/invalid | Return `ASSESSMENT_NOT_READY` with validation reasons; retain the assessment for correction. |
| Duplicate prediction | Return conflict; do not silently overwrite the earlier snapshot. |
| All inference slots busy | Return `AI_BUSY` (503); client may retry according to UI policy. |
| Inference timeout | Return `AI_TIMEOUT` (504), mark model health degraded, and do not save partial output. |
| Model artifact/report missing, checksum mismatch, or contract mismatch | Refuse to load model and report unavailable/degraded state; never substitute rules or fabricated probabilities. |
| Inference runtime failure or malformed model output | Mark model unavailable/degraded; return safe service error; do not persist invalid prediction. |
| SHAP unavailable or explanation fails | Return prediction with explicit `available=false` and safe error code; never fabricate explanation values. |
| Stale prediction during review | Return conflict; clinician must refresh and review the latest state. |
| No clinician decision in queue | Keep `esi=null`, label as unassessed, and sort after confirmed ESI classes. |
| Database failure | Roll back the transaction and return a safe server error; do not claim the operation succeeded. |

## 10. Optimization and Improvement

- Keep trusted, checksum-verified model artifacts loaded in memory. Preserve bounded inference concurrency and timeouts; measure queue wait, inference/SHAP latency, and failures before changing limits.
- Keep queue sorting and result limits in SQL. Review query plans and add indexes only when supported by measured workload. Serve saved predictions and explanations rather than recomputing them on display.
- Before any clinical-use claim, document the exact model/data/preprocessing/evaluation setup and complete independent validation, calibration, subgroup, and under-triage analysis. Current retrospective metrics are not clinical validation.
- Evaluate Vietnamese complaints, abbreviations, negation, and missingness. Never use unconfirmed AI output as queue priority or conceal the unassessed state.

## 11. References

- Project guides: [project overview](../../README.md), [backend architecture/API](../../backend/README.md), and [AI model documentation](../../ai/README.md).
- Implementation: [AI ESI API contract](../api_contract_esi_prediction.md) (historical; verify examples), [readiness validator](../../backend/app/validators/inference_readiness.py), [inference service](../../backend/app/services/triage.py), [model adapter](../../backend/app/services/ai_service.py), and [queue/review repository](../../backend/app/repositories/emergency.py).
- Verification and evaluation: [readiness tests](../../backend/tests/test_inference_readiness.py), [model boundary tests](../../backend/tests/test_model_boundary.py), [queue tests](../../backend/tests/test_queue_ordering.py), [full model report](../../ai/models/training_report_full.json), and [optimized model report](../../ai/models/training_report_optimized.json).

## 12. Revision History

| Version | Date | Author | Description |
|---|---|---|---|
| 1.0 | 2026-12-05 | TriageFlow ED Project Team | Initial project-specific algorithm design based on current repository implementation and reports. |
