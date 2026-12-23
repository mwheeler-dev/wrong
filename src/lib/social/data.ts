import {authoredCopy} from "./personality";
import {randomUUID} from "node:crypto";
import {notificationCategory} from "@/lib/notifications/content";
import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { computeStreak } from "@/lib/streaks";
import { dayKeyInTz } from "@/lib/timezone";
import { longestCompleteStreak } from "@/lib/player-badges";
import { resolveTimezone } from "@/lib/timezone";
import { publicUsername } from "@/lib/usernames";
import {
  pair,
  matchups,
  rankFor,
  RANKS,
  seasonKey,
  seriesRecord,
} from "./rules";
export const publicPlayer = { id: true, username: true } as const;
export async function relation(a: string, b: string) {
  const block = await prisma.playerBlock.findFirst({
    where: {
      OR: [
        { fromId: a, toId: b },
        { fromId: b, toId: a },
      ],
    },
  });
  if (block)
    return {
      id: "blocked",
      ...pair(a, b),
      status: "BLOCKED",
      requestedBy: block.fromId,
      createdAt: block.createdAt,
      updatedAt: block.createdAt,
    };
  return prisma.friendship.findUnique({ where: { a_b: pair(a, b) } });
}
export async function friendIds(id: string) {
  const rows = await prisma.friendship.findMany({
    where: { status: "ACCEPTED", OR: [{ a: id }, { b: id }] },
  });
  const blocks = await prisma.playerBlock.findMany({
    where: { OR: [{ fromId: id }, { toId: id }] },
  });
  const blocked = new Set(
    blocks.map((b) => (b.fromId === id ? b.toId : b.fromId))
  );
  return rows
    .map((r) => (r.a === id ? r.b : r.a))
    .filter((other) => !blocked.has(other));
}
export async function notify(
  userId: string,
  key: string,
  title: string,
  href: string
) {
  const pref = await prisma.socialPreference.findUnique({ where: { userId } });
  if (pref?.notifications === false) return;
  const copy=key.startsWith('challenge:')?authoredCopy('Called Out',key):key.startsWith('rank:')?authoredCopy('Promotion Notice',key):key.startsWith('resolved:')?authoredCopy('Resolved Notice',key):'';
  if(copy)title+=' · '+copy;
  await prisma.$transaction(async tx=>{
    const settings=await tx.notificationSettings.findUnique({where:{userId}});
    if(settings&&!settings.categories.includes(notificationCategory(key)))return;
    const id=randomUUID();
    const created=await tx.socialNotification.createMany({data:[{id,userId,key,title,href}],skipDuplicates:true});
    if(!created.count||!settings?.push)return;
    const user=await tx.user.findUnique({where:{id:userId},select:{sessionVersion:true}});if(!user)return;
    const devices=await tx.pushDevice.findMany({where:{userId,enabled:true,sessionVersion:user.sessionVersion},select:{id:true}});
    if(devices.length)await tx.pushDelivery.createMany({data:devices.map(d=>({notificationId:id,deviceId:d.id})),skipDuplicates:true});
  });
}
const rankPopulation = cache(async () => {
  const calls = await prisma.prediction.findMany({
    where: { score: { not: null } },
    select: {
      userId: true,
      score: true,
      confidence: true,
      question: { select: { category: true } },
    },
  });
  const players = new Map<
    string,
    {
      edge: number;
      total: number;
      correct: number;
      confidence: number;
      categories: Set<string>;
    }
  >();
  for (const p of calls) {
    const row = players.get(p.userId) ?? {
      edge: 0,
      total: 0,
      correct: 0,
      confidence: 0,
      categories: new Set<string>(),
    };
    row.edge += p.score!;
    row.total++;
    row.correct += p.score! > 0 ? 1 : 0;
    row.confidence += p.confidence;
    row.categories.add(p.question.category);
    players.set(p.userId, row);
  }
  return [...players]
    .map(([id, p]) => ({
      ...p,
      id,
      accuracy: (p.correct / p.total) * 100,
      gap: Math.abs(p.confidence / p.total - (p.correct / p.total) * 100),
    }))
    .filter(
      (p) =>
        p.total >= 20 &&
        p.accuracy >= 55 &&
        p.gap <= 25 &&
        p.categories.size >= 3
    );
});
export async function playerSummary(id: string, revealOwn = false) {
  const [user, predictions, preference, honors] = await Promise.all([
    prisma.user.findUnique({ where: { id }, select: publicPlayer }),
    prisma.prediction.findMany({
      where: { userId: id },
      include: {
        question: { select: { category: true } },
        reflection: { select: { reasoning: true } },
      },
    }),
    prisma.socialPreference.findUnique({ where: { userId: id } }),
    prisma.playerHonor.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  if (!user) return null;
  const done = predictions.filter((p) => p.score !== null),
    correct = done.filter((p) => p.score! > 0).length;
  const edge = done.reduce((s, p) => s + p.score!, 0),
    accuracy = done.length ? Math.round((correct / done.length) * 100) : null;
  const conf = done.length
    ? done.reduce((s, p) => s + p.confidence, 0) / done.length
    : 0;
  const eligible = await rankPopulation();
  const rank = rankFor(
    eligible.length,
    eligible.filter((p) => p.edge > edge).length,
    done.length,
    accuracy ?? 0,
    Math.abs(conf - (accuracy ?? 0)),
    new Set(done.map((p) => p.question.category)).size
  );
  const tz = await prisma.user.findUnique({
    where: { id },
    select: { timezone: true },
  });
  const zone = resolveTimezone(tz?.timezone);
  const today = dayKeyInTz(new Date(), zone);
  return {
    id,
    username: publicUsername(user),
    edge,
    weekEdge: done
      .filter(
        (p) =>
          p.resolvedAt && p.resolvedAt >= new Date(Date.now() - 7 * 86400000)
      )
      .reduce((s, p) => s + p.score!, 0),
    todayCount: predictions.filter(
      (p) => dayKeyInTz(p.createdAt, zone) === today
    ).length,
    currentStreak: computeStreak(
      predictions.map((p) => p.createdAt),
      zone
    ).streak,
    accuracy,
    samples: done.length,
    averageConfidence: done.length ? Math.round(conf) : null,
    rank,
    rankTitle: RANKS[rank],
    honors,
    thinking:
      preference?.thinking || revealOwn
        ? ["research", "experience", "intuition"].map((style) => {
            const p = done.filter(
              (p) =>
                Array.isArray(p.reflection?.reasoning) &&
                p.reflection?.reasoning.includes(style)
            );
            return {
              style,
              usage: done.length
                ? Math.round((p.length / done.length) * 100)
                : 0,
              samples: p.length,
              accuracy: p.length
                ? Math.round(
                    (p.filter((p) => p.score! > 0).length / p.length) * 100
                  )
                : null,
            };
          })
        : null,
  };
}
export async function rivalryData(id: string, other: string) {
  const rel = await relation(id, other);
  if (rel?.status !== "ACCEPTED") return null;
  const [left, right, player, series] = await Promise.all([
    prisma.prediction.findMany({
      where: { userId: id },
      include: {
        question: {
          select: { text: true, category: true, resolutionDate: true },
        },
      },
    }),
    prisma.prediction.findMany({ where: { userId: other } }),
    playerSummary(other),
    prisma.rivalrySeries.findMany({
      where: {
        OR: [
          { fromId: id, toId: other },
          { fromId: other, toId: id },
        ],
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const matches = matchups(left, right).map((m) => ({
    ...m,
    question: left.find((p) => p.questionId === m.questionId)!.question,
  }));
  const done = matches.filter((m) => !m.pending),
    disagreements = matches.filter((m) => m.left.answer !== m.right.answer);
  const seriesResults = series.map((s) => ({
    ...s,
    record: seriesRecord(
      matches.filter(
        (m) =>
          s.acceptedAt &&
          m.left.createdAt >= s.acceptedAt &&
          m.right.createdAt >= s.acceptedAt &&
          (!s.category || m.question.category === s.category) &&
          m.left.createdAt < s.expiresAt &&
          m.right.createdAt < s.expiresAt
      ),
      s.bestOf
    ),
  }));
  for (const s of seriesResults.filter(
    (s) => s.record.complete && s.status === "ACTIVE"
  )) {
    const changed = await prisma.rivalrySeries.updateMany({
      where: { id: s.id, status: "ACTIVE" },
      data: { status: "COMPLETE" },
    });
    if (changed.count) {
      await notify(
        s.fromId,
        `series-result:${s.id}:${s.fromId}`,
        "The series has a verdict. · Reality kept the receipts.",
        `/rivalries/${s.toId}?tab=series`
      );
      await notify(
        s.toId,
        `series-result:${s.id}:${s.toId}`,
        "The series has a verdict. · Reality kept the receipts.",
        `/rivalries/${s.fromId}?tab=series`
      );
    }
  }
  return {
    player,
    matches,
    record: {
      wins: done.filter((m) => m.winner === "left").length,
      losses: done.filter((m) => m.winner === "right").length,
      draws: done.filter((m) => m.winner === "draw").length,
    },
    disagreement: { samples: matches.length, count: disagreements.length },
    series: seriesResults,
  };
}
export async function syncIdentity(id: string) {
  const p = await playerSummary(id);
  if (!p) return null;
  const season = seasonKey();
  const previous = await prisma.rankEvent.findFirst({
    where: { userId: id },
    orderBy: { createdAt: "desc" },
  });
  const isPromotion = !previous || p.rank > previous.rank;
  await prisma.rankEvent.upsert({
    where: { userId_season_rank: { userId: id, season, rank: p.rank } },
    create: { userId: id, season, rank: p.rank, isPromotion },
    update: {},
  });
  const grants = [
    {
      key: "first-call",
      title: "First Call",
      description: "Locked in a first prediction.",
      eligible: (await prisma.prediction.count({ where: { userId: id } })) > 0,
    },
    {
      key: "polymath",
      title: "Polymath",
      description:
        "Earned positive Edge in all eight categories with at least ten resolved calls in each.",
      eligible: false,
    },
    {
      key: "insufferably-correct",
      title: "Insufferably Correct",
      description: "At least 100 resolved calls with 80% accuracy or better.",
      eligible: p.samples >= 100 && (p.accuracy ?? 0) >= 80,
    },
  ];
  const cats = await prisma.prediction.groupBy({
    by: ["questionId"],
    where: { userId: id, score: { not: null } },
    _sum: { score: true },
  });
  if (cats.length >= 80) {
    const calls = await prisma.prediction.findMany({
      where: { userId: id, score: { not: null } },
      include: { question: { select: { category: true } } },
    });
    const groups = new Map<string, number[]>();
    for (const c of calls)
      groups.set(c.question.category, [
        ...(groups.get(c.question.category) ?? []),
        c.score!,
      ]);
    grants[1].eligible =
      groups.size === 8 &&
      [...groups.values()].every(
        (v) => v.length >= 10 && v.reduce((a, b) => a + b, 0) > 0
      );
  }
  const all = await prisma.prediction.findMany({
    where: { userId: id },
    include: {
      question: {
        select: { category: true, publishDate: true, resolutionDate: true },
      },
      user: { select: { timezone: true } },
    },
  });
  const completed = all.filter((c) => c.score !== null);
  const longest = longestCompleteStreak(
    all.map((c) => c.createdAt),
    resolveTimezone(all[0]?.user.timezone)
  );
  const extra = [
    {
      key: "founding-class-2026",
      title: "Founding Class",
      description:
        "Made a call during the 2026 founding window, ending January 1, 2027 at 00:00 UTC.",
      eligible: all.some(
        (c) =>
          c.createdAt >= new Date("2026-01-01T00:00:00Z") &&
          c.createdAt < new Date("2027-01-01T00:00:00Z")
      ),
    },
    {
      key: "immortal",
      title: "Immortal",
      description:
        "Completed ten calls a day for a hundred consecutive local days.",
      eligible: longest >= 100,
    },
    {
      key: "foresighted",
      title: "Foresighted",
      description:
        "Correctly called ten outcomes at least thirty days before their expected resolution.",
      eligible:
        completed.filter(
          (c) =>
            c.score! > 0 &&
            +c.question.resolutionDate - +c.createdAt >= 30 * 86400000
        ).length >= 10,
    },
  ];
  for (const days of [3, 7, 30])
    extra.push({
      key: `streak-${days}`,
      title: `${days}-day streak`,
      description: `Completed ten calls a day for ${days} consecutive local days.`,
      eligible: longest >= days,
    });
  const friends = await friendIds(id);
  if (friends.length) {
    const peerCalls = await prisma.prediction.findMany({
      where: { userId: { in: friends }, score: { not: null } },
    });
    const shared = friends
      .flatMap((friend) =>
        matchups(
          all,
          peerCalls.filter((p) => p.userId === friend)
        )
      )
      .filter((m) => !m.pending);
    const victories = shared.filter((m) => m.winner === "left").length,
      defeats = shared.filter((m) => m.winner === "right").length,
      opposed = shared.filter((m) => m.left.answer !== m.right.answer);
    extra.push({
      key: "peoples-menace",
      title: "People’s Menace",
      description:
        "Won at least 80% of fifty settled shared matchups against accepted friends.",
      eligible: shared.length >= 50 && victories / shared.length >= 0.8,
    });
    extra.push({
      key: "undisputed",
      title: "Undisputed",
      description:
        "Won twenty decisive shared matchups without a matchup loss; draws do not count as wins.",
      eligible: victories >= 20 && defeats === 0,
    });
    extra.push({
      key: "i-told-you-so",
      title: "I Told You So",
      description:
        "Correct on at least 80% of twenty settled calls where an accepted friend disagreed.",
      eligible:
        opposed.length >= 20 &&
        opposed.filter((m) => m.left.score! > 0).length / opposed.length >= 0.8,
    });
  }
  grants.push(...extra);
  for (const g of grants.filter((g) => g.eligible))
    await prisma.playerHonor.upsert({
      where: { userId_key: { userId: id, key: g.key } },
      create: {
        userId: id,
        key: g.key,
        title: g.title,
        description: g.description,
      },
      update: {},
    });
  if (isPromotion && p.rank > 0)
    await notify(
      id,
      `rank:${id}:${season}:${p.rank}`,
      `You’ve been promoted. · ${p.rankTitle}. Apparently, you’ve been paying attention.`,
      "/dashboard#distinctions"
    );
  return p;
}
