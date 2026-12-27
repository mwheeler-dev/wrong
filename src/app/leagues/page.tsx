import {publicUsername} from "@/lib/usernames";
import {ExperienceEmpty} from "@/components/ExperienceEmpty";
import Link from "next/link";
import { finalizeTeamSeasons } from "@/lib/social/seasons";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { CategoryStats, type CategoryStat } from "@/components/CategoryStats";
import { TeamForm } from "@/components/SocialActions";
import {
  UIIcon,
  ShieldEmblem,
  ProgressRing,
  EmptyPrompt,
} from "@/components/ApprovedUI";
import { Nudge } from "@/components/Nudge";
import { CATEGORIES } from "@/lib/scoring";
import { seasonKey } from "@/lib/social/rules";
import { teamData, teamSeriesData } from "@/lib/social/teams";
import { teamActivity } from "@/lib/social/activity";
import { playerSummary } from "@/lib/social/data";
import { formatEdge } from "@/lib/edge";
export const dynamic = "force-dynamic";
export default async function Leagues({
  searchParams,
}: {
  searchParams: {
    mode?: string;
    size?: string;
    season?: string;
    view?: string;
  };
}) {
  await finalizeTeamSeasons();
  const user = await getCurrentUser(),
    mode = ["duos", "squads"].includes(searchParams.mode ?? "")
      ? searchParams.mode!
      : "solo",
    season = /^\d{4}-(0[1-9]|1[0-2])$/.test(searchParams.season ?? "")
      ? searchParams.season!
      : seasonKey(),
    size =
      mode === "duos"
        ? 2
        : [3, 4, 5].includes(Number(searchParams.size))
        ? Number(searchParams.size)
        : 3,
    monthStart = new Date(season + "-01T00:00:00Z"),
    monthEnd = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() + 1, 1)
    ),
    month = monthStart.toLocaleDateString("en-US", {
      month: "long",
      timeZone: "UTC",
    }),
    daysLeft = Math.max(0, Math.ceil((+monthEnd - Date.now()) / 86400000));
  const memberships = user
      ? await prisma.teamMember.findMany({
          where: { userId: user.id, season },
          include: { team: true },
        })
      : [],
    membership = memberships.find((m) =>
      mode === "duos" ? m.division === "DUO" : m.division === "SQUAD"
    ),
    effectiveSize = membership?.team.size ?? size;
  const calls = user
    ? await prisma.prediction.findMany({
        where: { userId: user.id },
        select: {
          score: true,
          confidence: true,
          resolvedAt: true,
          question: { select: { category: true } },
        },
      })
    : [];
  const stats: CategoryStat[] = CATEGORIES.map((category) => {
    const all = calls.filter((p) => p.question.category === category),
      done = all.filter((p) => p.score !== null);
    return {
      category,
      totalScore: done.reduce((s, p) => s + p.score!, 0),
      accuracy: done.length
        ? Math.round(
            (done.filter((p) => p.score! > 0).length / done.length) * 100
          )
        : null,
      predictions: all.length,
      averageConfidence: all.length
        ? Math.round(all.reduce((s, p) => s + p.confidence, 0) / all.length)
        : null,
    };
  });
  const soloCalls =
    mode === "solo"
      ? await prisma.prediction.findMany({
          where: {
            score: { not: null },
            resolvedAt: { gte: monthStart, lt: monthEnd },
          },
          select: {
            userId: true,
            score: true,
            user: { select: { username: true } },
          },
        })
      : [];
  const soloMap = new Map<string, { id: string; name: string; edge: number }>();
  for (const c of soloCalls) {
    const r = soloMap.get(c.userId) ?? {
      id: c.userId,
      name: publicUsername({id:c.userId,username:c.user.username}),
      edge: 0,
    };
    r.edge += c.score!;
    soloMap.set(c.userId, r);
  }
  const solo = [...soloMap.values()].sort((a, b) => b.edge - a.edge);
  const teamIds =
      mode !== "solo"
        ? await prisma.team.findMany({
            where: { size: effectiveSize, members: { some: { season } } },
            select: { id: true },
          })
        : [],
    data = (await Promise.all(teamIds.map((t) => teamData(t.id, season))))
      .filter((t) => t !== null)
      .sort((a, b) => b!.edge - a!.edge),
    rankedTeams = data.filter(t=>t!.competitive.length>0),
    ownTeam = membership
      ? data.find((t) => t!.team.id === membership.teamId)
      : null,
    activity = ownTeam ? await teamActivity(ownTeam.team.id) : null,
    series = ownTeam ? await teamSeriesData(ownTeam.team.id, season) : [],
    active = series.find(
      (s) =>
        s.status === "ACTIVE" && !s.record.complete && s.expiresAt > new Date()
    );
  const ownSolo = solo.find((r) => r.id === user?.id),
    edge = mode === "solo" ? ownSolo?.edge ?? 0 : ownTeam?.edge ?? 0,
    standing =
      mode === "solo"
        ? ownSolo
          ? solo.filter((r) => r.edge > ownSolo.edge).length + 1
          : null
        : ownTeam?.competitive.length
        ? rankedTeams.filter((t) => t!.edge > ownTeam.edge).length + 1
        : null,
    identity = user ? await playerSummary(user.id) : null;
  const href = (m: string, v = "") =>
    `/leagues?mode=${m}&season=${season}${m === "squads" && size !== 3 ? "&size=" + size : ""}${v ? "&view=" + v : ""}`;
  const [archiveMemberships,archiveCalls]=user?await Promise.all([prisma.teamMember.findMany({where:{userId:user.id},select:{season:true},distinct:["season"]}),prisma.prediction.findMany({where:{userId:user.id,score:{not:null},resolvedAt:{not:null}},select:{resolvedAt:true}})]):[[],[]];
  const archiveSeasons=[...new Set([seasonKey(),...archiveMemberships.map(m=>m.season),...archiveCalls.map(p=>seasonKey(p.resolvedAt!))])].sort().reverse();
  return (
    <div className="approved-ux ux-screen">
      <h1 className="ux-title large flex items-center gap-2">
        <UIIcon name="trophy" className="h-6 w-6 text-[#8ab600]" />
        <span>
          Leagues<span className="text-accent">.</span>
        </span>
      </h1>
      <p className="ux-sub">Strength in judgment.</p>
      <nav
        className="ux-tabs my-4 !justify-start"
        aria-label="League divisions"
      >
        {["solo", "duos", "squads"].map((m) => (
          <Link
            className={`!flex-none px-4 ${mode === m ? "selected" : ""}`}
            key={m}
            href={href(m)}
          >
            {m[0].toUpperCase() + m.slice(1)}
          </Link>
        ))}
      </nav>
      {user && (mode === "solo" || ownTeam) ? (
        <header className="ux-dark">
          <div className="flex items-center justify-between gap-3">
            <p className="ux-kicker text-accent">{month} season</p>
            <p className="ux-sub">{daysLeft} days left</p>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-accent text-accent">
              <UIIcon
                name={
                  mode === "solo"
                    ? "brain"
                    : mode === "duos"
                    ? "users"
                    : "shield"
                }
                className="h-8 w-8"
              />
            </span>
            <div>
              <h2 className="break-all text-xl">
                {mode === "solo"
                  ? "@" + (publicUsername(user))
                  : ownTeam!.team.name}
              </h2>
              <p className="ux-sub mt-2">
                {mode === "solo"
                  ? identity?.rankTitle
                  : `${effectiveSize}-player division`}
              </p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <div>
              <p className="ux-number text-accent">
                {standing ? "#" + standing : "—"}
              </p>
              <p className="ux-sub mt-4">Season standing</p>
            </div>
            <div>
              <p className="text-2xl font-semibold">{formatEdge(edge)}</p>
              <p className="ux-sub mt-4">Season Edge</p>
            </div>
          </div>
          <Link
            className="ux-button mt-4"
            href={
              mode === "solo"
                ? "/leaderboards?period=season"
                : `/teams/${ownTeam!.team.id}`
            }
          >
            {mode === "solo"
              ? "Your season"
              : mode === "duos"
              ? "Enter Duo HQ"
              : "Enter Squad HQ"}
          </Link>
        </header>
      ) : (
        <header className="ux-dark">
          <div className="flex justify-between">
            <p className="ux-kicker text-accent">{month} league</p>
            <p className="ux-sub">{season}</p>
          </div>
          <div className="mx-auto my-6 flex aspect-square w-[70%] max-w-[350px] items-center justify-center rounded-full border-2 border-accent/20">
            <ShieldEmblem
              kind={
                mode === "solo" ? "bolt" : mode === "duos" ? "duo" : "crown"
              }
              className="w-[80%] text-accent"
            />
          </div>
          <h2 className="mt-5 text-center text-2xl">
            {mode === "solo"
              ? "Stand on your own."
              : mode === "duos"
              ? "Two minds. One team."
              : "Strength in judgment."}
          </h2>
          <p className="ux-sub mt-3 text-center">
            {mode === "solo"
              ? "Put your judgment against the field."
              : mode === "duos"
              ? "Find your intellectual counterpart."
              : "Build a squad. Take on the competition."}
          </p>
          <Link
            className="ux-button mt-4"
            href={
              !user
                ? `/signup?next=${encodeURIComponent(href(mode, mode === "solo" ? "" : "create"))}`
                : mode === "solo"
                ? "/play"
                : href(mode, "create")
            }
          >
            Enter {mode === "solo" ? "solo" : mode === "duos" ? "duo" : "squad"}{" "}
            competition
          </Link>
        </header>
      )}
      {mode !== "solo" && activity && ownTeam && (
        <section className="ux-panel mt-3">
          <div className="flex justify-between">
            <h2 className="text-lg">Today’s lineup</h2>
            <p className="ux-sub">
              {
                activity.progress.filter(
                  (p) => p.target > 0 && p.count >= p.target
                ).length
              }
              /{effectiveSize} finished
            </p>
          </div>
          <div
            className="mt-4 grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${effectiveSize},minmax(0,1fr))`,
            }}
          >
            {[...activity.progress]
              .sort((a, b) =>
                a.id === user?.id ? -1 : b.id === user?.id ? 1 : 0
              )
              .map((p) => (
                <ProgressRing
                  key={p.id}
                  label={p.id === user?.id ? "You" : publicUsername({id:p.id,username:p.username})}
                  count={p.count}
                  target={p.target || 10}
                  href={`/players/${p.id}`}
                />
              ))}
          </div>
          {activity.progress.every(
            (p) => p.target > 0 && p.count >= p.target
          ) ? (
            <p className="mt-3 text-xs font-semibold text-[#4c7100]">
              All present. Nobody has to make excuses today.
            </p>
          ) : (
            activity.progress
              .filter(
                (p) => p.target > 0 && p.count < p.target && p.id !== user?.id
              )
              .slice(0, 1)
              .map((p) => (
                <div className="mt-3 rounded-xl bg-[#f0f5dc] p-3" key={p.id}>
                  <p className="text-xs font-bold">Missing in action.</p>
                  <p className="my-3 text-xs">
                    {activity.progress.some(
                      (p) => p.target > 0 && p.count >= p.target
                    )
                      ? "Your teammates are waiting on the rest of the lineup."
                      : "Your daily calls are waiting."}
                  </p>
                  <Nudge
                    target={p.id}
                    teamId={ownTeam.team.id}
                    name={p.username ?? "Your teammate"}
                  />
                </div>
              ))
          )}
        </section>
      )}
      {active && (
        <Link
          href={`/teams/${ownTeam!.team.id}?view=series`}
          className="ux-dark mt-3 block"
        >
          <p className="ux-kicker text-accent">Active series</p>
          <div className="my-3 flex items-center justify-between">
            <UIIcon name="shield" className="h-6 w-6 text-accent" />
            <strong className="text-2xl">
              {active.record.wins} – {active.record.losses}
            </strong>
            <UIIcon name="shield" className="h-6 w-6 text-paper/60" />
          </div>
          <p className="ux-sub text-center">
            Best of {active.bestOf} · {active.record.draws} draws
          </p>
          <span className="mt-3 block rounded-full bg-[#222] p-2 text-center text-xs font-bold text-accent">
            View series
          </span>
        </Link>
      )}
      <div className="mb-3 mt-5 flex justify-between">
        <h2 className="text-xl">Season standings</h2>
        <p className="ux-sub">
          {mode === "solo"
            ? "Solo"
            : mode === "duos"
            ? "Duo"
            : effectiveSize + "-player"}{" "}
          division
        </p>
      </div>
      {mode === "solo" ? (
        <>
          {(searchParams.view === "standings" ? solo : solo.slice(0, 3)).map(
            (r, i) => (
              <Link
                href={`/players/${r.id}`}
                key={r.id}
                className={`ux-panel mt-3 flex items-center justify-between gap-3 ${
                  r.id === user?.id ? "!bg-accent" : ""
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span>{solo.filter((a) => a.edge > r.edge).length + 1}</span>
                  <UIIcon name="user" className="h-5 w-5 shrink-0" />
                  <strong className="break-all text-xs">{r.name}</strong>
                </span>
                <strong>{formatEdge(r.edge)}</strong>
              </Link>
            )
          )}
          {!solo.length && (
            <ExperienceEmpty kind={season<seasonKey()?"archive":"boards"}/>
          )}
        </>
      ) : (
        <>
          {(searchParams.view === "standings" ? rankedTeams : rankedTeams.slice(0, 3)).map(
            (t, i) => (
              <Link
                href={`/teams/${t!.team.id}?season=${season}`}
                key={t!.team.id}
                className={`ux-panel mt-3 flex items-center justify-between gap-3 ${
                  t!.team.id === membership?.teamId ? "!bg-accent" : ""
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span>
                    {rankedTeams.filter((a) => a!.edge > t!.edge).length + 1}
                  </span>
                  <UIIcon name="shield" className="h-5 w-5 shrink-0" />
                  <span>
                    <strong className="break-all text-xs">
                      {t!.team.name}
                    </strong>
                    <span className="mt-1 block text-xs text-muted">
                      {t!.team.members.length}/{t!.team.size} players
                    </span>
                  </span>
                </span>
                <strong className="shrink-0">{formatEdge(t!.edge)}</strong>
              </Link>
            )
          )}
          {!rankedTeams.length && (
            <EmptyPrompt
              kind="shield"
              title={season<seasonKey()?"History hasn’t been written yet.":mode==="duos"?"Two heads are allegedly better.":"Going solo?"}
              body={ownTeam?"Complete your roster and resolve a shared call to enter the standings.":"Build a squad or join forces with a friend."}
              href={ownTeam?`/teams/${ownTeam.team.id}`:user ? href(mode, "create") : `/signup?next=${encodeURIComponent(href(mode, "create"))}`}
              label={ownTeam?"Open team HQ":"Create a team"}
            />
          )}
        </>
      )}
      <Link
        href={href(mode, searchParams.view === "standings" ? "" : "standings")}
        className="ux-button outline mt-3"
      >
        {searchParams.view === "standings"
          ? "Back to your season"
          : "View full standings"}
      </Link>
      <h2 className="ux-section-heading">
        {mode === "solo" ? "Your category performance" : "Collective strengths"}
      </h2>
      <div className="ux-panel">
        {(mode === "solo"
          ? stats
              .filter((s) => s.accuracy !== null)
              .map((s) => ({ category: s.category, accuracy: s.accuracy! }))
          : activity?.categories ?? []
        ).map((c) => (
          <div className="mb-4 last:mb-0" key={c.category}>
            <div className="flex justify-between text-xs">
              <span>{c.category === "Tech" ? "Technology" : c.category}</span>
              <strong>{c.accuracy}%</strong>
            </div>
            <div className="mt-3 h-2 rounded-full bg-[#eee]">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: c.accuracy + "%" }}
              />
            </div>
          </div>
        ))}
        {(mode === "solo"
          ? !stats.some((s) => s.accuracy !== null)
          : !activity?.categories.length) && (
          <ExperienceEmpty kind={mode === "solo" ? "calibration" : "collective"} compact/>
        )}
      </div>
      {mode === "solo" && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold">
            Full category statistics
          </summary>
          <div className="mt-3">
            <CategoryStats stats={stats} />
          </div>
        </details>
      )}
      {mode !== "solo" &&
        user &&
        searchParams.view === "create" &&
        !membership && (
          <TeamForm initialSize={mode === "duos" ? 2 : effectiveSize} />
        )}
      {mode === "squads" && !membership && (
        <div className="mt-4 flex flex-wrap gap-2">
          {[3, 4, 5].map((n) => (
            <Link
              className={`rounded-full border border-line px-4 py-2 text-xs ${
                size === n ? "bg-ink text-paper" : ""
              }`}
              key={n}
              href={`/leagues?mode=squads&size=${n}&season=${season}`}
            >
              {n} players
            </Link>
          ))}
        </div>
      )}
      <details className="mt-5">
        <summary className="cursor-pointer text-xs text-muted">
          Season archive & competition rules
        </summary>
        <form className="ux-panel mt-3">
          <label className="text-xs" htmlFor="league-season">
            Season (UTC)
          </label>
          <select id="league-season" name="season" defaultValue={season} className="input mt-2">{archiveSeasons.map(key=><option key={key} value={key}>{new Date(key+"-15T00:00:00Z").toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"})}</option>)}</select>
          <input type="hidden" name="mode" value={mode} />
          <button className="ux-button outline mt-3">View season</button>
        </form>
        <p className="mt-3 text-xs text-muted">
          Solo standing uses Edge resolved in this month. Team Edge sums
          existing scores on questions answered by the entire season roster
          after joining, within the same month. Different team sizes compete
          separately. Calls never earn extra personal Edge.
        </p>
      </details>
    </div>
  );
}

