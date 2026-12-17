import sqlite3
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "data" / "triageflow-v1.db"

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def print_line(char="=", width=78):
    print(char * width)


def safe_value(column, value):
    sensitive = {
        "password_hash",
        "otp_hash",
        "verified_token_hash",
        "avatar_data",
        "payload",
        "input_snapshot",
        "class_probabilities",
        "xai_explanation",
        "symptoms",
    }
    if column in sensitive and value not in (None, ""):
        return "[HIDDEN]"
    return value


def table_names(connection):
    rows = connection.execute(
        "SELECT name FROM sqlite_master "
        "WHERE type = 'table' AND name NOT LIKE 'sqlite_%' "
        "ORDER BY name"
    )
    return [row[0] for row in rows]


def show_summary(connection, tables):
    print_line()
    print("TRIAGEFLOW ED - DATABASE VIEWER")
    print(f"Database: {DB_PATH}")
    version = connection.execute(
        "SELECT version_num FROM alembic_version LIMIT 1"
    ).fetchone()
    print(f"Migration: {version[0] if version else 'unknown'}")
    print_line()
    print(f"{'TABLE':<32}ROWS")
    print_line("-")
    for table in tables:
        count = connection.execute(
            f'SELECT COUNT(*) FROM "{table}"'
        ).fetchone()[0]
        print(f"{table:<32}{count}")


def show_clinical_data(connection):
    print_line()
    print("PATIENTS")
    print_line("-")
    rows = connection.execute(
        "SELECT patient_code, full_name, age, gender, phone "
        "FROM patients ORDER BY patient_code"
    ).fetchall()
    if not rows:
        print("(empty)")
    for row in rows:
        print(" | ".join(str(value or "") for value in row))

    print_line()
    print("EMERGENCY VISITS")
    print_line("-")
    rows = connection.execute(
        "SELECT v.visit_code, p.patient_code, v.status, "
        "v.transport_mode, v.chief_complaint, v.arrival_at "
        "FROM emergency_visits v JOIN patients p ON p.id = v.patient_id "
        "ORDER BY v.arrival_at DESC"
    ).fetchall()
    if not rows:
        print("(empty)")
    for row in rows:
        print(" | ".join(str(value or "") for value in row))

    print_line()
    print("TRIAGE / BEDS")
    print_line("-")
    rows = connection.execute(
        "SELECT v.visit_code, tp.predicted_esi, tp.confidence_score, "
        "b.bed_code, b.zone, b.status "
        "FROM triage_predictions tp "
        "JOIN emergency_visits v ON v.id = tp.visit_id "
        "LEFT JOIN beds b ON b.current_visit_id = v.id "
        "ORDER BY tp.predicted_at DESC"
    ).fetchall()
    if not rows:
        print("(empty)")
    for row in rows:
        print(" | ".join(str(value or "") for value in row))


def show_schema(connection, tables):
    print_line()
    print("SCHEMA")
    print_line("-")
    for table in tables:
        row = connection.execute(
            "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?",
            (table,),
        ).fetchone()
        if row and row[0]:
            print(row[0] + ";")
            print()


def show_table(connection, table):
    tables = table_names(connection)
    if table not in tables:
        print(f"Khong tim thay bang: {table}")
        print("Bang hop le: " + ", ".join(tables))
        return

    columns = [row[1] for row in connection.execute(f'PRAGMA table_info("{table}")')]
    rows = connection.execute(f'SELECT * FROM "{table}" LIMIT 100').fetchall()
    print_line()
    print(f"TABLE: {table} (toi da 100 dong)")
    print_line("-")
    print(" | ".join(columns))
    for row in rows:
        print(" | ".join(str(safe_value(column, value) or "") for column, value in zip(columns, row)))
    if not rows:
        print("(empty)")


def main():
    if not DB_PATH.exists():
        print(f"Khong tim thay database: {DB_PATH}")
        return

    connection = sqlite3.connect(DB_PATH)
    try:
        tables = table_names(connection)
        show_summary(connection, tables)
        show_clinical_data(connection)
        print()
        print("Nhan Enter de ket thuc, hoac nhap ten bang de xem toi da 100 dong.")
        selected = input("> ").strip()
        if selected:
            show_table(connection, selected)
    finally:
        connection.close()


if __name__ == "__main__":
    main()
