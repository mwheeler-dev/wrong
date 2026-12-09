import { prisma } from "@/lib/prisma";
import { seasonKey, seriesRecord, matchups } from "./rules";
export async function teamData(teamId: string, season = seasonKey()) {
  const team = await prisma.team.findUnique({
    where: { id: teamId },
    include: { members: { where: { season } } },
  });
  if (!team) return null;
  const members = await prisma.user.findMany({
    where: { id: { in: team.members.map((m) => m.userId) } },
    select: { id: true, username: true },
  });
  const calls = await prisma.prediction.findMany({
    where: {
      userId: { in: members.map((m) => m.id) },
      createdAt: {
        gte: new Date(season + "-01T00:00:00Z"),
        lt: new Date(
          new Date(season + "-01T00:00:00Z").setUTCMonth(
            new Date(season + "-01T00:00:00Z").getUTCMonth() + 1
          )
        ),
      },
    },
    include: {
      question: {
        select: { category: true, text: true, resolutionDate: true },
      },
    },
  });
  const eligible = calls.filter(
    (p) =>
      p.createdAt >= team.members.find((m) => m.userId === p.userId)!.joinedAt
  );
  const resolved = eligible.filter((p) => p.score !== null);
  const questions = Array.from(new Set(eligible.map((p) => p.questionId))).map(
    (id) => {
      const rows = eligible.filter((p) => p.questionId === id);
      return {
        questionId: id,
        calls: rows,
        complete:
          rows.length === team.size && team.members.length === team.size,
        pending: rows.some((p) => p.score === null),
        score: rows.reduce((s, p) => s + (p.score ?? 0), 0),
        question: rows[0].question,
      };
    }
  );
  // Only full-roster, shared resolved questions contribute to competitive team Edge.
  const competitive = questions.filter((q) => q.complete && !q.pending);
  return {
    team,
    members,
    eligible,
    questions,
    competitive,
    edge: competitive.reduce((s, q) => s + q.score, 0),
    accuracy: resolved.length
      ? Math.round(
          (resolved.filter((p) => p.score! > 0).length / resolved.length) * 100
        )
      : null,
    contributions: members.map((m) => ({
      ...m,
      edge: competitive.reduce(
        (s, q) => s + (q.calls.find((p) => p.userId === m.id)?.score ?? 0),
        0
      ),
    })),
  };
}
export async function teamSeriesData(teamId: string, season = seasonKey()) {
  const series = await prisma.teamSeries.findMany({
    where: {
      ...(season === "lifetime" ? {} : { season }),
      OR: [{ fromId: teamId }, { toId: teamId }],
    },
    orderBy: { createdAt: "desc" },
  });
  const results = await Promise.all(
    series.map(async (s) => {
      const [left, right] = await Promise.all([
        teamData(s.fromId, s.season),
        teamData(s.toId, s.season),
      ]);
      const map = (d: NonNullable<typeof left>) =>
        d.competitive
          .filter(
            (q) =>
              s.acceptedAt &&
              (!s.category || q.question.category === s.category) &&
              q.calls.every(
                (p) => p.createdAt >= s.acceptedAt! && p.createdAt < s.expiresAt
              )
          )
          .map((q) => ({
            questionId: q.questionId,
            score: q.score,
            answer: "TEAM",
            confidence: 0,
            createdAt: new Date(Math.min(...q.calls.map((p) => +p.createdAt))),
            resolvedAt: new Date(
              Math.max(...q.calls.map((p) => +(p.resolvedAt ?? 0)))
            ),
          }));
      return {
        ...s,
        fromName: left?.team.name,
        toName: right?.team.name,
        record: seriesRecord(
          left && right ? matchups(map(left), map(right)) : [],
          s.bestOf
        ),
      };
    })
  );
  for (const s of results.filter(
    (s) => s.status === "ACTIVE" && s.record.complete
  ))
    await prisma.teamSeries.updateMany({
      where: { id: s.id, status: "ACTIVE" },
      data: { status: "COMPLETE" },
    });
  return results;
}
