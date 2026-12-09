import { prisma } from "@/lib/prisma";
import { countTodaysPredictions } from "@/lib/daily";
import { resolveTimezone } from "@/lib/timezone";
import { seasonKey } from "./rules";
import { teamData } from "./teams";
export async function teamActivity(teamId: string, season = seasonKey()) {
  const d = await teamData(teamId, season);
  if (!d) return null;
  const members = await prisma.user.findMany({
    where: { id: { in: d.members.map((m) => m.id) } },
    select: { id: true, username: true, timezone: true },
  });
  const progress = await Promise.all(
    members.map(async (m) => {
      const [count, available] = await Promise.all([
        countTodaysPredictions(m.id, resolveTimezone(m.timezone)),
        prisma.question.count({
          where: {
            publishDate: { lte: new Date() },
            status: "PENDING",
            predictions: { none: { userId: m.id } },
            OR: [
              { closesToPredictionsAt: { gt: new Date() } },
              {
                closesToPredictionsAt: null,
                resolutionDate: { gt: new Date() },
              },
            ],
          },
        }),
      ]);
      return {
        id: m.id,
        username: m.username,
        count,
        target: Math.min(10, count + available),
      };
    })
  );
  const fullDays: string[] = [];
  if (d.team.members.length === d.team.size) {
    const first = new Date(Math.max(...d.team.members.map((m) => +m.joinedAt))),
      end = new Date();
    end.setUTCHours(0, 0, 0, 0);
    first.setUTCHours(0, 0, 0, 0);
    first.setUTCDate(first.getUTCDate() + 1);
    for (let day = +first; day < +end; day += 86400000) {
      const start = new Date(day),
        finish = new Date(day + 86400000),
        key = start.toISOString().slice(0, 10),
        pool = await prisma.question.count({
          where: {
            publishDate: { lt: finish },
            OR: [
              { closesToPredictionsAt: { gt: start } },
              { closesToPredictionsAt: null, resolutionDate: { gt: start } },
            ],
          },
        }),
        target = Math.min(10, pool);
      if (
        target > 0 &&
        d.members.every(
          (m) =>
            d.eligible.filter(
              (p) =>
                p.userId === m.id &&
                p.createdAt >= start &&
                p.createdAt < finish
            ).length >= target
        )
      )
        fullDays.push(key);
    }
  }
  let streak = 0;
  const yesterday = new Date();
  yesterday.setUTCHours(0, 0, 0, 0);
  for (
    let date = +yesterday - 86400000;
    fullDays.includes(new Date(date).toISOString().slice(0, 10));
    date -= 86400000
  )
    streak++;
  const weekStart = new Date();
  weekStart.setUTCHours(0, 0, 0, 0);
  weekStart.setUTCDate(
    weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7)
  );
  const weekly = d.competitive.filter((q) =>
      q.calls.every((p) => p.resolvedAt && p.resolvedAt >= weekStart)
    ),
    weeklyCalls = weekly.flatMap((q) => q.calls),
    categories = [...new Set(d.competitive.map((q) => q.question.category))]
      .map((category) => {
        const calls = d.competitive
          .filter((q) => q.question.category === category)
          .flatMap((q) => q.calls);
        return {
          category,
          samples: calls.length,
          accuracy: Math.round(
            (calls.filter((p) => p.score! > 0).length / calls.length) * 100
          ),
        };
      })
      .sort((a, b) => b.accuracy - a.accuracy);
  return {
    progress,
    fullDays,
    streak,
    categories,
    weekly,
    weeklyEdge: weeklyCalls.reduce((s, p) => s + p.score!, 0),
    weeklyAccuracy: weeklyCalls.length
      ? Math.round(
          (weeklyCalls.filter((p) => p.score! > 0).length /
            weeklyCalls.length) *
            100
        )
      : null,
    weekStart,
  };
}
