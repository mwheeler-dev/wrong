import Link from "next/link";
import { EdgeRace, Podium } from "@/components/EdgeRace";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { friendIds, playerSummary } from "@/lib/social/data";
import { seasonKey } from "@/lib/social/rules";
import { CATEGORIES } from "@/lib/scoring";
import { UsernameForm } from "@/components/UsernameForm";
import {
  LeaderboardTable,
  type LeaderboardRow,
} from "@/components/LeaderboardTable";
export const dynamic = "force-dynamic";
export default async function Boards({
  searchParams,
}: {
  searchParams: {
    scope?: string;
    period?: string;
    view?: string;
    category?: string;
    tab?: string;
  };
}) {
  const user = await getCurrentUser(),
    scope = ["friends", "category"].includes(searchParams.scope ?? "")
      ? searchParams.scope!
      : searchParams.tab === "category"
      ? "category"
      : "global",
    period =
      searchParams.period ?? (searchParams.tab === "all" ? "all" : "week"),
    view = searchParams.view === "race" ? "race" : "standings",
    category = CATEGORIES.includes(
      searchParams.category as (typeof CATEGORIES)[number]
    )
      ? searchParams.category!
      : CATEGORIES[0];
  const now = new Date(),
    week = new Date(now);
  week.setUTCHours(0, 0, 0, 0);
  week.setUTCDate(week.getUTCDate() - ((week.getUTCDay() + 6) % 7));
  const since =
    period === "all"
      ? null
      : period === "season"
      ? new Date(seasonKey() + "-01T00:00:00Z")
      : week;
  const friends = user ? await friendIds(user.id) : [];
  const calls = await prisma.prediction.findMany({
    where: {
      score: { not: null },
      ...(since ? { resolvedAt: { gte: since } } : {}),
      ...(scope === "friends"
        ? { userId: { in: user ? [user.id, ...friends] : [] } }
        : {}),
      ...(scope === "category" ? { question: { category } } : {}),
    },
    select: {
      userId: true,
      score: true,
      confidence: true,
      resolvedAt: true,
      user: { select: { username: true } },
    },
  });
  const map = new Map<string, LeaderboardRow>();
  for (const p of calls) {
    const r = map.get(p.userId) ?? {
      userId: p.userId,
      username: p.user.username ?? "player",
      score: 0,
      accuracy: 0,
      averageConfidence: 0,
      predictions: 0,
    };
    r.score += p.score!;
    r.accuracy! += p.score! > 0 ? 1 : 0;
    r.averageConfidence! += p.confidence;
    r.predictions++;
    map.set(p.userId, r);
  }
  const rows = [...map.values()]
    .map((r) => ({
      ...r,
      accuracy: Math.round((r.accuracy! / r.predictions) * 100),
      averageConfidence: Math.round(r.averageConfidence! / r.predictions),
    }))
    .sort((a, b) => b.score - a.score || a.username.localeCompare(b.username));
  const own = rows.find((r) => r.userId === user?.id),
    ownRank = own ? rows.filter((r) => r.score > own.score).length + 1 : null,
    identity = user ? await playerSummary(user.id) : null;
  const href = (s = scope, p = period, v = view, c = category) =>
    `/leaderboards?scope=${s}&period=${p}&view=${v}&category=${encodeURIComponent(
      c
    )}`;
  return (
    <div className="approved-ux ux-screen">
      <h1 className="ux-title large">
        Boards<span className="text-accent">.</span>
      </h1>
      <header className="ux-dark mt-4 p-5 sm:p-8">
        <p className="label text-accent">Your Edge</p>
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="display text-6xl">{own?.score ?? 0}</p>
          <p className="text-right text-sm text-paper/70">
            {ownRank
              ? `#${ownRank} of ${rows.length}`
              : "Make a call. Build a standing."}
            <span className="mt-1 block">
              {identity?.rankTitle ?? "Reality keeps score."}
            </span>
          </p>
        </div>
        <p className="mt-3 text-xs text-paper/70">
          Correct calls add confidence points. Incorrect calls subtract them.
          Equal Edge shares a rank. Periods use UTC.
        </p>
        <nav
          aria-label="Board scope"
          className="mt-6 grid grid-cols-3 gap-1 rounded-2xl bg-paper/10 p-1"
        >
          {["global", "friends", "category"].map((s) => (
            <Link
              className={`rounded-xl px-2 py-3 text-center text-sm font-bold ${
                scope === s ? "bg-accent text-ink" : "text-paper"
              }`}
              key={s}
              href={href(s)}
            >
              {s[0].toUpperCase() + s.slice(1)}
            </Link>
          ))}
        </nav>
      </header>
      {user && !user.username && <UsernameForm currentUsername={null} />}
      <nav aria-label="Board period" className="my-4 flex justify-center gap-5">
        {[
          ["week", "This week"],
          ["season", "This season"],
          ["all", "All time"],
        ].map(([p, label]) => (
          <Link
            className={`min-h-11 py-3 text-sm ${
              period === p ? "border-b-2 border-ink font-bold" : "text-muted"
            }`}
            key={p}
            href={href(scope, p)}
          >
            {label}
          </Link>
        ))}
      </nav>
      {scope === "category" && (
        <div className="mb-4 flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((c) => (
            <Link
              className={`pill ${c === category ? "bg-ink text-paper" : ""}`}
              href={href(scope, period, view, c)}
              key={c}
            >
              {c}
            </Link>
          ))}
        </div>
      )}
      <nav
        aria-label="Board display"
        className="mb-4 flex justify-center gap-2"
      >
        <Link
          href={href(scope, period, "standings")}
          className={view === "standings" ? "btn-primary" : "btn-ghost"}
        >
          Standings
        </Link>
        <Link
          href={href(scope, period, "race")}
          className={view === "race" ? "btn-primary" : "btn-ghost"}
        >
          Edge Race
        </Link>
      </nav>
      {scope === "friends" && !user ? (
        <div className="card">
          <p>Bring your people onto the board.</p>
          <Link className="btn-accent mt-3" href="/signup?next=/friends">
            Sign up
          </Link>
        </div>
      ) : (
        <>
          {" "}
          {view === "standings" ? (
            <>
              <Podium
                rows={rows
                  .slice(0, 3)
                  .map((r, i) => ({
                    id: r.userId,
                    name: r.username,
                    edge: r.score,
                    rank: rows.filter((a) => a.score > r.score).length + 1,
                  }))}
                ownId={user?.id}
              />
              <div className="mt-4">
                <LeaderboardTable
                  rows={rows.slice(0, 50)}
                  highlightUserId={user?.id}
                />
              </div>
            </>
          ) : (
            <EdgeRace
              series={rows
                .slice(0, 3)
                .concat(own && !rows.slice(0, 3).includes(own) ? [own] : [])
                .map((r) => ({
                  id: r.userId,
                  username: r.username,
                  points: calls
                    .filter((p) => p.userId === r.userId && p.resolvedAt)
                    .map((p) => ({
                      date: p.resolvedAt!.toISOString().slice(0, 10),
                      score: p.score!,
                    })),
                }))}
              ownId={user?.id}
              period={
                period === "all"
                  ? "All time"
                  : period === "season"
                  ? "This season"
                  : "This week"
              }
            />
          )}
          {own && ownRank! > 50 && (
            <div className="card mt-4 bg-accent">
              <p className="font-bold">Your standing · #{ownRank}</p>
              <p className="display mt-2 text-3xl">{own.score} Edge</p>
            </div>
          )}
          {scope === "friends" && (
            <Link href="/friends" className="btn-ghost mt-4">
              Friends & rivalries
            </Link>
          )}
        </>
      )}
    </div>
  );
}
