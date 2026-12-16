import { NextResponse, type NextRequest } from "next/server";

const adminCookieName = "uch_admin_session";
const contractorCookieName = "uch_contractor_session";

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isAdminLogin = pathname === "/admin/login";
  const isAdminPath = pathname.startsWith("/admin");
  if (isAdminPath && !isAdminLogin && !request.cookies.has(adminCookieName)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    return NextResponse.redirect(loginUrl);
  }

  if ((pathname.startsWith("/contractor/dashboard") || pathname.startsWith("/contractor/bids")) && !request.cookies.has(contractorCookieName)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/contractor/login";
    loginUrl.search = "";
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/contractor/dashboard/:path*"],
};
