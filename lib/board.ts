export type Seed = {
  id: string;
  userId: string;
  name: string;
  tagline: string | null;
  owner: string;
  avatarUrl: string | null;
  logoUrl: string | null;
  plantedAt: Date;
  targetDays: number;
  pushCount: number;
  shippedAt: Date | null;
  shipDays: number | null;
  shipUrl: string | null;
  connectedAt: Date | null;
  githubRepo: string | null;
  watchCount: number;
};

export const DAY_MS = 86_400_000;
export const HOUR_MS = 3_600_000;

// The day number a seed is on: day 1 runs from planting through the first
// 24h. Shared by the counter and the ship receipt, which "records the
// true day number, late or not".
export function dayNumber(plantedAt: Date | string): number {
  return Math.floor((Date.now() - new Date(plantedAt).getTime()) / DAY_MS) + 1;
}

// Status is derived, never stored. A seed builds until its deadline; a
// ship inside the window is "built", one after it is "delayed" — the
// receipt still counts the true day number, the pill carries the shame —
// and a seed that misses its date without shipping has "dropped" until
// it ships or is abandoned.
export type SeedStatus = "building" | "built" | "delayed" | "dropped";

export function seedStatus(seed: Seed, now: Date = new Date()): SeedStatus {
  const deadline = seed.plantedAt.getTime() + seed.targetDays * DAY_MS;
  if (seed.shippedAt) {
    return seed.shippedAt.getTime() > deadline ? "delayed" : "built";
  }
  return now.getTime() < deadline ? "building" : "dropped";
}

// The `day N/30 · X to go` counter is always computed, never stored.
export function counterLabel(seed: Seed): string {
  if (seed.shippedAt) {
    return `shipped · ${seed.shipDays} days`;
  }
  const day = dayNumber(seed.plantedAt);
  const remainingMs =
    seed.plantedAt.getTime() + seed.targetDays * DAY_MS - Date.now();
  const toGo = Math.max(Math.ceil(remainingMs / DAY_MS), 0);
  if (day <= seed.targetDays) {
    return `day ${day}/${seed.targetDays} · ${toGo} to go`;
  }
  return `day ${day}/${seed.targetDays} · ${day - seed.targetDays} over`;
}

// Stacked readout for the row's time block, rendered in every state:
// the time remaining to the seed's called date, split into whole days
// ("01" over a muted D) and the leftover hours ("24" over a muted H,
// never more than a day's worth). While building it ticks live; a ship
// freezes it at the headroom the seed had when it landed — an
// immediate ship of a 1-day seed keeps its 0d 23h; a seed past its
// date, shipped or not, reads 00/00. Zero-padded to hold the shape.
export type CounterStack = {
  days: string;
  hours: string;
};

export function counterStack(seed: Seed): CounterStack {
  // A shipped seed's race is over: remaining time is measured to the
  // ship moment, not to now — the stack shows the state at shipping.
  const reference = seed.shippedAt ? seed.shippedAt.getTime() : Date.now();
  const remainingMs =
    seed.plantedAt.getTime() + seed.targetDays * DAY_MS - reference;
  if (remainingMs <= 0) {
    return { days: "00", hours: "00" };
  }
  const days = Math.floor(remainingMs / DAY_MS);
  // Leftover hours cap at 24: ceil keeps the last hour of a day showing
  // 24 instead of dropping to 0 early.
  const hours = Math.ceil((remainingMs % DAY_MS) / HOUR_MS);
  return {
    days: String(days).padStart(2, "0"),
    hours: String(hours).padStart(2, "0"),
  };
}

// A seed's called date: planting plus its target. Every ordering rule
// keys off this moment.
function deadline(seed: Seed): number {
  return seed.plantedAt.getTime() + seed.targetDays * DAY_MS;
}

// One-off promotional pin (human decision, Nov 30, launch day): the
// seedswell seed itself stays on the board past its called date — an
// exception to the vanish rule below. Taking it down is a deliberate
// act: delete this id (and the pin exemption) and it goes.
export const PINNED_SEED_ID = "6e864079-cfc2-44b9-a458-3fc4e4e09df7";

// Board rule: live seeds sort nearest their called date first; a seed
// vanishes once its date passes, shipped or not; a shipped seed still inside
// its window lingers under the live ones with its receipt.
export function boardOrder(seeds: Seed[]): Seed[] {
  const now = Date.now();

  const visible = seeds.filter(
    (seed) => deadline(seed) > now || seed.id === PINNED_SEED_ID,
  );
  const live = visible
    .filter((seed) => !seed.shippedAt)
    .sort((a, b) => deadline(a) - deadline(b));
  const shipped = visible
    .filter((seed) => seed.shippedAt)
    .sort((a, b) => deadline(a) - deadline(b));

  return [...live, ...shipped];
}

// Profile rule: the board's vanish rule applies only to the board — a
// profile keeps every seed its owner ever planted. Live seeds lead like
// the board (nearest date first), shipped seeds follow; seeds that
// missed their date without shipping trail at the end, most recently
// expired first.
export function profileOrder(seeds: Seed[]): Seed[] {
  const live = seeds
    .filter((seed) => !seed.shippedAt && deadline(seed) > Date.now())
    .sort((a, b) => deadline(a) - deadline(b));
  const shipped = seeds
    .filter((seed) => seed.shippedAt)
    .sort((a, b) => deadline(a) - deadline(b));
  const dropped = seeds
    .filter((seed) => !seed.shippedAt && deadline(seed) <= Date.now())
    .sort((a, b) => deadline(b) - deadline(a));

  return [...live, ...shipped, ...dropped];
}
