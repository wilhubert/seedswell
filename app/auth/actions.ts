"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import {
  createSupabaseServerClient,
  emailSigninOpen,
  requireUser,
} from "@/lib/supabase-server";
import { seedProfile } from "@/lib/profiles";

const USERNAME_RE = /^[a-z0-9-]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same-origin relative paths only; anything else falls back to home.
// Backslashes are rejected too: browsers parse "/\evil.com" as the
// off-site authority evil.com, so a "\.." path is an open redirect.
function safeNext(raw: string): string {
  return raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")
    ? raw
    : "/";
}

async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  if (!host) {
    throw new Error("Could not resolve the request host for OAuth redirect");
  }
  return `${proto}://${host}`;
}

export async function continueWithGitHub(formData: FormData) {
  const next = safeNext(String(formData.get("next") ?? "/"));
  const supabase = await createSupabaseServerClient();

  const origin = await requestOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: {
      redirectTo: `${origin}/auth/callback`,
    },
  });

  if (error || !data.url) {
    redirect("/auth/login?error=github-start");
  }

  // GitHub's own callback lands on /auth/callback and then home; the
  // next-path only rides along for email sessions below.
  redirect(data.url);
}

export async function loginWithEmail(formData: FormData) {
  // Email sign-in is behind the toggle; the login page stops showing
  // the form, this is the enforcement point for direct POSTs.
  if (!emailSigninOpen()) {
    redirect("/auth/login?closed");
  }

  const next = safeNext(String(formData.get("next") ?? "/"));
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!EMAIL_RE.test(email) || password === "") {
    redirect(`/auth/login?error=invalid&next=${encodeURIComponent(next)}`);
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session || !data.user) {
    redirect(
      `/auth/login?error=login-failed&message=${encodeURIComponent(
        error?.message ?? "unknown"
      )}&next=${encodeURIComponent(next)}`
    );
  }

  // With "Confirm email" on, registration ends before the profile row can
  // be inserted — no session exists yet. First login completes it, the
  // same way the GitHub callback upserts on every sign-in.
  const username = (data.user.user_metadata?.user_name as string | undefined) ?? null;
  if (username) {
    // A race can claim the username between register and first login;
    // the fallback keeps the account usable instead of looping on
    // ?error=profile-seed forever.
    const seedError = await seedProfile(supabase, {
      id: data.user.id,
      username,
      avatarUrl: null,
      bio: null,
    });
    if (seedError) {
      redirect(
        `/auth/login?error=profile-seed&message=${encodeURIComponent(
          seedError
        )}`
      );
    }
  }

  revalidatePath("/", "layout");
  redirect(next);
}

export async function resendConfirmationEmail(formData: FormData) {
  if (!emailSigninOpen()) {
    redirect("/auth/login?closed");
  }

  const email = String(formData.get("email") ?? "").trim();
  if (!EMAIL_RE.test(email)) {
    redirect("/auth/login?error=invalid");
  }

  const supabase = await createSupabaseServerClient();
  // Supabase answers identically whether the address has a pending signup or
  // not, so the copy below stays conditional on purpose — no enumeration.
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    // Same route as signUp: the resent confirmation link must land the
    // code on the callback route that exchanges it for a session.
    options: { emailRedirectTo: `${await requestOrigin()}/auth/callback` },
  });
  if (error) {
    redirect(
      `/auth/login?error=resend-failed&message=${encodeURIComponent(
        error.message
      )}`
    );
  }

  redirect("/auth/login?resend-sent");
}

