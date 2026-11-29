import { redirect } from "next/navigation";
import { updatePassword } from "../actions";
import { authErrorMessage } from "../errors";
import { createSupabaseServerClient, emailSigninOpen } from "@/lib/supabase-server";
import RecoveryLink from "./RecoveryLink";
import "../auth.css";

export const dynamic = "force-dynamic";

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "The new password needs at least 6 characters.",
  "reset-failed": "Updating the password failed.",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const search = await searchParams;
  // Password reset is email-auth territory; same toggle wall as the other
  // email flows.
  if (!emailSigninOpen()) {
    redirect("/auth/login?closed");
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("SUPABASE_URL or SUPABASE_ANON_KEY is not set");
  }

  // The reset link carries its recovery tokens in the URL hash, which the
  // server never sees — no session exists yet when the link first lands.
  // So a sessionless visit is not a bounce case: the client component
  // either opens a valid link (stores the session in cookies, reloads
  // into the form below) or reports that the link is stale.
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const errorMessage = authErrorMessage(search, ERROR_MESSAGES);

  return (
    <main className="auth">
      <h1>Set a new password</h1>
      {user ? (
        <>
          {errorMessage && <p className="auth__error">{errorMessage}</p>}
          <p className="auth__notice">
            Setting a new password for {user.email}. You will be logged out
            afterwards — the next log in uses the new password.
          </p>
          <form action={updatePassword} className="auth__form">
            <div className="auth__field">
              <label htmlFor="reset-password">New password</label>
              <input
                id="reset-password"
                name="password"
                type="password"
                minLength={6}
                required
              />
            </div>
            <button className="btn auth__submit" type="submit">
              Update password
            </button>
          </form>
        </>
      ) : (
        <RecoveryLink supabaseUrl={supabaseUrl} supabaseAnonKey={supabaseAnonKey} />
      )}
    </main>
  );
}
