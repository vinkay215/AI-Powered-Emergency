from sqlalchemy import select
from app.models.entities import Role, User, Bed
from app.core.security import hash_password
from app.services.staff import next_employee_code, migrate_legacy_employee_codes
from app.services.patient import migrate_legacy_patient_codes

ROLES = {
    "admin": "Quản trị viên",
    "nurse": "Điều dưỡng",
    "doctor": "Bác sĩ",
    "manager": "Quản lý khoa",
    "staff": "Nhân viên",
}
DEMO = [
    ("nurse", "Nurse123!demo"),
    ("doctor", "Doctor123!demo"),
    ("manager", "Manager123!demo"),
    ("admin", "Admin123!demo"),
]


def seed(db, demo=True, reference_beds=True):
    migrate_legacy_employee_codes(db)
    migrate_legacy_patient_codes(db)
    for role, name in ROLES.items():
        if db.get(Role, role) is None:
            db.add(Role(code=role, name=name))
    db.flush()
    for number in range(1, 21) if reference_beds else ():
        code = f"G{number:02d}"
        if db.scalar(select(Bed.id).where(Bed.bed_code == code)) is None:
            db.add(Bed(bed_code=code, zone="Resus" if number <= 4 else "Acute" if number <= 14 else "Observation"))
    for number in range(1, 4) if reference_beds else ():
        code = f"P{number:02d}"
        if db.scalar(select(Bed.id).where(Bed.bed_code == code)) is None:
            db.add(Bed(bed_code=code, zone="Treatment", resource_type="room"))
    if demo:
        for role, password in DEMO:
            email = f"{role}@triageflow.local"
            if db.scalar(select(User.id).where(User.email == email)) is None:
                db.add(
                    User(
                        email=email,
                        full_name=ROLES[role],
                        role=role,
                        professional_role=role if role in ("doctor", "nurse") else "administration",
                        password_hash=hash_password(password),
                        employee_code=next_employee_code(db),
                    )
                )
    db.flush()
