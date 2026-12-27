import { teamActivity } from "@/lib/social/activity";
import { RANKS, seasonKey, matchups } from "@/lib/social/rules";
import { UIIcon } from "./ApprovedUI";
import { momentCopy } from "@/lib/social/personality";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { friendIds } from "@/lib/social/data";
export async function AroundYou({ userId }: { userId: string }) {
  const ids = await friendIds(userId);
  const preferences = await prisma.socialPreference.findMany({
    where: { userId: { in: ids }, activity: true },
  });
  const [events, inbox] = await Promise.all([
    prisma.playerHonor.findMany({
      where: {
        userId: { in: preferences.map((p) => p.userId) },
        createdAt: { gte: new Date(Date.now() - 7 * 86400000) },
      },
      orderBy: { createdAt: "desc" },
      take: 8,
    }),
    prisma.socialNotification.count({ where: { userId, readAt: null } }),
  ]);
  const players = await prisma.user.findMany({
    where: { id: { in: events.map((e) => e.userId) } },
    select: { id: true, username: true },
  });
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7));
  const previousWeek = await prisma.prediction.count({
    where: {
      userId,
      score: { not: null },
      resolvedAt: { gte: new Date(+end - 7 * 86400000), lt: end },
    },
  });
  const challenges = await prisma.challenge.findMany({
    where: {
      toId: userId,
      fromId: { in: ids },
      status: "PENDING",
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
    take: 4,
  });
  const openQuestions = await prisma.question.findMany({
    where: {
      id: { in: challenges.map((c) => c.questionId) },
      status: "PENDING",
      publishDate: { lte: new Date() },
      OR: [
        { closesToPredictionsAt: { gt: new Date() } },
        { closesToPredictionsAt: null, resolutionDate: { gt: new Date() } },
      ],
    },
    select: { id: true },
  });
  const eligibleChallenges = challenges.filter((c) =>
    openQuestions.some((q) => q.id === c.questionId),
  );
  const cards = [
    ...eligibleChallenges.map((e) => ({
      id: e.id,
      kind: "INCOMING CHALLENGE",
      title: "You’ve been called out.",
      metric: "VS",
      text: momentCopy(
        "challenge",
        e.id,
        new Date().toISOString().slice(0, 10),
      ),
      action: "Accept challenge",
      href: `/challenges#challenge-${e.id}`,
    })),
    ...events.map((e) => ({
      id: e.id,
      kind: "NEW HONOR",
      title: e.title,
      metric: "✦",
      text: `@${players.find((p) => p.id === e.userId)?.username ?? ""} · ${e.description}`,
      action: "View player",
      href: `/players/${e.userId}`,
    })),
    ...(previousWeek
      ? [
          {
            id: "week",
            kind: "WEEKLY SHOWDOWN",
            title: "The receipts are in.",
            metric: String(previousWeek),
            text: "Your settled calls from last week. A competitive record worth revisiting.",
            action: "See your week",
            href: "/recap",
          },
        ]
      : []),
  ];
  const memberships = await prisma.teamMember.findMany({
    where: { userId, season: seasonKey() },
    select: { teamId: true, team: { select: { name: true, size: true } } },
  });
  for (const m of memberships) {
    const activity = await teamActivity(m.teamId);
    if (!activity) continue;
    const complete = activity.progress.filter(
      (p) => p.target > 0 && p.count >= p.target,
    ).length;
    if (
      complete &&
      complete < m.team.size &&
      activity.progress.length === m.team.size
    )
      cards.push({
        id: "squad:" + m.teamId,
        kind: "SQUAD ACTIVITY",
        title: "The squad is waiting.",
        metric: `${complete}/${m.team.size}`,
        text: `${m.team.name} · ${complete} players have finished their daily calls.`,
        action: "View lineup",
        href: `/teams/${m.teamId}`,
      });
  }
  const promotions = await prisma.rankEvent.findMany({
    where: {
      userId,
      isPromotion: true,
      rank: {gt:0},
      createdAt: { gte: new Date(Date.now() - 7 * 86400000) },
    },
    orderBy: { createdAt: "desc" },
    take: 1,
  });
  for (const e of promotions)
    cards.push({
      id: e.id,
      kind: "COMPETITIVE DISTINCTION",
      title: "You’ve been promoted.",
      metric: RANKS[e.rank] ?? "New distinction",
      text: "Reality recognizes the record. Your earned promotion is ready to revisit.",
      action: "View distinction",
      href: "/dashboard",
    });
  const recentCalls = ids.length
    ? await prisma.prediction.findMany({
        where: {
          userId: { in: [userId, ...ids] },
          score: { not: null },
          resolvedAt: { gte: new Date(Date.now() - 7 * 86400000) },
        },
        select: {
          userId: true,
          questionId: true,
          confidence: true,
          answer: true,
          score: true,
          createdAt: true,
          resolvedAt: true,
        },
      })
    : [];
  for (const id of ids.slice(0, 8)) {
    const recent = matchups(
        recentCalls.filter((p) => p.userId === userId),
        recentCalls.filter((p) => p.userId === id),
      )
        .filter((m) => !m.pending)
        .slice(-5),
      wins = recent.filter((m) => m.winner === "left").length;
    if (recent.length === 5 && wins >= 4)
      cards.push({
        id: "rivalry:" + id,
        kind: "RIVALRY",
        title: "Rivalry momentum.",
        metric: `${wins}–${recent.filter((m) => m.winner === "right").length}`,
        text: `You’ve won ${wins} of your last five settled matchups this week.`,
        action: "View rivalry",
        href: `/rivalries/${id}`,
      });
  }
  return (
    <section className="around-you mt-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-2xl font-bold">Around you.</h2>
        <Link className="text-sm underline" href="/notifications">
          {inbox ? `${inbox} unread` : "Inbox"}
        </Link>
      </div>
      {cards.length ? (
        <div data-craft-carousel className="around-carousel">
          {cards.map((c, i) => (
            <article className={`around-moment tone-${c.kind === "INCOMING CHALLENGE" ? 1 : c.kind === "SQUAD ACTIVITY" ? 2 : c.kind === "RIVALRY" ? 0 : i % 3}`} key={c.id}>
              <div className="flex justify-between items-center gap-3">
                <p className="ux-kicker">{c.kind}</p>
                <UIIcon
                  name={
                    c.kind === "SQUAD ACTIVITY"
                      ? "users"
                      : c.kind === "RIVALRY"
                        ? "swords"
                        : c.kind === "NEW HONOR"
                          ? "trophy"
                          : "target"
                  }
                  className="h-6 w-6 shrink-0"
                />
              </div>
              <h3>{c.title}</h3>
              <strong
                style={{
                  fontSize: c.metric.length > 8 ? 32 : 72,
                  overflowWrap: "anywhere",
                }}
              >
                {c.metric}
              </strong>
              <p>{c.text}</p>
              <Link className="ux-button" href={c.href}>
                {c.action}
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="first-rival">
          <p className="ux-kicker text-accent">{ids.length ? "YOUR NEXT MATCHUP" : "RECRUIT YOUR FIRST RIVAL"}</p>
          <h3>Everybody knows that one person.</h3>
          <div className="first-rival-art" aria-hidden="true">
            <span>YOU</span>
            <b>VS</b>
            <span>?</span>
          </div>
          <p>The one who’s never wrong. Allegedly.</p>
          <Link className="ux-button mt-5" href="/friends?tab=find">
            {ids.length ? "Find your next matchup" : "Send an invitation"}
          </Link>
        </div>
      )}
    </section>
  );
}

