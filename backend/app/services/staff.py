"""Staff catalog, profile validation and account synchronization."""

import base64
import binascii
import unicodedata
from datetime import date
from io import BytesIO
from PIL import Image, UnidentifiedImageError
from fastapi import HTTPException
from sqlalchemy import select, text
from app.core.security import public_user
from app.models.entities import User

PROFESSIONS = [
    {
        "code": "doctor",
        "label": "Bác sĩ",
        "specialties": ["Cấp cứu", "Nội khoa", "Ngoại khoa", "Tim mạch", "Nhi khoa", "Hồi sức"],
    },
    {
        "code": "nurse",
        "label": "Điều dưỡng",
        "specialties": ["Điều dưỡng cấp cứu", "Hồi sức", "Ngoại khoa", "Nhi khoa"],
    },
    {
        "code": "technician",
        "label": "Kỹ thuật viên",
        "specialties": ["Xét nghiệm", "Chẩn đoán hình ảnh", "Điện sinh lý"],
    },
    {"code": "pharmacist", "label": "Dược sĩ", "specialties": ["Dược lâm sàng", "Cấp phát thuốc", "Quản lý dược"]},
    {"code": "receptionist", "label": "Lễ tân", "specialties": ["Tiếp đón", "Hướng dẫn người bệnh"]},
    {
        "code": "administration",
        "label": "Nhân viên hành chính",
        "specialties": ["Hành chính", "Nhân sự", "Công nghệ thông tin"],
    },
    {"code": "management", "label": "Quản lý", "specialties": ["Quản lý khoa", "Quản lý điều dưỡng"]},
]
CATALOG = {
    "professions": PROFESSIONS,
    "departments": [
        "Khoa Cấp cứu",
        "Hồi sức tích cực",
        "Nội khoa",
        "Ngoại khoa",
        "Nhi khoa",
        "Tim mạch",
        "Xét nghiệm",
        "Chẩn đoán hình ảnh",
        "Khoa Dược",
        "Hành chính",
        "Công nghệ thông tin",
    ],
    "countries": [
        "Việt Nam",
        "Lào",
        "Campuchia",
        "Thái Lan",
        "Singapore",
        "Nhật Bản",
        "Hàn Quốc",
        "Hoa Kỳ",
        "Pháp",
        "Đức",
        "Khác",
    ],
    "system_roles": [
        {"code": code, "label": label}
        for code, label in [
            ("staff", "Nhân viên"),
            ("nurse", "Điều dưỡng"),
            ("doctor", "Bác sĩ"),
            ("manager", "Quản lý khoa"),
            ("admin", "Quản trị viên"),
        ]
    ],
}
PROFILE_FIELDS = [
    "employee_code",
    "date_of_birth",
    "gender",
    "phone",
    "country",
    "address",
    "department",
    "professional_role",
    "specialty",
    "job_title",
    "employment_status",
    "start_date",
    "account_status",
]


def staff_user(user, avatar=False):
    return {
        **public_user(user),
        **{key: getattr(user, key) for key in PROFILE_FIELDS},
        "avatar_present": bool(user.avatar_data),
        **({"avatar_data": user.avatar_data} if avatar else {}),
    }


def validate_profile(values, existing=None):
    if "full_name" in values:
        name = unicodedata.normalize("NFC", values["full_name"].strip())
        pieces = name.replace("-", " ").split(" ")
        if not pieces or any(
            not part or any(not unicodedata.category(char).startswith(("L", "M")) for char in part) for part in pieces
        ):
            raise HTTPException(422, "Họ tên chỉ gồm chữ cái, khoảng trắng và dấu nối hợp lệ.")
        values["full_name"] = name
    if "email" in values:
        values["email"] = values["email"].strip().lower()
    for key, allowed in (("country", CATALOG["countries"]), ("department", CATALOG["departments"])):
        if values.get(key) and values[key] not in allowed:
            raise HTTPException(422, f"{key} không thuộc danh sách hợp lệ.")
    phone = values.get("phone", getattr(existing, "phone", None))
    country = values.get("country", getattr(existing, "country", None))
    if phone and (
        not phone.isascii()
        or not phone.isdigit()
        or not 7 <= len(phone) <= 15
        or (country == "Việt Nam" and len(phone) not in (9, 10, 11))
    ):
        raise HTTPException(422, "Số điện thoại phải gồm chữ số và có độ dài hợp lệ.")
    profession = values.get("professional_role", getattr(existing, "professional_role", None))
    specialty = values.get("specialty", getattr(existing, "specialty", None))
    entry = next((item for item in PROFESSIONS if item["code"] == profession), None)
    if profession and entry is None:
        raise HTTPException(422, "Vai trò nghề nghiệp không hợp lệ.")
    if specialty and (not entry or specialty not in entry["specialties"]):
        raise HTTPException(422, "Chuyên môn không phù hợp vai trò nghề nghiệp.")
    birthday = values.get("date_of_birth", getattr(existing, "date_of_birth", None))
    start = values.get("start_date", getattr(existing, "start_date", None))
    if birthday and (birthday > date.today() or (start and start < birthday)):
        raise HTTPException(422, "Ngày sinh hoặc ngày bắt đầu công tác không hợp lệ.")
    if start and start > date.today():
        raise HTTPException(422, "Ngày bắt đầu công tác không thể trong tương lai.")
    avatar = values.get("avatar_data")
    if avatar:
        decode_avatar(avatar)
    if "account_status" in values:
        values["is_active"] = values["account_status"] == "active"
    elif "is_active" in values:
        values["account_status"] = "active" if values["is_active"] else "locked"
    employment = values.get("employment_status", getattr(existing, "employment_status", "working"))
    if employment == "departed":
        values["account_status"] = "locked"
        values["is_active"] = False
    return values


