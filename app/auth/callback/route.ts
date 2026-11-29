import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { seedProfile } from "@/lib/profiles";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return new Response("Missing auth code in callback", { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return new Response(`Login failed: ${error.message}`, { status: 401 });
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    return new Response(
      `Logged in but session could not be verified: ${userError?.message}`,
      { status: 401 }
    );
  }

  const githubUsername = user.user_metadata?.user_name as string | undefined;
  if (!githubUsername) {
    return new Response("GitHub did not provide a username", { status: 401 });
  }

  // Seed the profile on first sign-in; later logins leave the row
  // untouched. A taken username falls back to a suffixed name instead
  // of failing every future sign-in.
  const seedError = await seedProfile(supabase, {
    id: user.id,
    username: githubUsername,
    avatarUrl: (user.user_metadata?.avatar_url as string | undefined) ?? null,
    bio: null,
  });

  if (seedError) {
    return new Response(`Profile seeding failed: ${seedError}`, {
      status: 500,
    });
  }

  // GitHub pictures change on the GitHub side; every sign-in carries the
  // current URL, so sync it here instead of freezing it at signup. Never
  // null out an existing avatar if the metadata is missing.
  const githubAvatar = user.user_metadata?.avatar_url as string | undefined;
  if (githubAvatar) {
    const { error: avatarError } = await supabase
      .from("profiles")
      .update({ avatar_url: githubAvatar })
      .eq("id", user.id);

    if (avatarError) {
      return new Response(`Avatar sync failed: ${avatarError.message}`, {
        status: 500,
      });
    }
  }

  return NextResponse.redirect(origin);
}
