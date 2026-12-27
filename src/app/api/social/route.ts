import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { hasSameOrigin } from "@/lib/requestOrigin";
import { friendIds, relation, notify, publicPlayer } from "@/lib/social/data";
import { pair, seasonKey } from "@/lib/social/rules";
export const dynamic = "force-dynamic";
class SocialError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const fail = (message: string, status = 400): never => {
  throw new SocialError(message, status);
};
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Sign in to continue." },
      { status: 401 }
    );
  const url = new URL(req.url),
    q = url.searchParams.get("q")?.trim();
  if (q) {
    const blocked = await prisma.friendship.findMany({
      where: { status: "BLOCKED", OR: [{ a: user.id }, { b: user.id }] },
    });
    return NextResponse.json({
      players: await prisma.user.findMany({
        where: {
          username: { contains: q.toLowerCase(), mode: "insensitive" },
          id: { notIn: [user.id, ...blocked.flatMap((r) => [r.a, r.b])] },
        },
        select: publicPlayer,
        take: 20,
      }),
    });
  }
  const questionId = url.searchParams.get("questionId");
  if (questionId) {
    const own = await prisma.prediction.findUnique({
      where: { userId_questionId: { userId: user.id, questionId } },
      select: { id: true, createdAt: true },
    });
    if (!own)
      return NextResponse.json(
        { error: "Make your own call first." },
        { status: 403 }
      );
    const ids = await friendIds(user.id);
    const calls = await prisma.prediction.findMany({
      where: { questionId, userId: { in: ids } },
      select: {
        answer: true,
        confidence: true,
        user: { select: publicPlayer },
      },
    });
    const memberships = await prisma.teamMember.findMany({
      where: { userId: user.id, season: seasonKey() },
      include: {
        team: { include: { members: { where: { season: seasonKey() } } } },
      },
    });
    const blocks = await prisma.playerBlock.findMany({
      where: { OR: [{ fromId: user.id }, { toId: user.id }] },
    });
    const blocked = new Set(
      blocks.map((b) => (b.fromId === user.id ? b.toId : b.fromId))
    );
    const teams = await Promise.all(
      memberships
        .filter((m) => own.createdAt >= m.joinedAt)
        .map(async (m) => ({
          id: m.teamId,
          name: m.team.name,
          size: m.team.size,
          calls: await prisma.prediction.findMany({
            where: {
              questionId,
              OR: m.team.members
                .filter((member) => member.userId!==user.id && !blocked.has(member.userId))
                .map((member) => ({
                  userId: member.userId,
                  createdAt: { gte: member.joinedAt },
                })),
            },
            select: {
              answer: true,
              confidence: true,
              user: { select: publicPlayer },
            },
          }),
        }))
    );
    const q = await prisma.question.findUnique({
      where: { id: questionId },
      select: {
        status: true,
        closesToPredictionsAt: true,
        resolutionDate: true,
      },
    });
    return NextResponse.json(
      {
        calls,
        teams,
        challengeOpen:
          !!q &&
          q.status === "PENDING" &&
          (q.closesToPredictionsAt ?? q.resolutionDate) > new Date(),
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }
  const [friends, notifications, preferences] = await Promise.all([
    prisma.friendship.findMany({
      where: { OR: [{ a: user.id }, { b: user.id }] },
    }),
    prisma.socialNotification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.socialPreference.findUnique({ where: { userId: user.id } }),
  ]);
  const players = await prisma.user.findMany({
    where: { id: { in: friends.map((r) => (r.a === user.id ? r.b : r.a)) } },
    select: publicPlayer,
  });
  return NextResponse.json(
    {
      friends: friends.map((f) => ({
        ...f,
        player: players.find((p) => p.id === (f.a === user.id ? f.b : f.a)),
      })),
      notifications,
      preferences,
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
export async function POST(req: Request) {
  if (!hasSameOrigin(req))
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json(
      { error: "Sign in to continue." },
      { status: 401 }
    );
  try {
    const body = await req.json();
    const action = String(body.action ?? ""),
      target = String(body.target ?? ""),
      questionId = String(body.questionId ?? "");
    const me = user.id;
    if (action === "preferences") {
      const data: Record<string, boolean> = {};
      for (const k of [
        "thinking",
        "activity",
        "nudges",
        "teasing",
        "notifications",
      ])
        if (typeof body[k] === "boolean") data[k] = body[k];
      await prisma.socialPreference.upsert({
        where: { userId: me },
        create: { userId: me, ...data },
        update: data,
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "read") {
      await prisma.socialNotification.updateMany({
        where: { userId: me, readAt: null },
        data: { readAt: new Date() },
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "invite") {
      const kind = String(body.kind ?? "FRIEND");
      if (!["FRIEND", "CHALLENGE", "TEAM"].includes(kind))
        fail("Unknown invitation.");
      if (
        kind === "CHALLENGE" &&
        !(await prisma.prediction.findUnique({
          where: { userId_questionId: { userId: me, questionId: target } },
        }))
      )
        fail("Make your call first.");
      if (
        kind === "TEAM" &&
        !(await prisma.team.findFirst({ where: { id: target, ownerId: me } }))
      )
        fail("Only the captain can invite.", 403);
      const count = await prisma.socialInvite.count({
        where: {
          ownerId: me,
          createdAt: { gte: new Date(Date.now() - 3600000) },
        },
      });
      if (count >= 30) fail("Try creating another invitation later.", 429);
      const invite = await prisma.socialInvite.create({
        data: {
          ownerId: me,
          kind,
          targetId: target || null,
          token: randomBytes(24).toString("hex"),
          expiresAt: new Date(Date.now() + 7 * 86400000),
        },
      });
      return NextResponse.json({ path: `/invite/${invite.token}` });
    }
    if (action === "revoke") {
      await prisma.socialInvite.updateMany({
        where: { id: target, ownerId: me },
        data: { revoked: true },
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "redeem") {
      const invite = await prisma.socialInvite.findUnique({
        where: { token: target },
      });
      if (!invite || invite.revoked || invite.expiresAt < new Date())
        fail("This invitation has expired or been revoked.", 410);
      if (invite!.ownerId === me) fail("This is your invitation.");
      const existing = await relation(me, invite!.ownerId);
      if (existing?.status === "BLOCKED")
        fail("This invitation is unavailable.", 403);
      if (invite!.kind === "TEAM") {
        await joinTeam(me, invite!.targetId!);
        return NextResponse.json({ path: `/teams/${invite!.targetId}` });
      }
      // Validate challenge before performing any friendship side effect.
      const question=invite!.kind==="CHALLENGE"?await prisma.question.findFirst({
        where:{id:invite!.targetId!,status:"PENDING",publishDate:{lte:new Date()},OR:[{closesToPredictionsAt:{gt:new Date()}},{closesToPredictionsAt:null,resolutionDate:{gt:new Date()}}]},
        select:{id:true},
      }):null;
      if(invite!.kind==="CHALLENGE"&&!question)fail("This question is closed.",410);
      // Redemption requests friendship; the inviter must accept.
      const p = pair(me, invite!.ownerId);
      if (!existing)
        await prisma.friendship.create({ data: { ...p, requestedBy: me } });
      if(question)return NextResponse.json({path:`/play?question=${encodeURIComponent(question.id)}`});
      await notify(
        invite!.ownerId,
        `friend:${me}:${Date.now()}`,
        `@${user.username ?? "A player"} sent a friend request.`,
        "/friends?tab=requests"
      );
      return NextResponse.json({ path: "/friends" });
    }
    if (action === "team-create") {
      const name = String(body.name ?? "").trim(),
        size = Number(body.size),
        emblem = String(body.emblem ?? "◆");
      if (
        name.length < 2 ||
        name.length > 32 ||
        ![2, 3, 4, 5].includes(size) ||
        ![
          "◆",
          "✦",
          "◉",
          "⚡",
          "♜",
          "✺",
          "brain",
          "bolt",
          "flame",
          "target",
          "eye",
          "crown",
          "fingerprint",
          "swords",
          "compass",
          "shield",
        ].includes(emblem)
      )
        fail("Choose a name of 2–32 characters and a team size of 2–5.");
      const team = await prisma.$transaction(async (tx) => {
        const t = await tx.team.create({
          data: { name, size, emblem, ownerId: me },
        });
        await tx.teamMember.create({
          data: {
            teamId: t.id,
            userId: me,
            season: seasonKey(),
            division: size === 2 ? "DUO" : "SQUAD",
          },
        });
        return t;
      });
      return NextResponse.json({ path: `/teams/${team.id}` });
    }
    if (action === "team-renew") {
      const team = await prisma.team.findFirst({
        where: { id: target, ownerId: me },
      });
      if (!team) fail("Only the captain can start the next season.", 403);
      await joinTeam(me, target);
      return NextResponse.json({ ok: true });
    }
    if (action === "nudge") {
      const team = await prisma.team.findUnique({
        where: { id: String(body.teamId) },
        include: { members: { where: { season: seasonKey() } } },
      });
      if (
        !team?.members.some((m) => m.userId === me) ||
        !team.members.some((m) => m.userId === target) ||
        target === me
      )
        fail("Team membership required.", 403);
      if ((await relation(me, target))?.status === "BLOCKED")
        fail("Unavailable.", 403);
      const pref = await prisma.socialPreference.findUnique({
        where: { userId: target },
      });
      if (pref?.nudges === false) fail("This player has nudges turned off.");
      const preset = Number(body.preset ?? 0);
      if (!Number.isInteger(preset) || preset < 0 || preset > 4)
        fail("Choose a nudge.");
      if ([1, 3].includes(preset) && !pref?.teasing)
        fail("This player has private teasing turned off.");
      const key = `nudge:${me}:${target}:${new Date()
        .toISOString()
        .slice(0, 10)}`;
      await notify(
        target,
        key,
        `${
          [
            "The squad is waiting.",
            "My back is starting to hurt.",
            "We could use that big brain.",
            "Still with us?",
            "Don’t let the streak die.",
          ][Number(body.preset ?? 0)]
        } · ${team!.name}`,
        "/play"
      );
      return NextResponse.json({ ok: true });
    }
    if (action === "team-series") {
      const from = await prisma.team.findFirst({
          where: { id: String(body.teamId), ownerId: me },
          include: { members: { where: { season: seasonKey() } } },
        }),
        to = await prisma.team.findUnique({
          where: { id: target },
          include: { members: { where: { season: seasonKey() } } },
        });
      if (
        !from ||
        !to ||
        from.id === to.id ||
        from.size !== to.size ||
        from.members.length !== from.size ||
        to.members.length !== to.size ||
        ![3, 7, 15].includes(Number(body.bestOf))
      )
        fail("Both teams must have full rosters in the same size division.");
      const blocks = await prisma.playerBlock.count({
        where: {
          OR: from!.members.flatMap((a) =>
            to!.members.flatMap((b) => [
              { fromId: a.userId, toId: b.userId },
              { fromId: b.userId, toId: a.userId },
            ])
          ),
        },
      });
      if (blocks) fail("This matchup is unavailable.", 403);
      const s = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "Team" WHERE "id" IN (${from!.id},${
          to!.id
        }) ORDER BY "id" FOR UPDATE`;
        if (
          await tx.teamSeries.findFirst({
            where: {
              season: seasonKey(),
              status: { in: ["PENDING", "ACTIVE"] },
              expiresAt: { gt: new Date() },
              OR: [
                { fromId: from!.id, toId: to!.id },
                { fromId: to!.id, toId: from!.id },
              ],
            },
          })
        )
          fail("This matchup already has an active series.");
        return tx.teamSeries.create({
          data: {
            fromId: from!.id,
            toId: to!.id,
            season: seasonKey(),
            bestOf: Number(body.bestOf),
            category:
              typeof body.category === "string" && body.category
                ? body.category
                : null,
            expiresAt: new Date(Date.now() + 30 * 86400000),
          },
        });
      });
      await notify(
        to!.ownerId,
        `team-series:${s.id}`,
        `${from!.name} challenged your team.`,
        `/teams/${to!.id}?view=series#series-${s.id}`
      );
      return NextResponse.json({ ok: true });
    }
    if (action === "team-series-accept" || action === "team-series-decline") {
      const series = await prisma.teamSeries.findUnique({
        where: { id: target },
      });
      const team =
        series &&
        (await prisma.team.findFirst({
          where: { id: series.toId, ownerId: me },
        }));
      if (!series || !team) fail("Only the invited captain can respond.", 403);
      if (series!.season !== seasonKey() || series!.expiresAt < new Date())
        fail("This invitation has expired.");
      await prisma.teamSeries.updateMany({
        where: { id: target, status: "PENDING" },
        data: {
          status: action.endsWith("accept") ? "ACTIVE" : "DECLINED",
          acceptedAt: action.endsWith("accept") ? new Date() : null,
        },
      });
      return NextResponse.json({ ok: true });
    }
    if (!target || target === me) fail("Choose another player.");
    const player = await prisma.user.findUnique({
      where: { id: target },
      select: publicPlayer,
    });
    if (!player) fail("Player not found.", 404);
    const p = pair(me, target),
      rel = await relation(me, target);
    if (action === "block") {
      await prisma.$transaction([
        prisma.playerBlock.upsert({
          where: { fromId_toId: { fromId: me, toId: target } },
          create: { fromId: me, toId: target },
          update: {},
        }),
        prisma.friendship.upsert({
          where: { a_b: p },
          create: { ...p, requestedBy: me, status: "BLOCKED" },
          update: { requestedBy: me, status: "BLOCKED" },
        }),
      ]);
      return NextResponse.json({ ok: true });
    }
    if (action === "unblock") {
      await prisma.playerBlock.deleteMany({
        where: { fromId: me, toId: target },
      });
      await prisma.friendship.deleteMany({
        where: { ...p, status: "BLOCKED", requestedBy: me },
      });
      return NextResponse.json({ ok: true });
    }
    if (rel?.status === "BLOCKED") fail("This player is unavailable.", 403);
    if (action === "request") {
      if (rel) fail("A friendship or request already exists.");
      const recent = await prisma.friendship.count({
        where: {
          requestedBy: me,
          createdAt: { gte: new Date(Date.now() - 3600000) },
        },
      });
      if (recent >= 30) fail("Try sending more requests later.", 429);
      await prisma.friendship.create({ data: { ...p, requestedBy: me } });
      await notify(
        target,
        `friend:${me}:${Date.now()}`,
        `@${user.username ?? "A player"} wants to be friends.`,
        "/friends?tab=requests"
      );
      return NextResponse.json({ ok: true });
    }
    if (action === "accept") {
      const updated = await prisma.friendship.updateMany({
        where: { ...p, status: "PENDING", requestedBy: target },
        data: { status: "ACCEPTED" },
      });
      if (!updated.count) fail("Request unavailable.");
      await notify(
        target,
        `accepted:${rel!.id}`,
        `@${user.username ?? "A player"} accepted your request.`,
        "/friends"
      );
      return NextResponse.json({ ok: true });
    }
    if (action === "remove" || action === "decline" || action === "cancel") {
      await prisma.friendship.deleteMany({
        where: {
          ...p,
          ...(action === "cancel"
            ? { status: "PENDING", requestedBy: me }
            : action === "decline"
            ? { status: "PENDING", requestedBy: target }
            : { status: "ACCEPTED" }),
        },
      });
      return NextResponse.json({ ok: true });
    }
    if (rel?.status !== "ACCEPTED") fail("Accepted friendship required.", 403);
    if (action === "challenge") {
      const q = await prisma.question.findUnique({ where: { id: questionId } });
      if (
        !q ||
        q.status !== "PENDING" ||
        q.publishDate > new Date() ||
        (q.closesToPredictionsAt ?? q.resolutionDate) <= new Date()
      )
        fail("This question is closed.");
      if (
        !(await prisma.prediction.findUnique({
          where: { userId_questionId: { userId: me, questionId } },
        }))
      )
        fail("Make your call first.");
      const c = await prisma.challenge.upsert({
        where: {
          fromId_toId_questionId: { fromId: me, toId: target, questionId },
        },
        create: {
          fromId: me,
          toId: target,
          questionId,
          expiresAt: q!.closesToPredictionsAt ?? q!.resolutionDate,
        },
        update: {},
      });
      await notify(
        target,
        `challenge:${c.id}`,
        `You’ve been called out. · @${
          user.username ?? "A friend"
        } thinks they know better than you. Care to disagree?`,
        `/challenges#challenge-${c.id}`
      );
      return NextResponse.json({ ok: true });
    }
    if (action === "challenge-accept" || action === "challenge-decline") {
      const c = await prisma.challenge.findFirst({
        where: {
          id: String(body.id),
          fromId: target,
          toId: me,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
      });
      if (!c) fail("Challenge unavailable.");
      await prisma.challenge.updateMany({
        where: { id: c!.id, status: "PENDING" },
        data: { status: action.endsWith("accept") ? "ACCEPTED" : "DECLINED" },
      });
      return NextResponse.json({
        path: action.endsWith("accept")
          ? `/play?question=${encodeURIComponent(c!.questionId)}`
          : "/challenges",
      });
    }
    if (action === "series") {
      const bestOf = Number(body.bestOf),
        category =
          typeof body.category === "string" && body.category
            ? body.category
            : null;
      if (![3, 7, 15].includes(bestOf)) fail("Choose best of 3, 7, or 15.");
      const createdSeries = await prisma.$transaction(
        async (tx) => {
          const active = await tx.rivalrySeries.count({
            where: {
              expiresAt: { gt: new Date() },
              status: { in: ["PENDING", "ACTIVE"] },
              OR: [
                { fromId: me, toId: target },
                { fromId: target, toId: me },
              ],
            },
          });
          if (active) fail("An active series already exists.");
          const s = await tx.rivalrySeries.create({
            data: {
              fromId: me,
              toId: target,
              bestOf,
              category,
              expiresAt: new Date(Date.now() + 30 * 86400000),
            },
          });
          return s;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
      );
      await notify(
        target,
        `series:${me}:${Date.now()}`,
        `@${user.username ?? "A friend"} invited you to a series.`,
        `/rivalries/${me}?tab=series#series-${createdSeries.id}`
      );
      return NextResponse.json({ ok: true });
    }
    if (action === "series-accept" || action === "series-decline") {
      const s = await prisma.rivalrySeries.findFirst({
        where: {
          id: String(body.id),
          fromId: target,
          toId: me,
          status: "PENDING",
          expiresAt: { gt: new Date() },
        },
      });
      if (!s) fail("Series unavailable.");
      await prisma.rivalrySeries.updateMany({
        where: { id: s!.id, status: "PENDING" },
        data: {
          status: action.endsWith("accept") ? "ACTIVE" : "DECLINED",
          acceptedAt: action.endsWith("accept") ? new Date() : null,
        },
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "gesture") {
      const kind = String(body.kind);
      if (!["Respect", "Good Call", "Run It Back"].includes(kind))
        fail("Choose a gesture.");
      const calls = await prisma.prediction.count({
        where: {
          userId: { in: [me, target] },
          questionId,
          score: { not: null },
        },
      });
      if (calls !== 2) fail("Both calls must be resolved.");
      const day = new Date().toISOString().slice(0, 10),
        recent = await prisma.socialGesture.count({
          where: { fromId: me, toId: target, day },
        });
      if (recent >= 3)
        fail("Give the rivalry a moment. Try again tomorrow.", 429);
      const g = await prisma.socialGesture.create({
        data: { fromId: me, toId: target, questionId, kind, day },
      });
      await notify(
        target,
        `gesture:${g.id}`,
        `@${user.username ?? "A friend"}: ${kind}`,
        `/rivalries/${me}`
      );
      return NextResponse.json(
        kind === "Run It Back"
          ? { path: `/rivalries/${target}?tab=series` }
          : { ok: true }
      );
    }
    fail("Unknown action.");
  } catch (e) {
    if (e instanceof SocialError)
      return NextResponse.json({ error: e.message }, { status: e.status });
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(e.code)
    )
      return NextResponse.json(
        { error: "This changed while you were acting. Refresh and try again." },
        { status: 409 }
      );
    console.error("social action failed", e);
    return NextResponse.json(
      { error: "Could not save this change. Please try again." },
      { status: 500 }
    );
  }
}
async function joinTeam(userId: string, teamId: string) {
  await prisma.$transaction(
    async (tx) => {
      const team = await tx.team.findUnique({
        where: { id: teamId },
        include: { members: { where: { season: seasonKey() } } },
      });
      if (!team) fail("Team not found.", 404);
      if (team!.members.some((m) => m.userId === userId)) return;
      if (team!.members.length >= team!.size) fail("This roster is full.");
      const blocks = await tx.playerBlock.count({
        where: {
          OR: team!.members.flatMap((m) => [
            { fromId: userId, toId: m.userId },
            { fromId: m.userId, toId: userId },
          ]),
        },
      });
      if (blocks) fail("This team is unavailable.", 403);
      await tx.teamMember.create({
        data: {
          teamId,
          userId,
          season: seasonKey(),
          division: team!.size === 2 ? "DUO" : "SQUAD",
        },
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  );
}