def decode_avatar(avatar):
    try:
        prefix, content = avatar.split(",", 1)
        types = {
            "data:image/png;base64": ("image/png", b"\x89PNG\r\n\x1a\n"),
            "data:image/jpeg;base64": ("image/jpeg", b"\xff\xd8\xff"),
            "data:image/webp;base64": ("image/webp", b"RIFF"),
        }
        mime, signature = types[prefix]
        image = base64.b64decode(content, validate=True)
        if (
            len(image) > 256 * 1024
            or not image.startswith(signature)
            or (mime == "image/webp" and image[8:12] != b"WEBP")
        ):
            raise ValueError()
        with Image.open(BytesIO(image)) as picture:
            if (
                picture.format != {"image/png": "PNG", "image/jpeg": "JPEG", "image/webp": "WEBP"}[mime]
                or picture.width * picture.height > 4_000_000
            ):
                raise ValueError()
            picture.verify()
        return image, mime
    except (ValueError, KeyError, binascii.Error, OSError, UnidentifiedImageError, Image.DecompressionBombError):
        raise HTTPException(422, "Ảnh phải là PNG, JPEG hoặc WebP, tối đa 256 KB.") from None


EMPLOYEE_CODE_BASE = 1_000_000_000


def ensure_sequence_table(db):
    db.execute(
        text(
            "CREATE TABLE IF NOT EXISTS employee_sequence (name VARCHAR(50) PRIMARY KEY, current_value BIGINT NOT NULL)"
        )
    )


def next_employee_code(db) -> str:
    """Generate next 10-digit sequential employee code starting from 1000000001.

    Rules:
    - Exactly 10 digits, numbers only, no prefix/letters/special characters.
    - Starts from 1000000001 and strictly increments (1000000002, 1000000003, ...).
    - Guaranteed unique, atomic across concurrent creations.
    - Does not reuse deleted IDs.
    - Continues from the largest valid 10-digit numeric ID in the system.
    """
    ensure_sequence_table(db)

    row = db.execute(text("SELECT current_value FROM employee_sequence WHERE name = 'employee_code'")).fetchone()

    if row is None:
        codes = db.scalars(select(User.employee_code).where(User.employee_code.is_not(None))).all()
        max_existing = EMPLOYEE_CODE_BASE
        for c in codes:
            if c and c.isdigit() and len(c) == 10 and int(c) >= 1_000_000_001:
                val = int(c)
                if val > max_existing:
                    max_existing = val

        db.execute(
            text("INSERT INTO employee_sequence (name, current_value) VALUES ('employee_code', :val)"),
            {"val": max_existing},
        )

    db.execute(text("UPDATE employee_sequence SET current_value = current_value + 1 WHERE name = 'employee_code'"))
    val = db.execute(text("SELECT current_value FROM employee_sequence WHERE name = 'employee_code'")).scalar_one()

    code_str = str(val)
    while db.scalar(select(User.id).where(User.employee_code == code_str)) is not None:
        db.execute(text("UPDATE employee_sequence SET current_value = current_value + 1 WHERE name = 'employee_code'"))
        val = db.execute(text("SELECT current_value FROM employee_sequence WHERE name = 'employee_code'")).scalar_one()
        code_str = str(val)

    return code_str


def migrate_legacy_employee_codes(db):
    """Normalize any legacy non-numeric employee codes (e.g. NV-...) to 10-digit sequential IDs."""
    ensure_sequence_table(db)
    legacy_users = db.scalars(select(User).order_by(User.created_at.asc(), User.id.asc())).all()
    needs_update = [
        u for u in legacy_users if not u.employee_code or not (u.employee_code.isdigit() and len(u.employee_code) == 10)
    ]
    if needs_update:
        for u in needs_update:
            u.employee_code = next_employee_code(db)
        db.flush()
