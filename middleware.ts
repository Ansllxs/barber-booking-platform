import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

import {
  ADMIN_COOKIE,
  BARBER_COOKIE,
  BARBER_PROFILE_COOKIE,
  SESSION_AGE_SECONDS,
  createAdminSession,
  verifyAdminSession,
} from "@/lib/admin-session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const isBarber =
    pathname === "/barberos" || pathname.startsWith("/barberos/");
  const isAdminLogin = pathname === "/admin/login";

  // PIN gate when Supabase Auth is not configured yet
  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );

  if (isBarber || (isAdmin && !supabaseConfigured)) {
    const path = isBarber ? "/barberos" : "/admin";
    const login = isBarber ? pathname === "/barberos/login" : isAdminLogin;
    const cookie = isBarber ? BARBER_COOKIE : ADMIN_COOKIE;
    const role = isBarber ? "barber" : "admin";
    const session = request.cookies.get(cookie)?.value;
    const profileId = isBarber
      ? request.cookies.get(BARBER_PROFILE_COOKIE)?.value
      : undefined;
    const now = Date.now();
    const authed = await verifyAdminSession(session, now, role, profileId);
    if (!login && !authed) {
      const url = request.nextUrl.clone();
      url.pathname = path + "/login";
      return NextResponse.redirect(url);
    }
    if (login && authed && !isBarber) {
      const url = request.nextUrl.clone();
      url.pathname = path;
      return NextResponse.redirect(url);
    }
    const response = NextResponse.next();
    const remaining = Number(session?.split(".")[0]) - Math.floor(now / 1000);
    if (
      authed &&
      !login &&
      request.method === "GET" &&
      remaining < 7 * 24 * 60 * 60
    ) {
      const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
        maxAge: SESSION_AGE_SECONDS,
      };
      response.cookies.set(
        cookie,
        await createAdminSession(now, role, profileId),
        options,
      );
      if (profileId)
        response.cookies.set(BARBER_PROFILE_COOKIE, profileId, options);
    }
    return response;
  }

  return updateSession(request);
}

export const config = {
  matcher: ["/admin/:path*", "/barberos/:path*", "/auth/login"],
};
