"""Vietnam province/ward lookup backed by the bundled v5.2.0 dataset."""

from functools import lru_cache
import json
from pathlib import Path
import unicodedata


DATA_FILE = Path(__file__).with_name("vietnam-administrative-units.json")
METADATA_FILE = Path(__file__).with_name("vietnam-administrative-metadata.json")


def normalize_search(value: str) -> str:
    decomposed = unicodedata.normalize("NFD", value)
    without_marks = "".join(character for character in decomposed if not unicodedata.combining(character))
    return without_marks.replace("đ", "d").replace("Đ", "D").casefold().strip()


@lru_cache(maxsize=1)
def get_provinces() -> tuple[dict, ...]:
    with DATA_FILE.open(encoding="utf-8") as source:
        return tuple(json.load(source))


@lru_cache(maxsize=1)
def get_dataset_metadata() -> dict:
    with METADATA_FILE.open(encoding="utf-8") as source:
        return json.load(source)


@lru_cache(maxsize=None)
def get_province_by_code(code: str) -> dict | None:
    return next((province for province in get_provinces() if province["Code"] == code), None)


@lru_cache(maxsize=None)
def get_wards_by_province_code(province_code: str) -> tuple[dict, ...]:
    province = get_province_by_code(province_code)
    return tuple(province["Wards"]) if province else ()


@lru_cache(maxsize=None)
def get_ward_by_code(province_code: str, ward_code: str) -> dict | None:
    return next(
        (ward for ward in get_wards_by_province_code(province_code) if ward["Code"] == ward_code),
        None,
    )


def search_provinces(query: str) -> list[dict]:
    normalized_query = normalize_search(query)
    return [province for province in get_provinces() if normalized_query in normalize_search(province["FullName"])]


def search_wards(province_code: str, query: str) -> list[dict]:
    normalized_query = normalize_search(query)
    return [
        ward
        for ward in get_wards_by_province_code(province_code)
        if normalized_query in normalize_search(ward["FullName"])
    ]


def resolve_address(province_code: str, ward_code: str) -> tuple[str, str]:
    province = get_province_by_code(province_code)
    if province is None:
        raise ValueError("Mã tỉnh/thành phố không tồn tại trong bộ dữ liệu hành chính")
    ward = get_ward_by_code(province_code, ward_code)
    if ward is None:
        raise ValueError("Mã phường/xã không thuộc tỉnh/thành phố đã chọn")
    return province["FullName"], ward["FullName"]
