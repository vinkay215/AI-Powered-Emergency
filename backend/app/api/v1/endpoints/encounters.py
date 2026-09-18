"""Patient encounter REST endpoints."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_current_user, require_roles
from app.database import get_db
from app.schemas.encounter import EncounterCreate, EncounterResponse, EncounterUpdate
from app.services.encounter_service import EncounterService

router = APIRouter(prefix="/encounters", tags=["Patient Encounters"])


@router.post(
    "",
    response_model=EncounterResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Tạo ca tiếp nhận cấp cứu",
)
def create_encounter(
    payload: EncounterCreate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[CurrentUser, Depends(require_roles("nurse", "admin"))],
) -> EncounterResponse:
    return EncounterService.create_patient_encounter(
        db=db, data=payload, nurse_id=current_user.id
    )


@router.get(
    "/{encounter_id}",
    response_model=EncounterResponse,
    summary="Lấy chi tiết ca bệnh",
)
def get_encounter(
    encounter_id: UUID,
    db: Annotated[Session, Depends(get_db)],
    _: Annotated[CurrentUser, Depends(get_current_user)],
) -> EncounterResponse:
    return EncounterService.get_encounter_by_id(db, encounter_id)


@router.patch(
    "/{encounter_id}",
    response_model=EncounterResponse,
    summary="Cập nhật ca bệnh và bổ sung sinh hiệu",
)
@router.put(
    "/{encounter_id}",
    response_model=EncounterResponse,
    summary="Thay đổi thông tin ca bệnh mà không xóa lịch sử",
)
def update_encounter(
    encounter_id: UUID,
    payload: EncounterUpdate,
    db: Annotated[Session, Depends(get_db)],
    current_user: Annotated[
        CurrentUser, Depends(require_roles("nurse", "doctor", "admin"))
    ],
) -> EncounterResponse:
    return EncounterService.update_encounter(
        db=db, encounter_id=encounter_id, data=payload, user_id=current_user.id
    )
