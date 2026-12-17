import { toast } from 'sonner'

import { getLocale } from '@/lib/i18n'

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
const CLIENT_ERROR_QUEUE_KEY = 'triageflow.client-error-queue'
const CLIENT_ERROR_LOG_PATH = '/api/v1/audit-events/client-errors'
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

function validationMessage(detail: unknown) {
  if (!Array.isArray(detail)) return null

  const fieldNames: Record<string, string> = {
    full_name: 'Họ và tên', age: 'Tuổi', gender: 'Giới tính', date_of_birth: 'Ngày sinh',
    phone: 'Số điện thoại', address: 'Địa chỉ', identity_unknown: 'Trạng thái định danh'
  }

  const errors = detail.flatMap(item => {
    if (!item || typeof item !== 'object') return []
    const error = item as { loc?: unknown[]; type?: string; msg?: string }

    if (error.msg?.includes('PATIENT_NAME_INVALID')) return [getLocale() === 'en' ? 'Full name must contain letters and spaces only (no numbers or special characters).' : 'Họ và tên chỉ được chứa chữ cái và khoảng trắng, không được chứa số hoặc ký tự đặc biệt.']
    if (error.msg?.includes('PATIENT_DATE_OF_BIRTH_REQUIRED')) return ['Vui lòng nhập ngày sinh bệnh nhân.']
    if (error.msg?.includes('Ngày sinh không thể trong tương lai')) return ['Ngày sinh không được vượt quá ngày hiện tại.']
    const locations = error.loc?.filter(part => part !== 'body') ?? []
    const field = locations[locations.length - 1]

    if (typeof field !== 'string') {
      const message = error.msg?.replace(/^Value error,\s*/i, '')

      return message && message !== 'Value error' ? [message] : [getLocale() === 'en' ? 'The submitted patient details are invalid. Please review the required fields.' : 'Thông tin bệnh nhân chưa hợp lệ. Vui lòng kiểm tra lại các trường bắt buộc.']
    }

    const label = fieldNames[field] ?? field

    if (error.type === 'missing') return [`${label} đang bị thiếu.`]
    if (error.type?.includes('date')) return [`${label} không đúng định dạng.`]

    return [`${label} không hợp lệ.`]
  })

  return errors.length ? [...new Set(errors)].join(' ') : null
}

export type ClientErrorAction = 'CONNECTION_ERROR' | 'CLIENT_TIMEOUT' | 'API_ERROR'

type ClientErrorEntry = {
  action: ClientErrorAction
  error_code: string
  status_code: number
  method: string
  path: string
  message: string
  technical_detail?: string
  occurred_at: string
}

