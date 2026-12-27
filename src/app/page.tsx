import {publicUsername} from "@/lib/usernames";
import Link from "next/link";
import { PublicHome } from "@/components/PublicHome";
import { prisma } from "@/lib/prisma";
import { readDailyProgress } from "@/lib/daily";
import { getUserTimezone } from "@/lib/session";
import { AroundYou } from "@/components/AroundYou";
import { playerSummary } from "@/lib/social/data";
import { seasonKey } from "@/lib/social/rules";
import { HomeDemo } from "@/components/HomeDemo";
import { getCurrentUser } from "@/lib/session";

export default async function LandingPage() {
  const user = await getCurrentUser();
  if (user) {
    const [progress, identity, teams, results] = await Promise.all([
      readDailyProgress(user.id, getUserTimezone(user)),
      playerSummary(user.id),
      prisma.teamMember.findMany({
        where: { userId: user.id, season: seasonKey() },
        include: { team: true },
      }),
      prisma.prediction.findMany({
        where: { userId: user.id, score: { not: null } },
        include: { question: { select: { text: true } } },
        orderBy: { resolvedAt: "desc" },
        take: 3,
      }),
    ]);
    return (
      <div className="wrap-wide py-8">
        <p className="label">Your daily reality check</p>
        <h1 className="display mt-3 text-5xl">Make today’s calls.</h1>
        <div className="streak-card mt-5 p-6">
          <p className="label text-accent">
            @{publicUsername(user)} · {identity?.rankTitle}
          </p>
          <p className="display mt-4 text-7xl">
            {progress.target?progress.count:"—"}
            <span className="text-3xl text-paper/50">{progress.target ? " / "+progress.target : " calls available"}</span>
          </p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-paper/20">
            <div
              className="h-full bg-accent"
              style={{ width: (progress.target?Math.min(100, progress.count / progress.target * 100):0) + "%" }}
            />
          </div>
          <p className="mt-3 text-paper/70">
            {progress.available === 0
              ? (progress.count ? "All available calls are in. Streak secured." : "No calls available right now. Check back as reality unfolds.")
              : "Your confidence. Your call. Your Edge."}
          </p>
          <Link
            href={progress.available === 0 ? "/dashboard" : "/play"}
            className="btn-accent mt-5"
          >
            {progress.available === 0 ? "See your record" : "Play today"}
          </Link>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Link className="card" href="/leaderboards">
            <p className="label">Lifetime Edge</p>
            <p className="display mt-2 text-4xl">{identity?.edge ?? 0}</p>
            <p className="mt-2 text-sm text-muted">See your standing</p>
          </Link>
          <Link className="card" href="/dashboard">
            <p className="label">Your judgment</p>
            <p className="display mt-2 text-4xl">
              {identity?.accuracy === null
                ? "—"
                : `${identity?.accuracy ?? 0}%`}
            </p>
            <p className="mt-2 text-sm text-muted">
              {identity?.samples ?? 0} resolved calls
            </p>
          </Link>
        </div>
        <AroundYou userId={user.id} />
        {teams.length > 0 && (
          <section className="mt-6">
            <h2 className="display text-3xl">Your lineup</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {teams.map((m) => (
                <Link
                  className="card bg-accent"
                  key={m.id}
                  href={`/teams/${m.teamId}`}
                >
                  <p className="label">{m.division.toLowerCase()} HQ</p>
                  <p className="display mt-3 text-3xl break-words">
                    {m.team.emblem} {m.team.name}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
        {results.length > 0 && (
          <section className="mt-6">
            <h2 className="display text-3xl">Reality has spoken.</h2>
            {results.map((p) => (
              <Link
                key={p.id}
                href="/dashboard/resolved"
                className="card mt-3 flex items-center justify-between gap-4"
              >
                <p className="font-bold">{p.question.text}</p>
                <span className="display shrink-0 text-3xl">
                  {p.score! > 0 ? "+" : ""}
                  {p.score}
                </span>
              </Link>
            ))}
          </section>
        )}
      </div>
    );
  }
  return <PublicHome />;
}

