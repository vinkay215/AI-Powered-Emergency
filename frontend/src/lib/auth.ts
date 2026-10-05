import type { UserRole } from "@/types";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  token?: string;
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
  admin: "/admin/bang-dieu-khien",
  nurse: "/nurse/bang-dieu-khien",
  doctor: "/doctor/bang-dieu-khien",
  manager: "/manager/bang-dieu-khien",
};

/** Central RBAC policy shared by middleware and the client-side app shell. */
export const ROLE_ACCESS: ReadonlyArray<{
  prefix: string;
  roles: readonly UserRole[];
}> = [
  // Legacy page kept temporarily for compatibility, but Nurse no longer has
  // bed-management permission in the SRS-aligned policy.
  { prefix: "/nurse/giuong", roles: [] },
  { prefix: "/admin", roles: ["admin"] },
  { prefix: "/nurse", roles: ["nurse"] },
  { prefix: "/doctor", roles: ["doctor"] },
  { prefix: "/manager", roles: ["manager"] },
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

/** Map JWT/DB role codes → frontend UserRole (seed + legacy aliases). */
export const BACKEND_ROLE_MAP: Record<string, UserRole> = {
  admin: "admin",
  administrator: "admin",
  nurse: "nurse",
  doctor: "doctor",
  manager: "manager",
  ed_manager: "manager",
};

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
