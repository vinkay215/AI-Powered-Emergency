"""Central RBAC policy for AI-Emergency.

The project currently stores a single role_id on each user.  Permissions are
system-defined here so API authorization, the admin RBAC view, and tests share
one source of truth instead of duplicating role checks throughout the codebase.

This intentionally does not make clinical privileges implicit for the system
administrator: Administrator is the highest *system administration* role, while
clinical decisions remain assigned to Nurse/Doctor/ED Manager according to the
SRS.
"""

from __future__ import annotations

from typing import Final


ROLE_LABELS: Final[dict[str, str]] = {
    "administrator": "Administrator",
    "doctor": "Doctor",
    "ed_manager": "ED Manager / Charge Nurse",
    "nurse": "Nurse",
}

PERMISSION_DESCRIPTIONS: Final[dict[str, str]] = {
    "patient.view": "Xem hồ sơ bệnh nhân/lượt cấp cứu được phép",
    "patient.create": "Tiếp nhận và tạo hồ sơ bệnh nhân",
    "patient.update": "Cập nhật dữ liệu tiếp nhận bệnh nhân",
    "triage.view": "Xem dữ liệu triage và sinh hiệu",
    "triage.create": "Tạo/cập nhật đánh giá triage và sinh hiệu",
    "ai.infer": "Yêu cầu AI dự đoán ESI/XAI",
    "ai.override": "Xác nhận hoặc override ESI",
    "queue.view": "Xem hàng đợi cấp cứu",
    "queue.manage": "Điều phối/cập nhật trạng thái hàng đợi",
    "bed.view": "Xem trạng thái giường/phòng điều trị",
    "bed.assign": "Gán giường/phòng cho lượt cấp cứu",
    "bed.transition": "Chuyển trạng thái assignment (occupy/release/cancel)",
    "resource.manage": "Quản trị cấu hình tài nguyên ED",
    "dashboard.view": "Xem dashboard theo phạm vi vai trò",
    "alert.manage": "Tạo/cập nhật cảnh báo vận hành",
    "notification.manage": "Tạo thông báo hệ thống",
    "user.view": "Xem tài khoản người dùng",
    "user.create": "Tạo tài khoản người dùng",
    "user.update": "Sửa/khóa/mở khóa/reset tài khoản và gán role",
    "rbac.view": "Xem role và permission hiệu lực",
    "model.manage": "Quản lý metadata/cấu hình model AI",
    "audit.view": "Tra cứu audit log",
    "system.monitor": "Giám sát sức khỏe dịch vụ",
    "system.configure": "Quản trị cấu hình hệ thống",
    "data.maintain": "Bảo trì dữ liệu có kiểm soát",
}

ROLE_PERMISSIONS: Final[dict[str, frozenset[str]]] = {
    "nurse": frozenset(
        {
            "patient.view",
            "patient.create",
            "patient.update",
            "triage.view",
            "triage.create",
            "ai.infer",
            "queue.view",
            "queue.manage",
            "bed.view",
            "dashboard.view",
        }
    ),
    "doctor": frozenset(
        {
            "patient.view",
            "triage.view",
            "ai.infer",
            "ai.override",
            "queue.view",
            "queue.manage",
            "bed.view",
            "bed.assign",
            "bed.transition",
            "dashboard.view",
        }
    ),
    "ed_manager": frozenset(
        {
            "patient.view",
            "queue.view",
            "queue.manage",
            "bed.view",
            "bed.transition",
            "dashboard.view",
            "alert.manage",
        }
    ),
    "administrator": frozenset(
        {
            "patient.view",
            "bed.view",
            "resource.manage",
            "dashboard.view",
            "alert.manage",
            "notification.manage",
            "user.view",
            "user.create",
            "user.update",
            "rbac.view",
            "model.manage",
            "audit.view",
            "system.monitor",
            "system.configure",
            "data.maintain",
        }
    ),
}


def permissions_for_role(role: str) -> frozenset[str]:
    return ROLE_PERMISSIONS.get(role, frozenset())


def role_has_permissions(role: str, required: set[str] | frozenset[str]) -> bool:
    return required.issubset(permissions_for_role(role))


def serialized_role_matrix() -> list[dict[str, object]]:
    return [
        {
            "role_code": role,
            "role_name": ROLE_LABELS[role],
            "permissions": sorted(permissions),
        }
        for role, permissions in ROLE_PERMISSIONS.items()
    ]


def serialized_permission_catalog() -> list[dict[str, str]]:
    return [
        {"code": code, "description": description}
        for code, description in sorted(PERMISSION_DESCRIPTIONS.items())
    ]
