"""Extend existing accounts with staff profiles without deleting clinical links."""

from alembic import op
import sqlalchemy as sa

revision = "004_staff_profiles"
down_revision = "003_login_throttle"
branch_labels = None
depends_on = None


def upgrade():
    fields = {
        "employee_code": sa.String(40),
        "date_of_birth": sa.Date(),
        "gender": sa.String(20),
        "phone": sa.String(30),
        "country": sa.String(80),
        "address": sa.String(500),
        "department": sa.String(120),
        "professional_role": sa.String(40),
        "specialty": sa.String(120),
        "job_title": sa.String(120),
        "start_date": sa.Date(),
        "avatar_data": sa.Text(),
    }
    for name, kind in fields.items():
        op.add_column("users", sa.Column(name, kind, nullable=True))
    op.add_column("users", sa.Column("employment_status", sa.String(20), nullable=False, server_default="working"))
    op.add_column("users", sa.Column("account_status", sa.String(20), nullable=False, server_default="active"))
    connection = op.get_bind()
    # Preserve every account and its access role; only populate newly added profile fields.
    for row in connection.execute(sa.text("SELECT id, role, is_active FROM users")).mappings():
        profession = (
            row["role"]
            if row["role"] in ("doctor", "nurse")
            else "management"
            if row["role"] == "manager"
            else "administration"
        )
        connection.execute(
            sa.text(
                "UPDATE users SET employee_code=:code, professional_role=:profession, account_status=:status WHERE id=:id"
            ),
            {
                "code": "NV-" + row["id"].replace("-", "").upper(),
                "profession": profession,
                "status": "active" if row["is_active"] else "locked",
                "id": row["id"],
            },
        )
    op.create_index("ix_users_employee_code", "users", ["employee_code"], unique=True)
    op.create_index("ix_users_department", "users", ["department"])
    op.create_index("ix_users_professional_role", "users", ["professional_role"])
    connection.execute(sa.text("INSERT INTO roles (code, name) VALUES ('staff', 'Nhân viên')"))


def downgrade():
    # Downgrading cannot discard profiles safely while staff accounts are in use.
    raise RuntimeError("Restore a pre-migration backup to roll back staff profile storage")
