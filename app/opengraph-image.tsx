import { ImageResponse } from "next/og";
import { brandFonts } from "@/lib/og-fonts";
import OgSiteCard from "@/components/OgSiteCard";

// 1200x630 is the size every major crawler (X, LinkedIn, Slack,
// Discord) renders for summary_large_image cards.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt =
  "Seedswell — pick 24 hours, 1 week or 30 days. Your launch climbs the public clock.";

// The site-wide card: homepage and every page without its own
// opengraph-image file. Colors mirror the CSS variables in
// globals.css so the card reads as the same product.
export default async function OgImage() {
  const fonts = await brandFonts();
  return new ImageResponse(<OgSiteCard />, { ...size, fonts });
}
