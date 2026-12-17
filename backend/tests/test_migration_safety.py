"""Upgrade a populated isolated database, never touching runtime or legacy data."""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from alembic import command
from alembic.config import Config
from sqlalchemy import text, select
from sqlalchemy.orm import Session
from app.core.database import build_engine, Base
from app.models.entities import LoginThrottle
from app.services.authentication import consume_login_attempt


def test_upgrade_preserves_existing_records_and_matches_metadata(tmp_path):
    engine = build_engine(f"sqlite:///{(tmp_path / 'migration-fixture.db').as_posix()}")
    configuration = Config(str(Path(__file__).parents[1] / "alembic.ini"))
    with engine.begin() as connection:
        configuration.attributes["connection"] = connection
        command.upgrade(configuration, "001")
        connection.execute(text("INSERT INTO roles (code,name) VALUES ('doctor','Existing physician')"))
        connection.execute(
            text(
                "INSERT INTO patients (id,patient_code,full_name,age,gender,created_at) "
                "VALUES ('existing-patient','P-EXISTING','Existing patient',45,'F','2026-10-01 00:00:00')"
            )
        )
        command.upgrade(configuration, "006_patient_sequence")
        connection.execute(
            text(
                "INSERT INTO users (id,email,full_name,role,password_hash,is_active,token_version,created_at,employment_status,account_status) "
                "VALUES ('existing-user','existing@hospital.example','Existing physician','doctor','test-hash',1,0,'2026-10-01 00:00:00','working','active')"
            )
        )
        connection.execute(
            text(
                "INSERT INTO auth_sessions (id,user_id,created_at,expires_at) "
                "VALUES ('existing-session','existing-user','2026-10-01 00:00:00','2026-11-01 00:00:00')"
            )
        )
        command.upgrade(configuration, "head")
        assert connection.scalar(text("SELECT name FROM roles WHERE code='doctor'")) == "Existing physician"
        assert (
            connection.scalar(text("SELECT full_name FROM patients WHERE id='existing-patient'")) == "Existing patient"
        )
        assert connection.scalar(text("SELECT version_num FROM alembic_version")) == "013_staff_session_monitoring"
        assert (
            connection.scalar(text("SELECT count(*) FROM sqlite_master WHERE type='table' AND name='email_campaigns'"))
            == 1
        )
        assert connection.scalar(text("SELECT count(*) FROM auth_sessions WHERE id='existing-session'")) == 1
        assert connection.scalar(text("SELECT must_change_password FROM users WHERE id='existing-user'")) == 0
        command.check(configuration)
    engine.dispose()


def test_concurrent_login_counters_do_not_lose_updates(tmp_path):
    engine = build_engine(f"sqlite:///{(tmp_path / 'concurrent-fixture.db').as_posix()}")
    Base.metadata.create_all(engine)

    def attempt(_):
        with Session(engine) as session:
            consume_login_attempt(session, "concurrent@hospital.example")

    with ThreadPoolExecutor(max_workers=4) as workers:
        list(workers.map(attempt, range(10)))
    with Session(engine) as session:
        rows = list(session.scalars(select(LoginThrottle)))
        assert len(rows) == 1 and rows[0].attempts == 10
    engine.dispose()
