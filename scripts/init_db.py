"""Initialize PostgreSQL schema and seed demo accounts for AI-Powered Emergency."""

import sys
from pathlib import Path

# Add backend directory to sys.path so app imports work
backend_path = Path(__file__).resolve().parent.parent / "backend"
sys.path.insert(0, str(backend_path))

from app.core.database import engine, SessionLocal
from app.models.entities import Base, Role, User, Account, EmergencyBed, QueuePolicy
from app.core.security import hash_password
from sqlalchemy import select, text
from decimal import Decimal

def init_and_seed():
    print("==> Creating tables in schema ai_emergency_research...")
    with engine.begin() as conn:
        conn.execute(text("CREATE SCHEMA IF NOT EXISTS ai_emergency_research;"))
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS pgcrypto;"))
        Base.metadata.create_all(bind=conn)
    print("✓ Tables created successfully.")

    with SessionLocal() as db:
        # 1. Seed Roles
        role_definitions = [
            ("administrator", "Admin"),
            ("nurse", "Điều dưỡng"),
            ("doctor", "Bác sĩ"),
            ("ed_manager", "Quản lý khoa Cấp cứu"),
        ]
        roles_by_code = {}
        for code, name in role_definitions:
            role = db.scalar(select(Role).where(Role.code == code))
            if not role:
                role = Role(code=code, name=name)
                db.add(role)
                db.flush()
                print(f"  + Added role: {code}")
            roles_by_code[code] = role

        # 2. Seed Demo Accounts
        demo_accounts = [
            {
                "username": "admin@hospital.local",
                "display_name": "Admin Hệ thống",
                "role_code": "administrator",
                "password": "admin123",
            },
            {
                "username": "nurse@hospital.local",
                "display_name": "Điều dưỡng Lan",
                "role_code": "nurse",
                "password": "nurse123",
            },
            {
                "username": "doctor@hospital.local",
                "display_name": "BS. Minh",
                "role_code": "doctor",
                "password": "doctor123",
            },
            {
                "username": "manager@hospital.local",
                "display_name": "QL. Hương",
                "role_code": "ed_manager",
                "password": "manager123",
            },
            {
                "username": "manager2@hospital.local",
                "display_name": "QL. Đăng",
                "role_code": "ed_manager",
                "password": "manager123",
            },
        ]

        for acc_info in demo_accounts:
            existing_account = db.scalar(
                select(Account).where(Account.username == acc_info["username"])
            )
            if not existing_account:
                role = roles_by_code[acc_info["role_code"]]
                user = User(
                    role_id=role.role_id,
                    display_name=acc_info["display_name"],
                    status="active",
                )
                db.add(user)
                db.flush()

                account = Account(
                    user_id=user.user_id,
                    username=acc_info["username"],
                    password_hash=hash_password(acc_info["password"]),
                    status="active",
                )
                db.add(account)
                print(f"  + Added account: {acc_info['username']} ({acc_info['role_code']})")

        # 3. Seed Beds (G01 - G20)
        zones = [
            ("G01", "Resus"), ("G02", "Resus"), ("G03", "Resus"), ("G04", "Resus"),
            ("G05", "Acute"), ("G06", "Acute"), ("G07", "Acute"), ("G08", "Acute"),
            ("G09", "Acute"), ("G10", "Acute"), ("G11", "Acute"), ("G12", "Acute"),
            ("G13", "Acute"), ("G14", "Acute"),
            ("G15", "Observation"), ("G16", "Observation"), ("G17", "Observation"),
            ("G18", "Observation"), ("G19", "Observation"), ("G20", "Observation"),
        ]
        for bed_code, area in zones:
            existing_bed = db.scalar(
                select(EmergencyBed).where(EmergencyBed.bed_number == bed_code)
            )
            if not existing_bed:
                bed = EmergencyBed(
                    bed_number=bed_code,
                    area=area,
                    status="available",
                    is_active=True,
                )
                db.add(bed)

        # 4. Seed default QueuePolicy if not exists
        existing_policy = db.scalar(select(QueuePolicy))
        if not existing_policy:
            policy = QueuePolicy(
                name="Default ED Policy v1",
                version=1,
                formula_description="Weighted ESI + Waiting time",
                esi_weight=Decimal("10.0"),
                waiting_time_weight=Decimal("1.0"),
                active=True,
            )
            db.add(policy)
            print("  + Added default queue policy")

        db.commit()
        print("✓ All seeds applied successfully!")

if __name__ == "__main__":
    init_and_seed()