export async function registerWithEmail(formData: FormData) {
  // Email registration is behind the toggle; same wall the register page
  // shows, enforced against direct POSTs.
  if (!emailSigninOpen()) {
    redirect("/auth/register?closed");
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const username = String(formData.get("username") ?? "").trim();

  if (!EMAIL_RE.test(email) || password.length < 6 || !USERNAME_RE.test(username)) {
    redirect("/auth/register?error=invalid");
  }

  const supabase = await createSupabaseServerClient();

  // Check the username before creating the account: a profile row without
  // a unique username cannot render anywhere on the site.
  const { data: taken } = await supabase
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (taken) {
    redirect("/auth/register?error=username-taken");
  }

  // user_name is what the app reads (header, profile seeding), matching the
  // GitHub metadata layout; full_name and name are the keys the Supabase
  // dashboard and third-party tools display, which is why all three carry
  // the same value.
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { user_name: username, full_name: username, name: username },
      // Without this, Supabase sends the confirmation link to the Site URL
      // and the code lands on "/" — where nothing exchanges it for a
      // session. It must land on the same route GitHub OAuth uses.
      // The URL also has to be in Supabase's Redirect URLs allowlist.
      emailRedirectTo: `${await requestOrigin()}/auth/callback`,
    },
  });

  if (error) {
    redirect(
      `/auth/register?error=signup&message=${encodeURIComponent(error.message)}`
    );
  }
  // An already-registered address gets a phantom user: HTTP 200, no error,
  // an empty identities array — and no new account, no email sent. Sent on
  // to the confirmation page that would claim an inbox trip that never
  // happens; this is the honest, actionable answer instead. (One honest
  // exception: re-registering an address whose account was just deleted
  // returns the same shape while the signup does go through — the
  // confirmation email still lands, and its link resolves everything.)
  if (data.user && data.user.identities?.length === 0) {
    redirect("/auth/register?error=email-exists");
  }
  if (!data.session || !data.user) {
    // Email confirmation is on in Supabase: no session until the inbox
    // link is clicked. The dashboard setting decides this.
    redirect("/auth/login?confirm-email");
  }

  const { error: seedError } = await supabase.from("profiles").insert({
    id: data.user.id,
    username,
    avatar_url: null,
    bio: null,
  });

  if (seedError) {
    // Only reachable in a race on the unique username; the account exists
    // but has no profile. Undo the session and let them try another name.
    await supabase.auth.signOut();
    redirect(`/auth/register?error=username-taken`);
  }

  revalidatePath("/", "layout");
  redirect("/");
}

export async function requestPasswordReset(formData: FormData) {
  // Reset only ever matters for email accounts; same toggle wall as the
  // other email flows, enforced against direct POSTs.
  if (!emailSigninOpen()) {
    redirect("/auth/login?closed");
  }

  const email = String(formData.get("email") ?? "").trim();
  if (!EMAIL_RE.test(email)) {
    redirect("/auth/login?error=invalid");
  }

  // The reset link must be browser-independent: request it in one
  // browser, open it in another. PKCE cannot do that — its code can only
  // be exchanged by the browser holding the verifier — and @supabase/ssr
  // pins flowType to "pkce", so this request goes out on a plain
  // implicit-flow client (nothing to persist server-side). The email
  // link then carries the recovery tokens in its URL hash, which
  // /auth/reset ingests client-side in whatever browser opens it.
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("SUPABASE_URL or SUPABASE_ANON_KEY is not set");
  }
  const supabase = createClient(url, anonKey, {
    auth: { flowType: "implicit", persistSession: false },
  });
  // Supabase answers identically whether the address has an account or not,
  // so the notice after this stays conditional on purpose — no enumeration.
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    // The URL has to be in Supabase's Redirect URLs allowlist, like
    // /auth/callback already is.
    redirectTo: `${await requestOrigin()}/auth/reset`,
  });
  if (error) {
    redirect(
      `/auth/login?error=reset-failed&message=${encodeURIComponent(
        error.message
      )}`
    );
  }

  redirect("/auth/login?reset-sent");
}

export async function updatePassword(formData: FormData) {
  if (!emailSigninOpen()) {
    redirect("/auth/login?closed");
  }

  const password = String(formData.get("password") ?? "");
  if (password.length < 6) {
    redirect("/auth/reset?error=invalid");
  }

  // Only reachable through the recovery link's session (proxy.ts exchanged
  // the code); a stale or already-used link has no session and bounces to
  // the login page.
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    redirect(
      `/auth/reset?error=reset-failed&message=${encodeURIComponent(
        error.message
      )}`
    );
  }

  // End the recovery session with the password updated: the next login must
  // use the new password, and that is exactly what the login page says.
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/auth/login?reset-done");
}
