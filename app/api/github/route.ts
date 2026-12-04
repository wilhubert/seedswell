import { NextResponse } from "next/server";
import { getSupabaseServiceClient } from "@/lib/supabase-service";
import { verifyGitHubSignature } from "@/lib/webhook";
import { githubAppWebhookSecret } from "@/lib/github-app";

// Node runtime: crypto behavior and raw-body access are predictable here.
export const runtime = "nodejs";

// The Seedswell GitHub App's single webhook: every installed repo's
// push, install and uninstall events land here, all verified against
// one app-level secret. Unlike the legacy /api/webhooks/[id] route
// (project id in the URL, per-project secret), the project is
// identified only after the signature check — the payload's
// repository.full_name plus, on install, the requirement that the
// installer's GitHub login matches the seed owner's username.

type GitHubCommit = {
  id: string;
  message: string;
  timestamp?: string;
  author?: { name?: string; username?: string } | null;
  url?: string;
};

type RepoRef = { full_name?: string | null } | null | undefined;

type InstallationRef = { id?: number; account?: { login?: string } | null } | null;

type InstallationPayload = {
  action?: string;
  installation?: InstallationRef;
  repositories?: RepoRef[];
  repositories_added?: RepoRef[];
  repositories_removed?: RepoRef[];
};

type PushPayload = {
  repository?: { full_name?: string | null } | null;
  commits?: GitHubCommit[];
};

// A repo connects a seed only when both GitHub and the owner agree:
// the seed claims that exact repo, and the installer's GitHub login
// matches the seed owner's username — the app-side mirror of the
// legacy boundary that never took the sender's word over the secret.
async function connectRepo(
  service: ReturnType<typeof getSupabaseServiceClient>,
  repo: string,
  installerLogin: string,
  installationId: number
): Promise<{ matched: boolean; error: string | null }> {
  const { data: rows, error } = await service
    .from("projects")
    .select("id, connected_at, profiles!projects_user_id_fkey(username)")
    .eq("github_repo", repo)
    .order("planted_at", { ascending: true });
  if (error) {
    return { matched: false, error: `Project lookup failed: ${error.message}` };
  }
  // The first seed claiming this repo that belongs to the installer.
  const match = rows.find((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return (
      (profile as { username?: string } | null)?.username?.toLowerCase() ===
      installerLogin.toLowerCase()
    );
  });
  if (!match) {
    return { matched: false, error: null };
  }
  // Keep the first-connect timestamp; a reinstall must not reset it.
  const updates: Record<string, unknown> = { installation_id: installationId };
  if (!match.connected_at) {
    updates.connected_at = new Date().toISOString();
  }
  const { error: updateError } = await service
    .from("projects")
    .update(updates)
    .eq("id", match.id);
  if (updateError) {
    return {
      matched: false,
      error: `Connect failed: ${updateError.message}`,
    };
  }
  return { matched: true, error: null };
}

// Disconnect clears the connection for exactly the repos the
// installation lost — other repos on the same install, and legacy
// per-project webhooks (installation_id null), are never touched.
async function disconnectRepos(
  service: ReturnType<typeof getSupabaseServiceClient>,
  installationId: number,
  repos: string[]
): Promise<string | null> {
  const { error } = await service
    .from("projects")
    .update({ connected_at: null, installation_id: null })
    .eq("installation_id", installationId)
    .in("github_repo", repos);
  return error ? `Disconnect failed: ${error.message}` : null;
}

