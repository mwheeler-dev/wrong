import {readReasoning} from "@/lib/reasoning";
import {DistinctionArt} from "@/components/DistinctionArt";
import {SquadParticipation} from "@/components/SquadParticipation";
import {publicUsername} from "@/lib/usernames";
import {ExperienceEmpty} from "@/components/ExperienceEmpty";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { seasonKey } from "@/lib/social/rules";
import { teamData, teamSeriesData } from "@/lib/social/teams";
import { teamActivity } from "@/lib/social/activity";
import { squadCard } from "@/lib/social/squad";
import { syncTeamHonors } from "@/lib/social/honors";
import { Action, InviteButton } from "@/components/SocialActions";
import { RecordShare } from "@/components/RecordShare";
import {
  UIIcon,
  EmptyPrompt,
  ProgressRing,
  type IconName,
  SplitBar,
} from "@/components/ApprovedUI";
import { Radar, DuelAvatars } from "@/components/RivalryVisuals";
import { Nudge } from "@/components/Nudge";
import { SeriesForm } from "@/components/SeriesForm";
import { formatEdge } from "@/lib/edge";
export const dynamic = "force-dynamic";
const HONORS = [
  ["all-present", "All Present", "7 full-participation days"],
  [
    "no-weak-links",
    "No Weak Links",
    "Everyone finishes with positive weekly Edge",
  ],
  ["hive-mind", "Hive Mind", "Unanimous and correct"],
  ["perfect-attendance", "Perfect Attendance", "30 full-participation days"],
  ["comeback", "The Comeback", "Overcome a substantial league deficit"],
  [
    "against-the-odds",
    "Against the Odds",
    "Correct when most players are wrong",
  ],
  ["dynasty", "The Dynasty", "Win three consecutive league seasons"],
  [
    "collective-genius",
    "Collective Genius",
    "Demonstrate strong accuracy across every category",
  ],
];
export default async function HQ({
  params,
  searchParams,
}: {
  params: { teamId: string };
  searchParams: { season?: string; view?: string; opponent?: string };
}) {
  const season = /^\d{4}-(0[1-9]|1[0-2])$/.test(searchParams.season ?? "")
    ? searchParams.season!
    : seasonKey();
  const [u, d, series, activity] = await Promise.all([
    getCurrentUser(),
    teamData(params.teamId, season),
    teamSeriesData(params.teamId, season),
    teamActivity(params.teamId),
  ]);
  if (!d) notFound();
  const member = !!u && d.members.some((m) => m.id === u.id),
    captain = u?.id === d.team.ownerId,
    duo = d.team.size === 2,
    card = member ? await squadCard(u!.id, d.team.id) : null,
    honors = await syncTeamHonors(d.team.id);
  const blocks = u
      ? await prisma.playerBlock.findMany({
          where: { OR: [{ fromId: u.id }, { toId: u.id }] },
        })
      : [],
    blocked = new Set(
      blocks.map((b) => (b.fromId === u?.id ? b.toId : b.fromId))
    );
  const allTeams = await prisma.team.findMany({
      where: { size: d.team.size, members: { some: { season } } },
      select: { id: true, name: true, members: {where:{season},select:{userId:true}} },
    }),
    division = (await Promise.all(allTeams.map((t) => teamData(t.id, season))))
      .filter((t) => t !== null && t.competitive.length > 0)
      .sort((a, b) => b!.edge - a!.edge),
    standing = d.competitive.length ? division.filter((t) => t!.edge > d.edge).length + 1 : null;
  const progress = [...(activity?.progress ?? [])].sort((a, b) =>
      a.id === u?.id ? -1 : b.id === u?.id ? 1 : 0
    ),
    finished = progress.filter(
      (p) => p.target > 0 && p.count >= p.target
    ).length,
    missing = progress.filter(
      (p) => p.target > 0 && p.count < p.target && !blocked.has(p.id)
    ),
    icon = (
      [
        "brain",
        "bolt",
        "flame",
        "target",
        "eye",
        "crown",
        "fingerprint",
        "swords",
        "compass",
        "shield",
      ].includes(d.team.emblem)
        ? d.team.emblem
        : "shield"
    ) as IconName,
    active = series.find(
      (s) =>
        s.status === "ACTIVE" && !s.record.complete && s.expiresAt > new Date()
    );
  const revealQuestions = member ? d.questions.filter(q=>q.calls.some(p=>p.userId===u!.id) && q.calls.some(p=>p.userId!==u!.id && !blocked.has(p.userId))) : [];
  const lifetimeSeries =
    searchParams.view === "rivalry"
      ? await teamSeriesData(params.teamId, "lifetime")
      : series;
  const view = [
      "reveal",
      "honors",
      "recap",
      "series",
      "rivalry",
      "intelligence",
    ].includes(searchParams.view ?? "")
      ? searchParams.view!
      : "home",
    url = (v: string) => `/teams/${d.team.id}?view=${v}&season=${season}`;
  const categoryStats = activity?.categories ?? [],
    ownCalls = d.eligible.filter((p) => p.userId === u?.id && p.score !== null);
  const radarCategories=categoryStats.filter(c=>c.samples>=10&&ownCalls.filter(p=>p.question.category===c.category).length>=10);
  const reasoningPrefs=member?await prisma.socialPreference.findMany({where:{userId:{in:d.members.map(m=>m.id).filter(id=>!blocked.has(id))},thinking:true},select:{userId:true}}):[];
  const reasoningVisible=new Set([...(member?[u!.id]:[]),...reasoningPrefs.map(p=>p.userId)]);
  const collectiveCalls=member?d.competitive.flatMap(q=>q.calls).filter(p=>reasoningVisible.has(p.userId)):[];
  const reasoningRows=collectiveCalls.length?await prisma.predictionReflection.findMany({where:{predictionId:{in:collectiveCalls.map(p=>p.id)}},select:{predictionId:true,reasoning:true}}):[];
  const collectiveMethods=['intuition','research','experience'].map(method=>{const ids=new Set(reasoningRows.filter(r=>readReasoning(r.reasoning).includes(method as 'intuition'|'research'|'experience')).map(r=>r.predictionId));const calls=collectiveCalls.filter(p=>ids.has(p.id));return {method,n:calls.length,accuracy:calls.length?Math.round(100*calls.filter(p=>p.score!>0).length/calls.length):null,confidence:calls.length?Math.round(calls.reduce((sum,p)=>sum+p.confidence,0)/calls.length):null};});
  return (
    <div className={`approved-ux ux-screen ${!duo && view === "home" ? "squad-hq-screen" : ""}`}>
      <Link
        href={`/leagues?mode=${duo ? "duos" : "squads"}`}
        className="ux-sub underline"
      >
        Leagues
      </Link>
      <header className="ux-dark mt-3">
        {duo ? (
          <>
            <div className="flex justify-between">
              <p className="ux-kicker text-accent">Your duo</p>
              <UIIcon name="users" className="h-5 w-5 text-accent" />
            </div>
            <div className="mx-auto my-12 flex w-[75%] max-w-sm -space-x-5">
              {[0, 1].map((_, i) => (
                <span
                  key={i}
                  className={`ux-orbital-avatar rings w-1/2 ${
                    i === 1 ? "!bg-white" : ""
                  }`}
                >
                  {d.members[i]?.id === u?.id
                    ? "Y"
                    : (d.members[i]?.username ?? "?")[0].toUpperCase()}
                </span>
              ))}
            </div>
            <p className="ux-sub text-center uppercase">
              EST.{" "}
              {d.team.createdAt.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })}
            </p>
            <h1 className="mt-7 break-words text-center text-2xl">
              {d.team.name}.
            </h1>
            <p className="ux-number mt-4 text-center text-accent">
              {formatEdge(d.edge)}
            </p>
            <p className="ux-sub mt-2 text-center">Combined season Edge</p>
            <div className="ux-feature-grid mt-4">
              {[
                [standing ? `#${standing}` : "Unranked", "Duo standings"],
                [
                  d.accuracy === null ? "—" : d.accuracy + "%",
                  "Combined accuracy",
                ],
                [
                  Math.max(
                    0,
                    Math.floor((Date.now() - +d.team.createdAt) / 86400000)
                  ) + " days",
                  "Playing together",
                ],
                [
                  d.questions.filter((q) => q.complete).length
                    ? Math.round(
                        (d.questions.filter(
                          (q) =>
                            q.complete &&
                            new Set(q.calls.map((p) => p.answer)).size > 1
                        ).length /
                          d.questions.filter((q) => q.complete).length) *
                          100
                      ) + "%"
                    : "—",
                  "Disagreement rate",
                ],
              ].map(([n, label]) => (
                <div className="ux-feature dark" key={label}>
                  <p className="text-xl font-semibold">{n}</p>
                  <p className="ux-sub mt-2">{label}</p>
                </div>
              ))}
            </div>
            <div className="ux-feature lime mt-3 text-ink">
              <h2 className="text-lg">Different minds. Shared success.</h2>
              <p className="mt-2 text-xs">
                You approach predictions differently, but both contribute to the
                same team.
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start justify-between gap-5"><div><p className="ux-kicker text-accent">{d.team.name}</p><h1 className="mt-3 break-words text-4xl">Squad HQ.</h1><p className="ux-sub mt-3">{d.members.length} {d.members.length===1?"member":"members"} · {season}</p></div><UIIcon name={icon} className="h-12 w-12 shrink-0 text-accent mt-2"/></div>
            <hr className="ux-divider" />
            <div className="grid grid-cols-2 gap-4">
              <div><p className="ux-kicker text-paper/70">Season Edge</p><p className="ux-number mt-3">{formatEdge(d.edge)}</p></div>
              <div><p className="ux-kicker text-paper/70">Division rank</p><p className="ux-number mt-3 text-accent">{standing ? "#"+standing : "Unranked"}</p></div>
            </div>
          </>
        )}
      </header>
      <nav className="ux-tabs mt-4 overflow-x-auto" aria-label="Team sections">
        {[
          ["home", "HQ"],
          ["reveal", "Calls"],
          ["honors", "Honors"],
          ["series", "Series"],
          ["recap", "Recap"],
        ].map(([v, label]) => (
          <Link href={url(v)} className={view === v ? "selected" : ""} key={v}>
            {label}
          </Link>
        ))}
      </nav>
      {view === "home" && (
        <>
          <div className="mt-4 flex items-center justify-between">
            <h2 className="text-lg">Today’s lineup.</h2>
            <p className="ux-sub">
              {finished}/{d.team.size} complete
            </p>
          </div>
          <div
            className="mt-4 grid gap-2"
            style={{
              gridTemplateColumns: `repeat(${d.team.size},minmax(0,1fr))`,
            }}
          >
            {progress.map((p) => (
              <ProgressRing
                emphasis={!duo}
                key={p.id}
                label={p.id === u?.id ? "You" : publicUsername({id:p.id,username:p.username})}
                count={p.count}
                target={p.target || 10}
                href={`/players/${p.id}`}
              />
            ))}
          </div>
          {finished===d.team.size&&<SquadParticipation teamId={d.team.id} day={new Date().toISOString().slice(0,10)}/>}
          {captain && season === seasonKey() && d.members.length < d.team.size && (
            <section className="ux-panel mt-4">
              <h2 className="text-xl">Complete your lineup.</h2>
              <p className="ux-sub mt-2">{d.members.length}/{d.team.size} players · {d.team.size-d.members.length} open {d.team.size-d.members.length===1?"slot":"slots"}. Full rosters with resolved shared calls enter the standings.</p>
              <div className="mt-3"><InviteButton kind="TEAM" target={d.team.id} /></div>
            </section>
          )}
          {activity && activity.streak > 0 && (
            <div className="ux-feature lime mt-4">
              <div className="flex items-center gap-3">
                <UIIcon name="flame" className="h-7 w-7" />
                <div>
                  <h2 className="text-xl">{activity.streak} days strong.</h2>
                  <p className="mt-1 text-xs">
                    {missing.length === 1
                      ? "One player away from the next complete day."
                      : `${finished} of ${d.team.size} finished today.`}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-1">
                {Array.from(
                  { length: Math.min(8, activity.streak + 1) },
                  (_, i) => (
                    <span
                      key={i}
                      className={`flex-1 rounded-md py-1 text-center text-xs ${
                        i < Math.min(7, activity.streak)
                          ? "bg-ink text-accent"
                          : "bg-white/50"
                      }`}
                    >
                      {i < Math.min(7, activity.streak) ? "✓" : "◷"}
                    </span>
                  )
                )}
              </div>
            </div>
          )}
          {member &&
            missing
              .filter((p) => p.id !== u?.id)
              .slice(0, 1)
              .map((p) => (
                <div className="squad-missing mt-3" key={p.id}>
                  <div className="mb-3 flex gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eee]">
                      <UIIcon name="clock" className="h-6 w-6 text-muted" />
                    </span>
                    <div>
                      <p className="ux-kicker">MISSING IN ACTION</p><h2 className="text-3xl mt-3">{finished===d.team.size-1?"Hostage situation.":"The squad is waiting."}</h2>
                      <p className="ux-sub mt-2">
                        {finished} teammates finished. {p.username ?? "Your teammate"} still has calls to make.
                      </p>
                    </div>
                  </div>
                  <Nudge
                    target={p.id}
                    teamId={d.team.id}
                    name={p.username ?? "Your teammate"}
                  />
                </div>
              ))}
          <h2 className="ux-section-heading">
            Inside the {duo ? "duo" : "squad"}.
          </h2>
          <div data-craft-carousel className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1">
            {card && (
              <article className="ux-dark min-w-[220px] max-w-[240px] shrink-0">
                <p className="text-lg font-bold text-accent">Wrong.</p>
                <UIIcon name="backpack" className="my-6 h-7 w-7 text-accent" />
                <h3 className="text-2xl">{card.name}</h3>
                <p className="mt-5 text-4xl font-semibold text-accent">
                  {formatEdge(
                    d.contributions.find((m) => m.id === u?.id)?.edge ?? 0
                  )}
                </p>
                <p className="mt-3 text-xs">
                  Your shared team Edge this season.
                </p>
                <hr className="ux-divider" />
                <p className="font-semibold">{card.copy}</p>
                <p className="ux-kicker mt-4 text-accent">
                  Inside the squad · private to you
                </p>
              </article>
            )}
            {d.contributions
              .filter((m) => m.id === u?.id)
              .map((m) => (
                <article
                  className="ux-feature lime min-w-[170px] max-w-[210px] shrink-0"
                  key={m.id}
                >
                  <UIIcon name="target" />
                  <h3 className="break-words">Your contribution.</h3>
                  <p className="mt-6 text-3xl font-semibold">
                    {formatEdge(m.edge)}
                  </p>
                  <p className="mt-4 text-xs">
                    Edge on questions the full roster answered.
                  </p>
                </article>
              ))}
          </div>
          {!card && (
            <p className="ux-sub mt-2">
              As your shared calls settle, this space finds the stories in your
              record.
            </p>
          )}
          <h2 className="ux-section-heading">Your collective strengths</h2>
          <div className="ux-panel">
            {categoryStats.length ? (
              categoryStats.map((c) => (
                <div className="mb-4 last:mb-0" key={c.category}>
                  <div className="flex justify-between text-xs">
                    <span>
                      {c.category === "Tech" ? "Technology" : c.category}
                    </span>
                    <strong>{c.accuracy}% · {c.samples} calls{c.samples<10?" · early evidence":""}</strong>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-[#eee]">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: c.accuracy + "%" }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <ExperienceEmpty kind="collective" compact/>
            )}
          </div>
          <Link href={url("intelligence")} className="ux-button outline mt-3">
            Collective intelligence profile
          </Link>
          {active && (
            <Link href={url("series")} className="ux-dark mt-4 block">
              <p className="ux-kicker text-accent">Active series</p>
              <div className="mt-4 flex justify-between gap-2">
                <UIIcon name="shield" className="h-5 w-5 text-accent" />
                <p className="text-2xl font-semibold">
                  {active.record.wins} – {active.record.losses}
                </p>
                <UIIcon name="shield" className="h-5 w-5 text-paper/60" />
              </div>
              <p className="ux-sub mt-3 text-center">Best of {active.bestOf}</p>
              <span className="mt-3 block rounded-full bg-[#222] py-2 text-center font-bold text-accent">
                View series
              </span>
            </Link>
          )}

        </>
      )}
      {view === "honors" && (
        <section className="mt-4">
          <div className="mb-3 flex justify-between">
            <h2 className="text-xl">Squad honors.</h2>
            <p className="ux-sub">
              {honors.filter((h) => h.season === season).length}/8 earned
            </p>
          </div>
          {!honors.length&&<ExperienceEmpty kind="honors" compact/>}
          <div className="grid grid-cols-2 gap-2">
            {HONORS.map(([key, title, desc]) => {
              const earned = honors.find((h) => h.key === key);
              return (
                <details
                  className={`rounded-2xl p-4 text-center ${
                    earned ? "bg-ink text-paper" : "bg-[#eee] text-[#666]"
                  }`}
                  key={key}
                >
                  <summary className="cursor-pointer list-none">
                    <span
                      className={`relative mx-auto block h-14 w-14 ${
                        earned ? "text-accent" : "text-[#ccc]"
                      }`}
                    >
                      <DistinctionArt achievementKey={key} className="h-full w-full"/>
                    </span>
                    <h3 className="mt-3 text-base !font-bold">{title}</h3>
                    <p className="mt-3 text-xs opacity-70">{desc}</p>
                  </summary>
                  <p className="mt-3 text-xs">
                    {earned
                      ? `${earned.description} Earned ${earned.season}.`
                      : "Keep playing together. Permanent honors are awarded only from qualifying records."}
                  </p>
                </details>
              );
            })}
          </div>
        </section>
      )}
      {view === "reveal" && (
        <section className="mt-4">
          <h2 className="text-xl">{revealQuestions.length?"Your squad has spoken.":"Waiting on the lineup."}</h2>
          <p className="ux-sub my-3">Calls unlock after your own prediction.</p>
          {member ? (
            revealQuestions.length ? revealQuestions
              .map((q) => {
                const calls = q.calls.filter((p) => p.userId!==u!.id && !blocked.has(p.userId)),
                  yes = calls.filter((p) => p.answer === "YES").length;
                return (
                  <div className="ux-panel mt-3" key={q.questionId}>
                    <div className="ux-dark">
                      <p className="ux-kicker text-accent">
                        Squad prediction · {q.question.category}
                      </p>
                      <h3 className="mt-4 text-lg">{q.question.text}</h3>
                      <div className="mt-4 flex justify-between text-4xl font-semibold">
                        <span className="text-accent">
                          {Math.round((yes / calls.length) * 100)}%
                        </span>
                        <span>
                          {100 - Math.round((yes / calls.length) * 100)}%
                        </span>
                      </div>
                      <SplitBar left={yes} right={calls.length - yes} dark />
                      <div className="mt-2 flex justify-between text-xs">
                        <b className="text-accent">YES · {yes} players</b>
                        <b>NO · {calls.length - yes} players</b>
                      </div>
                    </div>
                    {calls.map((p) => (
                      <p className="mt-3 break-all text-xs" key={p.id}>
                        @
                        {d.members.find((m) => m.id === p.userId)?.username ??
                          "player"}{" "}
                        · {p.answer} · {p.confidence}%
                        {p.score !== null
                          ? " · " + formatEdge(p.score) + " Edge"
                          : ""}
                      </p>
                    ))}
                  </div>
                );
              }) : <EmptyPrompt kind="users" title="No teammate calls to reveal yet." body="When another member answers a question you’ve called, their prediction appears here." href={url("home")} label="Back to squad HQ"/>
          ) : (
            <p className="ux-panel">
              Team membership is required for shared-call details.
            </p>
          )}
        </section>
      )}
      {view === "intelligence" && (
        <section className="ux-dark mt-4">
          <p className="ux-kicker text-accent">Squad intelligence</p>
          <h2 className="mt-5 text-2xl">
            {d.team.size} minds. One {duo ? "team" : "squad"}.
          </h2>
          {radarCategories.length >= 3 ? (
            <Radar
              labels={radarCategories.slice(0, 5).map((c) => c.category)}
              left={radarCategories.slice(0, 5).map((c) => c.accuracy)}
              right={radarCategories.slice(0, 5).map((c) => {
                const calls = ownCalls.filter(
                  (p) => p.question.category === c.category
                );
                return calls.length
                  ? Math.round(
                      (calls.filter((p) => p.score! > 0).length /
                        calls.length) *
                        100
                    )
                  : 0;
              })}
              leftName="Squad"
              rightName="You"
            />
          ) : (
            <p className="mt-5 ux-sub">
              Build a shared record across at least three categories to see the
              comparison, with at least ten settled calls per player/category.
            </p>
          )}
          <hr className="ux-divider" />
          {member&&<section className="collective-methods"><h3>How the squad makes its calls.</h3><p className="ux-sub mt-3">Your structured reasoning and teammates who share Thinking Profiles. Small samples stay unclassified.</p><div className="grid gap-3 sm:grid-cols-3 mt-5">{collectiveMethods.map(r=><article className="ux-feature dark" key={r.method}><h4 className="capitalize">{r.method}</h4><strong className="text-3xl text-accent block mt-4">{r.n>=10?r.accuracy+'%':'—'}</strong><p className="ux-sub mt-3">{r.n} settled calls{r.n>=10?` · ${r.confidence}% average confidence`:' · 10 needed for a pattern'}</p>{r.n>=10&&<div className="calibration-fill mt-4"><i style={{width:r.accuracy+'%'}}/></div>}</article>)}</div></section>}
          <h3 className="font-bold">Your specialists</h3>
          {categoryStats.map((c) => {
            const specialists = d.members
              .map((m) => {
                const calls = d.competitive
                  .filter((q) => q.question.category === c.category)
                  .flatMap((q) => q.calls)
                  .filter((p) => p.userId === m.id);
                return {
                  m,
                  n: calls.length,
                  a: calls.length
                    ? Math.round(
                        (calls.filter((p) => p.score! > 0).length /
                          calls.length) *
                          100
                      )
                    : 0,
                };
              })
              .filter((m) => m.n >= 10 && !blocked.has(m.m.id))
              .sort((a, b) => b.a - a.a);
            const best = specialists[0];
            return best ? (
              <div
                className="mt-4 flex items-center justify-between"
                key={c.category}
              >
                <div>
                  <p className="font-semibold break-all">{best.m.username}</p>
                  <p className="ux-sub mt-1">
                    {c.category} · {best.n} calls
                  </p>
                </div>
                <strong className="text-accent">{best.a}%</strong>
              </div>
            ) : null;
          })}
          {categoryStats.filter(c=>c.samples>=10).length >= 3 && (
            <div className="ux-feature dark mt-4">
              <p className="font-bold text-accent">
                Your collective blind spot
              </p>
              <p className="ux-sub mt-2">
                {categoryStats.filter(c=>c.samples>=10).at(-1)!.category} is currently your squad’s
                lowest-performing category.
              </p>
            </div>
          )}
        </section>
      )}
      {view === "series" && (
        <section className="mt-4">
          <h2 className="text-2xl">Team series challenges</h2>
          {!series.length && <EmptyPrompt kind="swords" title="The first rivalry is waiting." body={d.members.length<d.team.size?"Fill your lineup before challenging another team.":"Challenge another full team in your division to a best-of series. Your shared resolved calls decide the winner."} href={d.members.length<d.team.size?url("home"):"/leagues?mode="+(duo?"duos":"squads")+"&size="+d.team.size} label={d.members.length<d.team.size?"Complete your lineup":"Explore your division"}/>}

          {series.map((s) => (
            <div id={`series-${s.id}`} className="ux-dark mt-3 scroll-mt-24" key={s.id}>
              <p className="ux-kicker text-accent">
                {s.record.complete
                  ? "Completed"
                  : s.expiresAt < new Date()
                  ? "Expired"
                  : s.status.toLowerCase()}{" "}
                series · best of {s.bestOf}
              </p>
              <DuelAvatars
                left={s.fromName ?? "Team"}
                right={s.toName ?? "Team"}
                team
              />
              <p className="my-4 text-center text-6xl font-semibold">
                <span className="text-accent">{s.record.wins}</span> –{" "}
                {s.record.losses}
              </p>
              <p className="ux-sub text-center">
                {s.category ?? "All categories"} · {s.record.draws} draws
              </p>
              {captain &&
                s.toId === d.team.id &&
                s.status === "PENDING" &&
                s.expiresAt > new Date() && (
                  <div className="mt-3 flex justify-center gap-2">
                    <Action
                      action="team-series-accept"
                      target={s.id}
                      buttonClass="ux-button"
                    >
                      Accept series
                    </Action>
                    <Action action="team-series-decline" target={s.id}>
                      Decline
                    </Action>
                  </div>
                )}
              <Link
                className="ux-button outline mt-4"
                href={
                  url("rivalry") +
                  "&opponent=" +
                  (s.fromId === d.team.id ? s.toId : s.fromId)
                }
              >
                The rivalry
              </Link>
            </div>
          ))}
          {captain && d.members.length===d.team.size &&
            allTeams
              .filter((t) => t.id !== d.team.id && t.members.length===d.team.size)
              .map((t) => (
                <details className="ux-panel mt-3" key={t.id}>
                  <summary className="cursor-pointer">
                    Challenge {t.name}
                  </summary>
                  <SeriesForm
                    teamId={d.team.id}
                    target={t.id}
                    name={t.name}
                    ownName={d.team.name}
                  />
                </details>
              ))}
        </section>
      )}
      {view === "rivalry" &&
        (() => {
          const opponent = searchParams.opponent,
            history = lifetimeSeries.filter(
              (s) => s.fromId === opponent || s.toId === opponent
            ),
            won = history.filter(
              (s) =>
                s.record.complete &&
                (s.fromId === d.team.id ? s.record.wins : s.record.losses) >
                  s.bestOf / 2
            ).length,
            lost = history.filter(
              (s) =>
                s.record.complete &&
                (s.fromId === d.team.id ? s.record.losses : s.record.wins) >
                  s.bestOf / 2
            ).length;
          return (
            <section className="mt-4">
              <h2 className="text-2xl">The rivalry.</h2>
              <div className="ux-dark mt-3">
                <p className="ux-kicker text-accent">
                  {d.team.name} VS{" "}
                  {allTeams.find((t) => t.id === opponent)?.name ??
                    "your opponent"}
                </p>
                <div className="mt-6 flex justify-between">
                  <div>
                    <p className="ux-number text-accent">{won}</p>
                    <p className="ux-sub mt-2">Series wins</p>
                  </div>
                  <div className="text-right">
                    <p className="ux-number">{lost}</p>
                    <p className="ux-sub mt-2">Series wins</p>
                  </div>
                </div>
                <SplitBar left={won} right={lost} dark />
                <p className="mt-4 text-center font-bold">
                  Neither squad will let this go.
                </p>
                <p className="ux-sub mt-3 text-center">
                  {history.length} series across your shared history
                </p>
              </div>
              <Link href={url("series")} className="ux-button dark mt-3">
                Run it back
              </Link>
            </section>
          );
        })()}
      {view === "recap" && (
        <section className="ux-dark mt-4">
          <div className="flex justify-between">
            <p className="text-lg font-bold text-accent">Wrong.</p>
            <p className="ux-kicker text-paper/70">Weekly squad recap</p>
          </div>
          <h2 className="mt-5 text-2xl">Well, that happened.</h2>
          <p className="ux-number mt-5 text-accent">{standing ? "#"+standing : "Unranked"}</p>
          <p className="mt-4">
            {d.team.name} · {d.team.size}-player division.
          </p>
          <hr className="ux-divider" />
          <div className="ux-feature-grid">
            {[
              [formatEdge(activity?.weeklyEdge ?? 0), "Edge earned"],
              [
                activity?.weeklyAccuracy === null
                  ? "—"
                  : (activity?.weeklyAccuracy ?? 0) + "%",
                "Accuracy",
              ],
              [
                (activity?.fullDays.filter(
                  (day) => new Date(day) >= activity.weekStart
                ).length ?? 0) + "/7",
                "Full participation days",
              ],
              [
                activity?.weekly.filter(
                  (q) => new Set(q.calls.map((p) => p.answer)).size > 1
                ).length ?? 0,
                "Opposing calls",
              ],
            ].map(([n, label]) => (
              <div className="ux-feature dark" key={label}>
                <p className="text-xl font-semibold">{n}</p>
                <p className="ux-sub mt-4">{label}</p>
              </div>
            ))}
          </div>
          {card && (
            <div className="ux-feature lime mt-3 text-ink">
              <UIIcon name="backpack" />
              <h3 className="mt-3 text-xl">{card.name}.</h3>
              <p className="mt-3 text-sm">{card.copy}</p>
            </div>
          )}
          <h3 className="my-5 text-center text-xl">Same time next week?</h3>
          <RecordShare
            title="Well, that happened."
            metric={formatEdge(activity?.weeklyEdge ?? 0)}
            context={`${d.team.name} · shared Edge this week`}
            username={u?publicUsername(u):"anonymous"}
            punchline="Same time next week?"
          />
        </section>
      )}
    </div>
  );
}

