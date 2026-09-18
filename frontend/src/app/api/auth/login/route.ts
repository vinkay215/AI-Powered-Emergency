import { NextResponse } from "next/server";
import { ACCESS_TOKEN_COOKIE, type AuthUser } from "@/lib/auth";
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
    identifier?: string;
    email?: string;
    password?: string;
  };
  const identifier = (body.identifier ?? body.email ?? "").trim();
  const password = body.password ?? "";

  if (!identifier || !password) {
    return NextResponse.json(
      { error: "Vui lòng nhập tên đăng nhập/email và mật khẩu" },
      { status: 400 }
    );
  }

  const loginPayload = identifier.includes("@")
    ? { email: identifier, password }
    : { username: identifier, password };

  let backendResponse: Response;
  try {
    backendResponse = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(loginPayload),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể kết nối dịch vụ xác thực" },
      { status: 503 }
    );
  }

  const backendBody = (await backendResponse.json().catch(() => null)) as
    | {
        access_token?: string;
        expires_in?: number;
        user?: {
          user_id: string;
          username: string;
          display_name: string;
          role: string;
        };
        detail?: string;
      }
    | null;

  if (!backendResponse.ok) {
    return NextResponse.json(
      {
        error:
          backendResponse.status === 401
            ? "Tên đăng nhập/email hoặc mật khẩu không đúng"
            : backendBody?.detail ?? "Đăng nhập thất bại",
      },
      { status: backendResponse.status === 401 ? 401 : 502 }
    );
  }

  if (!backendBody?.access_token || !backendBody.user) {
    return NextResponse.json(
      { error: "Phản hồi xác thực từ backend không hợp lệ" },
      { status: 502 }
    );
  }

  const role = ROLE_MAP[backendBody.user.role];
  if (!role) {
    return NextResponse.json(
      { error: "Tài khoản không có vai trò hợp lệ" },
      { status: 403 }
    );
  }

  const user: AuthUser = {
    id: backendBody.user.user_id,
    email: backendBody.user.username,
    name: backendBody.user.display_name,
    role,
  };

  const response = NextResponse.json({ user });
  response.cookies.set(ACCESS_TOKEN_COOKIE, backendBody.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: backendBody.expires_in ?? 60 * 60,
  });
  return response;
}
