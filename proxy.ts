import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// The PKCE verifier cookie auth-js stores when a reset email is
// requested: sb-<project ref>-code-verifier (legacy) or
// sb-<project ref>-flow-<id>-code-verifier (flow-scoped).
function hasPkceVerifier(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(
      (cookie) =>
        cookie.name.startsWith("sb-") && cookie.name.endsWith("-code-verifier")
    );
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Legacy PKCE reset links (emails sent before the implicit-flow switch)
  // arrive with a ?code= that only the browser holding the verifier can
  // exchange. Reset links now carry their tokens in the URL hash instead,
  // handled client-side on /auth/reset — this branch only catches old
  // emails, and says why they can't open instead of surfacing the
  // library's raw error.
  const code = request.nextUrl.searchParams.get("code");
  if (code && !hasPkceVerifier(request)) {
    const target = new URL("/auth/login", request.url);
    target.search = "?error=confirm-device";
    return NextResponse.redirect(target);
  }

  // Nothing to refresh when the visitor carries no session cookies.
  const hasSession = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));
  if (!hasSession) {
    return response;
  }

  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("SUPABASE_URL or SUPABASE_ANON_KEY is not set");
  }

  const supabase = createServerClient(url, anonKey, {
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
  });

  // Refreshes the session cookie on every request that carries one.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // PKCE reset links redirect to the site with a one-time ?code=. Exchange
  // it here so the link lands the user in a recovery session on any page.
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    const target = new URL(request.nextUrl.pathname, request.url);
    if (error || !data.session) {
      // The verifier was present but the exchange still failed: an
      // already-used or expired code. The real reason travels in the
      // message param — it is rare and worth seeing verbatim.
      target.pathname = "/auth/login";
      target.search =
        "?error=confirm-exchange&message=" +
        encodeURIComponent(error?.message ?? "no session returned");
    } else {
      target.search = "";
    }
    const redirect = NextResponse.redirect(target);
    // The exchange wrote its session cookies onto the pass-through response;
    // they must travel with the redirect or the login is silently lost.
    for (const { name, value, ...options } of response.cookies.getAll()) {
      redirect.cookies.set(name, value, options);
    }
    return redirect;
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|auth/callback|auth/login|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
