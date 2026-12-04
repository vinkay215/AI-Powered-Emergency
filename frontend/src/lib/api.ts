import { toast } from 'sonner'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

const REQUEST_TIMEOUT_MS = 12000
const OFFLINE_QUEUE_KEY = 'triageflow.offline-write-queue'
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

type QueuedRequest = {
  id: string
  path: string
  method: string
  headers: Record<string, string>
  body?: string
  createdAt: string
}

function isWrite(method: string) {
  return WRITE_METHODS.has(method.toUpperCase())
}

function readQueue(): QueuedRequest[] {
  if (typeof window === 'undefined') return []

  try {
    const value = JSON.parse(window.localStorage.getItem(OFFLINE_QUEUE_KEY) ?? '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function writeQueue(queue: QueuedRequest[]) {
  window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue))
}

function queueRequest(path: string, init: RequestInit) {
  const queue = readQueue()
  const request: QueuedRequest = {
    id: crypto.randomUUID(),
    path,
    method: String(init.method ?? 'GET').toUpperCase(),
    headers: Object.fromEntries(new Headers(init.headers).entries()),
    body: typeof init.body === 'string' ? init.body : undefined,
    createdAt: new Date().toISOString()
  }

  queue.push(request)
  writeQueue(queue)
  toast.info('Đã ghi nhận tạm thời', {
    description: 'Mất kết nối mạng. Dữ liệu sẽ tự động cập nhật lên hệ thống khi có mạng trở lại.'
  })
  return request
}

let syncing = false

async function syncQueue() {
  if (syncing || typeof window === 'undefined' || !navigator.onLine) return

  const queue = readQueue()
  if (!queue.length) return
  syncing = true
  const remaining: QueuedRequest[] = []

  try {
    for (const request of queue) {
      try {
        const response = await fetch(`/api/backend${request.path}`, {
          method: request.method,
          headers: { ...request.headers, 'X-TriageFlow-Offline-Sync': '1' },
          body: request.body,
          cache: 'no-store',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        })

        if (!response.ok && response.status >= 500) {
          remaining.push(request)
          break
        }

        if (!response.ok) {
          toast.error('Không thể cập nhật dữ liệu đã ghi nhận', {
            description: 'Một thao tác đã bị từ chối. Vui lòng kiểm tra lại dữ liệu trong hệ thống.'
          })
          continue
        }
      } catch {
        remaining.push(request)
        break
      }
    }

    if (remaining.length !== queue.length) {
      writeQueue(remaining)
      const synced = queue.length - remaining.length
      if (synced > 0) {
        toast.success('Đã cập nhật dữ liệu', { description: `Đã đồng bộ ${synced} thao tác lên hệ thống.` })
      }
    }
  } finally {
    syncing = false
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void syncQueue())
  window.setTimeout(() => void syncQueue(), 500)
}

const errorMessages: Record<string, string> = {
  BACKEND_UNAVAILABLE: 'Không thể kết nối máy chủ. Dữ liệu chưa được thay đổi.',
  DATA_CONFLICT: 'Dữ liệu vừa thay đổi ở một phiên khác. Vui lòng tải lại và thử lại.',
  BED_NOT_AVAILABLE: 'Giường/phòng này vừa được gán cho bệnh nhân khác. Vui lòng chọn giường/phòng khác.',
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
  const method = String(init.method ?? 'GET').toUpperCase()
  const isMultipart = typeof FormData !== 'undefined' && init.body instanceof FormData
  const headers = new Headers(init.headers)
  if (!isMultipart && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const isOfflineSync = new Headers(init.headers).get('X-TriageFlow-Offline-Sync') === '1'
  let response: Response

  try {
    response = await fetch(`/api/backend${path}`, {
      ...init,
      method,
      headers,
      cache: 'no-store',
      signal: init.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })
  } catch (error) {
    if (isWrite(method) && !isOfflineSync && !isMultipart) {
      queueRequest(path, { ...init, method, headers })
      throw new ApiError(0, 'Mất kết nối mạng. Dữ liệu đã được ghi nhận tạm thời và sẽ tự động cập nhật khi có mạng.')
    }

    throw new ApiError(0, error instanceof DOMException && error.name === 'TimeoutError'
      ? 'Hệ thống phản hồi quá thời gian. Vui lòng thử lại.'
      : 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.')
  }

  const body = await response.json().catch(() => ({}))

  if (!response.ok && response.status >= 500 && isWrite(method) && !isOfflineSync && !isMultipart) {
    queueRequest(path, { ...init, method, headers })
    throw new ApiError(0, 'Máy chủ đang tạm thời gián đoạn. Dữ liệu đã được ghi nhận và sẽ tự động cập nhật khi hệ thống hoạt động lại.')
  }

  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : 'Dữ liệu không hợp lệ. Kiểm tra các trường bắt buộc.'

    if (response.status === 401) {
      window.location.assign(detail === 'ACCOUNT_LOCKED' ? '/dang-nhap?reason=locked' : '/dang-nhap')
    }

    throw new ApiError(response.status, errorMessages[detail] ?? detail)
  }

  return body as T
}
