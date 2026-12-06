import { ImageResponse } from "next/og";
import { getSeedWithLog } from "@/lib/seeds";
import { brandFonts } from "@/lib/og-fonts";
import OgSiteCard from "@/components/OgSiteCard";
import OgSeedCard from "@/components/OgSeedCard";

// The OG routes' shared fetch-and-render: resolve a seed id to its
// card, unfurling the plain site card when the id doesn't resolve —
// deleted seed, bad paste, malformed uuid (Supabase rejects the query
// outright) — instead of inventing seed data. Both app/opengraph-image
// (the pinned seedswell seed) and app/seeds/[id]/opengraph-image go
// through here, so the fallback can never drift between them.
export async function seedCardImageResponse(
  seedId: string,
): Promise<ImageResponse> {
  const result = await getSeedWithLog(seedId).catch(() => null);
  const seed = result?.seed;

  const fonts = await brandFonts();
  if (!seed) {
    return new ImageResponse(<OgSiteCard />, {
      width: 1200,
      height: 630,
      fonts,
    });
  }

  return new ImageResponse(<OgSeedCard seed={seed} />, {
    width: 1200,
    height: 630,
    fonts,
  });
}
