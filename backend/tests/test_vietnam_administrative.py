import pytest
from pydantic import ValidationError

from app.data.vietnam_administrative import (
    get_dataset_metadata,
    get_provinces,
    get_wards_by_province_code,
    search_provinces,
    search_wards,
)
from app.schemas.emergency import EmergencyReceptionPatient, PatientRead


def test_dataset_metadata_and_counts():
    provinces = get_provinces()
    assert len(provinces) == 34
    assert sum(len(province["Wards"]) for province in provinces) == 3321
    assert get_dataset_metadata()["DatasetVersion"] == "v5.2.0"


def test_search_is_accent_and_case_insensitive():
    accented = search_provinces("Đà Nẵng")
    unaccented = search_provinces("da nang")
    assert [province["Code"] for province in accented] == [province["Code"] for province in unaccented]
    assert accented

    province_code = accented[0]["Code"]
    ward = get_wards_by_province_code(province_code)[0]
    assert ward in search_wards(province_code, ward["FullName"])


def test_reception_address_is_canonicalized_and_district_is_cleared():
    province = search_provinces("da nang")[0]
    ward = province["Wards"][0]
    patient = EmergencyReceptionPatient(
        full_name="NGUYỄN VĂN A",
        date_of_birth="1990-01-01",
        province_code=province["Code"],
        province="Tên do client gửi không được tin cậy",
        district="Quận cũ",
        ward_code=ward["Code"],
        ward="Tên sai",
        street="123 Nguyễn Văn Linh",
    )
    assert patient.province == province["FullName"]
    assert patient.ward == ward["FullName"]
    assert patient.district is None
    assert patient.address == f"123 Nguyễn Văn Linh, {ward['FullName']}, {province['FullName']}"


def test_reception_rejects_ward_from_another_province():
    provinces = get_provinces()
    with pytest.raises(ValidationError, match="không thuộc tỉnh"):
        EmergencyReceptionPatient(
            full_name="NGUYỄN VĂN A",
            date_of_birth="1990-01-01",
            province_code=provinces[0]["Code"],
            ward_code=provinces[1]["Wards"][0]["Code"],
        )


def test_legacy_patient_read_keeps_district_without_codes():
    patient = PatientRead.model_validate(
        {
            "patient_id": "00000000-0000-0000-0000-000000000001",
            "patient_code": "LEGACY-001",
            "full_name": "BỆNH NHÂN CŨ",
            "date_of_birth": None,
            "biological_sex": None,
            "phone": None,
            "address": "Phường cũ, Quận cũ, Tỉnh cũ",
            "province": "Tỉnh cũ",
            "district": "Quận cũ",
            "ward": "Phường cũ",
            "is_deidentified": False,
            "created_at": "2026-01-01T00:00:00Z",
        }
    )
    assert patient.district == "Quận cũ"
    assert patient.province_code is None
    assert patient.ward_code is None
