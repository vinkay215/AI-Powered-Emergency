import type { UserRole } from "@/types";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export const SESSION_COOKIE = "triage_session";

/** Demo accounts — thay bằng API FastAPI ở sprint sau */
export const DEMO_USERS: Array<AuthUser & { password: string }> = [
  {
    id: "u-admin",
    email: "admin@hospital.local",
    password: "admin123",
    name: "Admin Hệ thống",
    role: "admin",
  },
  {
    id: "u-nurse",
    email: "nurse@hospital.local",
    password: "nurse123",
    name: "Điều dưỡng Lan",
    role: "nurse",
  },
  {
    id: "u-doctor",
    email: "doctor@hospital.local",
    password: "doctor123",
    name: "BS. Minh",
    role: "doctor",
  },
  {
    id: "u-manager",
    email: "manager@hospital.local",
    password: "manager123",
    name: "QL. Hương",
    role: "manager",
  },
  {
    id: "y-manager",
    email: "manager2@hospital.local",
    password: "manager123",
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

export function authenticate(
  email: string,
  password: string
): AuthUser | null {
  const found = DEMO_USERS.find(
    (u) =>
      u.email.toLowerCase() === email.trim().toLowerCase() &&
      u.password === password
  );
  if (!found) return null;
  const { password: _, ...user } = found;
  return user;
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
