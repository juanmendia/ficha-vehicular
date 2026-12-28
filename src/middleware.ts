import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const COOKIE = process.env.SESSION_COOKIE_NAME || "fv_session";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const needsAuth =
    pathname.startsWith("/dueno") || pathname.startsWith("/taller") || pathname.startsWith("/admin");
  if (!needsAuth) return NextResponse.next();
  const token = request.cookies.get(COOKIE)?.value;
  if (!token) {
    const login = new URL("/ingresar", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dueno/:path*", "/taller/:path*", "/admin/:path*"],
};
