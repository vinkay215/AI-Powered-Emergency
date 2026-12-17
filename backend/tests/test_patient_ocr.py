from io import BytesIO

import pytest
from PIL import Image
from fastapi import HTTPException

from app.services import patient_documents, patient_ocr


def test_encrypted_identity_round_trip_and_keyed_indexes(monkeypatch):
    monkeypatch.setattr(patient_documents.settings, "pii_encryption_key", "test-key-for-identity-encryption-32")
    value = {"national_id": "012345678901", "insurance_id": "AB1234567890"}
    encrypted = patient_documents.encrypt_identity_data(value)
    assert value["national_id"] not in encrypted
    assert patient_documents.decrypt_identity_data(encrypted) == value
    assert patient_documents.identity_hash(value["national_id"], "national_id") == patient_documents.identity_hash(
        " 012345678901 ", "national_id"
    )
    assert patient_documents.identity_hash(value["national_id"], "national_id") != patient_documents.identity_hash(
        value["national_id"], "insurance_id"
    )


def test_encrypt_fails_closed_without_configured_key(monkeypatch):
    monkeypatch.setattr(patient_documents.settings, "pii_encryption_key", "")
    with pytest.raises(HTTPException) as error:
        patient_documents.encrypt_identity_data({"national_id": "012345678901"})
    assert error.value.status_code == 503


def test_vietnamese_document_parser_maps_fields_and_compares():
    parsed = patient_ocr._parse(
        [],
        "identity",
        "Số định danh cá nhân: 012345678901\nHọ và tên: Nguyễn Văn An\nNgày sinh: 12/03/1990\nGiới tính: Nam",
        91.4,
    )
    assert parsed["fields"]["national_id"] == "012345678901"
    assert parsed["fields"]["full_name"] == "Nguyễn Văn An"
    assert parsed["fields"]["date_of_birth"] == "1990-03-12"
    insurance = {"fields": {"full_name": "Nguyễn Văn Bình", "date_of_birth": "1990-03-12"}}
    warnings = patient_ocr.compare_identity_documents(parsed, insurance)
    assert len(warnings) == 1 and "full_name" in warnings[0]


def test_insurance_number_is_not_misclassified_as_national_id():
    parsed = patient_ocr._parse([], "insurance", "BẢO HIỂM Y TẾ\nMã số: AB123456789012", 90)
    assert "national_id" not in parsed["fields"]
    assert parsed["fields"]["insurance_id"] == "AB123456789012"


def test_noisy_cccd_labels_and_bad_name_are_handled_conservatively():
    parsed = patient_ocr._parse(
        [], "identity", "Số định danh cá nhân: 012345678901\nHọ và tên: 012504\nNgày, tháng, năm sinh: 17/09/2004", 74
    )
    assert "full_name" not in parsed["fields"]
    assert parsed["fields"]["date_of_birth"] == "2004-09-17"
    assert "date_of_birth" in parsed["low_confidence_fields"]


def test_image_input_rejects_unsupported_format_and_large_payload():
    with pytest.raises(ValueError, match="IMAGE_SIZE_INVALID"):
        patient_ocr._read_image(b"x" * (patient_ocr.MAX_IMAGE_BYTES + 1))
    with pytest.raises(ValueError, match="IMAGE_INVALID"):
        patient_ocr._read_image(b"not an image")


def test_identity_ocr_api_is_permission_checked_and_returns_no_raw_ocr_text(client, headers, monkeypatch):
    def fake_ocr(_data, document_type):
        return {
            "document_type": document_type,
            "detected_type": document_type,
            "type_mismatch": False,
            "confidence": 95.0,
            "fields": {"full_name": "Nguyễn Văn An"},
            "low_confidence_fields": [],
            "qr_read": False,
            "text": "raw medical identity text",
        }

    monkeypatch.setattr("app.api.routes.recognize_document", fake_ocr)
    image = BytesIO()
    Image.new("RGB", (32, 32), "white").save(image, format="PNG")
    content = image.getvalue()
    denied = client.post(
        "/api/v1/patients/identity-ocr",
        headers=headers("manager"),
        files={"id_front": ("card.png", content, "image/png")},
    )
    assert denied.status_code == 403
    allowed = client.post(
        "/api/v1/patients/identity-ocr",
        headers=headers("nurse"),
        files={"id_front": ("card.png", content, "image/png")},
    )
    assert allowed.status_code == 200, allowed.text
    assert "raw medical identity text" not in allowed.text
    assert allowed.json()["identity"]["full_name"] == "Nguyễn Văn An"
