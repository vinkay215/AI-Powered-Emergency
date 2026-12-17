"""Tests for Manager-only Patient Medical Record viewing, PDF export, RBAC, anti-IDOR, and audit logging."""

from __future__ import annotations

import app.api.manager_records as manager_records_module


def _create_patient_and_visit(client, headers, *, full_name="Nguyễn Văn Kiểm Thử", complaint="Đau ngực trái cấp"):
    nurse_headers = headers("nurse")
    res = client.post(
        "/api/v1/emergency-receptions",
        headers=nurse_headers,
        json={
            "chief_complaint": complaint,
            "medical_history": "Tăng huyết áp 3 năm",
            "transport_mode": "ambulance",
            "patient": {
                "full_name": full_name,
                "age": 54,
                "gender": "M",
                "date_of_birth": "1972-04-15",
                "phone": "0909888777",
                "address": "123 Lê Lợi, Phường Bến Thành, Thành phố Hồ Chí Minh",
                "identity_unknown": False,
                "contacts": [],
            },
        },
    )
    assert res.status_code == 201, res.text
    body = res.json()
    return body["patient"], body["visit"]


def test_manager_can_list_detail_and_export_pdf_with_audit(client, headers):
    patient, visit = _create_patient_and_visit(client, headers)
    nurse_headers = headers("nurse")
    doctor_headers = headers("doctor")
    manager_headers = headers("manager")

    # Add assessment + vitals + AI prediction + doctor review
    assess_res = client.post(
        f"/api/v1/visits/{visit['id']}/triage-assessments",
        headers=nurse_headers,
        json={
            "chief_complaint": "Đau ngực trái lan tay trái",
            "medical_history": "Tăng huyết áp 3 năm",
            "consciousness_level": "alert",
            "symptoms": ["đau ngực", "vã mồ hôi"],
            "vital_signs": [
                {
                    "heart_rate": 108,
                    "respiratory_rate": 22,
                    "systolic_bp": 150,
                    "diastolic_bp": 95,
                    "spo2": 95.0,
                    "temperature": 37.1,
                    "pain_score": 7,
                }
            ],
        },
    )
    assert assess_res.status_code == 201, assess_res.text
    assessment_id = assess_res.json()["id"]

    pred_res = client.post(f"/api/v1/triage-assessments/{assessment_id}/esi-prediction", headers=nurse_headers)
    assert pred_res.status_code == 201, pred_res.text

    review_res = client.post(
        f"/api/v1/visits/{visit['id']}/clinical-review",
        headers=doctor_headers,
        json={"final_esi": 2, "reason": "Nghi hội chứng vành cấp, cần theo dõi sát"},
    )
    assert review_res.status_code == 201, review_res.text

    # 1. Manager lists patient records
    list_res = client.get(
        f"/api/v1/manager/patient-records?q={patient['patient_code']}&page=1&page_size=10",
        headers=manager_headers,
    )
    assert list_res.status_code == 200, list_res.text
    list_body = list_res.json()
    assert list_body["total"] >= 1
    assert any(item["patient_id"] == patient["id"] and item["visit_id"] == visit["id"] for item in list_body["items"])

    # 2. Manager views patient detail
    detail_res = client.get(f"/api/v1/manager/patient-records/{patient['id']}", headers=manager_headers)
    assert detail_res.status_code == 200, detail_res.text
    detail_body = detail_res.json()
    assert detail_body["patient"]["patient_code"] == patient["patient_code"]
    assert len(detail_body["visits"]) == 1
    assert len(detail_body["visits"][0]["assessments"]) == 1
    assert len(detail_body["visits"][0]["predictions"]) == 1
    assert len(detail_body["visits"][0]["decisions"]) == 1

    # 3. Manager exports PDF
    pdf_res = client.get(
        f"/api/v1/manager/patient-records/{patient['id']}/export/pdf?visit_id={visit['id']}",
        headers=manager_headers,
    )
    assert pdf_res.status_code == 200, pdf_res.text
    assert pdf_res.headers["content-type"].startswith("application/pdf")
    assert pdf_res.content.startswith(b"%PDF")
    assert f"Medical_Record_{patient['patient_code']}_" in pdf_res.headers["content-disposition"]
    assert "no-store" in pdf_res.headers["cache-control"]
    assert pdf_res.headers["x-content-type-options"] == "nosniff"
    assert pdf_res.headers["x-frame-options"] == "DENY"

    # 10. Audit log recorded without sensitive PII
    audit_res = client.get("/api/v1/audit-events?action=EXPORT_PATIENT_MEDICAL_RECORD", headers=manager_headers)
    assert audit_res.status_code == 200, audit_res.text
    logs = audit_res.json()
    assert len(logs) >= 1
    entry = logs[0]
    assert entry["action"] == "EXPORT_PATIENT_MEDICAL_RECORD"
    assert entry["entity_id"] == patient["id"]
    payload = entry["payload"]
    assert payload["role"] == "manager"
    assert payload["patient_id"] == patient["id"]
    assert payload["visit_id"] == visit["id"]
    assert payload["file_type"] == "application/pdf"
    assert payload["scope"] == "single_visit"
    assert payload["status"] == "success"
    payload_str = str(payload)
    assert "0909888777" not in payload_str
    assert "Nguyễn Văn Kiểm Thử" not in payload_str
    assert "Đau ngực" not in payload_str


