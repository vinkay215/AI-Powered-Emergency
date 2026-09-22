---
kind: business_term
name: Business Glossary
category: business_term
scope:
    - '**'
---

### ESI
- Definition：Emergency Severity Index, a 5-level patient acuity scale used throughout the system (ESI 1 = most critical, ESI 5 = least). The AI predicts an ESI level per encounter; doctors can confirm or override it. Per-ESI wait-time targets drive queue prioritization.
- Aliases：emergency severity index、ESI scale

### SHAP
- Definition：SHapley Additive exPlanations values stored alongside each triage prediction to explain why the model assigned a given ESI level. Visualized as a waterfall chart in the doctor views so clinicians can review feature contributions.
- Aliases：shap values、SHAP waterfall

### triage assessment
- Definition：A nurse-created record capturing vital signs and symptoms for an emergency visit; submitting one triggers the AI triage pipeline and enqueues the patient into the priority queue.
- Aliases：assessment、triage

### doctor override
- Definition：When a doctor disagrees with the AI-predicted ESI, they must record a final ESI plus an override reason in `triage_decisions`; these records form the retraining dataset for future model improvement.
- Aliases：override、final ESI

### bed assignment
- Definition：Allocation of an available ED bed to an emergency visit, enforced by partial unique indexes so only one active assignment exists per patient and per bed.
- Aliases：assign bed、bed assign

### wait-time aging
- Definition：Queue prioritization rule where patients' effective priority increases over time based on their ESI level, surfaced via per-ESI target badges (immediate / on_track / at_risk / breached) in the doctor, manager, and admin queue views.
- Aliases：aging formula、wait-time targets

### MIMIC-IV-ED
- Definition：Public emergency department dataset (CSV) used exclusively for AI model training; it must never be imported into the operational PostgreSQL database.
- Aliases：MIMIC-IV-ED CSV、MIMIC data

### Stagging
- Definition：Branch name used in the team's GitHub flow: `Developer → Stagging → main`, with hotfix branches allowed to go straight to main.
- Aliases：stagging branch、staging branch
