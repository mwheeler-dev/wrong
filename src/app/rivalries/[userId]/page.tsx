import {publicUsername} from "@/lib/usernames";
import {ExperienceEmpty} from "@/components/ExperienceEmpty";
import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { rivalryData, playerSummary } from "@/lib/social/data";
import { seasonKey } from "@/lib/social/rules";
import { Action } from "@/components/SocialActions";
import { RecordShare } from "@/components/RecordShare";
import {
  RivalryHero,
  RivalryTimeline,
  Radar,
  DuelAvatars,
} from "@/components/RivalryVisuals";
import { SeriesForm } from "@/components/SeriesForm";
import { SplitBar, UIIcon } from "@/components/ApprovedUI";
export const dynamic = "force-dynamic";
export default async function Rivalry({
  params,
  searchParams,
}: {
  params: { userId: string };
  searchParams: { tab?: string; period?: string; question?: string };
}) {
  const u = await getCurrentUser();
  if (!u) redirect(`/login?next=/rivalries/${params.userId}`);
  const [d, own] = await Promise.all([
    rivalryData(u.id, params.userId),
    playerSummary(u.id, true),
  ]);
  if (!d || !d.player || !own) notFound();
  const tab = [
      "battleground",
      "history",
      "minds",
      "series",
      "seasons",
      "result",
      "rituals",
    ].includes(searchParams.tab ?? "")
      ? searchParams.tab!
      : "matchup",
    period = searchParams.period ?? "lifetime",
    name = d.player.username;
  const matches = d.matches.filter(
      (m) =>
        period === "lifetime" ||
        (m.resolvedAt && seasonKey(m.resolvedAt) === period)
    ),
    resolved = matches.filter((m) => !m.pending),
    wins = resolved.filter((m) => m.winner === "left").length,
    losses = resolved.filter((m) => m.winner === "right").length,
    draws = resolved.length - wins - losses,
    pending = d.matches
      .filter((m) => m.pending)
      .sort((a, b) => +a.question.resolutionDate - +b.question.resolutionDate);
  const href = (t: string, p = period) =>
    `/rivalries/${params.userId}?tab=${t}&period=${p}`;
  let differential = 0;
  const timeline = [...resolved]
    .sort((a, b) => +(a.resolvedAt ?? 0) - +(b.resolvedAt ?? 0))
    .map((m) => ({
      ...m,
      value: (differential +=
        m.winner === "left" ? 1 : m.winner === "right" ? -1 : 0),
    }));
  const disagreement = resolved.filter(
      (m) => m.left.answer !== m.right.answer
    ).length,
    disagreementPct = resolved.length
      ? Math.round((disagreement / resolved.length) * 100)
      : null;
  const monthly = d.matches.filter(
      (m) =>
        !m.pending && m.resolvedAt && seasonKey(m.resolvedAt) === seasonKey()
    ),
    monthlyW = monthly.filter((m) => m.winner === "left").length,
    monthlyL = monthly.filter((m) => m.winner === "right").length;
  const active = d.series.find(
      (s) =>
        s.status === "ACTIVE" && !s.record.complete && s.expiresAt > new Date()
    ),
    result =
      resolved.find((m) => m.questionId === searchParams.question) ??
      resolved.at(-1);
  const categories = [...new Set(resolved.map((m) => m.question.category))].map(
    (category) => {
      const m = resolved.filter((m) => m.question.category === category);
      return {
        category,
        n: m.length,
        left: Math.round(
          (m.filter((m) => m.left.score! > 0).length / m.length) * 100
        ),
        right: Math.round(
          (m.filter((m) => m.right.score! > 0).length / m.length) * 100
        ),
      };
    }
  );
  return (
    <div className="approved-ux ux-screen">
      <Link href="/rivalries" className="ux-sub underline">
        Rivalries
      </Link>
      <h1 className="ux-title mt-3">
        You vs. {name} <UIIcon name="swords" className="inline h-5 w-5" />
      </h1>
      <RivalryHero name={name} wins={wins} losses={losses} draws={draws} href={href("series")} momentum={resolved.length ? `${resolved.slice(-5).filter(m=>m.winner==="left").length} ${resolved.slice(-5).filter(m=>m.winner==="left").length===1?"win":"wins"} in your last ${Math.min(5,resolved.length)} settled ${resolved.length===1?"matchup":"matchups"}.` : undefined} />
      <nav className="ux-tabs segment mt-3" aria-label="Rivalry sections">
        {[
          ["matchup", "Matchup"],
          ["battleground", "Pending"],
          ["history", "History"],
        ].map(([t, label]) => (
          <Link className={t === tab ? "selected" : ""} href={href(t)} key={t}>
            {label}
          </Link>
        ))}
      </nav>
      {tab === "matchup" && (
        <>
          {active && (
            <Link
              href={href("series")}
              className="mt-3 flex items-center justify-between rounded-2xl bg-accent p-3"
            >
              <div>
                <p className="ux-kicker">Active series</p>
                <p className="mt-1 text-xl">
                  {active.record.wins} – {active.record.losses}
                </p>
                <p className="mt-1 text-xs">
                  {Math.max(active.record.wins, active.record.losses) ===
                  Math.floor(active.bestOf / 2)
                    ? "One win away."
                    : `Best of ${active.bestOf}`}
                </p>
              </div>
              <UIIcon name="trophy" />
            </Link>
          )}
          <div className="ux-feature-grid mt-3">
            <Link className="ux-panel" href={href("minds")}>
              <UIIcon name="fingerprint" className="h-5 w-5 text-[#8bb900]" />
              <p className="mt-3 text-2xl">
                {disagreementPct === null ? "—" : disagreementPct + "%"}
              </p>
              <h2 className="mt-2 text-sm !font-bold">Different Minds</h2>
              <p className="ux-sub mt-2">Explore your matchup</p>
            </Link>
            <Link className="ux-dark" href={href("history")}>
              <UIIcon name="chart" className="h-5 w-5 text-accent" />
              <p className="mt-3 text-2xl text-accent">
                {differential > 0 ? "+" : ""}
                {differential}
              </p>
              <h2 className="mt-2 text-sm !font-bold">Your momentum</h2>
              <p className="ux-sub mt-2">Explore your history</p>
            </Link>
          </div>
          <Link
            className="ux-panel mt-3 flex items-center justify-between gap-3"
            href={href("seasons", seasonKey())}
          >
            <div className="flex items-center gap-3">
              <UIIcon name="clock" className="h-5 w-5 text-[#86b000]" />
              <div>
                <h2 className="text-base">
                  {new Date().toLocaleDateString("en-US", {
                    month: "long",
                    timeZone: "UTC",
                  })}{" "}
                  Showdown
                </h2>
                <p className="ux-sub mt-1">
                  {monthlyW > monthlyL
                    ? "You’re leading this month."
                    : monthlyW < monthlyL
                    ? "The comeback is waiting."
                    : "An even chapter."}
                </p>
              </div>
            </div>
            <span className="shrink-0 text-xl">
              {monthlyW} — {monthlyL}
            </span>
          </Link>
          <Link className="ux-button dark mt-3" href={href("series")}>
            <UIIcon name="swords" className="h-5 w-5 text-accent" />
            Challenge again
          </Link>
          <details className="mt-5">
            <summary className="cursor-pointer text-sm">The matchup</summary>
            {disagreementPct===null?<ExperienceEmpty kind="minds"/>:<div className="ux-panel mt-3">
              <h2 className="text-lg">Different minds.</h2>
              <div className="mt-4 flex items-center gap-4">
                <div
                  className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full p-2"
                  style={{
                    background: `conic-gradient(#b8f000 ${
                      (disagreementPct ?? 0) * 3.6
                    }deg,#0a0a0a 0)`,
                  }}
                >
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-2xl font-extrabold">
                    {disagreementPct === null ? "—" : disagreementPct + "%"}
                  </span>
                </div>
                <div>
                  <p className="font-semibold">
                    {disagreementPct === null
                      ? "Build your shared record."
                      : disagreementPct > 50
                      ? "You disagree more than you agree."
                      : "You see some things alike."}
                  </p>
                  <p className="ux-sub mt-2">
                    {disagreement} of {resolved.length} resolved shared
                    predictions had opposite answers.
                  </p>
                </div>
              </div>
            </div>}
            <h2 className="ux-section-heading">Where you have the Edge</h2>
            {categories.map((c) => (
              <div className="ux-panel mt-3" key={c.category}>
                <div className="flex justify-between text-xs">
                  <strong>
                    {c.category} · {c.n} calls
                  </strong>
                  <strong>
                    {c.left}% / {c.right}%
                  </strong>
                </div>
                <div className="mx-auto mt-3 flex h-2 max-w-[90%] justify-center gap-1">
                  <i
                    className="rounded-full bg-accent"
                    style={{ width: c.left / 2 + "%" }}
                  />
                  <i
                    className="rounded-full bg-ink"
                    style={{ width: c.right / 2 + "%" }}
                  />
                </div>
              </div>
            ))}
          </details>
        </>
      )}
      {tab === "battleground" && (
        <>
          <h2 className="ux-section-heading">
            The Battleground.{" "}
            <UIIcon name="swords" className="inline h-5 w-5" />
          </h2>
          <div className="ux-dark">
            <p className="ux-kicker text-paper/70">Unsettled matchups</p>
            <p className="ux-number mt-3 text-accent">{pending.length}</p>
            <div className="ux-feature-grid mt-4">
              {[
                [
                  "Your potential Edge",
                  pending.reduce((s, m) => s + m.left.confidence, 0),
                ],
                [
                  "Their potential Edge",
                  pending.reduce((s, m) => s + m.right.confidence, 0),
                ],
              ].map(([label, n]) => (
                <div className="ux-feature dark" key={label}>
                  <p className="text-lg font-bold">+{n}</p>
                  <p className="mt-3 text-xs text-paper/70">{label}</p>
                </div>
              ))}
            </div>
          </div>
          <h2 className="ux-section-heading">Next to be settled</h2>
          {pending.map((m) => (
            <div className="ux-panel mt-3" key={m.questionId}>
              <div className="flex justify-between gap-3">
                <span className="ux-kicker font-bold text-muted">
                  {m.question.category}
                </span>
                <span className="text-xs">
                  Expected{" "}
                  {m.question.resolutionDate.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </span>
              </div>
              <p className="my-4 font-semibold">{m.question.text}</p>
              <div className="ux-feature-grid">
                <div className="ux-feature lime">
                  <p className="text-xs">You</p>
                  <p className="my-3 text-2xl">{m.left.answer}</p>
                  <p>{m.left.confidence}%</p>
                </div>
                <div className="ux-feature !bg-ink text-paper">
                  <p className="break-all text-xs">{name}</p>
                  <p className="my-3 text-2xl">{m.right.answer}</p>
                  <p className="font-bold text-accent">{m.right.confidence}%</p>
                </div>
              </div>
            </div>
          ))}
          {!pending.length && (
            <p className="ux-panel mt-3">
              No shared unsettled calls. Your next disagreement starts in Play.
            </p>
          )}
        </>
      )}
      {tab === "history" && (
        <div className="mt-4">
          <RivalryTimeline
            name={name}
            wins={wins}
            losses={losses}
            values={timeline.map((m) => ({ id: m.questionId, value: m.value }))}
          />
          <Link href={href("seasons")} className="ux-button outline mt-3">
            Every chapter counts
          </Link>
          <h2 className="ux-section-heading">Settled matchups</h2>
          {[...resolved]
            .sort((a, b) => +(b.resolvedAt ?? 0) - +(a.resolvedAt ?? 0))
            .map((m) => (
              <Link
                className="ux-panel mt-3 block"
                href={href("result") + `&question=${m.questionId}`}
                key={m.questionId}
              >
                <p className="ux-kicker text-muted">
                  {m.winner === "draw"
                    ? "Draw"
                    : m.winner === "left"
                    ? "You won the matchup"
                    : "They won the matchup"}
                </p>
                <h3 className="mt-3 font-bold">{m.question.text}</h3>
                <p className="mt-3 text-sm">
                  You {m.left.score! > 0 ? "+" : ""}
                  {m.left.score} · {name} {m.right.score! > 0 ? "+" : ""}
                  {m.right.score} Edge
                </p>
              </Link>
            ))}
        </div>
      )}
      {tab === "series" && (
        <div className="mt-4">
          {d.series.map((s) => (
            <div id={`series-${s.id}`} key={s.id} className="ux-dark mb-3 scroll-mt-24">
              <p className="ux-kicker text-accent">
                {s.record.complete
                  ? "Completed series"
                  : s.expiresAt < new Date()
                  ? "Expired series"
                  : s.status.toLowerCase() + " series"}{" "}
                · best of {s.bestOf}
              </p>
              <DuelAvatars left="You" right={name} />
              <p className="text-center text-7xl font-semibold">
                <span className="text-accent">{s.record.wins}</span>
                <span className="mx-4 text-[#777]">–</span>
                {s.record.losses}
              </p>
              <div className="mt-6 flex gap-1">
                {s.record.played.map((id, i) => {
                  const m = d.matches.find((m) => m.questionId === id);
                  return (
                    <span
                      key={id}
                      className={`flex-1 rounded-lg p-2 text-center font-bold ${
                        m?.winner === "left"
                          ? "bg-accent text-ink"
                          : m?.winner === "right"
                          ? "bg-white text-ink"
                          : "bg-[#333]"
                      }`}
                    >
                      {m?.winner === "draw"
                        ? "D"
                        : m?.winner === "left"
                        ? "W"
                        : "L"}
                    </span>
                  );
                })}
              </div>
              <p className="mt-4 text-center font-semibold text-accent">
                First to {Math.floor(s.bestOf / 2) + 1} decisive wins.
              </p>
              <p className="ux-sub mt-3 text-center">
                {s.record.draws} draws · {s.category ?? "All categories"} ·
                expires{" "}
                {s.expiresAt.toLocaleDateString("en-US", { timeZone: "UTC" })}
              </p>
              {s.status === "PENDING" &&
                s.toId === u.id &&
                s.expiresAt > new Date() && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Action
                      action="series-accept"
                      target={params.userId}
                      id={s.id}
                    >
                      Accept series
                    </Action>
                    <Action
                      action="series-decline"
                      target={params.userId}
                      id={s.id}
                    >
                      Decline
                    </Action>
                  </div>
                )}
            </div>
          ))}
          <SeriesForm target={params.userId} name={name} />
        </div>
      )}
      {tab === "minds" && (
        <div className="mt-4">
          <div className="ux-dark">
            <p className="ux-kicker text-accent">Intellectual fingerprints</p>
            <h2 className="mt-5 text-2xl">Two different minds.</h2>
            {d.player.thinking && own.thinking ? (
              <>
                <Radar
                  labels={[
                    "Research",
                    "Experience",
                    "Intuition",
                    "Accuracy",
                    "Confidence",
                    "Calibration",
                  ]}
                  left={[
                    ...own.thinking.map((t) => t.usage),
                    own.accuracy ?? 0,
                    own.averageConfidence ?? 0,
                    100 -
                      Math.abs(
                        (own.averageConfidence ?? 0) - (own.accuracy ?? 0)
                      ),
                  ]}
                  right={[
                    ...d.player.thinking.map((t) => t.usage),
                    d.player.accuracy ?? 0,
                    d.player.averageConfidence ?? 0,
                    100 -
                      Math.abs(
                        (d.player.averageConfidence ?? 0) -
                          (d.player.accuracy ?? 0)
                      ),
                  ]}
                  rightName={name}
                />
                <hr className="ux-divider" />
                <div className="ux-feature-grid">
                  <div className="ux-feature lime text-ink">
                    <UIIcon name="brain" />
                    <p className="mt-3">You</p>
                    <p className="mt-3 text-2xl">{own.thinking[0].usage}%</p>
                    <p className="mt-3 text-xs">
                      Research-tagged resolved calls
                    </p>
                  </div>
                  <div className="ux-feature dark">
                    <UIIcon name="bolt" className="h-5 w-5 text-accent" />
                    <p className="mt-3 break-all">{name}</p>
                    <p className="mt-3 text-2xl">
                      {d.player.thinking[2].usage}%
                    </p>
                    <p className="mt-3 text-xs">
                      Intuition-tagged resolved calls
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-xs text-paper/70">
                  You: {own.samples} resolved calls. {name}: {d.player.samples}.
                  Axes use 0–100. Calibration is 100 minus the absolute gap
                  between confidence and accuracy. Reasoning tags can overlap;
                  usage need not sum to 100.
                </p>
              </>
            ) : (
              <p className="mt-5 text-paper/70">
                {name} has not opted into aggregate thinking sharing. Written
                private account details are never shared.
              </p>
            )}
          </div>
          <div className="ux-panel mt-4">
            <h2 className="text-lg">Different minds.</h2>
            <p className="ux-number mt-4">
              {disagreementPct === null ? "—" : disagreementPct + "%"}
            </p>
            <p className="ux-sub mt-3">
              Opposite answers on {disagreement} of {resolved.length} resolved
              shared predictions.
            </p>
          </div>
        </div>
      )}
      {tab === "seasons" && (
        <section className="mt-4">
          <h2 className="text-2xl">Every chapter counts.</h2>
          <nav className="ux-tabs segment my-3">
            <Link
              className={period !== "lifetime" ? "selected" : ""}
              href={href("seasons", seasonKey())}
            >
              This month
            </Link>
            <Link
              className={period === "lifetime" ? "selected" : ""}
              href={href("seasons", "lifetime")}
            >
              Lifetime
            </Link>
          </nav>
          <RivalryHero
            name={name}
            wins={wins}
            losses={losses}
            label={
              period === "lifetime"
                ? "Lifetime rivalry"
                : new Date(period + "-01T12:00:00Z").toLocaleDateString(
                    "en-US",
                    { month: "long", timeZone: "UTC" }
                  ) + " Showdown"
            }
          />
          <h2 className="ux-section-heading">Past chapters</h2>
          {Array.from(
            new Set(
              d.matches.flatMap((m) =>
                m.resolvedAt ? [seasonKey(m.resolvedAt)] : []
              )
            )
          )
            .sort()
            .reverse()
            .map((month) => {
              const m = d.matches.filter(
                  (m) =>
                    !m.pending &&
                    m.resolvedAt &&
                    seasonKey(m.resolvedAt) === month
                ),
                w = m.filter((m) => m.winner === "left").length,
                l = m.filter((m) => m.winner === "right").length;
              return (
                <Link
                  href={href("seasons", month)}
                  className="ux-panel mt-3 flex items-center justify-between gap-3"
                  key={month}
                >
                  <div>
                    <h3>
                      {new Date(month + "-01T12:00:00Z").toLocaleDateString(
                        "en-US",
                        { month: "long", year: "numeric", timeZone: "UTC" }
                      )}
                    </h3>
                    <p className="ux-sub mt-2">
                      {w > l
                        ? "You took the month"
                        : w < l
                        ? name + " took the month"
                        : "An even chapter"}
                    </p>
                  </div>
                  <span className="text-xl">
                    {w} — {l}
                  </span>
                </Link>
              );
            })}
        </section>
      )}
      {tab === "result" && result && (
        <section className="ux-dark mt-4 matchup-ceremony">
          <p className="ux-kicker text-accent">Rivalry update</p>
          <div className="mx-auto my-12 flex h-36 w-36 items-center justify-center rounded-full bg-accent text-ink shadow-[0_0_0_20px_#b8f00012,0_0_0_45px_#b8f00008]">
            <UIIcon
              name={result.left.score! > 0 ? "check" : "swords"}
              className="h-24 w-24"
            />
          </div>
          <h2 className="mt-12 text-center text-2xl">Reality has spoken.</h2>
          <p className="mt-3 text-center text-4xl font-semibold text-accent">
            {result.left.score! === result.right.score! ? "Honors even.":result.left.score! > result.right.score! ? "You got them this time.":"They got you this time."}
          </p>
          <div className="mt-4 rounded-2xl bg-[#222] p-3">
            <p className="font-bold">{result.question.text}</p>
            <hr className="ux-divider" />
            <div className="flex justify-between">
              <div>
                <p className="ux-sub">You</p>
                <p className="mt-3 text-2xl text-accent">
                  {result.left.score! > 0 ? "+" : ""}
                  {result.left.score}
                </p>
                <p className="mt-4 text-xs">
                  {result.left.answer} · {result.left.confidence}%
                </p>
              </div>
              <div className="text-right">
                <p className="ux-sub">{name}</p>
                <p className="mt-3 text-2xl">
                  {result.right.score! > 0 ? "+" : ""}
                  {result.right.score}
                </p>
                <p className="mt-4 text-xs">
                  {result.right.answer} · {result.right.confidence}%
                </p>
              </div>
            </div>
          </div>
          <p className="mt-4 text-center text-5xl">
            <span className="text-accent">{wins}</span> – {losses}
          </p>
          <p className="ux-sub mt-2 text-center">Updated rivalry record</p>
          <h3 className="mt-5 text-lg">Give credit where it’s due.</h3>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {["Respect", "Good Call", "Run It Back"].map((kind) => (
              <Action
                key={kind}
                action="gesture"
                kind={kind}
                questionId={result.questionId}
                target={params.userId}
              >
                {kind}
              </Action>
            ))}
          </div>
          <Link href={href("series")} className="ux-button mt-4">
            Challenge again
          </Link>
        </section>
      )}
      <p className="ux-sub mt-5">
        Higher earned Edge wins a matchup; equal Edge is a draw. Matchup wins
        and factual correctness are different measures.
      </p>
      <div className="mt-4">
        <RecordShare
          title="Receipts"
          metric={`${wins}–${losses}`}
          context={`${resolved.length} settled matchups · ${draws} draws`}
          username={publicUsername(u)}
          punchline="The numbers are starting to get personal."
          wins={wins}
          losses={losses}
          draws={draws}
          lime
        />
      </div>
    </div>
  );
}
