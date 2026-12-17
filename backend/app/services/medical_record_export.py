"""Manager-only patient medical record aggregation and hospital-grade A4 PDF export."""

from __future__ import annotations

from datetime import date, datetime, time, timezone
from io import BytesIO
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

from fastapi import HTTPException
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_RIGHT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas as pdf_canvas
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import aware, utcnow
from app.models.entities import (
    Bed,
    BedAssignment,
    EmergencyVisit,
    Patient,
    TriageAssessment,
    TriageDecision,
    TriagePrediction,
    User,
)

MEDICAL_BLUE = colors.HexColor("#0F5C6E")
LIGHT_TINT = colors.HexColor("#F3F8F9")
BORDER_GRAY = colors.HexColor("#CBD5E1")
TEXT_DARK = colors.HexColor("#0F172A")
TEXT_MUTED = colors.HexColor("#475569")

VN_TZ = timezone.utc

GENDER_LABELS = {
    "M": "Nam",
    "F": "Nữ",
    "other": "Khác",
    "unknown": "Chưa rõ",
}

STATUS_LABELS = {
    "intake": "Đang tiếp nhận",
    "awaiting_review": "Chờ đánh giá",
    "in_treatment": "Đang điều trị",
    "completed": "Đã rời ED",
}

TRANSPORT_LABELS = {
    "walk-in": "Tự đến",
    "ambulance": "Xe cấp cứu",
    "transfer": "Chuyển từ cơ sở khác",
}

DISPOSITION_LABELS = {
    "discharged_home": "Xuất viện (về nhà)",
    "admitted": "Nhập viện",
    "transferred": "Chuyển viện",
    "left_ama": "Tự ý bỏ về",
    "deceased": "Tử vong",
}

CONSCIOUSNESS_LABELS = {
    "alert": "Tỉnh táo (A - Alert)",
    "verbal": "Đáp ứng lời nói (V - Verbal)",
    "pain": "Đáp ứng kích thích đau (P - Pain)",
    "unresponsive": "Không đáp ứng (U - Unresponsive)",
    "unknown": "Chưa ghi nhận",
}

DECISION_TYPE_LABELS = {
    "confirmed": "Xác nhận theo AI",
    "overridden": "Điều chỉnh (Override)",
    "manual": "Đánh giá thủ công",
}

_FONT_REGISTERED = False
_FONT_REGULAR = "Helvetica"
_FONT_BOLD = "Helvetica-Bold"
_FONT_ITALIC = "Helvetica-Oblique"


def _ensure_unicode_fonts() -> tuple[str, str, str]:
    global _FONT_REGISTERED, _FONT_REGULAR, _FONT_BOLD, _FONT_ITALIC
    if _FONT_REGISTERED:
        return _FONT_REGULAR, _FONT_BOLD, _FONT_ITALIC

    candidates = [
        (
            Path("C:/Windows/Fonts/arial.ttf"),
            Path("C:/Windows/Fonts/arialbd.ttf"),
            Path("C:/Windows/Fonts/ariali.ttf"),
            "MedArial",
        ),
        (
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Oblique.ttf"),
            "MedDejaVu",
        ),
    ]
    for regular_path, bold_path, italic_path, family in candidates:
        if regular_path.exists() and bold_path.exists():
            try:
                pdfmetrics.registerFont(TTFont(f"{family}-Regular", str(regular_path)))
                pdfmetrics.registerFont(TTFont(f"{family}-Bold", str(bold_path)))
                if italic_path.exists():
                    pdfmetrics.registerFont(TTFont(f"{family}-Italic", str(italic_path)))
                    _FONT_ITALIC = f"{family}-Italic"
                else:
                    _FONT_ITALIC = f"{family}-Regular"
                _FONT_REGULAR = f"{family}-Regular"
                _FONT_BOLD = f"{family}-Bold"
                _FONT_REGISTERED = True
                return _FONT_REGULAR, _FONT_BOLD, _FONT_ITALIC
            except Exception:
                continue

    _FONT_REGISTERED = True
    return _FONT_REGULAR, _FONT_BOLD, _FONT_ITALIC


def _fmt_dt(value: datetime | str | None) -> str:
    if not value:
        return "Chưa ghi nhận"
    if isinstance(value, str):
        try:
            dt = datetime.fromisoformat(value)
        except ValueError:
            return value
    else:
        dt = value
    dt = aware(dt)
    # Asia/Ho_Chi_Minh is UTC+7
    from datetime import timedelta

    vn_dt = dt.astimezone(timezone(timedelta(hours=7)))
    return vn_dt.strftime("%d/%m/%Y %H:%M")


