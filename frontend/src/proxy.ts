import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/server/auth/cookie-name";

/**
 * Next.js 16 proxy (replaces the deprecated middleware.ts convention —
 * verified against node_modules/next/dist/lib/constants.js).
 *
 * This is a cheap, cookie-presence redirect for UX only. It is NOT the
 * authority on access control — every protected layout and Server Action
 * independently re-verifies the session and role server-side (see
 * src/server/auth/session.ts), per Part M: never rely on a proxy alone.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/judge")) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/scoring-panel";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);

  if (!hasSessionCookie) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    const returnPath = `${pathname}${search}`;
    url.search = "";
    url.searchParams.set("from", returnPath);
    const response = NextResponse.redirect(url);
    response.headers.set("x-upnroll-return", returnPath);
    return response;
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-upnroll-return", `${pathname}${search}`);
  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/grappler/:path*", "/admin/:path*", "/judge/:path*"],
};
