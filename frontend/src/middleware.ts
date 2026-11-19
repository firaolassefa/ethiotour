import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PREFIXES = ["/tourist", "/provider", "/admin"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasRefreshCookie = Boolean(request.cookies.get("refresh_token")?.value);
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );

  // This is only a navigation hint; backend auth middleware remains the security boundary.
  // Do not redirect /login or /register based on cookie presence alone: an expired cookie
  // can otherwise create a loop into a dashboard that cannot restore the session.
  if (isProtected && !hasRefreshCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