def _fmt_date(value: date | str | None) -> str:
    if not value:
        return "Chưa ghi nhận"
    if isinstance(value, str):
        try:
            parsed = date.fromisoformat(value)
            return parsed.strftime("%d/%m/%Y")
        except ValueError:
            return value
    return value.strftime("%d/%m/%Y")


def _parse_date_bounds(date_from: date | None, date_to: date | None) -> tuple[datetime | None, datetime | None]:
    from datetime import timedelta

    vn_offset = timezone(timedelta(hours=7))
    start_dt = datetime.combine(date_from, time.min, tzinfo=vn_offset).astimezone(timezone.utc) if date_from else None
    end_dt = datetime.combine(date_to, time.max, tzinfo=vn_offset).astimezone(timezone.utc) if date_to else None
    return start_dt, end_dt


def _user_names_map(db: Session, user_ids: set[str]) -> dict[str, dict[str, str | None]]:
    clean_ids = {uid for uid in user_ids if uid}
    if not clean_ids:
        return {}
    rows = db.scalars(select(User).where(User.id.in_(clean_ids))).all()
    return {
        u.id: {
            "full_name": u.full_name,
            "department": u.department,
            "role": u.role,
        }
        for u in rows
    }


def list_manager_patient_records(
    db: Session,
    *,
    q: str | None = None,
    status: str | None = None,
    department: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    """Server-side paginated list of patient ED visits for Manager medical record export."""
    active_bed_subq = (
        select(
            BedAssignment.visit_id.label("visit_id"),
            func.max(Bed.zone).label("bed_zone"),
            func.max(Bed.bed_code).label("bed_code"),
        )
        .join(Bed, Bed.id == BedAssignment.bed_id)
        .group_by(BedAssignment.visit_id)
        .subquery()
    )

    base = (
        select(
            EmergencyVisit,
            Patient,
            User.department.label("staff_department"),
            active_bed_subq.c.bed_zone,
            active_bed_subq.c.bed_code,
        )
        .join(Patient, Patient.id == EmergencyVisit.patient_id)
        .outerjoin(User, User.id == EmergencyVisit.registered_by)
        .outerjoin(active_bed_subq, active_bed_subq.c.visit_id == EmergencyVisit.id)
    )

    filters = []
    if q and q.strip():
        needle = f"%{q.strip()}%"
        filters.append(
            or_(
                Patient.patient_code.ilike(needle),
                Patient.full_name.ilike(needle),
                EmergencyVisit.visit_code.ilike(needle),
            )
        )
    if status and status.strip() and status != "all":
        filters.append(EmergencyVisit.status == status.strip())
    if department and department.strip() and department != "all":
        dept = department.strip()
        filters.append(or_(active_bed_subq.c.bed_zone == dept, User.department == dept))

    start_dt, end_dt = _parse_date_bounds(date_from, date_to)
    if start_dt:
        filters.append(EmergencyVisit.arrival_at >= start_dt)
    if end_dt:
        filters.append(EmergencyVisit.arrival_at <= end_dt)

    if filters:
        base = base.where(*filters)

    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    total_pages = max(1, (total + page_size - 1) // page_size)
    safe_page = min(max(1, page), total_pages)
    offset = (safe_page - 1) * page_size

    rows = db.execute(base.order_by(EmergencyVisit.arrival_at.desc()).offset(offset).limit(page_size)).all()

    zones = [z for z in db.scalars(select(Bed.zone).distinct()).all() if z]
    staff_depts = [d for d in db.scalars(select(User.department).distinct()).all() if d]
    departments = sorted({*zones, *staff_depts})

    items = []
    for visit, patient, staff_dept, bed_zone, bed_code in rows:
        items.append(
            {
                "patient_id": patient.id,
                "patient_code": patient.patient_code,
                "full_name": None if patient.identity_unknown else patient.full_name,
                "identity_unknown": patient.identity_unknown,
                "gender": patient.gender,
                "date_of_birth": patient.date_of_birth.isoformat() if patient.date_of_birth else None,
                "age": patient.age,
                "visit_id": visit.id,
                "visit_code": visit.visit_code,
                "arrival_at": aware(visit.arrival_at).isoformat(),
                "status": visit.status,
                "department": bed_zone or staff_dept,
                "bed_code": bed_code,
            }
        )

    return {
        "items": items,
        "total": total,
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
        "departments": departments,
    }


def get_patient_medical_record(
    db: Session,
    *,
    patient_id: str,
    visit_id: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> dict[str, Any]:
    """Assemble full structured medical record strictly from database entities."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(404, "PATIENT_NOT_FOUND")

    visit_query = select(EmergencyVisit).where(EmergencyVisit.patient_id == patient.id)
    if visit_id is not None:
        visit_query = visit_query.where(EmergencyVisit.id == visit_id)
    else:
        start_dt, end_dt = _parse_date_bounds(date_from, date_to)
        if start_dt:
            visit_query = visit_query.where(EmergencyVisit.arrival_at >= start_dt)
        if end_dt:
            visit_query = visit_query.where(EmergencyVisit.arrival_at <= end_dt)

    visits = db.scalars(visit_query.order_by(EmergencyVisit.arrival_at.desc())).all()
    if visit_id is not None and not visits:
        raise HTTPException(404, "VISIT_NOT_FOUND")

    visit_ids = [v.id for v in visits]

    assessments_by_visit: dict[str, list[TriageAssessment]] = {vid: [] for vid in visit_ids}
    predictions_by_visit: dict[str, list[TriagePrediction]] = {vid: [] for vid in visit_ids}
    decisions_by_visit: dict[str, list[TriageDecision]] = {vid: [] for vid in visit_ids}
    beds_by_visit: dict[str, list[tuple[BedAssignment, Bed]]] = {vid: [] for vid in visit_ids}

    actor_ids: set[str] = {v.registered_by for v in visits if v.registered_by}

    if visit_ids:
        for a in db.scalars(
            select(TriageAssessment)
            .where(TriageAssessment.visit_id.in_(visit_ids))
            .order_by(TriageAssessment.assessed_at.asc())
        ).all():
            assessments_by_visit[a.visit_id].append(a)
            actor_ids.add(a.assessed_by)
            for vs in a.vitals:
                actor_ids.add(vs.recorded_by)

        for pred in db.scalars(
            select(TriagePrediction)
            .where(TriagePrediction.visit_id.in_(visit_ids))
            .order_by(TriagePrediction.predicted_at.asc())
        ).all():
            predictions_by_visit[pred.visit_id].append(pred)

        for dec in db.scalars(
            select(TriageDecision)
            .where(TriageDecision.visit_id.in_(visit_ids))
            .order_by(TriageDecision.decided_at.asc())
        ).all():
            decisions_by_visit[dec.visit_id].append(dec)
            actor_ids.add(dec.decided_by)

        for assign, bed in db.execute(
            select(BedAssignment, Bed)
            .join(Bed, Bed.id == BedAssignment.bed_id)
            .where(BedAssignment.visit_id.in_(visit_ids))
            .order_by(BedAssignment.assigned_at.asc())
        ).all():
            beds_by_visit[assign.visit_id].append((assign, bed))
            actor_ids.add(assign.assigned_by)

    actors = _user_names_map(db, actor_ids)

    serialized_visits = []
    for v in visits:
        v_assessments = assessments_by_visit[v.id]
        v_predictions = predictions_by_visit[v.id]
        v_decisions = decisions_by_visit[v.id]
        v_beds = beds_by_visit[v.id]

        all_vitals = []
        serialized_assessments = []
        for a in v_assessments:
            a_vitals = []
            for vs in a.vitals:
                vital_item = {
                    "id": vs.id,
                    "assessment_id": vs.assessment_id,
                    "heart_rate": vs.heart_rate,
                    "respiratory_rate": vs.respiratory_rate,
                    "systolic_bp": vs.systolic_bp,
                    "diastolic_bp": vs.diastolic_bp,
                    "spo2": vs.spo2,
                    "temperature": vs.temperature,
                    "pain_score": vs.pain_score,
                    "validation_status": vs.validation_status,
                    "recorded_at": aware(vs.recorded_at).isoformat(),
                    "recorded_by_name": actors.get(vs.recorded_by, {}).get("full_name"),
                }
                a_vitals.append(vital_item)
                all_vitals.append(vital_item)

            serialized_assessments.append(
                {
                    "id": a.id,
                    "chief_complaint": a.chief_complaint,
                    "medical_history": a.medical_history,
                    "consciousness_level": a.consciousness_level,
                    "symptoms": list(a.symptoms or []),
                    "ready_for_inference": a.ready_for_inference,
                    "assessed_at": aware(a.assessed_at).isoformat(),
                    "assessed_by_name": actors.get(a.assessed_by, {}).get("full_name"),
                    "vitals": a_vitals,
                }
            )

        serialized_predictions = [
            {
                "id": p.id,
                "assessment_id": p.assessment_id,
                "predicted_esi": p.predicted_esi,
                "confidence_score": p.confidence_score,
                "model_version": p.model_version,
                "predicted_at": aware(p.predicted_at).isoformat(),
            }
            for p in v_predictions
        ]

        serialized_decisions = [
            {
                "id": d.id,
                "prediction_id": d.prediction_id,
                "final_esi": d.final_esi,
                "reason": d.reason,
                "decision_type": d.decision_type,
                "decided_at": aware(d.decided_at).isoformat(),
                "decided_by_name": actors.get(d.decided_by, {}).get("full_name"),
            }
            for d in v_decisions
        ]

        serialized_beds = [
            {
                "bed_code": bed.bed_code,
                "zone": bed.zone,
                "resource_type": bed.resource_type,
                "assigned_at": aware(assign.assigned_at).isoformat(),
                "released_at": aware(assign.released_at).isoformat() if assign.released_at else None,
                "assigned_by_name": actors.get(assign.assigned_by, {}).get("full_name"),
            }
            for assign, bed in v_beds
        ]

        reg_actor = actors.get(v.registered_by, {})
        current_zone = serialized_beds[-1]["zone"] if serialized_beds else reg_actor.get("department")

        serialized_visits.append(
            {
                "id": v.id,
                "visit_code": v.visit_code,
                "arrival_at": aware(v.arrival_at).isoformat(),
                "departed_at": aware(v.departed_at).isoformat() if v.departed_at else None,
                "transport_mode": v.transport_mode,
                "status": v.status,
                "disposition": v.disposition,
                "chief_complaint": v.chief_complaint,
                "medical_history": v.medical_history,
                "department": current_zone,
                "registered_by_name": reg_actor.get("full_name"),
                "assessments": serialized_assessments,
                "vital_signs": all_vitals,
                "predictions": serialized_predictions,
                "decisions": serialized_decisions,
                "bed_assignments": serialized_beds,
            }
        )

    return {
        "patient": {
            "id": patient.id,
            "patient_code": patient.patient_code,
            "full_name": None if patient.identity_unknown else patient.full_name,
            "age": patient.age,
            "gender": patient.gender,
            "date_of_birth": patient.date_of_birth.isoformat() if patient.date_of_birth else None,
            "phone": None if patient.identity_unknown else patient.phone,
            "address": None if patient.identity_unknown else patient.address,
            "identity_unknown": patient.identity_unknown,
            "created_at": aware(patient.created_at).isoformat(),
            "contacts": [
                {
                    "name": c.name,
                    "phone": c.phone,
                    "relationship_type": c.relationship_type,
                }
                for c in patient.contacts
            ],
        },
        "visits": serialized_visits,
        "scope": {
            "visit_id": visit_id,
            "date_from": date_from.isoformat() if date_from else None,
            "date_to": date_to.isoformat() if date_to else None,
        },
    }


class _NumberedCanvas(pdf_canvas.Canvas):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._saved_page_states: list[dict[str, Any]] = []

    def showPage(self):
        self._saved_page_states.append(dict(self.__dict__))
        self._startPage()

    def save(self):
        total_pages = len(self._saved_page_states)
        font_regular, _, _ = _ensure_unicode_fonts()
        for state in self._saved_page_states:
            self.__dict__.update(state)
            self._draw_footer(total_pages, font_regular)
            super().showPage()
        super().save()

    def _draw_footer(self, page_count: int, font_name: str):
        self.saveState()
        width, _ = A4
        self.setStrokeColor(BORDER_GRAY)
        self.setLineWidth(0.5)
        self.line(16 * mm, 14 * mm, width - 16 * mm, 14 * mm)
        self.setFont(font_name, 8)
        self.setFillColor(TEXT_MUTED)
        self.drawString(16 * mm, 9.5 * mm, "TriageFlow ED — Hồ sơ bệnh án nội bộ (Chỉ dành cho quản lý có thẩm quyền)")
        self.drawRightString(width - 16 * mm, 9.5 * mm, f"Trang {self._pageNumber} / {page_count}")
        self.restoreState()


def _resolve_logo_path() -> Path | None:
    repo_root = Path(__file__).resolve().parents[3]
    candidates = [
        repo_root / "frontend" / "public" / "images" / "sidebar" / "logo-header.png",
        repo_root / "frontend" / "public" / "icon.png",
    ]
    for path in candidates:
        if path.exists():
            return path
    return None


def render_medical_record_pdf(
    record: dict[str, Any],
    *,
    exported_by_name: str,
    exported_at: datetime | None = None,
) -> bytes:
    """Render a clean, single-color medical A4 PDF strictly from real database record data."""
    font_reg, font_bold, font_italic = _ensure_unicode_fonts()
    export_time = exported_at or utcnow()

    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=16 * mm,
        rightMargin=16 * mm,
        topMargin=14 * mm,
        bottomMargin=18 * mm,
        title="Hồ sơ bệnh án",
        author="TriageFlow ED",
    )

    styles = getSampleStyleSheet()
    s_hospital = ParagraphStyle(
        "HospitalName",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=10.5,
        leading=14,
        textColor=MEDICAL_BLUE,
    )
    s_sub = ParagraphStyle(
        "HospitalSub",
        parent=styles["Normal"],
        fontName=font_reg,
        fontSize=8.5,
        leading=12,
        textColor=TEXT_MUTED,
    )
    s_title = ParagraphStyle(
        "DocTitle",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=15,
        leading=20,
        alignment=TA_CENTER,
        textColor=MEDICAL_BLUE,
        spaceBefore=4,
        spaceAfter=2,
    )
    s_meta = ParagraphStyle(
        "DocMeta",
        parent=styles["Normal"],
        fontName=font_reg,
        fontSize=8.5,
        leading=12,
        alignment=TA_CENTER,
        textColor=TEXT_MUTED,
        spaceAfter=6,
    )
    s_section = ParagraphStyle(
        "SectionHeading",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=10,
        leading=14,
        textColor=MEDICAL_BLUE,
        spaceBefore=8,
        spaceAfter=4,
    )
    s_cell = ParagraphStyle(
        "Cell",
        parent=styles["Normal"],
        fontName=font_reg,
        fontSize=8.5,
        leading=12,
        textColor=TEXT_DARK,
    )
    s_cell_bold = ParagraphStyle(
        "CellBold",
        parent=s_cell,
        fontName=font_bold,
    )
    s_cell_muted = ParagraphStyle(
        "CellMuted",
        parent=s_cell,
        fontName=font_italic,
        textColor=TEXT_MUTED,
    )
    s_th = ParagraphStyle(
        "TableHead",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=8.2,
        leading=11,
        textColor=colors.white,
    )
    s_sign = ParagraphStyle(
        "Sign",
        parent=styles["Normal"],
        fontName=font_reg,
        fontSize=8.5,
        leading=12,
        alignment=TA_CENTER,
        textColor=TEXT_DARK,
    )
    s_sign_bold = ParagraphStyle(
        "SignBold",
        parent=s_sign,
        fontName=font_bold,
    )

    def p(text: Any, bold: bool = False, muted: bool = False) -> Paragraph:
        raw = str(text).strip() if text is not None else ""
        if not raw:
            return Paragraph("Chưa ghi nhận", s_cell_muted)
        style = s_cell_bold if bold else (s_cell_muted if muted else s_cell)
        return Paragraph(escape(raw).replace("\n", "<br/>"), style)

    def th(text: str) -> Paragraph:
        return Paragraph(escape(text), s_th)

    patient = record["patient"]
    visits = record["visits"]
    usable_w = A4[0] - 32 * mm
    story: list[Any] = []

    # --- Header with logo & hospital identity ---
    logo_path = _resolve_logo_path()
    hospital_block = [
        Paragraph("BỆNH VIỆN ĐA KHOA — KHOA CẤP CỨU (TRIAGEFLOW ED)", s_hospital),
        Paragraph("Hệ thống Quản lý & Phân loại Cấp cứu", s_sub),
    ]
    right_meta = [
        Paragraph(
            f"<b>Mã BN:</b> {escape(patient['patient_code'])}",
            ParagraphStyle("RM1", parent=s_sub, alignment=TA_RIGHT, textColor=TEXT_DARK),
        ),
        Paragraph(
            f"<b>Ngày xuất:</b> {escape(_fmt_dt(export_time))}", ParagraphStyle("RM2", parent=s_sub, alignment=TA_RIGHT)
        ),
    ]
    if logo_path:
        try:
            logo_img = Image(str(logo_path), width=11 * mm, height=11 * mm)
            hdr_table = Table(
                [[logo_img, hospital_block, right_meta]], colWidths=[14 * mm, usable_w - 58 * mm, 44 * mm]
            )
        except Exception:
            hdr_table = Table([[hospital_block, right_meta]], colWidths=[usable_w - 44 * mm, 44 * mm])
    else:
        hdr_table = Table([[hospital_block, right_meta]], colWidths=[usable_w - 44 * mm, 44 * mm])

    hdr_table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LINEBELOW", (0, 0), (-1, -1), 1.0, MEDICAL_BLUE),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(hdr_table)
    story.append(Spacer(1, 3 * mm))

    record_ref = visits[0]["visit_code"] if len(visits) == 1 else f"HS-{patient['patient_code']}"
    story.append(Paragraph("HỒ SƠ BỆNH ÁN", s_title))
    story.append(
        Paragraph(
            f"Mã hồ sơ: {escape(record_ref)} &nbsp;|&nbsp; Mã bệnh nhân: {escape(patient['patient_code'])} &nbsp;|&nbsp; Số lượt cấp cứu: {len(visits)}",
            s_meta,
        )
    )

    def kv_table(rows: list[tuple[str, Any, str, Any]]) -> Table:
        data = []
        for l1, v1, l2, v2 in rows:
            data.append([p(l1, bold=True), p(v1), p(l2, bold=True), p(v2)])
        tbl = Table(data, colWidths=[33 * mm, usable_w / 2 - 33 * mm, 33 * mm, usable_w / 2 - 33 * mm])
        tbl.setStyle(
            TableStyle(
                [
                    ("GRID", (0, 0), (-1, -1), 0.45, BORDER_GRAY),
                    ("BACKGROUND", (0, 0), (0, -1), LIGHT_TINT),
                    ("BACKGROUND", (2, 0), (2, -1), LIGHT_TINT),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 4),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        return tbl

    # --- Section A: Administrative Information ---
    story.append(Paragraph("A. THÔNG TIN HÀNH CHÍNH", s_section))
    deid_status = "Chưa xác định danh tính (Khử định danh)" if patient["identity_unknown"] else "Đã xác định danh tính"
    display_name = (
        "Chưa xác định danh tính" if patient["identity_unknown"] else (patient["full_name"] or "Chưa ghi nhận")
    )
    story.append(
        kv_table(
            [
                ("Mã bệnh nhân", patient["patient_code"], "Họ và tên", display_name),
                (
                    "Ngày sinh",
                    _fmt_date(patient["date_of_birth"]),
                    "Tuổi / Giới tính",
                    f"{patient['age']} tuổi — {GENDER_LABELS.get(patient['gender'], patient['gender'])}",
                ),
                ("Số điện thoại", patient["phone"] or "Chưa ghi nhận", "Trạng thái định danh", deid_status),
                ("Địa chỉ", patient["address"] or "Chưa ghi nhận", "Ngày tạo hồ sơ", _fmt_dt(patient["created_at"])),
            ]
        )
    )

    if patient["contacts"]:
        story.append(Spacer(1, 2 * mm))
        contact_rows = [[th("Người liên hệ / Giám hộ"), th("Quan hệ"), th("Số điện thoại")]]
        for c in patient["contacts"]:
            contact_rows.append([p(c["name"]), p(c["relationship_type"]), p(c["phone"])])
        ctbl = Table(contact_rows, colWidths=[usable_w * 0.42, usable_w * 0.30, usable_w * 0.28])
        ctbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), MEDICAL_BLUE),
                    ("GRID", (0, 0), (-1, -1), 0.45, BORDER_GRAY),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
                    ("LEFTPADDING", (0, 0), (-1, -1), 5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(ctbl)

    # --- Visits ---
    if not visits:
        story.append(Paragraph("B. THÔNG TIN LƯỢT CẤP CỨU", s_section))
        story.append(Paragraph("Không có dữ liệu lượt cấp cứu trong phạm vi xuất hồ sơ.", s_cell_muted))
    else:
        for idx, visit in enumerate(visits, start=1):
            suffix = f" ({idx}/{len(visits)})" if len(visits) > 1 else ""

            # Section B: Visit Info
            story.append(Paragraph(f"B. THÔNG TIN LƯỢT CẤP CỨU{suffix}", s_section))
            story.append(
                kv_table(
                    [
                        ("Mã lượt cấp cứu", visit["visit_code"], "Thời gian tiếp nhận", _fmt_dt(visit["arrival_at"])),
                        (
                            "Phương thức đến",
                            TRANSPORT_LABELS.get(visit["transport_mode"], visit["transport_mode"]),
                            "Trạng thái lượt khám",
                            STATUS_LABELS.get(visit["status"], visit["status"]),
                        ),
                        (
                            "Khoa / Khu vực",
                            visit["department"] or "Chưa ghi nhận",
                            "Người tiếp nhận",
                            visit["registered_by_name"] or "Chưa ghi nhận",
                        ),
                        (
                            "Lý do đến khám",
                            visit["chief_complaint"],
                            "Tiền sử bệnh",
                            visit["medical_history"] or "Chưa ghi nhận",
                        ),
                    ]
                )
            )

            # Section C: Vital Signs
            story.append(Paragraph("C. SINH HIỆU", s_section))
            vitals = visit["vital_signs"]
            if not vitals:
                story.append(Paragraph("Chưa ghi nhận sinh hiệu cho lượt cấp cứu này.", s_cell_muted))
            else:
                v_rows = [
                    [
                        th("Thời điểm"),
                        th("Huyết áp (mmHg)"),
                        th("Nhịp tim (l/p)"),
                        th("Nhịp thở (l/p)"),
                        th("Nhiệt độ (°C)"),
                        th("SpO2 (%)"),
                        th("Điểm đau"),
                    ]
                ]
                for vs in vitals:
                    bp = (
                        f"{vs['systolic_bp']}/{vs['diastolic_bp']}"
                        if vs["systolic_bp"] is not None and vs["diastolic_bp"] is not None
                        else "Chưa ghi nhận"
                    )
                    v_rows.append(
                        [
                            p(_fmt_dt(vs["recorded_at"])),
                            p(bp),
                            p(vs["heart_rate"] if vs["heart_rate"] is not None else "Chưa ghi nhận"),
                            p(vs["respiratory_rate"] if vs["respiratory_rate"] is not None else "Chưa ghi nhận"),
                            p(f"{vs['temperature']:.1f}" if vs["temperature"] is not None else "Chưa ghi nhận"),
                            p(f"{vs['spo2']:.0f}" if vs["spo2"] is not None else "Chưa ghi nhận"),
                            p(vs["pain_score"] if vs["pain_score"] is not None else "Chưa ghi nhận"),
                        ]
                    )
                vtbl = Table(
                    v_rows,
                    colWidths=[32 * mm, 27 * mm, 23 * mm, 23 * mm, 24 * mm, 20 * mm, usable_w - 149 * mm],
                )
                vtbl.setStyle(
                    TableStyle(
                        [
                            ("BACKGROUND", (0, 0), (-1, 0), MEDICAL_BLUE),
                            ("GRID", (0, 0), (-1, -1), 0.45, BORDER_GRAY),
                            ("VALIGN", (0, 0), (-1, -1), "TOP"),
                            ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
                            ("LEFTPADDING", (0, 0), (-1, -1), 4),
                            ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                        ]
                    )
                )
                story.append(vtbl)

            # Section D: Emergency Assessment & ESI (AI vs Doctor separated)
            story.append(Paragraph("D. ĐÁNH GIÁ CẤP CỨU & PHÂN LOẠI ESI", s_section))
            assessments = visit["assessments"]
            latest_assessment = assessments[-1] if assessments else None
            latest_pred = visit["predictions"][-1] if visit["predictions"] else None
            latest_dec = visit["decisions"][-1] if visit["decisions"] else None

            if not latest_assessment and not latest_pred and not latest_dec:
                story.append(Paragraph("Chưa ghi nhận đánh giá cấp cứu hoặc phân loại ESI.", s_cell_muted))
            else:
                avpu = (
                    CONSCIOUSNESS_LABELS.get(
                        latest_assessment["consciousness_level"], latest_assessment["consciousness_level"]
                    )
                    if latest_assessment
                    else "Chưa ghi nhận"
                )
                symptoms_text = (
                    ", ".join(str(s) for s in latest_assessment["symptoms"])
                    if latest_assessment and latest_assessment["symptoms"]
                    else "Chưa ghi nhận"
                )
                ai_esi_text = (
                    f"ESI {latest_pred['predicted_esi']} (Độ tin cậy: {latest_pred['confidence_score'] * 100:.1f}%)"
                    if latest_pred
                    else "Chưa có dữ liệu AI dự đoán"
                )
                ai_meta_text = (
                    f"Model: {latest_pred['model_version']} — {_fmt_dt(latest_pred['predicted_at'])}"
                    if latest_pred
                    else "Chưa ghi nhận"
                )
                doc_esi_text = (
                    f"ESI {latest_dec['final_esi']} ({DECISION_TYPE_LABELS.get(latest_dec['decision_type'], latest_dec['decision_type'])})"
                    if latest_dec
                    else "Chưa có xác nhận của bác sĩ"
                )
                doc_reason_text = (
                    f"{latest_dec['reason']} — BS: {latest_dec['decided_by_name'] or 'Chưa ghi nhận'} ({_fmt_dt(latest_dec['decided_at'])})"
                    if latest_dec
                    else "Chưa ghi nhận"
                )

                story.append(
                    kv_table(
                        [
                            ("Mức độ ý thức (AVPU)", avpu, "Triệu chứng ghi nhận", symptoms_text),
                            (
                                "Bệnh sử (Đánh giá)",
                                (latest_assessment["medical_history"] if latest_assessment else None)
                                or visit["medical_history"]
                                or "Chưa ghi nhận",
                                "Số lần đánh giá",
                                f"{len(assessments)} lần",
                            ),
                            ("Kết quả AI dự đoán", ai_esi_text, "Phiên bản model / Thời điểm", ai_meta_text),
                            ("ESI Bác sĩ xác nhận", doc_esi_text, "Lý do / Override & Bác sĩ", doc_reason_text),
                        ]
                    )
                )

            # Section E: Treatment Process & Disposition
            story.append(Paragraph("E. QUÁ TRÌNH ĐIỀU TRỊ & XỬ TRÍ", s_section))
            beds = visit["bed_assignments"]
            bed_summary = (
                "; ".join(
                    f"{b['bed_code']} ({b['zone']}, từ {_fmt_dt(b['assigned_at'])}"
                    + (f" đến {_fmt_dt(b['released_at'])})" if b["released_at"] else " — đang sử dụng)")
                    for b in beds
                )
                if beds
                else "Chưa gán giường"
            )
            disposition_label = (
                DISPOSITION_LABELS.get(visit["disposition"], visit["disposition"])
                if visit["disposition"]
                else "Chưa ghi nhận"
            )
            story.append(
                kv_table(
                    [
                        (
                            "Trạng thái hiện tại",
                            STATUS_LABELS.get(visit["status"], visit["status"]),
                            "Kết cục (Disposition)",
                            disposition_label,
                        ),
                        ("Thông tin giường ED", bed_summary, "Thời điểm hoàn tất", _fmt_dt(visit["departed_at"])),
                    ]
                )
            )

            if len(assessments) > 1 or len(visit["decisions"]) > 1:
                story.append(Spacer(1, 2 * mm))
                hist_rows = [[th("Thời điểm"), th("Sự kiện"), th("Chi tiết"), th("Người thực hiện")]]
                for a in assessments:
                    hist_rows.append(
                        [
                            p(_fmt_dt(a["assessed_at"])),
                            p("Đánh giá phân loại"),
                            p(
                                f"AVPU: {CONSCIOUSNESS_LABELS.get(a['consciousness_level'], a['consciousness_level'])}; Lý do: {a['chief_complaint']}"
                            ),
                            p(a["assessed_by_name"] or "Chưa ghi nhận"),
                        ]
                    )
                for d in visit["decisions"]:
                    hist_rows.append(
                        [
                            p(_fmt_dt(d["decided_at"])),
                            p("Quyết định ESI"),
                            p(
                                f"ESI {d['final_esi']} ({DECISION_TYPE_LABELS.get(d['decision_type'], d['decision_type'])}) — {d['reason']}"
                            ),
                            p(d["decided_by_name"] or "Chưa ghi nhận"),
                        ]
                    )
                htbl = Table(hist_rows, colWidths=[30 * mm, 32 * mm, usable_w - 96 * mm, 34 * mm])
                htbl.setStyle(
                    TableStyle(
                        [
                            ("BACKGROUND", (0, 0), (-1, 0), MEDICAL_BLUE),
                            ("GRID", (0, 0), (-1, -1), 0.45, BORDER_GRAY),
                            ("VALIGN", (0, 0), (-1, -1), "TOP"),
                            ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                            ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
                            ("LEFTPADDING", (0, 0), (-1, -1), 4),
                            ("RIGHTPADDING", (0, 0), (-1, -1), 4),
                        ]
                    )
                )
                story.append(htbl)

    # --- Signature block ---
    story.append(Spacer(1, 8 * mm))
    sig_date = f"Ngày xuất hồ sơ: {_fmt_dt(export_time)}"
    sig_table = Table(
        [
            [Paragraph("", s_sign), Paragraph(escape(sig_date), s_sign)],
            [Paragraph("", s_sign), Paragraph("NGƯỜI LẬP HỒ SƠ (QUẢN LÝ KHOA)", s_sign_bold)],
            [
                Paragraph("", s_sign),
                Paragraph(
                    "(Ký và ghi rõ họ tên)",
                    ParagraphStyle("SigHint", parent=s_sign, fontName=font_italic, textColor=TEXT_MUTED),
                ),
            ],
            [Paragraph("", s_sign), Spacer(1, 14 * mm)],
            [Paragraph("", s_sign), Paragraph(escape(exported_by_name), s_sign_bold)],
        ],
        colWidths=[usable_w * 0.52, usable_w * 0.48],
    )
    sig_table.setStyle(
        TableStyle(
            [
                ("ALIGN", (1, 0), (1, -1), "CENTER"),
                ("TOPPADDING", (0, 0), (-1, -1), 2),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ]
        )
    )
    story.append(sig_table)

    doc.build(story, canvasmaker=_NumberedCanvas)
    return buffer.getvalue()
