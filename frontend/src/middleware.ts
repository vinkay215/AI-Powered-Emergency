import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE, decodeSession, ROLE_HOME } from "@/lib/auth";
import type { UserRole } from "@/types";

const ROLE_PATHS: Record<string, UserRole> = {
  "/admin": "admin",
  "/nurse": "nurse",
  "/doctor": "doctor",
  "/manager": "manager",
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = decodeSession(request.cookies.get(SESSION_COOKIE)?.value);

  const matchedRole = Object.entries(ROLE_PATHS).find(
    ([path]) => pathname === path || pathname.startsWith(`${path}/`)
  )?.[1];

  if (matchedRole) {
    if (!session) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }

    // Admin có thể vào mọi workspace để giám sát
    if (session.role === "admin") {
      return NextResponse.next();
    }

    if (session.role !== matchedRole) {
      return NextResponse.redirect(
        new URL(ROLE_HOME[session.role], request.url)
      );
    }
    return NextResponse.next();
  }

  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL(ROLE_HOME[session.role], request.url));
  }

  if (pathname === "/" && session) {
    return NextResponse.redirect(new URL(ROLE_HOME[session.role], request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/admin/:path*",
    "/nurse/:path*",
    "/doctor/:path*",
    "/manager/:path*",
  ],
};
