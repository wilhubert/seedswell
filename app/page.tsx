import JoinSwellButton from "@/components/JoinSwellButton";
import SeedRow from "@/components/SeedRow";
import { getBoardSeeds, getWatchedProjectIds } from "@/lib/seeds";
import { createSupabaseServerClient } from "@/lib/supabase-server";
import "./landing.css";

export const dynamic = "force-dynamic";

export default async function Home() {
  const seeds = await getBoardSeeds();
  // boardOrder hands back live seeds first, shipped ones after; the
  // page splits that order into two sections so each state gets its
  // own eyebrow — the clock section above, the shipped one below.
  const live = seeds.filter((seed) => !seed.shippedAt);
  const shipped = seeds.filter((seed) => seed.shippedAt);

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Any signed-in account — GitHub or email — goes straight to launching;
  // anonymous visitors hit the registration funnel instead. The sign-in
  // wall in /seeds/new still stops anonymous visitors from launching.
  const watched = user
    ? await getWatchedProjectIds(user.id)
    : new Set<string>();

  return (
    <main>
      <section className="hero">
        <h1>
          <span>Stop buying domains, start </span>
          <span className="coral-highlight">shipping</span>
        </h1>
        <p className="hero__sub">
          <span className="hero__sub-line">
            Pick 24 hours, 1 week or 30 days.{" "}
            <span className="hero__sub-tail">
              Your launch climbs the public clock.
            </span>
          </span>
        </p>

        {/* Soft launch: registering an account to watch is open to
            everyone; launching stays invite-only at /seeds/new. */}
        <JoinSwellButton href={user ? "/seeds/new" : "/auth/register"} />
        <p className="promo">The first 50 seeds are on me!</p>
      </section>
      <div>
        <span className="board__title">Seeds on the clock</span>
        <section className="board">
          {live.length === 0 ? (
            <p className="board__empty">
              Nothing launched yet — be the first seed on the board.
            </p>
          ) : (
            live.map((seed) => (
              <SeedRow
                key={seed.id}
                seed={seed}
                watch={{
                  watching: !!user && watched.has(seed.id),
                  disabled: !!user && seed.userId === user.id,
                  returnTo: "/",
                  loggedIn: !!user,
                }}
              />
            ))
          )}
        </section>
        {shipped.length > 0 && (
          <>
            <span className="board__title board__title--shipped">
              Seeds that shipped
            </span>
            <section className="board">
              {shipped.map((seed) => (
                <SeedRow
                  key={seed.id}
                  seed={seed}
                  watch={{
                    watching: !!user && watched.has(seed.id),
                    disabled: !!user && seed.userId === user.id,
                    returnTo: "/",
                    loggedIn: !!user,
                  }}
                />
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
