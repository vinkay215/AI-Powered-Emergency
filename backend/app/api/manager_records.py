"""Manager-only patient medical record viewing and PDF export endpoints."""

from __future__ import annotations

from datetime import date, timedelta, timezone
import re
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from app.core.database import get_db, utcnow
from app.core.security import require_manager
from app.repositories.emergency import audit
from app.services.medical_record_export import (
    get_patient_medical_record,
    list_manager_patient_records,
    render_medical_record_pdf,
)

manager_records_router = APIRouter(prefix="/api/v1/manager/patient-records", tags=["manager-patient-records"])

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9_-]+")


def _export_scope_label(visit_id: str | None, date_from: date | None, date_to: date | None) -> str:
    if visit_id:
        return "single_visit"
    if date_from or date_to:
        return f"date_range:{date_from.isoformat() if date_from else '*'}..{date_to.isoformat() if date_to else '*'}"
    return "patient_full_record"


@manager_records_router.get("")
def get_manager_patient_records(
    q: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, max_length=30),
    department: str | None = Query(default=None, max_length=120),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    return list_manager_patient_records(
        db,
        q=q,
        status=status,
        department=department,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
    )


@manager_records_router.get("/{patient_id}")
def get_manager_patient_record_detail(
    patient_id: str,
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    _actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    return get_patient_medical_record(
        db,
        patient_id=patient_id,
        date_from=date_from,
        date_to=date_to,
    )


@manager_records_router.get("/{patient_id}/visits/{visit_id}")
def get_manager_patient_visit_record(
    patient_id: str,
    visit_id: str,
    _actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    return get_patient_medical_record(
        db,
        patient_id=patient_id,
        visit_id=visit_id,
    )


@manager_records_router.get("/{patient_id}/export/pdf")
def export_manager_patient_record_pdf(
    patient_id: str,
    visit_id: str | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    actor=Depends(require_manager()),
    db: Session = Depends(get_db),
):
    exported_at = utcnow()
    scope = _export_scope_label(visit_id, date_from, date_to)

    record = get_patient_medical_record(
        db,
        patient_id=patient_id,
        visit_id=visit_id,
        date_from=date_from,
        date_to=date_to,
    )

    try:
        pdf_bytes = render_medical_record_pdf(
            record,
            exported_by_name=actor.full_name,
            exported_at=exported_at,
        )
        if not pdf_bytes or not pdf_bytes.startswith(b"%PDF"):
            raise RuntimeError("Invalid PDF output")
    except Exception:
        audit(
            db,
            actor,
            "EXPORT_PATIENT_MEDICAL_RECORD",
            patient_id,
            {
                "role": actor.role,
                "patient_id": patient_id,
                "visit_id": visit_id,
                "exported_at": exported_at.isoformat(),
                "file_type": "application/pdf",
                "scope": scope,
                "status": "failed",
            },
        )
        db.commit()
        raise HTTPException(500, "PDF_GENERATION_FAILED") from None

    audit(
        db,
        actor,
        "EXPORT_PATIENT_MEDICAL_RECORD",
        patient_id,
        {
            "role": actor.role,
            "patient_id": patient_id,
            "visit_id": visit_id,
            "exported_at": exported_at.isoformat(),
            "file_type": "application/pdf",
            "scope": scope,
            "visit_count": len(record["visits"]),
            "status": "success",
        },
    )
    db.commit()

    vn_date = exported_at.astimezone(timezone(timedelta(hours=7))).strftime("%Y%m%d")
    safe_code = SAFE_FILENAME_RE.sub("", record["patient"]["patient_code"]) or "PATIENT"
    filename = f"Medical_Record_{safe_code}_{vn_date}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store, no-cache, must-revalidate, private",
            "Pragma": "no-cache",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
        },
    )
