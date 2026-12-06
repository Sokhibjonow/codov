import { NextResponse, type NextRequest } from "next/server";
import {
  homePathFor,
  isHttpsRequest,
  needsRenewal,
  nextPathFor,
  SESSION_COOKIE,
  sessionCookieOptions,
  signSession,
  verifySession,
  type Role,
} from "@/lib/session-token";
import { LOCALE_HEADER } from "@/i18n/config";

const areas: [prefix: string, role: Role][] = [
  ["/admin", "ADMIN"],
  ["/student", "STUDENT"],
  ["/parent", "PARENT"],
];

const DIRECTION_PAGES = ["/kids", "/code", "/ai", "/office"];
const PUBLIC_PAGES = new Set(["/", "/ru", "/oferta", "/ru/oferta", ...DIRECTION_PAGES, ...DIRECTION_PAGES.map((path) => `/ru${path}`)]);

// Fast cookie-only check. Layouts re-check the user in the database
// (so deactivated accounts and reset passwords lock the user out immediately).
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The public site has its own address per language (/kids and /ru/kids…) so search engines index both
  if (PUBLIC_PAGES.has(pathname)) {
    const headers = new Headers(request.headers);
    headers.set(LOCALE_HEADER, pathname === "/ru" || pathname.startsWith("/ru/") ? "ru" : "uz");
    return NextResponse.next({ request: { headers } });
  }

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login" || pathname === "/register") {
    return session
      ? NextResponse.redirect(new URL(nextPathFor(session.role, request.nextUrl.searchParams.get("next")), request.url))
      : NextResponse.next();
  }

  const area = areas.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  if (area) {
    if (!session) {
      // Back to this page after signing in: a lesson link from Telegram opens the lesson, not the home page
      const login = new URL("/login", request.url);
      if (pathname !== area[0]) login.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(login);
    }
    if (session.role !== area[1]) {
      return NextResponse.redirect(new URL(homePathFor(session.role), request.url));
    }
  }

  const response = NextResponse.next();

  // Sliding expiration: a student who keeps coming to lessons never has to log in again
  if (session && needsRenewal(session)) {
    const { userId, role, sv, remember } = session;
    response.cookies.set(
      SESSION_COOKIE,
      await signSession({ userId, role, sv, remember }),
      sessionCookieOptions(remember, isHttpsRequest(request.headers, request.nextUrl)),
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/",
    "/ru",
    "/kids",
    "/code",
    "/ai",
    "/office",
    "/ru/kids",
    "/ru/code",
    "/ru/ai",
    "/ru/office",
    "/oferta",
    "/ru/oferta",
    "/login",
    "/register",
    "/admin/:path*",
    "/student/:path*",
    "/parent/:path*",
  ],
};
