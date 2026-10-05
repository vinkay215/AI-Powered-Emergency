import { useAuthStore } from "@/stores/useAuthStore";

const API_URL = "/api/backend";

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (response.status === 401 || response.status === 403) {
    useAuthStore.getState().clearAuth();
    if (typeof window !== "undefined" && window.location.pathname !== "/dang-nhap") {
      window.location.replace("/dang-nhap");
    }
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: { message?: string };
      detail?: string;
    } | null;
    const errorMsg = body?.error?.message || body?.detail || `API request failed (${response.status})`;
    throw new Error(errorMsg);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
