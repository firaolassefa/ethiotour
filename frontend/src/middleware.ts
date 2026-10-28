/**
 * Next.js Edge Middleware — route protection and role-based redirects.
 *
 * - Unauthenticated requests to protected routes (/tourist/*, /provider/*, /admin/*)
 *   are redirected to /login.
 * - Authenticated users visiting /login or /register are redirected to their
 *   role-appropriate dashboard.
 *
 * The access token is stored as a cookie named `accessToken`. The role is
 * stored as a separate cookie named `userRole` (set by auth.ts on login).
 *
 * Full implementation comes in task 15.5; this scaffold ensures the file
 * exists and exports the correct `config` matcher.
 */

import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PREFIXES = ["/tourist", "/provider", "/admin"];
const AUTH_ROUTES = ["/login", "/register"];

const ROLE_DASHBOARDS: Record<string, string> = {
  TOURIST: "/tourist/dashboard",
  SERVICE_PROVIDER: "/provider/dashboard",
  ADMIN: "/admin/dashboard",
};

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Use the HttpOnly refresh_token cookie as the auth signal.
  // The accessToken cookie is set client-side (document.cookie) and is NOT
  // reliably available in the Edge middleware on the very first navigation
  // after login. The refresh_token is set server-side (Set-Cookie header)
  // so it is always present when the user is authenticated.
  const isAuthenticated = !!request.cookies.get("refresh_token")?.value;
  const userRole = request.cookies.get("userRole")?.value;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route + "/")
  );

  // Redirect unauthenticated users away from protected routes
  if (isProtected && !isAuthenticated) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Redirect authenticated users away from auth pages to their dashboard
  if (isAuthRoute && isAuthenticated && userRole) {
    const dashboard = ROLE_DASHBOARDS[userRole] ?? "/tourist/dashboard";
    return NextResponse.redirect(new URL(dashboard, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - public files (images, icons, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
