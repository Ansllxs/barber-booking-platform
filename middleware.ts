import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

import {
  ADMIN_COOKIE,
  BARBER_COOKIE,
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
    const authed = await verifyAdminSession(
      request.cookies.get(isBarber ? BARBER_COOKIE : ADMIN_COOKIE)?.value,
      Date.now(),
      isBarber ? "barber" : "admin",
    );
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
    return NextResponse.next();
  }

  return updateSession(request);
}

export const config = {
  matcher: ["/admin/:path*", "/barberos/:path*", "/auth/login"],
};
