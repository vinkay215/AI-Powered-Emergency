def test_api_errors_are_audited_with_clear_description_and_no_pii(client, headers):
    nurse = headers("nurse")
    admin = headers("admin")

    missing = client.get("/api/v1/visits/00000000-0000-0000-0000-000000000000", headers=nurse)
    assert missing.status_code == 404

    invalid = client.post(
        "/api/v1/patients",
        headers=nurse,
        json={"full_name": "Secret Clinical Name", "age": -5, "gender": "M"},
    )
    assert invalid.status_code == 422

    forbidden = client.get("/api/v1/audit-events", headers=nurse)
    assert forbidden.status_code == 403

    logs = client.get("/api/v1/audit-events?action=API_ERROR", headers=admin).json()
    assert len(logs) >= 3
    codes = {row["payload"].get("error_code") for row in logs}
    assert {"VISIT_NOT_FOUND", "VALIDATION_ERROR", "PERMISSION_DENIED"}.issubset(codes)
    assert all(row["payload"].get("description") for row in logs)
    assert "Secret Clinical Name" not in str(logs)
    assert "password" not in str(logs).lower()


def test_client_connection_errors_recorded_and_sanitized(client, headers):
    nurse = headers("nurse")
    admin = headers("admin")

    response = client.post(
        "/api/v1/audit-events/client-errors",
        headers=nurse,
        json={
            "items": [
                {
                    "action": "CONNECTION_ERROR",
                    "error_code": "ECONNREFUSED",
                    "status_code": 503,
                    "method": "GET",
                    "path": "/api/v1/visits",
                    "message": "Không thể kết nối máy chủ backend (ECONNREFUSED) khi GET /api/v1/visits. Dữ liệu chưa được thay đổi.",
                    "technical_detail": "connect ECONNREFUSED 127.0.0.1:8000 password=leak",
                    "occurred_at": "2026-12-05T07:30:00Z",
                }
            ]
        },
    )
    assert response.status_code == 201
    assert response.json()["recorded"] == 1

    logs = client.get("/api/v1/audit-events?action=CONNECTION_ERROR", headers=admin).json()
    assert len(logs) == 1
    payload = logs[0]["payload"]
    assert payload["error_code"] == "ECONNREFUSED"
    assert payload["status_code"] == 503
    assert "ECONNREFUSED" in payload["description"]
    assert "password" not in str(logs).lower()
    assert "[redacted]" in payload.get("technical_detail", "")
