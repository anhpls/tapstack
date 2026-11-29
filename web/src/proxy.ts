import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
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
          // hand the fresh session to the page we're about to render...
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          // ...and to the browser so it sticks around
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // this is what refreshes the session. keep it right after createServerClient
  const { data } = await supabase.auth.getClaims();
  const signedIn = !!data?.claims;

  const onLogin = request.nextUrl.pathname.startsWith("/login");
  const onDemo = request.nextUrl.pathname === "/demo";
  if (onDemo) return response; // the demo signs you in as a guest itself

  // signed out people get sent to login, and come back to where they were headed
  if (!signedIn && !onLogin) {
    const next = request.nextUrl.pathname.startsWith("/join/") ? request.nextUrl.pathname : null;
    return redirectTo("/login", request, response, next);
  }
  if (signedIn && onLogin) {
    const next = request.nextUrl.searchParams.get("next") ?? "";
    return redirectTo(next.startsWith("/join/") ? next : "/", request, response);
  }

  return response;
}

// redirect but keep any refreshed session cookies
function redirectTo(path: string, request: NextRequest, from: NextResponse, next: string | null = null) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = next ? `?next=${encodeURIComponent(next)}` : "";
  const redirect = NextResponse.redirect(url);
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

// skip next's own files and images, run on everything else
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
