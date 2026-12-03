// Font data for the opengraph-image file conventions (next/og). Satori
// has no stylesheet to read — it needs raw font bytes, and it only
// parses TTF/OTF (woff2 fails with "Unsupported OpenType signature
// wOF2") — so the brand fonts are fetched from Google Fonts as
// truetype and cached per server instance. Google serves TTF only to
// legacy user agents, and that response has a single src per font.

// Satori's Weight: a literal union, not a plain number.
type Weight = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;

const LEGACY_UA = "curl/8.0";

const ttfCache = new Map<string, ArrayBuffer>();

async function googleFontTtf(
  familyQuery: string,
  weight: Weight
): Promise<ArrayBuffer> {
  const cacheKey = `${familyQuery}@${weight}`;
  const cached = ttfCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const cssUrl = `https://fonts.googleapis.com/css2?family=${familyQuery}:wght@${weight}&display=swap`;
  const css = await (
    await fetch(cssUrl, { headers: { "User-Agent": LEGACY_UA } })
  ).text();
  const ttf = css.match(
    /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.ttf)\)/
  )?.[1];
  if (!ttf) {
    throw new Error(`No ttf found for ${familyQuery} ${weight}`);
  }

  const data = await (await fetch(ttf)).arrayBuffer();
  ttfCache.set(cacheKey, data);
  return data;
}

export type BrandFont = {
  name: string;
  data: ArrayBuffer;
  weight: Weight;
  style: "normal";
};

// The faces the site loads in layout.tsx: Red Hat Mono 400/700 for
// the units, numbers and wordmark, Rethink Sans 400/700/800 for the
// headline, names and prose. Satori has no synthetic fallback — a
// style that asks for an unregistered weight paints nothing — so
// every weight used in the cards is loaded here.
export async function brandFonts(): Promise<BrandFont[]> {
  const [
    monoText,
    monoBold,
    sansText,
    sansBold,
    sansBlack,
  ] = await Promise.all([
    googleFontTtf("Red+Hat+Mono", 400),
    googleFontTtf("Red+Hat+Mono", 700),
    googleFontTtf("Rethink+Sans", 400),
    googleFontTtf("Rethink+Sans", 700),
    googleFontTtf("Rethink+Sans", 800),
  ]);
  return [
    { name: "Red Hat Mono", data: monoText, weight: 400, style: "normal" },
    { name: "Red Hat Mono", data: monoBold, weight: 700, style: "normal" },
    { name: "Rethink Sans", data: sansText, weight: 400, style: "normal" },
    { name: "Rethink Sans", data: sansBold, weight: 700, style: "normal" },
    { name: "Rethink Sans", data: sansBlack, weight: 800, style: "normal" },
  ];
}
