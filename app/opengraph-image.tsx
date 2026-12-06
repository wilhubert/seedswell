import { PINNED_SEED_ID } from "@/lib/board";
import { seedCardImageResponse } from "@/lib/og-card";

// 1200x630 is the size every major crawler (X, LinkedIn, Slack,
// Discord) renders for summary_large_image cards.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt =
  "Seedswell — pick 24 hours, 1 week or 30 days. Your launch climbs the public clock.";

// The site-wide card: homepage and every page without its own
// opengraph-image file. It renders the pinned seedswell seed's card —
// the same design and live data as /seeds/<id>/opengraph-image — and
// falls back to the plain site card if the pinned seed ever leaves
// the board (the pin's removal is a deliberate act; this follows it).
export default async function OgImage() {
  return seedCardImageResponse(PINNED_SEED_ID);
}
