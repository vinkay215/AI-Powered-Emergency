# Patient Encounter API

Base path: `/api/v1`. All encounter endpoints require an HS256 bearer token containing
`sub` (user UUID), `role`, and `exp` claims.

## Endpoints

- `POST /encounters` — Nurse/Admin; creates or links a patient by MRN, records arrival,
  symptoms and the first vital-sign snapshot.
- `GET /encounters/{id}` — any authenticated role; returns patient details, vital history,
  AI prediction history and queue state.
- `PATCH /encounters/{id}` — Nurse/Doctor/Admin; partially updates clinical data and appends
  a vital snapshot without overwriting history.
- `PUT /encounters/{id}` — same authorization and history-preserving behavior as PATCH.

`is_ready_for_inference` is true only when the latest snapshot contains all seven required
vital signs. Completing a visit is intentionally handled by the disposition workflow.

## Create example

```bash
curl -X POST http://localhost:8000/api/v1/encounters \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "patient": {
      "medical_record_number": "MRN-2026-0091",
      "full_name": "Nguyễn Văn An",
      "age": 62,
      "biological_sex": "Male",
      "chronic_comorbidities": "Tăng huyết áp, COPD"
    },
    "chief_complaint": "Đau ngực và khó thở",
    "symptom_text": "Đau ngực trái, vã mồ hôi trong 45 phút.",
    "vital_signs": {
      "heart_rate": 115,
      "systolic_bp": 160,
      "diastolic_bp": 95,
      "respiratory_rate": 28,
      "spo2": 91,
      "temperature": 37.2,
      "pain_scale": 8
    }
  }'
```

Before running against an existing database, apply
`database/migrations/002_patient_encounter_api.sql`.