function readErrorQueue(): ClientErrorEntry[] {
  if (typeof window === 'undefined') return []

  try {
    const value = JSON.parse(window.localStorage.getItem(CLIENT_ERROR_QUEUE_KEY) ?? '[]')

    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}

function writeErrorQueue(items: ClientErrorEntry[]) {
  if (typeof window === 'undefined') return

  try {
    window.localStorage.setItem(CLIENT_ERROR_QUEUE_KEY, JSON.stringify(items.slice(-30)))
  } catch {
    // Ignore storage quota errors so active UI requests keep working.
  }
}

export function reportClientError(entry: Omit<ClientErrorEntry, 'occurred_at'> & { occurred_at?: string }) {
  if (typeof window === 'undefined') return
  if (entry.path.startsWith(CLIENT_ERROR_LOG_PATH)) return

  const queue = readErrorQueue()
  const occurredAt = entry.occurred_at ?? new Date().toISOString()

  const normalized: ClientErrorEntry = {
    action: entry.action,
    error_code: entry.error_code.slice(0, 80) || 'BACKEND_UNAVAILABLE',
    status_code: entry.status_code,
    method: entry.method.toUpperCase().slice(0, 16) || 'GET',
    path: entry.path.slice(0, 240) || '/',
    message: entry.message.slice(0, 400),
    technical_detail: entry.technical_detail ? entry.technical_detail.slice(0, 400) : undefined,
    occurred_at: occurredAt
  }

  const last = queue[queue.length - 1]

  if (
    last &&
    last.action === normalized.action &&
    last.error_code === normalized.error_code &&
    last.method === normalized.method &&
    last.path === normalized.path &&
    Date.now() - Date.parse(last.occurred_at) < 10000
  ) {
    last.occurred_at = normalized.occurred_at
    last.message = normalized.message
    writeErrorQueue(queue)

    return
  }

  queue.push(normalized)
  writeErrorQueue(queue)
}

let flushingErrors = false

export async function flushClientErrors() {
  if (flushingErrors || typeof window === 'undefined' || !navigator.onLine) return

  const queue = readErrorQueue()

  if (!queue.length) return
  flushingErrors = true

  try {
    const response = await fetch(`/api/backend${CLIENT_ERROR_LOG_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: queue }),
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })

    if (response.ok || response.status === 401 || response.status === 403 || response.status === 422) {
      writeErrorQueue([])
    }
  } catch {
    // Keep buffered error logs until backend connectivity recovers.
  } finally {
    flushingErrors = false
  }
}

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

  void flushClientErrors()
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void syncQueue()
    void flushClientErrors()
  })
  window.setTimeout(() => {
    void syncQueue()
    void flushClientErrors()
  }, 500)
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
  PATIENT_NAME_REQUIRED_TO_IDENTIFY: 'Vui lòng nhập họ tên người bệnh trước khi xác nhận danh tính.',
  PATIENT_NAME_INVALID: 'Họ và tên chỉ được chứa chữ cái và khoảng trắng, không được chứa số hoặc ký tự đặc biệt.',
  PATIENT_DATE_OF_BIRTH_REQUIRED: 'Vui lòng nhập ngày sinh bệnh nhân.',
  PATIENT_REQUIRED_FIELD: 'Họ tên, tuổi và giới tính của hồ sơ bệnh nhân không được để trống.',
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
      reportClientError({
        action: error instanceof DOMException && error.name === 'TimeoutError' ? 'CLIENT_TIMEOUT' : 'CONNECTION_ERROR',
        error_code: error instanceof DOMException && error.name === 'TimeoutError' ? 'CLIENT_TIMEOUT' : 'NETWORK_ERROR',
        status_code: 0,
        method,
        path,
        message:
          error instanceof DOMException && error.name === 'TimeoutError'
            ? `Quá thời gian chờ (12s) khi gửi ${method} ${path}. Thao tác đã được lưu tạm để đồng bộ lại.`
            : `Mất kết nối mạng khi gửi ${method} ${path}. Thao tác đã được lưu tạm để đồng bộ lại.`,
        technical_detail: error instanceof Error ? `${error.name}: ${error.message}` : 'Browser network failure'
      })
      queueRequest(path, { ...init, method, headers })
      throw new ApiError(
        0,
        getLocale() === 'en'
          ? 'Network disconnected. Your change was queued locally and will sync automatically when online.'
          : 'Mất kết nối mạng. Dữ liệu đã được ghi nhận tạm thời và sẽ tự động cập nhật khi có mạng.'
      )
    }

    const abortedByCaller = error instanceof DOMException && error.name === 'AbortError' && init.signal?.aborted
    const isTimeout = error instanceof DOMException && error.name === 'TimeoutError'

    if (!abortedByCaller) {
      reportClientError({
        action: isTimeout ? 'CLIENT_TIMEOUT' : 'CONNECTION_ERROR',
        error_code: isTimeout ? 'CLIENT_TIMEOUT' : 'NETWORK_ERROR',
        status_code: 0,
        method,
        path,
        message: isTimeout
          ? `Hệ thống phản hồi quá thời gian (12s) khi ${method} ${path}. Dữ liệu chưa được thay đổi.`
          : `Không thể kết nối máy chủ khi ${method} ${path}. Vui lòng kiểm tra mạng.`,
        technical_detail: error instanceof Error ? `${error.name}: ${error.message}` : 'Browser fetch failure'
      })
    }

    throw new ApiError(
      0,
      isTimeout
        ? (getLocale() === 'en' ? 'Request timed out. Please try again.' : 'Hệ thống phản hồi quá thời gian. Vui lòng thử lại.')
        : (getLocale() === 'en' ? 'Unable to reach server. Please check your connection and try again.' : 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.')
    )
  }

  const body = await response.json().catch(() => ({}))
  const reachedFastApi = Boolean(response.headers.get('X-Request-ID'))

  if (!response.ok && (!reachedFastApi || body.detail === 'BACKEND_UNAVAILABLE')) {
    const errorCode = typeof body.error_code === 'string' ? body.error_code : typeof body.detail === 'string' ? body.detail : `HTTP_${response.status}`
    const errorReason = typeof body.error_reason === 'string' ? body.error_reason : `Proxy status ${response.status}`
    const queuedOffline = response.status >= 500 && isWrite(method) && !isOfflineSync && !isMultipart

    reportClientError({
      action: errorCode === 'TIMEOUT' ? 'CLIENT_TIMEOUT' : 'CONNECTION_ERROR',
      error_code: errorCode,
      status_code: response.status,
      method,
      path,
      message: queuedOffline
        ? `Không thể kết nối máy chủ backend (${errorCode}) khi ${method} ${path}. Dữ liệu được ghi nhận tạm để đồng bộ lại.`
        : `Không thể kết nối máy chủ backend (${errorCode}) khi ${method} ${path}. Dữ liệu chưa được thay đổi.`,
      technical_detail: errorReason
    })
  }

  if (!response.ok && response.status >= 500 && isWrite(method) && !isOfflineSync && !isMultipart) {
    queueRequest(path, { ...init, method, headers })
    throw new ApiError(
      0,
      getLocale() === 'en'
        ? 'Server temporarily unavailable. Your change was saved locally and will sync automatically.'
        : 'Máy chủ đang tạm thời gián đoạn. Dữ liệu đã được ghi nhận và sẽ tự động cập nhật khi hệ thống hoạt động lại.'
    )
  }

  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : 'Dữ liệu không hợp lệ. Kiểm tra các trường bắt buộc.'

    if (response.status === 401) {
      window.location.assign(detail === 'ACCOUNT_LOCKED' ? '/dang-nhap?reason=locked' : '/dang-nhap')
    }

    throw new ApiError(response.status, errorMessages[detail] ?? validationMessage(body.detail) ?? detail)
  }

  if (!path.startsWith(CLIENT_ERROR_LOG_PATH) && readErrorQueue().length > 0) {
    void flushClientErrors()
  }

  return body as T
}
