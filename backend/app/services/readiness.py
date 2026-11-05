"""Technical launch preconditions, explicitly not clinical/regulatory certification."""

from sqlalchemy import select, func
from app.models.entities import Bed, User
from app.services.seed import DEMO


def require_production_inventory(db):
    demo_emails = [f"{role}@triageflow.local" for role, _ in DEMO]
    if db.scalar(select(User.id).where(User.email.in_(demo_emails), User.is_active.is_(True)).limit(1)):
        raise RuntimeError("PRODUCTION_ACTIVE_DEMO_ACCOUNT: disable test accounts before launch")
    if not db.scalar(select(func.count()).select_from(Bed)):
        raise RuntimeError("PRODUCTION_BED_INVENTORY_REQUIRED: explicitly import the hospital bed manifest")
    if not db.scalar(select(User.id).where(User.role == "admin", User.is_active.is_(True)).limit(1)):
        raise RuntimeError("PRODUCTION_ADMIN_REQUIRED: provision a named administrator with the CLI")
