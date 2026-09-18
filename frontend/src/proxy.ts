import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  canAccessRoute,
  decodeSession,
  getRequiredRoles,
  ROLE_HOME,
  SESSION_COOKIE,
} from "@/lib/auth";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = decodeSession(token);

  if (user && (pathname === "/login" || pathname === "/")) {
    return NextResponse.redirect(new URL(ROLE_HOME[user.role], request.url));
  }

  if (getRequiredRoles(pathname)) {
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (!canAccessRoute(user.role, pathname)) {
      const roleHome = new URL(ROLE_HOME[user.role], request.url);
      roleHome.searchParams.set("notice", "access_denied");
      return NextResponse.redirect(roleHome);
    }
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
