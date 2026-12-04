-- GitHub App connect (human-approved automation of the webhook join).
-- A seed names the repo it wants wired (owner/name, stored lowercase);
-- the Seedswell GitHub App's installation events set and clear
-- connected_at from GitHub's side. Legacy per-repo webhooks keep
-- working untouched: their rows simply keep github_repo and
-- installation_id null.

alter table public.projects
  add column github_repo text,
  add column installation_id bigint;

-- The repo name is public board data like the logo URL; the
-- installation id is internal wiring and stays out of the API grant.
grant select (github_repo) on public.projects to anon, authenticated;

-- Push and installation lookups match projects by the stored repo name.
create index projects_by_github_repo on public.projects (github_repo);

notify pgrst, 'reload schema';
