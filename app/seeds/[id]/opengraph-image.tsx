import { ImageResponse } from "next/og";
import { getSeedWithLog } from "@/lib/seeds";
import { brandFonts } from "@/lib/og-fonts";
import OgSiteCard from "@/components/OgSiteCard";
import {
  DAY_MS,
  HOUR_MS,
  seedStatus,
  type Seed,
  type SeedStatus,
} from "@/lib/board";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A seed building in public on Seedswell.";

// The Figma card is authored at 496x163 on the 1200x630 OG frame;
// every measure below is the design's, times this scale.
const S = 2.25;

// The header's headline is the seed's phase. "Getting ready to
// launch" is the design's copy for a building seed.
const STATUS_HEADLINE: Record<SeedStatus, string> = {
  building: "Getting ready to launch",
  built: "Shipped",
  delayed: "Shipped late",
  dropped: "Missed the deadline",
};

// The card's counter never reads 00/00: while building it counts
// down to the called date; past the date it counts up over it; a
// shipped seed freezes at its planting-to-ship time — always green,
// late or not.
const pad = (n: number) => String(n).padStart(2, "0");

function cardCounter(seed: Seed) {
  if (seed.shippedAt) {
    const elapsedMs = Math.max(
      0,
      seed.shippedAt.getTime() - seed.plantedAt.getTime(),
    );
    return {
      days: pad(Math.floor(elapsedMs / DAY_MS)),
      hours: pad(Math.max(1, Math.ceil((elapsedMs % DAY_MS) / HOUR_MS))),
      tone: "#17bb56",
    };
  }
  const deadlineMs = seed.plantedAt.getTime() + seed.targetDays * DAY_MS;
  const nowMs = Date.now();
  if (nowMs < deadlineMs) {
    const remainingMs = deadlineMs - nowMs;
    return {
      days: pad(Math.floor(remainingMs / DAY_MS)),
      hours: pad(Math.max(1, Math.ceil((remainingMs % DAY_MS) / HOUR_MS))),
      tone: "#ff7a59",
    };
  }
  const overMs = nowMs - deadlineMs;
  return {
    days: pad(Math.floor(overMs / DAY_MS)),
    hours: pad(Math.max(1, Math.ceil((overMs % DAY_MS) / HOUR_MS))),
    tone: "#b1b1b1",
  };
}

// The description column is ~682px wide (card minus counter, logo and
// gaps) and Rethink Sans 400 at 33px fits ~40 characters per line.
// Satori has no native line clamp — the cut prefers a word boundary
// and ends with an ellipsis.
function oneLineClamp(text: string, maxChars = 40) {
  if (text.length <= maxChars) {
    return text;
  }
  const cut = text.slice(0, maxChars - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const trimmed = (
    lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut
  ).trimEnd();
  return `${trimmed}…`;
}

// The seed name renders on one line beside the counter; its size
// steps down so a long name never runs past the card edge.
function nameSize(name: string) {
  return Math.max(36, Math.min(105, Math.floor(620 / (0.55 * name.length))));
}

export default async function SeedOgImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Not every shared id resolves — deleted seed, bad paste, or a
  // malformed uuid (Supabase rejects the query outright) — so the
  // lookup is guarded and a failed fetch unfurls the plain site card
  // instead of inventing seed data.
  const result = await getSeedWithLog(id).catch(() => null);
  const seed = result?.seed;

  const fonts = await brandFonts();
  if (!seed) {
    return new ImageResponse(<OgSiteCard />, { ...size, fonts });
  }

  const status = seedStatus(seed);
  const { days, hours, tone } = cardCounter(seed);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#12161a",
      }}
    >
      {/* The card: Rectangle 98 at 2.25x — 496x163 in Figma. */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 1116,
          height: 367,
          backgroundColor: "#222222",
          borderRadius: 22.5,
        }}
      >
        {/* Rectangle 99: the header bar with the seed's headline. */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            height: 97,
            backgroundColor: "#2b2b2b",
            border: "2.25px solid #464646",
            borderRadius: "22.5px 22.5px 0 0",
            paddingLeft: 36,
          }}
        >
          <div
            style={{
              fontFamily: "Rethink Sans",
              fontWeight: 400,
              fontSize: 46,
              lineHeight: 1.2,
              color: "#ffffff",
            }}
          >
            {STATUS_HEADLINE[status]}
          </div>
        </div>

        {/* Body: counter stack, logo lines, name + description. */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            flex: 1,
            paddingLeft: 36,
            paddingRight: 36,
            gap: 46,
          }}
        >
          {/* Time-dark: the DD D / HH H stack, straight from the
                board's remaining-time-to-deadline math. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
              }}
            >
              <div
                style={{
                  fontFamily: "Red Hat Mono",
                  fontWeight: 700,
                  fontSize: 88,
                  lineHeight: "88px",
                  letterSpacing: "-0.03em",
                  color: tone,
                }}
              >
                {days}
              </div>
              <div
                style={{
                  fontFamily: "Red Hat Mono",
                  fontWeight: 400,
                  fontSize: 48,
                  lineHeight: "48px",
                  letterSpacing: "-0.03em",
                  color: "#b1b1b1",
                  marginLeft: 10,
                  marginBottom: 10,
                }}
              >
                D
              </div>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
              }}
            >
              <div
                style={{
                  fontFamily: "Red Hat Mono",
                  fontWeight: 700,
                  fontSize: 88,
                  lineHeight: "88px",
                  letterSpacing: "-0.03em",
                  color: tone,
                }}
              >
                {hours}
              </div>
              <div
                style={{
                  fontFamily: "Red Hat Mono",
                  fontWeight: 400,
                  fontSize: 48,
                  lineHeight: "48px",
                  letterSpacing: "-0.03em",
                  color: "#b1b1b1",
                  marginLeft: 10,
                  marginBottom: 10,
                }}
              >
                H
              </div>
            </div>
          </div>

          {/* The logo slot: the seed's own logo when it has one,
                rounded like the board row's tile; a logo-less seed
                gets the same fallback the board row uses — the
                seed's initial — never the brand mark, which would
                put seedswell's identity on someone else's seed. */}
          {seed.logoUrl ? (
            <img
              src={seed.logoUrl}
              width={170}
              height={170}
              style={{
                width: 170,
                height: 170,
                borderRadius: 31,
                objectFit: "cover",
              }}
            />
          ) : (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 170,
                height: 170,
                borderRadius: 31,
                backgroundColor: "#2b2b2b",
                color: "#ffffff",
              }}
            >
              <div
                style={{
                  fontFamily: "Rethink Sans",
                  fontWeight: 700,
                  fontSize: 140,
                  lineHeight: 1,
                }}
              >
                {seed.name.slice(0, 1).toLowerCase()}
              </div>
            </div>
          )}

          {/* Seed name and description, right of the logo. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                fontFamily: "Rethink Sans",
                fontWeight: 800,
                fontSize: nameSize(seed.name),
                lineHeight: 1.15,
                color: "#ffffff",
              }}
            >
              {seed.name}
            </div>
            {seed.tagline && (
              <div
                style={{
                  fontFamily: "Rethink Sans",
                  fontWeight: 400,
                  fontSize: 33,
                  lineHeight: 1.25,
                  color: "#e2e2e2",
                }}
              >
                {oneLineClamp(seed.tagline)}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    { ...size, fonts },
  );
}
