// middleware.ts
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { decodeSession, SESSION_COOKIE, ROLE_HOME } from "@/lib/auth";
import type { UserRole } from "@/types";

// Map of route prefixes to allowed roles
const ROLE_ACCESS: Record<string, UserRole[]> = {
  "/admin": ["admin"],
  "/nurse": ["nurse", "admin"],
  "/doctor": ["doctor", "admin"],
  "/manager": ["manager", "admin"],
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Read session cookie
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const user = decodeSession(token);

  // If logged in and visiting login or landing, direct them to their workspace
  if (user && (pathname === "/login" || pathname === "/")) {
    return NextResponse.redirect(new URL(ROLE_HOME[user.role], request.url));
  }

  // Find matching protection rule
  const entry = Object.entries(ROLE_ACCESS).find(
    ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (entry) {
    const [, allowedRoles] = entry;

    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (!allowedRoles.includes(user.role)) {
      const deniedUrl = new URL("/login", request.url);
      deniedUrl.searchParams.set("error", "access_denied");
      return NextResponse.redirect(deniedUrl);
    }
  }

  return NextResponse.next();
}

// Apply middleware to all relevant pages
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

