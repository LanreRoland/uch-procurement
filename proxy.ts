import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const adminCookieName = "uch_admin_session";

export async function proxy(request: NextRequest) {
  const isLoginPage = request.nextUrl.pathname === "/admin/login";
  const isAdminPath = request.nextUrl.pathname.startsWith("/admin");
  const hasSession = Boolean(request.cookies.get(adminCookieName)?.value);

  if (isAdminPath && !isLoginPage && !hasSession) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/admin/login";
    return NextResponse.redirect(loginUrl);
  }

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const protectedContractorPath = request.nextUrl.pathname.startsWith("/contractor/dashboard");

  if (protectedContractorPath && (!url || !key)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/contractor/login";
    loginUrl.searchParams.set("error", "configuration");
    return NextResponse.redirect(loginUrl);
  }

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet: Array<{
          name: string;
          value: string;
          options?: Parameters<typeof response.cookies.set>[2];
        }>) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    const { data: { user } } = protectedContractorPath
      ? await supabase.auth.getUser()
      : { data: { user: null } };
    if (protectedContractorPath && !user) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/contractor/login";
      loginUrl.search = "";
      return NextResponse.redirect(loginUrl);
    }
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/contractor/dashboard/:path*"],
};
