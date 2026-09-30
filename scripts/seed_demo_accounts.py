#!/usr/bin/env python3
"""Provision demo staff accounts via POST /api/v1/accounts.

Requires:
  - Backend running at BACKEND_API_URL (default http://localhost:8000)
  - SECRET_KEY set (same value used by FastAPI for JWT + provisioning)
  - Roles already seeded (admin, nurse, doctor, manager)

Usage:
  SECRET_KEY=dev-secret-change-me python scripts/seed_demo_accounts.py
"""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.request

API_URL = os.environ.get("BACKEND_API_URL", "http://localhost:8000").rstrip("/")
SECRET_KEY = os.environ.get("SECRET_KEY", "").strip()

DEMO_ACCOUNTS = [
    {
        "role_code": "admin",
        "display_name": "Admin Hệ thống",
        "username": "admin@hospital.local",
        "password": "admin1234",
    },
    {
        "role_code": "nurse",
        "display_name": "Điều dưỡng Lan",
        "username": "nurse@hospital.local",
        "password": "nurse1234",
    },
    {
        "role_code": "doctor",
        "display_name": "BS. Minh",
        "username": "doctor@hospital.local",
        "password": "doctor1234",
    },
    {
        "role_code": "manager",
        "display_name": "QL. Hương",
        "username": "manager@hospital.local",
        "password": "manager1234",
    },
]


def create_account(account: dict) -> tuple[int, str]:
    req = urllib.request.Request(
        f"{API_URL}/api/v1/accounts",
        data=json.dumps(account).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-Provisioning-Key": SECRET_KEY,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as res:
            return res.status, res.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        return exc.code, body


def main() -> int:
    if not SECRET_KEY:
        print("ERROR: SECRET_KEY is empty. Set it in .env / environment.", file=sys.stderr)
        return 1

    print(f"Provisioning demo accounts against {API_URL}")
    ok = 0
    for account in DEMO_ACCOUNTS:
        status, body = create_account(account)
        user = account["username"]
        if status in (200, 201):
            print(f"  ✓ {user} ({account['role_code']})")
            ok += 1
        elif status == 409 or "already" in body.lower() or "unique" in body.lower():
            print(f"  ~ {user} already exists")
            ok += 1
        else:
            print(f"  ✗ {user} → HTTP {status}: {body}")
    print(f"Done ({ok}/{len(DEMO_ACCOUNTS)})")
    return 0 if ok == len(DEMO_ACCOUNTS) else 2


if __name__ == "__main__":
    raise SystemExit(main())
