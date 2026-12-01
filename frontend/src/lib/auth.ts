import type { UserRole } from "@/types";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export const ACCESS_TOKEN_COOKIE = "triage_access_token";

/** Display-only directory for the current prototype; credentials live in PostgreSQL. */
export const STAFF_DIRECTORY: AuthUser[] = [
  {
    id: "u-admin",
    email: "admin@hospital.local",
    name: "Admin Hệ thống",
    role: "admin",
  },
  {
    id: "u-nurse",
    email: "nurse@hospital.local",
    name: "Điều dưỡng Lan",
    role: "nurse",
  },
  {
    id: "u-doctor",
    email: "doctor@hospital.local",
    name: "BS. Minh",
    role: "doctor",
  },
  {
    id: "u-manager",
    email: "manager@hospital.local",
    name: "QL. Hương",
    role: "manager",
  },
  {
    id: "y-manager",
    email: "manager2@hospital.local",
    name: "QL. Đăng",
    role: "manager",
  }
];

export const ROLE_HOME: Record<UserRole, string> = {
  admin: "/admin",
  nurse: "/nurse/dashboard",
  doctor: "/doctor/dashboard",
  manager: "/manager/dashboard",
};

/** Central RBAC policy shared by middleware and the client-side app shell. */
export const ROLE_ACCESS: ReadonlyArray<{
  prefix: string;
  roles: readonly UserRole[];
}> = [
  { prefix: "/admin", roles: ["admin"] },
  { prefix: "/nurse", roles: ["nurse", "admin"] },
  { prefix: "/doctor", roles: ["doctor", "admin"] },
  { prefix: "/manager", roles: ["manager", "admin"] },
];

export function getRequiredRoles(pathname: string): readonly UserRole[] | null {
  const rule = ROLE_ACCESS.find(
    ({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  return rule?.roles ?? null;
}

export function canAccessRoute(role: UserRole, pathname: string): boolean {
  const roles = getRequiredRoles(pathname);
  return roles !== null && roles.includes(role);
}

/** Only accept a protected, role-compatible in-app destination after login. */
export function getPostLoginPath(
  role: UserRole,
  requestedPath?: string | null
): string {
  if (!requestedPath?.startsWith("/") || requestedPath.startsWith("//")) {
    return ROLE_HOME[role];
  }

  const pathname = requestedPath.split(/[?#]/, 1)[0];
  return canAccessRoute(role, pathname) ? requestedPath : ROLE_HOME[role];
}

const BACKEND_ROLE_MAP: Record<string, UserRole> = {
  admin: "admin",
  administrator: "admin",
  nurse: "nurse",
  doctor: "doctor",
  manager: "manager",
  ed_manager: "manager",
};

export function mapBackendRole(role: string | undefined | null): UserRole | null {
  return typeof role === "string" ? (BACKEND_ROLE_MAP[role] ?? null) : null;
}

/** Safely convert FastAPI string, validation array [{loc, type, msg}], or custom error JSON into text. */
export function formatApiError(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const record = body as {
    error?: string | { message?: unknown };
    detail?: unknown;
    message?: unknown;
  };
  if (typeof record.error === "string" && record.error.trim()) return record.error;
  if (record.error && typeof record.error === "object" && typeof record.error.message === "string") {
    return record.error.message;
  }
  if (typeof record.detail === "string" && record.detail.trim()) return record.detail;
  if (Array.isArray(record.detail)) {
    const msgs = record.detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "msg" in item) {
          return String((item as { msg?: unknown }).msg ?? "");
        }
        return "";
      })
      .filter(Boolean);
    if (msgs.length > 0) return msgs.join("; ");
  }
  if (typeof record.message === "string" && record.message.trim()) return record.message;
  return fallback;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded =
      normalized.length % 4 === 0
        ? normalized
        : normalized + "=".repeat(4 - (normalized.length % 4));
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

/**
 * Dùng claim JWT chỉ để điều hướng UI. Backend vẫn là nơi xác minh chữ ký JWT
 * và là nguồn quyết định quyền truy cập thực tế.
 */
export function getRoutingRoleFromToken(token: string | undefined): UserRole | null {
  if (!token) return null;
  const claims = decodeJwtPayload(token);
  if (!claims) return null;

  const exp = typeof claims.exp === "number" ? claims.exp : null;
  if (exp !== null && exp * 1000 <= Date.now()) return null;

  const role = typeof claims.role === "string" ? claims.role : "";
  return BACKEND_ROLE_MAP[role] ?? null;
}
