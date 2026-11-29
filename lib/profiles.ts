import type { SupabaseClient } from "@supabase/supabase-js";

// First sign-in inserts the profile row. GitHub and email users share one
// username namespace, so the preferred name can already be taken — and a
// unique violation here used to fail every subsequent sign-in with a raw
// error, permanently locking the account out. Fall back to suffixed names
// instead; the last candidate carries a slice of the user id, which no
// other registrant can know or pre-claim.
export async function seedProfile(
  supabase: SupabaseClient,
  profile: {
    id: string;
    username: string;
    avatarUrl: string | null;
    bio: string | null;
  }
): Promise<string | null> {
  const candidates = [
    profile.username,
    `${profile.username}-2`,
    `${profile.username}-${profile.id.slice(0, 4)}`,
  ];
  for (const username of candidates) {
    const { error } = await supabase
      .from("profiles")
      .upsert(
        {
          id: profile.id,
          username,
          avatar_url: profile.avatarUrl,
          bio: profile.bio,
        },
        { onConflict: "id", ignoreDuplicates: true }
      );
    if (!error) {
      return null;
    }
    // 23505 = unique_violation: the username is taken, try the next one.
    // Anything else is a real failure — surface it, never mask it.
    if (error.code !== "23505" && !/duplicate key/i.test(error.message)) {
      return error.message;
    }
  }
  return "Username already taken";
}
