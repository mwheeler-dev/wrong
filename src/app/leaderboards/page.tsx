import {SlidingTabs} from "@/components/SlidingTabs";
import {SCENARIOS,selectScenario} from "@/lib/social/personality";
import {publicUsername} from "@/lib/usernames";
import {formatEdge} from "@/lib/edge";
import {boardMovement, boardCommentary, shouldCheckHistoricalBoard} from "@/lib/board-momentum";
import {ExperienceEmpty} from "@/components/ExperienceEmpty";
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
    requestedPeriod = ["week", "season", "all"].includes(searchParams.period ?? "")
      ? searchParams.period! : searchParams.tab === "all" ? "all" : "week",
    view = searchParams.view === "race" ? "race" : "standings",
    category = CATEGORIES.includes(
      searchParams.category as (typeof CATEGORIES)[number]
    )
      ? searchParams.category!
      : CATEGORIES[0];
  let period = requestedPeriod;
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
  const fetchCalls = (since: Date | null) => prisma.prediction.findMany({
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
  let calls = await fetchCalls(since);
  let showingHistory = false;
  // On first arrival only, avoid presenting a blank global race if actual
  // all-time records exist. Explicit week/season selections remain untouched.
  if (shouldCheckHistoricalBoard(scope, searchParams.period, searchParams.tab, calls.length)) {
    const historical = await fetchCalls(null);
    if (historical.length) {
      calls = historical;
      period = "all";
      showingHistory = true;
    }
  }
  const map = new Map<string, LeaderboardRow>();
  for (const p of calls) {
    const r = map.get(p.userId) ?? {
      userId: p.userId,
      username: publicUsername({id:p.userId,username:p.user.username}),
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
  const movement = boardMovement(calls, now);
  for (const row of rows) { row.rank = 1 + rows.filter(r=>r.score>row.score).length; row.movement = movement.get(row.userId); }
  const commentary=boardCommentary(rows,user?.id,movement.get(user?.id??""));
  const own = rows.find((r) => r.userId === user?.id),
    ownRank = own ? rows.filter((r) => r.score > own.score).length + 1 : null,
    identity = user ? await playerSummary(user.id) : null;
  const leadEvent=ownRank===1&&own&&rows.length>1&&movement.get(user?.id??"")!=null;
  const engineScenario=leadEvent?SCENARIOS.find(s=>s.name===((movement.get(user?.id??"")??0)>0?"Dethroner":"Defender")):null;
  const engineCopy=engineScenario?selectScenario({[engineScenario.id]:true},Math.floor(+now/86400000),false):null;
  const href = (s = scope, p = period, v = view, c = category) =>
    `/leaderboards?scope=${s}&period=${p}&view=${v}&category=${encodeURIComponent(
      c
    )}`;
  return (
    <div className="approved-ux ux-screen">
      <h1 className="ux-title large">
        Boards<span className="text-accent">.</span>
      </h1>
      <header className="ux-dark board-hero mt-4">
        <p className="label text-accent">Your Edge</p>
        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="board-hero-edge">{formatEdge(own?.score ?? 0)}</p>
          <div className="board-hero-standing"><strong>{ownRank?`#${ownRank}`:'—'}</strong><span>{ownRank===1?'Leading the pack.':ownRank?`of ${rows.length} players`:'Awaiting a settled call.'}</span></div>
        </div>
        <SlidingTabs
          aria-label="Board scope"
          className="mt-6 grid grid-cols-3 gap-1 rounded-2xl bg-paper/10 p-1"
        >
          {["global", "friends", "category"].map((s) => (
            <Link
              className={`rounded-xl px-2 py-3 text-center text-sm font-bold ${
                scope === s ? "bg-accent text-ink" : "text-paper"
              }`}
              aria-current={scope===s?"page":undefined}
              key={s}
              href={href(s)}
            >
              {s[0].toUpperCase() + s.slice(1)}
            </Link>
          ))}
        </SlidingTabs>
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
      {showingHistory && <p className="mb-4 text-center text-sm text-muted" role="status">No calls have settled this week yet. Showing all-time standings.</p>}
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
      <SlidingTabs
        aria-label="Board display"
        className="mb-4 flex justify-center gap-2"
      >
        <Link
          href={href(scope, period, "standings")}
          aria-current={view==="standings"?"page":undefined} className={view === "standings" ? "btn-primary" : "btn-ghost"}
        >
          Standings
        </Link>
        <Link
          href={href(scope, period, "race")}
          aria-current={view==="race"?"page":undefined} className={view === "race" ? "btn-primary" : "btn-ghost"}
        >
          Edge Race
        </Link>
      </SlidingTabs>
      {scope==="friends"&&friends.length===0?<ExperienceEmpty kind="friendsBoards" actionHref={user ? "/friends" : "/signup?next=%2Ffriends"}/>:rows.length===0 ? <><ExperienceEmpty kind={view==="race"?"race":scope==="friends"?"friendsBoards":"boards"}/>{scope==="global"&&period!=="all"&&<Link href={href(scope,"all")} className="ux-button outline mt-3">View all-time standings</Link>}</> : scope === "friends" && !user ? (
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
              {commentary && <aside className="board-commentary"><h2>{commentary.title}</h2><p>{commentary.body}</p>{engineCopy&&<p className="mt-2 text-sm">{engineCopy.copy}</p>}</aside>}
              <div className="mt-4">
                <LeaderboardTable
                  rows={rows.slice(0, 50)}
                  highlightUserId={user?.id}
                />
              </div>
            </>
          ) : (
            <EdgeRace
              key={`${scope}:${period}:${category}`}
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
      <details className="board-help"><summary>How standings work</summary><p>Correct calls add confidence points. Incorrect calls subtract them. Equal Edge shares a rank. Weekly and monthly competition periods use UTC; your daily allowance uses your local timezone. Rank movement compares this scope and period with yesterday’s close. A blank movement means there is no earlier standing to compare.</p><Link href="/how-to-play">Scoring and gameplay</Link></details>
    </div>
  );
}
