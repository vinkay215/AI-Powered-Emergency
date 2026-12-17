"""Sanitized error description and independent audit persistence helpers."""

import re
from uuid import UUID
from sqlalchemy.orm import Session
from app.models.entities import AuditLog

_SENSITIVE_PATTERN = re.compile(r"(?i)(password|passcode|secret|token|authorization|bearer\s+\S+)")
_UUID_SEGMENT_RE = re.compile(
    r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
)

ERROR_DESCRIPTIONS: dict[str, str] = {
    "BACKEND_UNAVAILABLE": "Không thể kết nối máy chủ backend. Dữ liệu chưa được thay đổi.",
    "NETWORK_ERROR": "Mất kết nối mạng hoặc trình duyệt không gửi được yêu cầu đến máy chủ.",
    "CLIENT_TIMEOUT": "Yêu cầu vượt quá thời gian chờ phản hồi từ máy chủ.",
    "TIMEOUT": "Kết nối từ máy chủ trung gian tới backend bị quá thời gian chờ.",
    "ECONNREFUSED": "Máy chủ backend từ chối kết nối hoặc chưa khởi động.",
    "ENOTFOUND": "Không phân giải được địa chỉ máy chủ backend.",
    "ECONNRESET": "Kết nối tới máy chủ backend bị ngắt đột ngột giữa chừng.",
    "DATA_CONFLICT": "Xung đột dữ liệu hoặc bản ghi vừa thay đổi ở phiên làm việc khác.",
    "BED_NOT_AVAILABLE": "Giường/phòng đã được gán cho bệnh nhân khác hoặc không ở trạng thái sẵn sàng.",
    "VISIT_ALREADY_HAS_BED": "Bệnh nhân đã được phân bổ giường/phòng.",
    "VISIT_HAS_NO_BED": "Bệnh nhân chưa có giường/phòng để chuyển.",
    "TARGET_BED_MUST_DIFFER": "Giường/phòng chuyển đến phải khác vị trí hiện tại.",
    "ACTIVE_VISIT_REQUIRED": "Lượt cấp cứu không còn ở trạng thái đang hoạt động.",
    "BED_NOT_OCCUPIED": "Giường/phòng hiện không có bệnh nhân.",
    "BED_NOT_FOUND": "Không tìm thấy giường/phòng được yêu cầu.",
    "EMPTY_BED_REQUIRED": "Chỉ có thể đổi trạng thái khi giường/phòng đang trống.",
    "PERMISSION_DENIED": "Người dùng không có quyền thực hiện thao tác này.",
    "VISIT_NOT_FOUND": "Không tìm thấy lượt cấp cứu được yêu cầu.",
    "PATIENT_NOT_FOUND": "Không tìm thấy hồ sơ bệnh nhân.",
    "USER_NOT_FOUND": "Không tìm thấy tài khoản nhân sự.",
    "VISIT_ALREADY_COMPLETED": "Lượt cấp cứu đã hoàn tất, không thể cập nhật thêm.",
    "PREDICTION_NOT_FOUND": "Không tìm thấy kết quả dự đoán AI.",
    "PREDICTION_ALREADY_EXISTS": "Đánh giá lâm sàng này đã có kết quả dự đoán AI.",
    "STALE_PREDICTION": "Kết quả AI không còn là bản mới nhất, cần tải lại trước khi xác nhận.",
    "ASSESSMENT_NOT_READY": "Chưa đủ dữ liệu sinh hiệu hợp lệ để chạy dự đoán AI.",
    "AI_BUSY": "Hệ thống AI đang bận xử lý quá tải.",
    "AI_TIMEOUT": "Hệ thống AI xử lý quá thời gian cho phép, chưa lưu kết quả.",
    "AI_SERVICE_UNAVAILABLE": "Dịch vụ mô hình AI hiện không khả dụng.",
    "NOTIFICATION_NOT_FOUND": "Cảnh báo không còn tồn tại hoặc đã được xử lý.",
    "PATIENT_IDENTITY_DUPLICATE": "Số giấy tờ tùy thân hoặc mã BHYT bị trùng với hồ sơ khác.",
    "EMAIL_SEND_FAILED": "Không gửi được email qua máy chủ SMTP.",
    "VALIDATION_ERROR": "Dữ liệu đầu vào của yêu cầu không hợp lệ.",
    "INTERNAL_SERVER_ERROR": "Lỗi xử lý nội bộ trên máy chủ backend.",
    "INVALID_PATH": "Đường dẫn yêu cầu API không hợp lệ.",
    "INVALID_ORIGIN": "Nguồn gốc yêu cầu (Origin) không được phép.",
}


def sanitize_log_text(value: str | None, max_len: int = 300) -> str:
    if not value:
        return ""
    cleaned = _SENSITIVE_PATTERN.sub("[redacted]", str(value))
    return cleaned.strip()[:max_len]


def extract_entity_id(path: str, fallback_user_id: str) -> str:
    matches = _UUID_SEGMENT_RE.findall(path or "")
    if matches:
        try:
            return str(UUID(matches[-1]))
        except ValueError:
            pass
    return fallback_user_id


def describe_error_code(error_code: str, status_code: int, method: str, path: str, detail: str | None = None) -> str:
    safe_method = sanitize_log_text(method, 16).upper() or "REQUEST"
    safe_path = sanitize_log_text(path, 160) or "/"
    base = ERROR_DESCRIPTIONS.get(error_code)
    if base:
        summary = f"{base} ({safe_method} {safe_path}, mã {error_code}, HTTP {status_code})"
    else:
        summary = f"Lỗi thao tác {safe_method} {safe_path}: mã {error_code} (HTTP {status_code})"
    safe_detail = sanitize_log_text(detail, 240)
    if safe_detail and safe_detail != error_code and safe_detail not in summary:
        return f"{summary} — Chi tiết: {safe_detail}"
    return summary


def build_error_payload(
    *,
    method: str,
    path: str,
    status_code: int,
    error_code: str,
    description: str | None = None,
    technical_detail: str | None = None,
    source: str = "backend",
    occurred_at: str | None = None,
) -> dict:
    safe_code = sanitize_log_text(error_code, 80) or f"HTTP_{status_code}"
    safe_method = sanitize_log_text(method, 16).upper() or "UNKNOWN"
    safe_path = sanitize_log_text(path, 200) or "/"
    safe_desc = sanitize_log_text(description, 400) or describe_error_code(
        safe_code, status_code, safe_method, safe_path, technical_detail
    )
    payload: dict = {
        "source": sanitize_log_text(source, 20) or "backend",
        "status_code": int(status_code),
        "error_code": safe_code,
        "method": safe_method,
        "path": safe_path,
        "description": safe_desc,
    }
    safe_tech = sanitize_log_text(technical_detail, 300)
    if safe_tech and safe_tech != safe_code:
        payload["technical_detail"] = safe_tech
    if occurred_at:
        payload["occurred_at"] = sanitize_log_text(occurred_at, 40)
    return payload


def record_error_audit(
    db_engine,
    *,
    user_id: str,
    action: str,
    entity_id: str,
    payload: dict,
    correlation_id: str | None,
) -> None:
    try:
        with Session(db_engine) as session:
            session.add(
                AuditLog(
                    user_id=user_id,
                    action=sanitize_log_text(action, 60) or "API_ERROR",
                    entity_id=sanitize_log_text(entity_id, 36) or user_id,
                    payload=payload,
                    correlation_id=correlation_id,
                )
            )
            session.commit()
    except Exception:
        # Audit error persistence must never mask or crash the active HTTP response.
        pass
