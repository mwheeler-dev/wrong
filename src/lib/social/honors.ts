import { prisma } from "@/lib/prisma";
import { teamData } from "./teams";
import { teamActivity } from "./activity";
import { seasonKey } from "./rules";
export async function syncTeamHonors(teamId: string) {
  const [d, activity, awards] = await Promise.all([
    teamData(teamId),
    teamActivity(teamId),
    prisma.seasonAward.findMany({
      where: { teamId },
      orderBy: { season: "asc" },
    }),
  ]);
  if (!d || !activity) return [];
  let championshipRun = 0,
    bestRun = 0,
    previous = -Infinity;
  for (const a of awards) {
    const date = new Date(a.season + "-01T00:00:00Z"),
      index = date.getUTCFullYear() * 12 + date.getUTCMonth();
    championshipRun = index === previous + 1 ? championshipRun + 1 : 1;
    bestRun = Math.max(bestRun, championshipRun);
    previous = index;
  }
  const weekGroups = new Map<string, typeof d.competitive>();
  for (const q of d.competitive) {
    const at = new Date(Math.max(...q.calls.map((p) => +(p.resolvedAt ?? 0))));
    at.setUTCHours(0, 0, 0, 0);
    at.setUTCDate(at.getUTCDate() - ((at.getUTCDay() + 6) % 7));
    const week = at.toISOString();
    weekGroups.set(week, [...(weekGroups.get(week) ?? []), q]);
  }
  const noWeak = [...weekGroups.values()].some((qs) =>
    d.members.every(
      (m) =>
        qs.reduce(
          (s, q) => s + (q.calls.find((p) => p.userId === m.id)?.score ?? 0),
          0
        ) > 0
    )
  );
  let againstOdds = false;
  for (const q of d.competitive.filter((q) =>
    q.calls.every((p) => p.score! > 0)
  )) {
    const crowd = await prisma.prediction.findMany({
      where: {
        questionId: q.questionId,
        userId: { notIn: d.members.map((m) => m.id) },
        score: { not: null },
      },
      select: { score: true },
    });
    if (
      crowd.length >= 10 &&
      crowd.filter((p) => p.score! < 0).length > crowd.length / 2
    ) {
      againstOdds = true;
      break;
    }
  }
  const teamIds = await prisma.team.findMany({
      where: {
        size: d.team.size,
        id: { not: teamId },
        members: { some: { season: seasonKey() } },
      },
      select: { id: true },
    }),
    competitors = (
      await Promise.all(teamIds.map((t) => teamData(t.id)))
    ).filter((t) => t !== null);
  let comeback = false;
  if (
    d.competitive.length >= 10 &&
    d.edge > 0 &&
    competitors.length &&
    competitors.every((t) => t!.edge <= d.edge)
  ) {
    for (const q of d.competitive) {
      const at = Math.max(...q.calls.map((p) => +(p.resolvedAt ?? 0))),
        asOf = (team: typeof d) =>
          team.competitive
            .filter((q) =>
              q.calls.every((p) => p.resolvedAt && +p.resolvedAt <= at)
            )
            .reduce((s, q) => s + q.score, 0);
      if (Math.max(...competitors.map((t) => asOf(t!))) - asOf(d) >= 500) {
        comeback = true;
        break;
      }
    }
  }
  const categories = activity.categories,
    registry = [
      {
        key: "all-present",
        title: "All Present",
        description:
          "Every roster member completed the eligible daily pool, capped at ten calls, on seven full UTC days.",
        eligible: activity.fullDays.length >= 7,
      },
      {
        key: "no-weak-links",
        title: "No Weak Links",
        description:
          "Every roster member finished a UTC week with positive Edge on full-roster shared calls.",
        eligible: noWeak,
      },
      {
        key: "hive-mind",
        title: "Hive Mind",
        description:
          "The full roster made the same correct call on a settled shared question.",
        eligible: d.competitive.some((q) => q.calls.every((p) => p.score! > 0)),
      },
      {
        key: "perfect-attendance",
        title: "Perfect Attendance",
        description:
          "Every roster member completed the eligible daily pool, capped at ten calls, on thirty full UTC days.",
        eligible: activity.fullDays.length >= 30,
      },
      {
        key: "comeback",
        title: "The Comeback",
        description:
          "Reached the division lead after trailing a competitor by at least 500 shared Edge, with at least ten settled shared questions.",
        eligible: comeback,
      },
      {
        key: "against-the-odds",
        title: "Against the Odds",
        description:
          "The full roster was correct when a majority of at least ten other players were wrong on the same question.",
        eligible: againstOdds,
      },
      {
        key: "dynasty",
        title: "The Dynasty",
        description:
          "Won three consecutive monthly league seasons in the team’s size division.",
        eligible: bestRun >= 3,
      },
      {
        key: "collective-genius",
        title: "Collective Genius",
        description:
          "At least 75% accuracy in every category, with at least ten settled shared calls per category.",
        eligible:
          categories.length === 8 &&
          categories.every((c) => c.samples >= 10 && c.accuracy >= 75),
      },
    ];
  for (const h of registry.filter((h) => h.eligible))
    await prisma.teamHonor.upsert({
      where: { teamId_season_key: { teamId, season: seasonKey(), key: h.key } },
      create: {
        teamId,
        season: seasonKey(),
        key: h.key,
        title: h.title,
        description: h.description,
      },
      update: {},
    });
  return prisma.teamHonor.findMany({
    where: { teamId },
    orderBy: { createdAt: "desc" },
  });
}
