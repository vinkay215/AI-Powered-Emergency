def reception(client, auth, name="Bệnh nhân Sprint"):
    response = client.post(
        "/api/v1/emergency-receptions",
        headers=auth,
        json={
            "patient": {"full_name": name, "age": 38, "gender": "F"},
            "chief_complaint": "Đau ngực",
        },
    )
    assert response.status_code == 201, response.text
    return response.json()["visit"]


def test_critical_alert_is_deduplicated_updated_and_resolved(client, headers):
    visit = reception(client, headers("nurse"))
    doctor = headers("doctor")

    for esi, reason in ((1, "Dấu hiệu nguy kịch"), (2, "Đánh giá lại mức ưu tiên")):
        response = client.post(
            f"/api/v1/visits/{visit['id']}/clinical-review",
            headers=doctor,
            json={"final_esi": esi, "reason": reason},
        )
        assert response.status_code == 201, response.text

    notices = client.get("/api/v1/notifications", headers=doctor).json()
    matching = [notice for notice in notices if notice["visit_id"] == visit["id"]]
    assert len(matching) == 1
    assert matching[0]["esi"] == 2
    assert matching[0]["reason"] == "Đánh giá lại mức ưu tiên"
    assert matching[0]["status"] == "active"
    assert matching[0]["visit_code"] == visit["visit_code"]
    assert matching[0]["patient_name"] == "Bệnh nhân Sprint"
    assert matching[0]["patient_code"] == visit["patient_code"]

    response = client.post(
        f"/api/v1/visits/{visit['id']}/clinical-review",
        headers=doctor,
        json={"final_esi": 3, "reason": "Bệnh nhân đã ổn định"},
    )
    assert response.status_code == 201
    resolved = client.get("/api/v1/notifications", headers=doctor).json()
    matching = [notice for notice in resolved if notice["visit_id"] == visit["id"]]
    assert len(matching) == 1
    assert matching[0]["status"] == "resolved"
    assert matching[0]["resolved_at"]

    audit = client.get("/api/v1/audit-events?action=CLINICAL_REVIEW&actor=Doctor", headers=headers("admin"))
    assert audit.status_code == 200
    assert len(audit.json()) == 3
    assert all(row["correlation_id"] and row["user_name"] for row in audit.json())


def test_atomic_bed_transfer_and_conflict_protection(client, headers):
    nurse = headers("nurse")
    visit = reception(client, nurse, "Bệnh nhân chuyển giường")
    assert (
        client.post(
            f"/api/v1/visits/{visit['id']}/clinical-review",
            headers=headers("doctor"),
            json={"final_esi": 2, "reason": "Cần theo dõi sát"},
        ).status_code
        == 201
    )
    beds = client.get("/api/v1/beds", headers=nurse).json()
    first, second, third = [resource for resource in beds if resource["resource_type"] == "bed"][:3]
    assert (
        client.post(
            f"/api/v1/beds/{first['id']}/assignments", headers=nurse, json={"visit_id": visit["id"]}
        ).status_code
        == 201
    )

    occupied = {bed["id"]: bed for bed in client.get("/api/v1/beds", headers=nurse).json()}
    assert occupied[first["id"]]["patient_name"] == "Bệnh nhân chuyển giường"
    assert occupied[first["id"]]["patient_code"] == visit["patient_code"]
    assert occupied[first["id"]]["visit_code"] == visit["visit_code"]
    assert occupied[first["id"]]["esi"] == 2
    assert occupied[second["id"]]["patient_name"] is None
    transfer_url = f"/api/v1/beds/{second['id']}/transfer"
    assert client.post(transfer_url, headers=nurse, json={"visit_id": visit["id"]}).status_code == 422
    assert client.post(transfer_url, headers=nurse, json={"visit_id": visit["id"], "reason": "   "}).status_code == 422
    for role in ("doctor", "manager", "admin"):
        assert (
            client.post(
                transfer_url, headers=headers(role), json={"visit_id": visit["id"], "reason": "Cần khu theo dõi"}
            ).status_code
            == 403
        )

    moved = client.post(transfer_url, headers=nurse, json={"visit_id": visit["id"], "reason": "Cần khu theo dõi"})
    assert moved.status_code == 200, moved.text
    assert moved.json()["previous_bed_id"] == first["id"]
    current = {bed["id"]: bed for bed in client.get("/api/v1/beds", headers=nurse).json()}
    assert current[first["id"]]["status"] == "available"
    assert current[second["id"]]["visit_id"] == visit["id"]
    assert current[second["id"]]["patient_name"] == "Bệnh nhân chuyển giường"
    assert current[second["id"]]["esi"] == 2
    audit = client.get("/api/v1/audit-events?action=TRANSFER_BED", headers=headers("admin")).json()
    assert len(audit) == 1
    assert audit[0]["payload"]["reason"] == "Cần khu theo dõi"
    assert audit[0]["user_name"] == "Điều dưỡng"
    assert (
        client.post(transfer_url, headers=nurse, json={"visit_id": visit["id"], "reason": "Đổi giường"}).status_code
        == 409
    )

    other = reception(client, nurse, "Bệnh nhân giữ giường đích")
    assert (
        client.post(
            f"/api/v1/beds/{third['id']}/assignments", headers=nurse, json={"visit_id": other["id"]}
        ).status_code
        == 201
    )
    rejected = client.post(
        f"/api/v1/beds/{third['id']}/transfer", headers=nurse, json={"visit_id": visit["id"], "reason": "Đổi giường"}
    )
    assert rejected.status_code == 409
    after_rejection = {bed["id"]: bed for bed in client.get("/api/v1/beds", headers=nurse).json()}
    assert after_rejection[second["id"]]["visit_id"] == visit["id"]
    assert after_rejection[third["id"]]["visit_id"] == other["id"]


