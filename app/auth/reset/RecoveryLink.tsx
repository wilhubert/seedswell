"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";

// The reset link arrives with its recovery tokens in the URL hash — the
// fragment never reaches the server, so no exchange can happen there.
// This component opens the link in whatever browser arrived (the whole
// point of the reset flow: request on one device, open on another),
// stores the session in cookies, and reloads so the server can render
// the password form.
export default function RecoveryLink({
  supabaseUrl,
  supabaseAnonKey,
}: {
  supabaseUrl: string;
  supabaseAnonKey: string;
}) {
  const [stale, setStale] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");
    // Only recovery links may open a session here — a crafted link
    // carrying someone else's tokens must not quietly log the visitor
    // into that account.
    if (!accessToken || !refreshToken || params.get("type") !== "recovery") {
      window.history.replaceState(null, "", "/auth/reset");
      setStale(true);
      return;
    }
    const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
    void supabase.auth
      .setSession({ access_token: accessToken, refresh_token: refreshToken })
      .then(({ error }) => {
        if (error) {
          // Strip the spent tokens from the address bar and history
          // before showing the stale-link message.
          window.history.replaceState(null, "", "/auth/reset");
          setStale(true);
          return;
        }
        // Full navigation, not the router: the server must re-render with
        // the cookies setSession just wrote. replace() also clears the
        // tokens out of the URL bar and the history entry behind them.
        window.location.replace("/auth/reset");
      });
  }, [supabaseUrl, supabaseAnonKey]);

  if (!stale) {
    return <p className="auth__notice">Opening the reset link…</p>;
  }

  return (
    <>
      <p className="auth__error">
        This reset link has already been used or has expired.
      </p>
      <p className="auth__notice">
        Head back to login and use Forgot? to send a new one — the new link
        opens in any browser.
      </p>
      <p className="auth__signup">
        <Link href="/auth/login">Back to login</Link>
      </p>
    </>
  );
}
