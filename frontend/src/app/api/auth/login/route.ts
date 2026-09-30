import { NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  BACKEND_ROLE_MAP,
  type AuthUser,
} from "@/lib/auth";
import {
  authenticateDemoAccount,
  signDemoAccessToken,
} from "@/lib/demo-auth";

const API_URL =
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:8000";

const ROLE_MAP = BACKEND_ROLE_MAP;

function setSessionCookie(
  response: NextResponse,
  token: string,
  maxAge: number
) {
  response.cookies.set(ACCESS_TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

function demoLoginResponse(identifier: string, password: string) {
  const user = authenticateDemoAccount(identifier, password);
  if (!user) {
    return NextResponse.json(
      { error: "Tên đăng nhập/email hoặc mật khẩu không đúng" },
      { status: 401 }
    );
  }
  const { token, expiresIn } = signDemoAccessToken(user);
  const response = NextResponse.json({ user, mode: "demo" });
  setSessionCookie(response, token, expiresIn);
  return response;
}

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
    // Backend offline — allow demo accounts so UI review still works.
    if (process.env.NODE_ENV !== "production") {
      return demoLoginResponse(identifier, password);
    }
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
    // Prefer demo fallback when backend rejects but credentials match demo set
    // (e.g. accounts not seeded yet).
    if (
      process.env.NODE_ENV !== "production" &&
      (backendResponse.status === 401 || backendResponse.status === 503)
    ) {
      const demoUser = authenticateDemoAccount(identifier, password);
      if (demoUser) return demoLoginResponse(identifier, password);
    }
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
  setSessionCookie(
    response,
    backendBody.access_token,
    backendBody.expires_in ?? 60 * 60
  );
  return response;
}
