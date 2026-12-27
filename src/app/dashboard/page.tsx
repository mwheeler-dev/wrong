import {UIIcon} from "@/components/ApprovedUI";
import { ResolutionCeremony } from "@/components/ResolutionCeremony";
import { publicUsername } from "@/lib/usernames";
import { ExperienceEmpty } from "@/components/ExperienceEmpty";
import {readDailyProgress} from "@/lib/daily";
import { participationHistory } from "@/lib/streaks";
import Link from "next/link";
import { CompetitiveRecord } from "@/components/CompetitiveRecord";
import { Identity } from "@/components/Identity";
import { syncIdentity } from "@/lib/social/data";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getUserTimezone } from "@/lib/session";
import { Streak } from "@/components/Streak";
import {
  PendingCarousel,
  type PendingItem,
} from "@/components/PendingCarousel";
import {
  startOfToday,
  endOfToday,
  startOfWeek,
  formatShortDate,
} from "@/lib/dates";
import { computeStreak } from "@/lib/streaks";

export const dynamic = "force-dynamic";

const DASHBOARD_RESOLVED_PREVIEW = 5;

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const timeZone = getUserTimezone(user);

  const predictions = await prisma.prediction.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      question: {
        select: {
          id: true,
          text: true,
          category: true,
          status: true,
          correctAnswer: true,
          resolutionDate: true,
        },
      },
      // Structured reasoning only; historical private notes stay in storage.
      reflection: {
        select: { reasoning: true },
      },
    },
  });

  const identity = await syncIdentity(user.id);
  const honors = await prisma.playerHonor.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  const rankEvent = await prisma.rankEvent.findFirst({
    where: { userId: user.id, isPromotion: true },
    orderBy: { createdAt: "desc" },
  });
  const resolved = predictions.filter((p) => p.score != null);
  const pending = predictions.filter((p) => p.score == null);

  const now = new Date();

  const allTimeScore = resolved.reduce((s, p) => s + (p.score ?? 0), 0);

  const correctCount = resolved.filter((p) => (p.score ?? 0) > 0).length;
  const accuracy =
    resolved.length === 0
      ? null
      : Math.round((correctCount / resolved.length) * 100);

  const daily = await readDailyProgress(user.id,timeZone,now);
  const streakStats = computeStreak(
    predictions.map((p) => p.createdAt),
    timeZone, now, daily.credits, daily.target,
  );

  // Pending → carousel items. Overdue = the question's resolution date is
  // already in the past. That's the user-visible signal of the bug Part 1
  // fixed; once an admin resolves, the carousel item moves to Resolved.
  const pendingItems: PendingItem[] = pending.map((p) => ({
    id: p.id,
    category: p.question.category,
    questionText: p.question.text,
    answer: p.answer,
    confidence: p.confidence,
    resolvesLabel: `resolves ${formatShortDate(
      p.question.resolutionDate,
      timeZone,
    )}`,
    overdue: p.question.resolutionDate < now,
  }));

  const resolvedPreview = resolved.slice(0, DASHBOARD_RESOLVED_PREVIEW);

  const aggregate = await prisma.prediction.groupBy({
    by: ["userId"],
    where: { score: { not: null } },
    _sum: { score: true },
  });
  const standing = resolved.length
    ? 1 + aggregate.filter((r) => (r._sum.score ?? 0) > allTimeScore).length
    : null;
  return (
    <div className="approved-ux ux-screen pb-12 identity-screen">
      {identity && (
        <Identity
          username={publicUsername(user)}
          accuracy={accuracy}
          standing={standing}
          streak={streakStats.streak}
          rank={identity.rank}
          title={identity.rankTitle}
          edge={allTimeScore}
          honors={honors.map((h) => ({
            ...h,
            createdAt: h.createdAt.toISOString(),
          }))}
          eventId={rankEvent?.id}
          memberSince={user.createdAt.toISOString()}
        />
      )}
      <CompetitiveRecord userId={user.id} username={publicUsername(user)} />
      <nav className="identity-destinations" aria-label="Your record">
        <Link href="/dashboard/thinking"><UIIcon name="brain" className="identity-destination-icon"/>
          <strong>Thinking Profile</strong>
          <span>How you arrive at your calls.</span>
          <b>›</b>
        </Link>
        <Link href="/dashboard/calibration"><UIIcon name="target" className="identity-destination-icon"/>
          <strong>Calibration</strong>
          <span>How well your confidence matches reality.</span>
          <b>›</b>
        </Link>
        <Link href="/dashboard/resolved"><UIIcon name="clock" className="identity-destination-icon"/>
          <strong>Prediction Record</strong>
          <span>Every call. Every receipt.</span>
          <b>›</b>
        </Link>
      </nav>
      <details className="identity-more">
        <summary>Participation and pending calls</summary>
        <Streak
          stats={streakStats}
          history={participationHistory(
            predictions.map((p) => p.createdAt),
            timeZone, now, daily.credits,
          )}
        />
        <section className="mt-10">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h2 className="display text-2xl sm:text-3xl">Pending</h2>
              <p className="text-sm text-muted">
                Predictions waiting on reality.
              </p>
            </div>
          </div>
          <div className="mt-3">
            <PendingCarousel items={pendingItems} />
          </div>
        </section>

        <section className="mt-10">
          <div className="flex items-baseline justify-between gap-3">
            <div>
              <h2 className="display text-2xl sm:text-3xl">Resolved</h2>
              <p className="text-sm text-muted">Reality has spoken.</p>
            </div>
            {resolved.length > DASHBOARD_RESOLVED_PREVIEW && (
              <Link
                href="/dashboard/resolved"
                className="text-sm font-semibold text-ink underline decoration-accent decoration-2 underline-offset-4 hover:text-ink/80"
              >
                View all ({resolved.length})
              </Link>
            )}
          </div>
          <div className="mt-3 space-y-2">
            <ResolutionCeremony
              username={publicUsername(user)}
              receipts={[...resolved]
                .sort(
                  (a, b) =>
                    +(b.resolvedAt ?? b.createdAt) -
                    +(a.resolvedAt ?? a.createdAt),
                )
                .slice(0, 5)
                .map((p) => ({
                  id: p.id,
                  text: p.question.text,
                  score: p.score!,
                }))}
            />
            {resolved.length === 0 && <ExperienceEmpty kind="resolved" />}
            {resolvedPreview.map((p) => {
              const positive = (p.score ?? 0) > 0;
              return (
                <div key={p.id} className="card">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pill">{p.question.category}</span>
                    <span
                      className={`display text-2xl ${
                        positive ? "text-good" : "text-bad"
                      }`}
                    >
                      {positive ? "+" : ""}
                      {p.score}
                    </span>
                  </div>
                  <p className="mt-2 font-semibold">{p.question.text}</p>
                  <p className="mt-1 text-sm text-muted">
                    You said <strong className="text-ink">{p.answer}</strong> @{" "}
                    {p.confidence}% · Reality said{" "}
                    <strong className="text-ink">
                      {p.question.correctAnswer}
                    </strong>
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </details>
    </div>
  );
}

