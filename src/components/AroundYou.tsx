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
  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="!text-lg">Around you.</h2>
        <Link className="text-sm underline" href="/notifications">
          {inbox ? `${inbox} unread` : "Inbox"}
        </Link>
      </div>
      <div data-craft-carousel className="mt-3 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2">
        {previousWeek > 0 && (
          <Link
            href="/recap"
            className="min-w-[160px] max-w-[200px] shrink-0 rounded-2xl bg-accent p-3"
          >
            <p className="text-lg font-semibold">Your week.</p>
            <p className="mt-5 text-2xl">{previousWeek} calls</p>
            <p className="mt-4 text-xs">Weekly recap ready</p>
          </Link>
        )}
        {events.map((e) => (
          <Link
            href={`/rivalries/${e.userId}`}
            key={e.id}
            className="ux-panel min-w-[160px] max-w-[200px] shrink-0"
          >
            <p className="text-sm break-all">
              @{players.find((p) => p.id === e.userId)?.username ?? "player"}
            </p>
            <p className="display mt-3 text-2xl">{e.title}</p>
            <p className="mt-2 text-sm text-muted">{e.description}</p>
          </Link>
        ))}
        <Link
          href="/friends"
          className="ux-dark min-w-[160px] max-w-[200px] shrink-0"
        >
          <p className="!text-lg">Your people. Your rivalries.</p>
          <p className="mt-3 text-sm">
            {ids.length
              ? `${ids.length} friends · see who thinks differently`
              : "Invite the friend who always has an opinion."}
          </p>
        </Link>
        <Link href="/challenges" className="card min-w-[200px] shrink-0">
          <p className="!text-lg">Settle a disagreement.</p>
          <p className="mt-3 text-sm text-muted">
            Your incoming and settled challenges.
          </p>
        </Link>
      </div>
    </section>
  );
}
