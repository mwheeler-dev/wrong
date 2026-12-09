import { prisma } from "@/lib/prisma";
import { teamData } from "./teams";
import { seasonKey } from "./rules";
// Finalize only closed, fully settled team competitions. Ties share the title.
// Reads never invent historic rank movement or an unobserved season award.
export async function finalizeTeamSeasons() {
  const seasons = await prisma.teamMember.findMany({
    where: { season: { lt: seasonKey() } },
    select: { season: true },
    distinct: ["season"],
    orderBy: { season: "desc" },
    take: 12,
  });
  for (const { season } of seasons) {
    const teams = await prisma.team.findMany({
        where: { members: { some: { season } } },
        select: { id: true },
      }),
      data = (
        await Promise.all(teams.map((t) => teamData(t.id, season)))
      ).filter((t) => t !== null);
    if (data.some((d) => d!.questions.some((q) => q.complete && q.pending)))
      continue;
    for (const size of [2, 3, 4, 5]) {
      const eligible = data.filter(
        (d) =>
          d!.team.size === size &&
          d!.members.length === size &&
          d!.competitive.length >= 10
      );
      if (!eligible.length) continue;
      const high = Math.max(...eligible.map((d) => d!.edge));
      for (const d of eligible.filter((d) => d!.edge === high)) {
        await prisma.seasonAward.upsert({
          where: { teamId_season: { teamId: d!.team.id, season } },
          create: { teamId: d!.team.id, season, division: size, edge: d!.edge },
          update: {},
        });
        for (const member of d!.members) {
          const key = `championship:${season}:${d!.team.id}`;
          await prisma.playerHonor.upsert({
            where: { userId_key: { userId: member.id, key } },
            create: {
              userId: member.id,
              key,
              title: "League Champion",
              description: `Won the ${season} UTC ${size}-player division with ${
                d!.team.name
              }. At least ten shared settled questions; tied leaders share the title.`,
              edition: season,
            },
            update: {},
          });
        }
      }
    }
  }
}
