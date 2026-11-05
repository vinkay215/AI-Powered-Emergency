export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

const errorMessages: Record<string, string> = {
  BACKEND_UNAVAILABLE: 'Không thể kết nối máy chủ. Dữ liệu chưa được thay đổi.',
  DATA_CONFLICT: 'Dữ liệu vừa thay đổi ở một phiên khác. Vui lòng tải lại và thử lại.',
  BED_NOT_AVAILABLE: 'Giường/phòng này không còn trống. Vui lòng chọn nơi khác.',
  VISIT_ALREADY_HAS_BED: 'Bệnh nhân đã được phân bổ giường/phòng.',
  VISIT_HAS_NO_BED: 'Bệnh nhân chưa có giường/phòng để chuyển.',
  TARGET_BED_MUST_DIFFER: 'Nơi chuyển đến phải khác giường/phòng hiện tại.',
  ACTIVE_VISIT_REQUIRED: 'Lượt cấp cứu không còn hoạt động.',
  BED_NOT_OCCUPIED: 'Giường/phòng này hiện không có bệnh nhân.',
  BED_NOT_FOUND: 'Không tìm thấy giường/phòng được yêu cầu.',
  EMPTY_BED_REQUIRED: 'Chỉ có thể đổi trạng thái khi giường/phòng đang trống.',
  PERMISSION_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  VISIT_NOT_FOUND: 'Không tìm thấy lượt tiếp nhận bệnh nhân.',
  VISIT_ALREADY_COMPLETED: 'Lượt cấp cứu này đã hoàn tất và không thể cập nhật thêm.',
  PREDICTION_NOT_FOUND: 'Không tìm thấy kết quả dự đoán AI.',
  PREDICTION_ALREADY_EXISTS: 'Đánh giá này đã có kết quả dự đoán AI.',
  STALE_PREDICTION: 'Kết quả AI này không còn là bản mới nhất. Vui lòng tải lại hồ sơ trước khi xác nhận.',
  ASSESSMENT_NOT_READY: 'Chưa đủ dữ liệu sinh hiệu hợp lệ để chạy dự đoán.',
  AI_BUSY: 'Hệ thống AI đang bận. Vui lòng thử lại sau ít phút.',
  AI_TIMEOUT: 'AI xử lý quá thời gian cho phép. Chưa có kết quả nào được lưu.',
  AI_SERVICE_UNAVAILABLE: 'Dịch vụ AI hiện không khả dụng. Có thể tiếp tục phân loại thủ công.',
  NOTIFICATION_NOT_FOUND: 'Cảnh báo không còn tồn tại hoặc đã được xử lý.',
  AUTHENTICATION_REQUIRED: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.'
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api/backend${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
    cache: 'no-store'
  })

  const body = await response.json()

  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : 'Dữ liệu không hợp lệ. Kiểm tra các trường bắt buộc.'

    if (response.status === 401) {
      window.location.assign(detail === 'ACCOUNT_LOCKED' ? '/dang-nhap?reason=locked' : '/dang-nhap')
    }

    throw new ApiError(response.status, errorMessages[detail] ?? detail)
  }

  return body as T
}