def test_rbac_blocks_nurse_doctor_admin_and_unauthenticated(client, headers):
    patient, visit = _create_patient_and_visit(client, headers)

    endpoints = [
        "/api/v1/manager/patient-records",
        f"/api/v1/manager/patient-records/{patient['id']}",
        f"/api/v1/manager/patient-records/{patient['id']}/visits/{visit['id']}",
        f"/api/v1/manager/patient-records/{patient['id']}/export/pdf",
    ]

    # 6. Unauthenticated -> 401
    for url in endpoints:
        res = client.get(url)
        assert res.status_code == 401, (url, res.status_code)

    # 4 & 5. Nurse, Doctor, Admin -> 403
    for role in ("nurse", "doctor", "admin"):
        role_headers = headers(role)
        for url in endpoints:
            res = client.get(url, headers=role_headers)
            assert res.status_code == 403, (role, url, res.status_code)


def test_not_found_and_idor_visit_mismatch(client, headers):
    patient_a, visit_a = _create_patient_and_visit(client, headers, full_name="Bệnh Nhân A")
    patient_b, visit_b = _create_patient_and_visit(client, headers, full_name="Bệnh Nhân B")
    manager_headers = headers("manager")

    # 7. Non-existent patient_id -> 404
    missing_id = "00000000-0000-0000-0000-000000000000"
    assert client.get(f"/api/v1/manager/patient-records/{missing_id}", headers=manager_headers).status_code == 404
    assert (
        client.get(f"/api/v1/manager/patient-records/{missing_id}/export/pdf", headers=manager_headers).status_code
        == 404
    )

    # 8. Visit ID does not belong to Patient ID (anti-IDOR) -> 404
    mismatch_detail = client.get(
        f"/api/v1/manager/patient-records/{patient_a['id']}/visits/{visit_b['id']}",
        headers=manager_headers,
    )
    assert mismatch_detail.status_code == 404

    mismatch_export = client.get(
        f"/api/v1/manager/patient-records/{patient_a['id']}/export/pdf?visit_id={visit_b['id']}",
        headers=manager_headers,
    )
    assert mismatch_export.status_code == 404

    # Sanity check: valid pair succeeds
    valid_detail = client.get(
        f"/api/v1/manager/patient-records/{patient_a['id']}/visits/{visit_a['id']}",
        headers=manager_headers,
    )
    assert valid_detail.status_code == 200
    assert valid_detail.json()["patient"]["id"] == patient_a["id"]


def test_export_without_assessment_succeeds_and_has_no_mock_data(client, headers):
    # 9 & 12. Patient with no assessment/vitals/prediction still exports cleanly without fake data
    patient, visit = _create_patient_and_visit(
        client, headers, full_name="Trần Thị Không Đánh Giá", complaint="Đau đầu nhẹ"
    )
    manager_headers = headers("manager")

    pdf_res = client.get(
        f"/api/v1/manager/patient-records/{patient['id']}/export/pdf?visit_id={visit['id']}",
        headers=manager_headers,
    )
    assert pdf_res.status_code == 200, pdf_res.text
    assert pdf_res.content.startswith(b"%PDF")
    assert len(pdf_res.content) > 1000
    # Ensure no hardcoded demo/mock marker leaks into generated PDF
    assert b"demo@triageflow" not in pdf_res.content
    assert b"Lorem ipsum" not in pdf_res.content


def test_pdf_generation_failure_returns_500_and_audits_failure(client, headers, monkeypatch):
    # 11. Failure while rendering PDF returns HTTP 500 JSON (no fake PDF) and logs failed audit event
    patient, visit = _create_patient_and_visit(client, headers, full_name="Phạm Văn Lỗi PDF")
    manager_headers = headers("manager")

    def boom(*_args, **_kwargs):
        raise RuntimeError("Simulated PDF renderer failure")

    monkeypatch.setattr(manager_records_module, "render_medical_record_pdf", boom)

    res = client.get(
        f"/api/v1/manager/patient-records/{patient['id']}/export/pdf?visit_id={visit['id']}",
        headers=manager_headers,
    )
    assert res.status_code == 500
    assert not res.content.startswith(b"%PDF")
    assert res.json()["detail"] == "PDF_GENERATION_FAILED"
    assert "Phạm Văn Lỗi PDF" not in res.text

    audit_res = client.get("/api/v1/audit-events?action=EXPORT_PATIENT_MEDICAL_RECORD", headers=manager_headers)
    assert audit_res.status_code == 200
    failed_entries = [
        item
        for item in audit_res.json()
        if item["entity_id"] == patient["id"] and item["payload"].get("status") == "failed"
    ]
    assert len(failed_entries) == 1
    assert failed_entries[0]["payload"]["role"] == "manager"
    assert failed_entries[0]["payload"]["visit_id"] == visit["id"]
