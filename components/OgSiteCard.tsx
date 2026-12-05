// The site-wide OG card, shared by app/opengraph-image.tsx and the
// seed OG route's fallback. Pure JSX for Satori — every element with
// more than one child must carry an explicit display.
export default function OgSiteCard() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 72,
        backgroundColor: "#12161a",
      }}
    >
      {/* Top row: the logo mark (three strokes, as in
          public/logos/seedswell.svg) with the domain opposite it. */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div
            style={{
              width: 110,
              height: 12,
              borderRadius: 6,
              backgroundColor: "#79eef8",
            }}
          />
          <div
            style={{
              width: 110,
              height: 12,
              borderRadius: 6,
              backgroundColor: "#07828d",
            }}
          />
          <div
            style={{
              width: 110,
              height: 12,
              borderRadius: 6,
              backgroundColor: "#044c52",
            }}
          />
        </div>
        <div
          style={{
            fontFamily: "Red Hat Mono",
            fontSize: 28,
            color: "#79eef8",
          }}
        >
          seedswell.app
        </div>
      </div>

      {/* Middle: wordmark and tagline. */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            fontFamily: "Red Hat Mono",
            fontWeight: 700,
            fontSize: 118,
            color: "#ffffff",
            letterSpacing: "-0.02em",
          }}
        >
          Seedswell
        </div>
        <div
          style={{
            fontFamily: "Rethink Sans",
            fontWeight: 700,
            fontSize: 42,
            color: "#b1b1b1",
            maxWidth: 860,
            marginTop: 24,
          }}
        >
          Pick 24 hours, 1 week or 30 days.
        </div>
        <div
          style={{
            fontFamily: "Rethink Sans",
            fontWeight: 700,
            fontSize: 42,
            color: "#b1b1b1",
            maxWidth: 860,
            marginTop: 10,
          }}
        >
          Your launch climbs the public clock.
        </div>
      </div>

      {/* Bottom: a swell line in the logo's gradient. */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            width: "100%",
            height: 10,
            borderRadius: 5,
            backgroundImage:
              "linear-gradient(90deg, #79eef8 0%, #07828d 60%, #044c52 100%)",
          }}
        />
      </div>
    </div>
  );
}
