// The blog's content store. Posts are code: publishing is a commit,
// which fits the repo's thesis — the history is the build log. No
// database, no admin surface; migrate to a table only if a second
// author or a non-technical editor ever needs one.

export type BlogPost = {
  slug: string;
  title: string;
  // ISO date (UTC) — the publish date shown and sorted on.
  date: string;
  summary: string;
  // Markdown subset rendered by components/Markdown.tsx.
  body: string;
};

const posts: BlogPost[] = [
  {
    slug: "seedswell-is-live",
    title: "Seedswell is live",
    date: "2026-12-01",
    summary:
      "We called Nov 11 and shipped Dec 1 — on the clock, in public. What the board does, and the bet behind it.",
    body: `Seedswell is a public countdown board for people building software. Plant a seed, call a date, ship in public — your deadline climbs a board anyone can watch tick down.

The bet behind it: **AI made starting easy and finishing hard.** Anyone can spin up an app in an afternoon; almost nobody ships the thing a month later. The missing ingredient isn't talent or tooling — it's a deadline other people can see.

## What shipped

- Plant a seed with a name, a tagline, and a target date — 24 hours, a week, or the classic 30 days
- Connect your repo with a GitHub webhook — every push lands on the public build log, signature-verified
- A ticking counter on the board: \`day 7/30 · 23 to go\`
- Watch seeds to keep a personal watchlist, and mark the moment you ship

## The rules we set for ourselves

This site was its own first seed: called Nov 11, shipped Dec 1, with the scope locked to one sentence — *a stranger can register with GitHub, create a project with a target date, connect their repo, and see commits and a ticking counter on a public board.* Everything else went to the parking lot, not the code.

The commit history is the build log. Half the features we didn't build are the point: no comments, no categories, no badges — just the clock.

> Starting is easy now. Finishing is the whole game.

Go plant something.`,
  },
];

// Newest first — the index reads top-down.
export function getPosts(): BlogPost[] {
  return [...posts].sort((a, b) => b.date.localeCompare(a.date));
}

export function getPost(slug: string): BlogPost | undefined {
  return posts.find((post) => post.slug === slug);
}

// Fixed UTC formatting so server and client renders always agree.
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}
