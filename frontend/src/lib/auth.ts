import type { UserRole } from "@/types";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export const SESSION_COOKIE = "triage_session";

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
  nurse: "/nurse",
  doctor: "/doctor",
  manager: "/manager",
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

function toBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function fromBase64Url(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad =
    padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeSession(user: AuthUser): string {
  return toBase64Url(JSON.stringify(user));
}

export function decodeSession(token: string | undefined): AuthUser | null {
  if (!token) return null;
  try {
    const data = JSON.parse(fromBase64Url(token)) as AuthUser;
    if (!data?.id || !data?.role || !data?.email) return null;
    if (!["admin", "nurse", "doctor", "manager"].includes(data.role)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}
