import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  canAccessRoute,
  getRequiredRoles,
  getRoutingRoleFromToken,
  ROLE_HOME,
} from "@/lib/auth";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const role = getRoutingRoleFromToken(token);

  if (getRequiredRoles(pathname)) {
    if (!role) {
      const loginUrl = new URL("/dang-nhap", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (!canAccessRoute(role, pathname)) {
      const roleHome = new URL(ROLE_HOME[role], request.url);
      roleHome.searchParams.set("notice", "access_denied");
      return NextResponse.redirect(roleHome);
    }
  }

  if (pathname === "/dang-nhap" && role) {
    return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/dang-nhap",
    "/admin/:path*",
    "/nurse/:path*",
    "/doctor/:path*",
    "/manager/:path*",
  ],
};
