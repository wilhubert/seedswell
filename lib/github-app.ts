// Server-only config for the Seedswell GitHub App. The app's webhook
// deliveries all carry the same HMAC secret (no per-project secrets),
// and the install button needs only the app's public slug. Neither
// value is sensitive enough to hide from the repo, but the secret must
// never take a NEXT_PUBLIC_ prefix — it verifies inbound deliveries.

// Missing secret means the endpoint must refuse deliveries loudly, not
// accept them unverified — the caller decides between 500 (endpoint)
// and a hidden install button (edit page).
export function githubAppWebhookSecret(): string | null {
  const secret = process.env.GITHUB_APP_WEBHOOK_SECRET;
  return secret && secret.length > 0 ? secret : null;
}

// The app's slug as registered on GitHub; null when the app flow is
// not configured, which keeps the edit page on the manual webhook path.
export function githubAppSlug(): string | null {
  const slug = process.env.GITHUB_APP_SLUG;
  return slug && slug.length > 0 ? slug : null;
}

// Where "Connect your repo" sends the owner: GitHub's own install
// screen, pre-sorted to their repos. Nothing to copy, nothing to paste.
export function githubAppInstallUrl(): string | null {
  const slug = githubAppSlug();
  return slug ? `https://github.com/apps/${slug}/installations/new` : null;
}

// Repo names allow letters, digits, hyphens, underscores and dots;
// owners (users and orgs) only alphanumerics and hyphens, capped at
// 39 — the dot ban is also what rejects pasted foreign hosts like
// gitlab.com/owner/repo.
const OWNER_PART_RE = /^[a-z0-9-]+$/;
const REPO_PART_RE = /^[a-z0-9_.-]+$/;

// Normalizes whatever the owner typed into lowercase "owner/repo":
// bare "owner/repo", a pasted github.com URL (with or without protocol
// or a trailing .git), even a deep link like /owner/repo/tree/main.
// Returns "" for an empty field (repo is optional), "owner/repo" when
// valid, and null when the input is junk the owner must fix.
export function normalizeRepoInput(raw: string): string | null {
  let value = raw.trim().toLowerCase();
  if (value === "") {
    return "";
  }
  value = value
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/^github\.com\//, "")
    .replace(/\.git$/, "");
  // A deep link carries more path segments than the repo; the repo is
  // always exactly the first two.
  const parts = value.split("/").filter((part) => part.length > 0);
  if (parts.length < 2) {
    return null;
  }
  const [owner, repo] = parts;
  if (
    !OWNER_PART_RE.test(owner) ||
    !REPO_PART_RE.test(repo) ||
    owner.length > 39 ||
    repo.length > 100
  ) {
    return null;
  }
  return `${owner}/${repo}`;
}
