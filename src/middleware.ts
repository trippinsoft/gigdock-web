import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Authenticated back-office surfaces — require a signed-in user, and bounce
  // guests to login with a return path so they land back where they were.
  const APP_PREFIXES = ["/gigs", "/today", "/calendar", "/payments", "/insights", "/documents", "/profile", "/workspace"];
  const inAppSurface = APP_PREFIXES.some((p) => request.nextUrl.pathname.startsWith(p));
  if (inAppSurface) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
      return NextResponse.redirect(url);
    }

    // No middleware-level Work Roles / Work Markets gate. The pre-account
    // wizard at /signup collects both up front and /signup/complete
    // persists them; existing users see the Today banner if either is
    // still NULL. Reaching the product with either NULL is acceptable.
  }

  if (request.nextUrl.pathname.startsWith("/admin")) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      return NextResponse.redirect(url);
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("is_curator")
      .eq("user_id", user.id)
      .single();

    if (!profile?.is_curator) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("error", "not_curator");
      return NextResponse.redirect(url);
    }
  }

  if (request.nextUrl.pathname === "/login" && user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_curator")
      .eq("user_id", user.id)
      .single();

    if (profile?.is_curator) {
      const url = request.nextUrl.clone();
      url.pathname = "/admin";
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/login",
    "/gigs/:path*",
    "/today/:path*",
    "/calendar/:path*",
    "/payments/:path*",
    "/insights/:path*",
    "/documents/:path*",
    "/profile/:path*",
    "/workspace/:path*",
    "/share/:path*",
  ],
};
