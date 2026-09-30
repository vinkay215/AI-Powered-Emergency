import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  BACKEND_ROLE_MAP,
  type AuthUser,
} from "@/lib/auth";
import { verifyDemoAccessToken } from "@/lib/demo-auth";

const API_URL =
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000";

const ROLE_MAP = BACKEND_ROLE_MAP;

export async function GET() {
  const jar = await cookies();
  const token = jar.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.json({ user: null });

  // Demo JWT (signed locally when backend was offline)
  const demoUser = verifyDemoAccessToken(token);
  if (demoUser) return NextResponse.json({ user: demoUser, mode: "demo" });

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${API_URL}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ user: null });
  }

  if (!backendResponse.ok) {
    const response = NextResponse.json({ user: null }, { status: 401 });
    response.cookies.set(ACCESS_TOKEN_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  }

  const authenticated = (await backendResponse.json()) as {
    user_id: string;
    username: string;
    display_name: string;
    role: string;
  };
  const role = ROLE_MAP[authenticated.role];
  if (!role) return NextResponse.json({ user: null }, { status: 403 });

  const user: AuthUser = {
    id: authenticated.user_id,
    email: authenticated.username,
    name: authenticated.display_name,
    role,
  };
  return NextResponse.json({ user });
}
