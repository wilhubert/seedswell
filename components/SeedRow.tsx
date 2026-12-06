import Link from "next/link";
import WatchButton from "./WatchButton";
import { avatarSrc } from "@/lib/avatar";
import {
  counterLabel,
  counterStack,
  seedStatus,
  type Seed,
  type SeedStatus,
} from "@/lib/board";

// The watch context a page supplies beside the seed: is the visitor
// already watching, can they toggle it at all (own seed → no), where
// the toggle should land afterwards, and are they signed in.
type WatchProps = {
  watching: boolean;
  disabled: boolean;
  returnTo: string;
  loggedIn: boolean;
};

type SeedRowProps = {
  seed: Seed;
  variant?: "board" | "card";
  watch?: WatchProps;
};

// The pill is one element in both layouts: a flat sibling of the seed
// link (an anchor can't nest in an anchor), so a built ship still
// links out to its live site from it. Desktop gives it its own grid
// track in the row; the mobile media query re-places the same element
// into the name row's grid area, right behind the name's text.
function statusPill(status: SeedStatus, shipUrl: string | null | undefined) {
  const className = `seed-row__visit seed-row__visit--${status}`;

  if (status === "built" || status === "delayed") {
    // The label is the receipt: "shipped" inside the window, "delayed"
    // past it — green for on-time ships, orange for late ones.
    const label = status === "delayed" ? "delayed" : "shipped";
    const contents = (
      <>
        {label}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 3h6v6" />
          <path d="M10 14 21 3" />
          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        </svg>
      </>
    );
    return shipUrl ? (
      <a
        className={className}
        href={shipUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${label} — open the live site`}
      >
        {contents}
      </a>
    ) : (
      <span className={className}>{contents}</span>
    );
  }

  return <span className={className}>{status}</span>;
}

// One component, one props shape: pages hand it the derived Seed and
// the visitor's watch context; the counter, status pill and watch
// button all fall out of those. The status pill renders once and
// lands in its own track of the desktop row; the mobile media query
// moves the same element into the name's flex line — behind the name
// when it fits beside it, under the name when the name is too long.
export default function SeedRow({
  seed,
  variant = "board",
  watch,
}: SeedRowProps) {
  const status = seedStatus(seed);
  const counter = counterLabel(seed);
  const stack = counterStack(seed);
  // Hover tooltip: the stack's numbers alone don't say what they mean,
  // so the title spells it out per state — a built seed's frozen
  // headroom reads differently from a live countdown.
  const stackTitle =
    status === "delayed"
      ? "Shipped past its deadline"
      : status === "dropped"
        ? "Deadline abandoned"
        : "Time left till deadline";
  // The stack's numbers keep the coral highlight only while the seed is
  // still building: an on-time ship turns them green, a late ship or a
  // missed date fades them to muted.
  const tone =
    status === "built"
      ? " seed-row__counter-stack--built"
      : status === "delayed" || status === "dropped"
        ? " seed-row__counter-stack--failed"
        : "";

  return (
    // One row, flat children: state counter, business card, author link,
    // pushes pill and watch button are siblings so the row can spread
    // them evenly. A button can't live inside a link, and neither can a
    // second anchor — hence the flat structure. The main wrapper holds
    // the three card pieces — logo link, head, author link — so nothing
    // can nest an anchor in another: it flattens on desktop, where the
    // grid gives each piece its own track, and on mobile it lays them
    // out as the logo-centered text column. The head inside it is the
    // name's flex line: the pill trails the name when it fits beside
    // it and drops under the name when the name is too long to share
    // the line.
    <div className={`seed-row${variant === "card" ? " seed-row--card" : ""}`}>
      {/* The state text rides in data-tip — globals.css renders it as a
          styled bubble on hover (the native title tooltip can't be
          styled). */}
      <span className={`seed-row__counter-stack${tone}`} data-tip={stackTitle}>
        <span className="seed-row__counter-label" aria-hidden="true">
          {counter}
        </span>
        {/* Two stacked rows ("01 D" over "24 H"): the time remaining to
            the seed's called date — ticking while building, frozen at
            ship for a built seed, 00/00 for a late ship or a missed
            date — and the muted letters sit on the number's baseline.
            The aria-hidden label above carries the full day X/30 · N to
            go reading. */}
        <span className="seed-row__time">
          <span className="seed-row__time-num">{stack.days}</span>
          <span className="seed-row__time-unit">D</span>
        </span>
        <span className="seed-row__time">
          <span className="seed-row__time-num">{stack.hours}</span>
          <span className="seed-row__time-unit">H</span>
        </span>
      </span>
      {/* The main wrapper carries the card's three pieces: the logo's
          own link, the head (seed link + status pill), and the author
          link. It flattens on desktop — the pieces drop back into the
          row's grid as direct children — and on mobile it becomes the
          grid that keeps the logo vertically centered beside the head
          and author lines at any row height. */}
      <div className="seed-row__main">
        {/* The logo points at the seed page like the name link does; it
            can't sit inside that link on mobile (the pill needs the
            head's flow, and the head can't nest in an anchor), so it
            carries its own link to the same place — labeled, since
            the logo image itself is decorative. */}
        <Link
          href={`/seeds/${seed.id}`}
          className="seed-row__logo-link"
          aria-label={seed.name}
        >
          {seed.logoUrl ? (
            <img src={seed.logoUrl} alt="" className="seed-row__logo" />
          ) : (
            <span className="seed-row__logo" aria-hidden="true">
              {seed.name.slice(0, 1).toLowerCase()}
            </span>
          )}
        </Link>
        {/* The head holds the seed link and the status pill. The pill
            can't nest inside the link (no anchor in an anchor), so the
            head is the smallest box both can share: it flattens on
            desktop (the link and pill drop back into the row's grid as
            direct children) and becomes the name's flex line on mobile,
            where the pill trails the name — or sits under it, when the
            name is too long to share the line with it. */}
        <div className="seed-row__head">
          <Link href={`/seeds/${seed.id}`} className="seed-row__link">
            <span className="seed-row__info">
              {/* The name text has its own span so the flexed row
                  ellipsizes the text at its cell's edge. */}
              <span className="seed-row__name">
                <span className="seed-row__name-text">{seed.name}</span>
              </span>
              {seed.tagline && (
                <span className="seed-row__tagline">{seed.tagline}</span>
              )}
            </span>
          </Link>
          {/* Status pill: a sibling of the seed link inside the head. On
              desktop it lands in its own grid track; on mobile it sits
              right behind the name when it fits, under the name when it
              doesn't. A built seed links out to its live site from
              here. */}
          {statusPill(status, seed.shipUrl)}
        </div>
        {/* The username is a profile link, not a seed link — @owner points
            at /u/{owner} everywhere the row shows it. */}
        <Link href={`/u/${seed.owner}`} className="seed-row__who">
          {seed.avatarUrl ? (
            <img
              src={avatarSrc(seed.avatarUrl, 30)}
              alt=""
              className="seed-row__avatar"
            />
          ) : (
            // Same avatarless fallback as the profile card: a teal circle
            // carrying the owner's uppercase initial, at row scale.
            <span
              className="seed-row__avatar seed-row__avatar--initial"
              aria-hidden="true"
            >
              {seed.owner.slice(0, 1).toUpperCase()}
            </span>
          )}
          {/* title hands over the full handle when the desktop track
              ellipsizes it. */}
          <span className="seed-row__owner" title={`@${seed.owner}`}>
            @{seed.owner}
          </span>
        </Link>
      </div>
      <span className="seed-row__pushes">
        <svg
          className="seed-row__pushes-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span className="seed-row__pushes-count">{seed.pushCount}</span>
        <span className="seed-row__pushes-label"> pushes</span>
      </span>
      {watch && (
        <WatchButton
          seedId={seed.id}
          watching={watch.watching}
          returnTo={watch.returnTo}
          count={seed.watchCount}
          disabled={watch.disabled}
          loggedIn={watch.loggedIn}
        />
      )}
    </div>
  );
}
