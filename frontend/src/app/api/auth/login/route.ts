import { NextResponse } from "next/server";
import { encodeSession, SESSION_COOKIE, type AuthUser } from "@/lib/auth";
import type { UserRole } from "@/types";

const API_URL =
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000";

const ROLE_MAP: Record<string, UserRole> = {
  administrator: "admin",
  nurse: "nurse",
  doctor: "doctor",
  ed_manager: "manager",
};

export async function POST(request: Request) {
  const body = (await request.json()) as {
    email?: string;
    password?: string;
  };
  const username = body.email?.trim() ?? "";
  const password = body.password ?? "";

  if (!username || !password) {
    return NextResponse.json(
      { error: "Vui lòng nhập tên đăng nhập và mật khẩu" },
      { status: 400 }
    );
  }

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể kết nối dịch vụ xác thực" },
      { status: 503 }
    );
  }

  if (!backendResponse.ok) {
    return NextResponse.json(
      { error: "Tên đăng nhập hoặc mật khẩu không đúng" },
      { status: backendResponse.status === 401 ? 401 : 502 }
    );
  }

  const authenticated = (await backendResponse.json()) as {
    user_id: string;
    username: string;
    display_name: string;
    role: string;
  };
  const role = ROLE_MAP[authenticated.role];
  if (!role) {
    return NextResponse.json(
      { error: "Tài khoản không có vai trò hợp lệ" },
      { status: 403 }
    );
  }

  const user: AuthUser = {
    id: authenticated.user_id,
    email: authenticated.username,
    name: authenticated.display_name,
    role,
  };
  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}
