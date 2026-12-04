import { notFound } from "next/navigation";
import Link from "next/link";
import CopyButton from "@/components/CopyButton";
import { getSeedWithLog } from "@/lib/seeds";
import { getOwnWebhookSecret } from "@/lib/secrets";
import { githubAppInstallUrl } from "@/lib/github-app";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import { editSeed } from "../actions";
import "../../new/new-seed.css";

export const dynamic = "force-dynamic";

// Production serves at seedswell.app; the vercel.app subdomain is gone.
const WEBHOOK_URL_BASE = "https://seedswell.app/api/webhooks";

export default async function EditSeedPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const search = await searchParams;
  const errorMessage =
    search.error === "invalid"
      ? "That did not take — a name (max 80 chars), a tagline of max 200 chars, an http(s) logo URL if you provide one, and a repo as owner/repo (or a github.com URL) if you fill one in."
      : search.error === "update-failed"
        ? `Saving failed in the database: ${
            Array.isArray(search.message) ? search.message[0] : search.message
          }`
        : null;

  const result = await getSeedWithLog(id);
  if (!result) {
    notFound();
  }
  const { seed } = result;

  // The edit page is invisible to everyone but the owner: no session or no
  // ownership is a 404, the same as any page that doesn't exist.
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || seed.userId !== user.id) {
    notFound();
  }

  // Edit is the only place setup shows: a connected seed just says so,
  // an unconnected one gets its personal webhook fields.
  const webhookSecret = seed.connectedAt
    ? null
    : await getOwnWebhookSecret(seed.id);
  // The app flow replaces the copy/paste ritual when the Seedswell
  // GitHub App is configured; without it the manual path stands alone.
  const installUrl = seed.connectedAt ? null : githubAppInstallUrl();

  return (
    <main className="new-seed">
      <h1>Edit seed</h1>
      {errorMessage && <p className="new-seed__error">{errorMessage}</p>}
      <form action={editSeed} className="new-seed__form">
        <input type="hidden" name="project_id" value={seed.id} />
        <label>
          Name
          <input name="name" required maxLength={80} defaultValue={seed.name} />
        </label>
        <label>
          Tagline
          <input
            name="tagline"
            maxLength={200}
            defaultValue={seed.tagline ?? ""}
          />
        </label>
        <label>
          Logo URL (optional)
          <input
            name="logo_url"
            type="url"
            placeholder="https://…"
            defaultValue={seed.logoUrl ?? ""}
          />
        </label>
        <label>
          GitHub repo (optional)
          <input
            name="repo"
            placeholder="owner/repo"
            defaultValue={seed.githubRepo ?? ""}
          />
        </label>
        <p className="new-seed__fixed">
          The called date is fixed — editing covers name, tagline, logo,
          and repo.
          <br />
          <Link href={`/seeds/${seed.id}`}>Back to the seed</Link>
        </p>
        <button className="btn" type="submit">
          Save
        </button>
      </form>
      <section className="new-seed__setup">
        <h2>Connect your repo</h2>
        <p className="new-seed__setup-note">
          Connect a GitHub repo and every push lands in this seed's public
          build log — commit title, author, timestamp. The seed works
          without it; the log just stays empty until it's hooked up.
        </p>
        {seed.connectedAt ? (
          <p className="new-seed__setup-note new-seed__setup-note--done">
            Repo connected. Push to fill the log.
          </p>
        ) : (
          installUrl &&
          (seed.githubRepo ? (
            <>
              <p className="new-seed__setup-note">
                Save the form, then install the Seedswell app on GitHub
                — one click, nothing to copy:
              </p>
              <p className="new-seed__setup-note">
                <a className="btn" href={installUrl}>
                  Install the Seedswell app
                </a>
              </p>
              <p className="new-seed__setup-note">
                On GitHub's screen choose{" "}
                <strong>Only select repositories</strong> and tick{" "}
                <code>{seed.githubRepo}</code>. This page flips to
                "Repo connected" the moment GitHub confirms.
              </p>
            </>
          ) : (
            <p className="new-seed__setup-note">
              Add your GitHub repo above (owner/repo) and save, then
              install the Seedswell app — one click on GitHub, nothing
              to copy.
            </p>
          ))
        )}
        {!seed.connectedAt && webhookSecret && (
          <>
            <p className="new-seed__setup-note">
              Prefer the manual way? In GitHub, open your repo →
              Settings → Webhooks → Add webhook, then copy these in:
            </p>
              <dl className="new-seed__setup-fields">
                <dt>Payload URL</dt>
                <dd>
                  <code>{`${WEBHOOK_URL_BASE}/${seed.id}`}</code>
                  <CopyButton text={`${WEBHOOK_URL_BASE}/${seed.id}`} />
                </dd>
                <dt>Content type</dt>
                <dd>
                  <code>application/json</code>
                </dd>
                <dt>Secret</dt>
                <dd>
                  <code>{webhookSecret}</code>
                  <CopyButton text={webhookSecret} />
                </dd>
                <dt>Events</dt>
                <dd>
                  <code>Just the push event</code>
                </dd>
              </dl>
              <p className="new-seed__setup-note">
                GitHub sends a one-time ping when you save — this page flips
                to "Repo connected" as soon as it arrives. Still showing
                this form after adding it? Push once, then check Recent
                deliveries in the webhook settings for the error GitHub saw.
              </p>
            </>
          )}
      </section>
    </main>
  );
}
