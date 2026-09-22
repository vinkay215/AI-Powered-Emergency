const API_URL = "/api/backend";

// Auth đã tạm bỏ — không còn redirect về /login khi backend trả 401/403,
// UI tự degrade sang dữ liệu prototype (xem AuthProvider).
export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!response.ok) throw new Error(`API request failed (${response.status})`);
  return response.status === 204 ? (undefined as T) : response.json();
}
