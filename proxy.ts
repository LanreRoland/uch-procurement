import { NextResponse, type NextRequest } from "next/server";

const adminCookieName = "uch_admin_session";
const contractorCookieName = "uch_contractor_session";
const portalMode = process.env.PORTAL_MODE === "admin" ? "admin" : "contractor";
const adminPortalUrl = process.env.ADMIN_PORTAL_URL || "https://admin-uchprocurement.vercel.app";

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isAdminLogin = pathname === "/admin/login";
  const isAdminPath = pathname.startsWith("/admin") || pathname === "/diagnostics";

  if (portalMode === "admin" && !isAdminPath) {
    const adminUrl = request.nextUrl.clone();
    adminUrl.pathname = "/admin";
    adminUrl.search = "";
    return NextResponse.redirect(adminUrl);
  }

  if (portalMode === "contractor" && isAdminPath) {
    const adminUrl = new URL(pathname, adminPortalUrl);
    adminUrl.search = request.nextUrl.search;
    return NextResponse.redirect(adminUrl);
  }

  if (isAdminPath && !isAdminLogin && !request.cookies.has(adminCookieName)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    return NextResponse.redirect(loginUrl);
  }

  if ((pathname.startsWith("/contractor/dashboard") || pathname.startsWith("/contractor/bids")) && !request.cookies.has(contractorCookieName)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/contractor/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("returnTo", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|logo.jpg|uch-procurement-logo.svg|uch-logo-transparent.png|uch-building.jpg|uch-aerial-watermark.webp|uch-aerial-watermark-motion.mp4).*)",
  ],
};
