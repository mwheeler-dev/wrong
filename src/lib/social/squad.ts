import { prisma } from "@/lib/prisma";
import { teamData, teamSeriesData } from "./teams";
import { friendIds, rivalryData } from "./data";
import { computeStreak } from "@/lib/streaks";
import { selectScenario, type ScenarioFacts } from "./personality";
export async function squadCard(userId: string, teamId: string) {
  const d = await teamData(teamId);
  if (!d || !d.members.some((m) => m.id === userId)) return null;
  const prefs = await prisma.socialPreference.findUnique({ where: { userId } }),
    own = d.eligible.filter((p) => p.userId === userId),
    done = own.filter((p) => p.score !== null),
    n = done.length,
    correct = done.filter((p) => p.score! > 0),
    accuracy = n ? correct.length / n : 0,
    avg = n ? done.reduce((s, p) => s + p.confidence, 0) / n : 0;
  const week = new Date();
  week.setUTCDate(week.getUTCDate() - 7);
  const recent = done.filter((p) => p.resolvedAt && p.resolvedAt >= week),
    prev = done.filter((p) => p.resolvedAt && p.resolvedAt < week),
    recentAcc = recent.length
      ? recent.filter((p) => p.score! > 0).length / recent.length
      : 0,
    prevAcc = prev.length
      ? prev.filter((p) => p.score! > 0).length / prev.length
      : 0;
  const tagged = await prisma.predictionReflection.findMany({
    where: { predictionId: { in: done.map((p) => p.id) } },
    select: { predictionId: true, reasoning: true },
  });
  const style = (name: string) => {
    const ids = new Set(
      tagged
        .filter((r) => Array.isArray(r.reasoning) && r.reasoning.includes(name))
        .map((r) => r.predictionId)
    );
    const calls = done.filter((p) => ids.has(p.id));
    return {
      n: calls.length,
      accuracy: calls.length
        ? calls.filter((p) => p.score! > 0).length / calls.length
        : 0,
    };
  };
  const research = style("research"),
    intuition = style("intuition"),
    experience = style("experience");
  const days = new Set(own.map((p) => p.createdAt.toISOString().slice(0, 10))),
    high = done.filter((p) => p.confidence === 90),
    low = done.filter((p) => p.confidence === 60),
    my = d.contributions.find((m) => m.id === userId)!,
    all = d.contributions,
    totalPositive = all
      .filter((m) => m.edge > 0)
      .reduce((s, m) => s + m.edge, 0);
  const shared = d.competitive.filter((q) =>
      q.calls.some((p) => p.userId === userId)
    ),
    sole = shared.filter(
      (q) =>
        q.calls.filter((p) => p.score! > 0).length === 1 &&
        q.calls.find((p) => p.userId === userId)!.score! > 0
    ),
    unanimous = shared.filter(
      (q) => new Set(q.calls.map((p) => p.answer)).size === 1
    ),
    same = shared.filter(
      (q) =>
        q.calls.filter(
          (p) => p.answer === q.calls.find((p) => p.userId === userId)!.answer
        ).length >
        q.calls.length / 2
    );
  const series = await teamSeriesData(teamId),
    won = series.filter(
      (s) =>
        s.record.complete &&
        (s.fromId === teamId ? s.record.wins : s.record.losses) > s.bestOf / 2
    ),
    lost = series.filter(
      (s) =>
        s.record.complete &&
        (s.fromId === teamId ? s.record.losses : s.record.wins) > s.bestOf / 2
    );
  const facts: ScenarioFacts = {
    1:
      days.size < 2 &&
      Date.now() - +d.team.members.find((m) => m.userId === userId)!.joinedAt >=
        7 * 86400000,
    2: days.size >= 14,
    3:
      own.length >= 20 &&
      own.filter((p) => p.createdAt.getUTCHours() < 9).length / own.length >=
        0.8,
    4:
      own.length >= 20 &&
      own.filter((p) => p.createdAt.getUTCHours() >= 21).length / own.length >=
        0.8,
    5:
      own.length >= 20 &&
      own.filter((p) => p.createdAt.getUTCHours() === 23).length / own.length >=
        0.5,
    7:
      own.length >= 10 &&
      d.questions.filter(
        (q) =>
          q.complete &&
          q.calls.reduce((a, b) => (+a.createdAt > +b.createdAt ? a : b))
            .userId === userId
      ).length >= 5,
    10:
      (await prisma.challenge.count({
        where: { toId: userId, status: "ACCEPTED" },
      })) >= 5,
    11: sole.length >= 3,
    12: n >= 20 && accuracy >= 0.75 && avg <= 70,
    13:
      shared.filter((q) => {
        const p = q.calls.find((p) => p.userId === userId)!;
        return (
          p.score! > 0 &&
          q.calls.filter((c) => c.answer === p.answer).length <
            q.calls.length / 2
        );
      }).length >= 3,
    14: n >= 30 && accuracy >= 0.47 && accuracy <= 0.53,
    15:
      high.length >= 10 &&
      high.filter((p) => p.score! < 0).length / high.length >= 0.6,
    16: n >= 30 && accuracy >= 0.85,
    18:
      prev.length >= 10 &&
      recent.length >= 10 &&
      prevAcc < 0.5 &&
      recentAcc >= 0.7,
    20:
      recent.length >= 10 &&
      prev.length >= 10 &&
      Math.abs(recentAcc - prevAcc) >= 0.4,
    21: shared.length >= 10 && my.edge > 0 && my.edge >= totalPositive * 0.6,
    22: n >= 20 && my.edge <= 0 && d.edge > 0,
    23: shared.length >= 20 && my.edge > 0 && my.edge >= d.edge / d.team.size,
    24:
      Date.now() - +d.team.members.find((m) => m.userId === userId)!.joinedAt <
        7 * 86400000 &&
      n >= 10 &&
      my.edge >= 300,
    25:
      shared.filter(
        (q) =>
          q.score > 0 &&
          q.score - q.calls.find((p) => p.userId === userId)!.score! <= 0 &&
          q.calls.find((p) => p.userId === userId)!.score! > 0
      ).length >= 3,
    27:
      shared.length >= 10 &&
      my.edge > 0 &&
      all.filter((m) => m.edge > 0).length === 1,
    28:
      d.team.size > 2 &&
      shared.length >= 10 &&
      all.filter((m) => m.edge > 0).length === 2 &&
      my.edge > 0,
    29:
      shared.length >= 20 &&
      my.edge > 0 &&
      my.edge < Math.max(...all.map((m) => m.edge)),
    31: research.n >= 10 && research.accuracy < 0.4,
    32: intuition.n >= 20 && intuition.accuracy >= 0.75,
    33: research.n >= 20 && research.accuracy >= 0.75,
    34: experience.n >= 20 && experience.accuracy >= 0.75,
    35:
      low.length >= 10 &&
      low.filter((p) => p.score! > 0).length / low.length >= 0.8,
    36:
      high.length >= 20 &&
      high.filter((p) => p.score! > 0).length / high.length >= 0.8,
    37: shared.length >= 20 && same.length / shared.length >= 0.85,
    38: shared.length >= 20 && same.length / shared.length <= 0.3,
    39: n >= 50 && Math.abs(avg - accuracy * 100) <= 5,
    41:
      prev.length >= 10 &&
      recent.length >= 10 &&
      prevAcc < 0.4 &&
      recentAcc >= 0.8,
    45: won.some((s) =>
      s.fromId === teamId ? s.record.losses === 0 : s.record.wins === 0
    ),
    46: won.some(
      (s) =>
        Math.min(s.record.wins, s.record.losses) === Math.floor(s.bestOf / 2)
    ),
    47: series.length >= 5,
    51: unanimous.some((q) => q.calls.every((p) => p.score! > 0)),
    52: unanimous.some((q) => q.calls.every((p) => p.score! < 0)),
    53: d.questions.filter((q) => q.complete).length >= 10,
    54: d.competitive.length >= 20 && (d.accuracy ?? 0) >= 80,
    55:
      shared.length >= 10 &&
      shared.filter((q) => new Set(q.calls.map((p) => p.answer)).size > 1)
        .length /
        shared.length >=
        0.7,
    56: shared.length >= 20 && my.edge >= totalPositive * 0.8 && my.edge > 0,
    57: prev.length >= 10 && recent.length >= 10 && recentAcc - prevAcc >= 0.3,
    58: won.length >= 3 && lost.length === 0,
    60:
      shared.length >= 10 &&
      shared.filter((q) =>
        q.calls.every((p) => p.confidence >= 80 && p.score! < 0)
      ).length >= 3,
    61: shared.length >= 20 && my.edge <= -500,
    63:
      days.size <= 2 &&
      Date.now() - +d.team.members.find((m) => m.userId === userId)!.joinedAt >=
        14 * 86400000,
    64: days.size >= 7 && n >= 30 && accuracy < 0.4,
    68: d.team.size === 2 && lost.length >= 3,
    69: research.n >= 50 && research.accuracy >= 0.9,
    71:
      n >= 80 &&
      accuracy >= 0.8 &&
      new Set(done.map((p) => p.question.category)).size === 8,
    74:
      n >= 20 &&
      accuracy >= 0.85 &&
      Date.now() - +d.team.members.find((m) => m.userId === userId)!.joinedAt <
        7 * 86400000,
    75: n >= 10 && my.edge < 0 && d.edge > 0,
    76:
      prev.length >= 20 &&
      recent.length >= 20 &&
      Math.abs(recentAcc - prevAcc) >= 0.35,
    77:
      shared.length >= 10 &&
      shared.filter((q) =>
        q.calls.every((p) => p.confidence === 90 && p.score! < 0)
      ).length >= 3,
    78: n >= 30 && low.length / n >= 0.9,
    79: unanimous.some((q) => q.calls.every((p) => p.score! < 0)),
    80:
      prev.length >= 20 &&
      recent.length >= 20 &&
      prevAcc < 0.4 &&
      recentAcc >= 0.9,
  };
  const ordered = [...own].sort((a, b) => +a.createdAt - +b.createdAt),
    gaps = ordered
      .slice(1)
      .map((p, i) => (+p.createdAt - +ordered[i].createdAt) / 86400000),
    last = ordered.at(-1),
    returned =
      !!last &&
      Date.now() - +last.createdAt < 86400000 &&
      gaps.some((g) => g >= 3);
  facts[6] = returned;
  facts[62] = returned;
  facts[9] =
    returned &&
    computeStreak(
      own.map((p) => p.createdAt),
      "UTC"
    ).streak >= 3;
  const nudges = await prisma.socialNotification.findMany({
    where: { key: { startsWith: `nudge:${userId}:` } },
  });
  let successfulNudges = 0;
  for (const nudge of nudges) {
    const call = await prisma.prediction.findFirst({
      where: {
        userId: nudge.userId,
        createdAt: {
          gt: nudge.createdAt,
          lt: new Date(+nudge.createdAt + 86400000),
        },
      },
    });
    if (call) successfulNudges++;
  }
  facts[8] = successfulNudges >= 5;
  const oldContributions = all
    .map((m) => ({
      id: m.id,
      edge: shared
        .filter((q) =>
          q.calls.every((p) => p.resolvedAt && p.resolvedAt < week)
        )
        .reduce(
          (s, q) => s + (q.calls.find((p) => p.userId === m.id)?.score ?? 0),
          0
        ),
    }))
    .sort((a, b) => b.edge - a.edge);
  facts[30] =
    shared.length >= 20 &&
    my.edge > 0 &&
    my.edge === Math.max(...all.map((m) => m.edge)) &&
    oldContributions[0]?.id !== userId &&
    oldContributions[0]?.edge > 0;
  let running = 0,
    everBehind = false;
  for (const q of [...d.competitive].sort(
    (a, b) =>
      Math.max(...a.calls.map((p) => +(p.resolvedAt ?? 0))) -
      Math.max(...b.calls.map((p) => +(p.resolvedAt ?? 0)))
  )) {
    running += q.score;
    if (running < 0) everBehind = true;
    if (everBehind && running === 0) facts[26] = true;
  }
  const chronological = [...done].sort((a, b) => +a.createdAt - +b.createdAt);
  const dominant = (calls: typeof done) => {
    const c = ["research", "experience", "intuition"]
      .map((style) => ({
        style,
        n: tagged.filter(
          (t) =>
            calls.some((p) => p.id === t.predictionId) &&
            Array.isArray(t.reasoning) &&
            t.reasoning.includes(style)
        ).length,
      }))
      .sort((a, b) => b.n - a.n);
    return c[0].n >= 10 && c[0].n > c[1].n ? c[0].style : null;
  };
  facts[40] =
    chronological.length >= 40 &&
    !!dominant(chronological.slice(0, 20)) &&
    !!dominant(chronological.slice(-20)) &&
    dominant(chronological.slice(0, 20)) !== dominant(chronological.slice(-20));
  const friends = await friendIds(userId),
    rivalries = (
      await Promise.all(friends.map((id) => rivalryData(userId, id)))
    ).filter((r) => r !== null);
  let decisive = 0;
  for (const r of rivalries) {
    const matches = r!.matches
      .filter((m) => !m.pending)
      .sort((a, b) => +(a.resolvedAt ?? 0) - +(b.resolvedAt ?? 0));
    let lead = 0,
      changes = 0,
      priorSign = 0,
      rightRun = 0,
      leftRun = 0;
    for (const m of matches) {
      const before = lead;
      lead += m.winner === "left" ? 1 : m.winner === "right" ? -1 : 0;
      const sign = Math.sign(lead);
      if (sign && priorSign && sign !== priorSign) changes++;
      if (sign) priorSign = sign;
      if (m.winner === "left") {
        decisive++;
        if (before <= 0 && lead > 0) facts[17] = true;
        if (rightRun >= 5) facts[19] = true;
        leftRun++;
        rightRun = 0;
      } else if (m.winner === "right") {
        rightRun++;
        leftRun = 0;
      }
    }
    facts[43] ||= leftRun >= 5;
    facts[44] ||= matches.length >= 10 && r!.record.wins === r!.record.losses;
    facts[67] ||= changes >= 5;
    facts[70] ||=
      matches.filter((m) => m.left.score! > 0 && m.right.score! < 0).length >=
      10;
    const record = r!.series
      .filter((s) => s.record.complete)
      .sort((a, b) => +a.createdAt - +b.createdAt);
    let lostRun = 0;
    for (const s of record) {
      if (s.record.wins > s.record.losses) {
        if (lostRun >= 3) facts[66] = true;
        if (
          s.record.timeline.some(
            (t) => t.losses === Math.floor(s.bestOf / 2) && t.wins < t.losses
          )
        )
          facts[50] = true;
        lostRun = 0;
      } else lostRun++;
    }
    if (
      matches.some(
        (m) =>
          m.left.confidence === 90 && m.left.score! < 0 && m.winner === "right"
      )
    )
      facts[65] = true;
    if (
      r!.player &&
      d.members.some((m) => m.id === r!.player!.id) &&
      d.edge > 0 &&
      matches.some(
        (m) =>
          m.left.createdAt <
          d.team.members.find((t) => t.userId === r!.player!.id)!.joinedAt
      )
    )
      facts[59] = true;
  }
  facts[73] = decisive >= 10;
  const world = await prisma.prediction.groupBy({
    by: ["userId"],
    where: { score: { not: null } },
    _sum: { score: true },
  });
  const myTotal = world.find((p) => p.userId === userId)?._sum.score ?? 0,
    leader =
      world.length >= 5 && world.every((p) => (p._sum.score ?? 0) <= myTotal);
  if (leader) {
    const latest = done
      .filter((p) => p.resolvedAt)
      .sort((a, b) => +b.resolvedAt! - +a.resolvedAt!)[0];
    if (latest && latest.score! > 0) {
      const before = await prisma.prediction.groupBy({
        by: ["userId"],
        where: { score: { not: null }, resolvedAt: { lt: latest.resolvedAt! } },
        _sum: { score: true },
      });
      const ownBefore =
        before.find((p) => p.userId === userId)?._sum.score ?? 0;
      facts[48] = before.some((p) => (p._sum.score ?? 0) > ownBefore);
    }
    facts[49] = false;
  }
  for (const category of new Set(done.map((p) => p.question.category))) {
    const before = prev.filter((p) => p.question.category === category),
      after = recent.filter((p) => p.question.category === category);
    if (
      before.length >= 20 &&
      after.length >= 10 &&
      before.filter((p) => p.score! > 0).length / before.length >= 0.8 &&
      after.filter((p) => p.score! > 0).length / after.length < 0.4
    )
      facts[72] = true;
  }
  const day = new Date().toISOString().slice(0, 10),
    existing = await prisma.scenarioShown.findUnique({
      where: { userId_teamId_day: { userId, teamId, day } },
    }),
    history = await prisma.scenarioShown.findMany({
      where: {
        userId,
        teamId,
        createdAt: { gte: new Date(Date.now() - 7 * 86400000) },
      },
      select: { scenario: true },
    });
  // Preserve all existing scenario IDs and eligibility. New authored names inherit
  // only equivalent, already-proven competitive circumstances.
  facts[81]=facts[22];facts[83]=facts[15];facts[84]=facts[32];facts[85]=recent.length>=10&&recentAcc<0.4;facts[86]=facts[52];facts[87]=facts[43];facts[88]=facts[67]&&new Set(done.map(p=>p.createdAt.toISOString().slice(0,7))).size>=3;facts[89]=facts[15];
  const seed = Array.from(userId + day).reduce(
      (s, c) => s + c.charCodeAt(0),
      0
    ),
    card = selectScenario(
      existing ? { [existing.scenario]: facts[existing.scenario] } : facts,
      seed,
      prefs?.teasing ?? false,
      existing ? [] : history.map((h) => h.scenario)
    );
  if (card && !existing)
    await prisma.scenarioShown.upsert({
      where: { userId_teamId_day: { userId, teamId, day } },
      create: { userId, teamId, day, scenario: card.id },
      update: {},
    });
  return card;
}
