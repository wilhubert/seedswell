import { seedCardImageResponse } from "@/lib/og-card";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A seed building in public on Seedswell.";

export default async function SeedOgImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return seedCardImageResponse(id);
}
