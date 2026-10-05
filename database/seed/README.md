# Synthetic backtest dataset

`002_demo_backtest_data.py` adds deterministic, realistic synthetic data to the
operational `ai_emergency_research` schema. It does not modify existing rows.

Run from the repository root:

```powershell
python database/seed/002_demo_backtest_data.py
```

The dataset covers 120 patients and ED visits over approximately 90 days,
including triage assessments, vital signs, AI predictions, clinical reviews,
queue activity, beds, assignments, alerts, notifications, emergency contacts,
and audit events. Existing staff accounts are referenced; no test passwords or
accounts are created.

Synthetic records are identifiable by `DEMO-PAT-*`, `DEMO-ED-*`,
`DEMO-G*`, deterministic UUIDs, and `synthetic: true` in AI/audit JSON. The
script is idempotent: when the demo patients already exist, it exits without
adding duplicates.

This dataset is for development, demonstrations, and backtesting only. It does
not contain real patient information and must not be used for clinical care.
