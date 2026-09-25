import { createHmac, timingSafeEqual } from "node:crypto";
import type { AuthUser } from "@/lib/auth";
import { BACKEND_ROLE_MAP } from "@/lib/auth";
import type { UserRole } from "@/types";

/** Demo accounts used when FastAPI is unreachable (local UI review). */
export const DEMO_AUTH_ACCOUNTS: Array<AuthUser & { password: string }> = [
  {
    id: "demo-admin",
    email: "admin@hospital.local",
    name: "Admin Hệ thống",
    role: "admin",
    password: "admin1234",
  },
  {
    id: "demo-nurse",
    email: "nurse@hospital.local",
    name: "Điều dưỡng Lan",
    role: "nurse",
    password: "nurse1234",
  },
  {
    id: "demo-doctor",
    email: "doctor@hospital.local",
    name: "BS. Minh",
    role: "doctor",
    password: "doctor1234",
  },
  {
    id: "demo-manager",
    email: "manager@hospital.local",
    name: "QL. Hương",
    role: "manager",
    password: "manager1234",
  },
];

function b64urlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function demoJwtSecret(): string {
  return (
    process.env.SECRET_KEY?.trim() ||
    process.env.AUTH_DEMO_SECRET?.trim() ||
    "dev-secret-change-me"
  );
}

/** HS256 JWT compatible with `getRoutingRoleFromToken` (role claim = frontend role). */
export function signDemoAccessToken(
  user: AuthUser,
  expiresInSec = 60 * 60
): { token: string; expiresIn: number } {
  const now = Math.floor(Date.now() / 1000);
  const header = b64urlJson({ alg: "HS256", typ: "JWT" });
  const payload = b64urlJson({
    sub: user.id,
    username: user.email,
    role: user.role,
    display_name: user.name,
    iat: now,
    exp: now + expiresInSec,
    demo: true,
  });
  const data = `${header}.${payload}`;
  const sig = createHmac("sha256", demoJwtSecret())
    .update(data)
    .digest("base64url");
  return { token: `${data}.${sig}`, expiresIn: expiresInSec };
}

export function verifyDemoAccessToken(token: string): AuthUser | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  const data = `${header}.${payload}`;
  const expected = createHmac("sha256", demoJwtSecret())
    .update(data)
    .digest("base64url");
  try {
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }

  try {
    const claims = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as {
      sub?: string;
      username?: string;
      display_name?: string;
      role?: string;
      exp?: number;
      demo?: boolean;
    };
    if (!claims.demo) return null;
    if (typeof claims.exp === "number" && claims.exp * 1000 <= Date.now()) {
      return null;
    }
    const role = BACKEND_ROLE_MAP[claims.role ?? ""] as UserRole | undefined;
    if (!claims.sub || !claims.username || !role) return null;
    return {
      id: claims.sub,
      email: claims.username,
      name: claims.display_name ?? claims.username,
      role,
    };
  } catch {
    return null;
  }
}

export function authenticateDemoAccount(
  identifier: string,
  password: string
): AuthUser | null {
  const normalized = identifier.trim().toLowerCase();
  const found = DEMO_AUTH_ACCOUNTS.find(
    (u) =>
      u.email.toLowerCase() === normalized && u.password === password
  );
  if (!found) return null;
  const { password: _, ...user } = found;
  return user;
}