def test_queue_reorders_same_esi_by_wait_time_and_audits_workflow(client, headers):
    nurse, doctor = headers("nurse"), headers("doctor")
    first = reception(client, nurse, "Bệnh nhân chờ trước")
    second = reception(client, nurse, "Bệnh nhân chờ sau")

    for visit in (first, second):
        response = client.post(
            f"/api/v1/visits/{visit['id']}/clinical-review",
            headers=doctor,
            json={"final_esi": 3, "reason": "Cùng mức ưu tiên lâm sàng"},
        )
        assert response.status_code == 201

    queue = client.get("/api/v1/queue", headers=nurse).json()
    relevant = [row for row in queue if row["visit_id"] in {first["id"], second["id"]}]
    assert [row["visit_id"] for row in relevant] == [first["id"], second["id"]]
    assert len({row["visit_id"] for row in relevant}) == 2

    promoted = client.post(
        f"/api/v1/visits/{second['id']}/clinical-review",
        headers=doctor,
        json={"final_esi": 1, "reason": "Diễn tiến nặng cần ưu tiên ngay"},
    )
    assert promoted.status_code == 201
    reordered = client.get("/api/v1/queue", headers=nurse).json()
    relevant = [row for row in reordered if row["visit_id"] in {first["id"], second["id"]}]
    assert [row["visit_id"] for row in relevant] == [second["id"], first["id"]]

    audit = client.get("/api/v1/audit-events?action=QUEUE_", headers=headers("admin"))
    assert audit.status_code == 200
    assert {"QUEUE_ENTER", "QUEUE_REORDER"}.issubset({row["action"] for row in audit.json()})


def test_authenticated_websocket_emits_post_commit_refresh_signal(client, headers):
    login = client.post(
        "/api/v1/auth/login",
        json={"username": "nurse@triageflow.local", "password": "Nurse123!demo"},
    )
    token = login.json()["access_token"]
    client.cookies.set("triage_session", token)
    with client.websocket_connect(
        "/api/v1/realtime",
        headers={"origin": "http://localhost:3000"},
    ) as websocket:
        assert websocket.receive_json()["type"] == "connected"
        reception(client, {"Authorization": f"Bearer {token}"}, "Bệnh nhân Realtime")
        event = None
        for _ in range(10):
            candidate = websocket.receive_json()
            if candidate.get("type") == "queue.updated":
                event = candidate
                break
        assert event is not None, "queue.updated event was not received"
        assert event["resource"] == "queue"
        assert event["sequence"] >= 1