export async function POST(request: Request) {
  // The raw bytes exactly as GitHub signed them — read before any parsing.
  const rawBody = await request.text();

  // Event payloads should be tiny; anything huge is abuse, not a delivery.
  if (rawBody.length > 1_000_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  // No secret configured means the app flow is off; accepting deliveries
  // unverified is not an option.
  const secret = githubAppWebhookSecret();
  if (!secret) {
    return NextResponse.json(
      { error: "GitHub App webhook secret is not configured" },
      { status: 500 }
    );
  }

  const signature = request.headers.get("x-hub-signature-256");
  if (!verifyGitHubSignature(rawBody, signature, secret)) {
    return NextResponse.json(
      { error: "Signature verification failed" },
      { status: 401 }
    );
  }

  const event = request.headers.get("x-github-event");

  if (event === "ping") {
    return NextResponse.json({ ok: true, event: "ping" });
  }

  if (event === "installation") {
    let payload: InstallationPayload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Installation body is not valid JSON" },
        { status: 400 }
      );
    }

    const installationId = payload.installation?.id;
    if (typeof installationId !== "number") {
      return NextResponse.json(
        { error: "Installation payload has no installation id" },
        { status: 400 }
      );
    }

    const service = getSupabaseServiceClient();

    if (payload.action === "deleted") {
      const error = await disconnectRepos(service, installationId, []);
      if (error) {
        return NextResponse.json({ error }, { status: 500 });
      }
      return NextResponse.json({
        ok: true,
        event: "installation",
        action: "deleted",
      });
    }

    if (payload.action === "created") {
      // The installer's login gates the mapping; "All repositories"
      // installs send an empty list, so only selected repos connect.
      const installerLogin = payload.installation?.account?.login;
      const repos = (payload.repositories ?? [])
        .map((repo) => repo?.full_name?.toLowerCase() ?? "")
        .filter((repo) => repo.includes("/"));
      if (!installerLogin) {
        return NextResponse.json(
          { error: "Installation payload has no account login" },
          { status: 400 }
        );
      }
      let matched = 0;
      for (const repo of repos) {
        const result = await connectRepo(
          service,
          repo,
          installerLogin,
          installationId
        );
        if (result.error) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        if (result.matched) {
          matched += 1;
        }
      }
      return NextResponse.json({
        ok: true,
        event: "installation",
        action: "created",
        repos: repos.length,
        matched,
      });
    }

    // new_permissions_accepted, suspend, unsuspend: nothing to do.
    return NextResponse.json({
      ok: true,
      event: "installation",
      action: payload.action,
      ignored: true,
    });
  }

  if (event === "installation_repositories") {
    let payload: InstallationPayload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Installation repositories body is not valid JSON" },
        { status: 400 }
      );
    }

    const installationId = payload.installation?.id;
    const installerLogin = payload.installation?.account?.login;
    if (typeof installationId !== "number" || !installerLogin) {
      return NextResponse.json(
        { error: "Installation payload is missing id or account login" },
        { status: 400 }
      );
    }

    const service = getSupabaseServiceClient();

    if (payload.action === "removed") {
      const repos = (payload.repositories_removed ?? [])
        .map((repo) => repo?.full_name?.toLowerCase() ?? "")
        .filter((repo) => repo.includes("/"));
      const error = await disconnectRepos(service, installationId, repos);
      if (error) {
        return NextResponse.json({ error }, { status: 500 });
      }
      return NextResponse.json({
        ok: true,
        event: "installation_repositories",
        action: "removed",
      });
    }

    if (payload.action === "added") {
      const repos = (payload.repositories_added ?? [])
        .map((repo) => repo?.full_name?.toLowerCase() ?? "")
        .filter((repo) => repo.includes("/"));
      let matched = 0;
      for (const repo of repos) {
        const result = await connectRepo(
          service,
          repo,
          installerLogin,
          installationId
        );
        if (result.error) {
          return NextResponse.json({ error: result.error }, { status: 500 });
        }
        if (result.matched) {
          matched += 1;
        }
      }
      return NextResponse.json({
        ok: true,
        event: "installation_repositories",
        action: "added",
        repos: repos.length,
        matched,
      });
    }

    return NextResponse.json({
      ok: true,
      event: "installation_repositories",
      action: payload.action,
      ignored: true,
    });
  }

  if (event === "push") {
    let payload: PushPayload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json(
        { error: "Push body is not valid JSON" },
        { status: 400 }
      );
    }

    // Only repos that connected through the app get credited — a repo
    // nobody installed on, or one a seed claims without its owner
    // installing, stays dark. connected_at not null is the receipt of
    // the verified install.
    const repo = payload.repository?.full_name?.toLowerCase();
    if (!repo || !repo.includes("/")) {
      return NextResponse.json(
        { error: "Push payload has no repository" },
        { status: 400 }
      );
    }

    const service = getSupabaseServiceClient();
    const { data: project, error: projectError } = await service
      .from("projects")
      .select("id, push_count")
      .eq("github_repo", repo)
      .not("connected_at", "is", null)
      .order("planted_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (projectError) {
      return NextResponse.json(
        { error: `Project lookup failed: ${projectError.message}` },
        { status: 500 }
      );
    }
    if (!project) {
      // Delivery from a repo no seed claims through the app — a
      // quiet, honest no-op, not an error GitHub should retry.
      return NextResponse.json({ ok: true, event: "push", ignored: true });
    }

    const commits = payload.commits ?? [];
    if (commits.length > 0) {
      const rows = commits.map((commit) => ({
        project_id: project.id,
        sha: commit.id,
        message: commit.message,
        // The GitHub login over the local git user.name: the log shows
        // the site account identity, not whatever a machine's config
        // says. Same rule as the legacy webhook route.
        author: commit.author?.username ?? commit.author?.name ?? null,
        // Only store links we would be willing to render as hrefs.
        url: commit.url?.startsWith("https://") ? commit.url : null,
        committed_at: commit.timestamp ?? new Date().toISOString(),
        pushed_at: new Date().toISOString(),
      }));
      // Upsert by (project_id, sha): duplicate deliveries change nothing.
      const { error } = await service
        .from("commits")
        .upsert(rows, { onConflict: "project_id,sha" });
      if (error) {
        return NextResponse.json(
          { error: `Commit upsert failed: ${error.message}` },
          { status: 500 }
        );
      }
    }

    const { error } = await service
      .from("projects")
      .update({ push_count: project.push_count + 1 })
      .eq("id", project.id);
    if (error) {
      return NextResponse.json(
        { error: `Push count update failed: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      event: "push",
      commits: commits.length,
    });
  }

  return NextResponse.json({ ok: true, event, ignored: true });
}
