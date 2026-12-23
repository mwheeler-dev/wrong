import {momentCopy} from "@/lib/social/personality";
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
  const challenges=await prisma.challenge.findMany({where:{toId:userId,fromId:{in:ids},status:"PENDING",expiresAt:{gt:new Date()}},orderBy:{createdAt:"desc"},take:4});
  const cards=[...challenges.map(e=>({id:e.id,kind:"INCOMING CHALLENGE",title:"You’ve been called out.",metric:"VS",text:momentCopy("challenge",e.id,new Date().toISOString().slice(0,10)),action:"Accept challenge",href:`/challenges?challenge=${e.id}`})),...events.map(e=>({id:e.id,kind:"NEW HONOR",title:e.title,metric:"✦",text:`@${players.find(p=>p.id===e.userId)?.username??""} · ${e.description}`,action:"View player",href:`/players/${e.userId}`})),...(previousWeek?[{id:"week",kind:"WEEKLY SHOWDOWN",title:"The receipts are in.",metric:String(previousWeek),text:"Your settled calls from last week. A competitive record worth revisiting.",action:"See your week",href:"/recap"}]:[])];
  return (
    <section className="mt-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="!text-lg">Around you.</h2>
        <Link className="text-sm underline" href="/notifications">
          {inbox ? `${inbox} unread` : "Inbox"}
        </Link>
      </div>
      {cards.length ? <div data-craft-carousel className="around-carousel">{cards.map((c,i)=><article className={`around-moment tone-${i%3}`} key={c.id}><p className="ux-kicker">{c.kind}</p><h3>{c.title}</h3><strong>{c.metric}</strong><p>{c.text}</p><Link className="ux-button" href={c.href}>{c.action}</Link></article>)}</div>:<div className="first-rival"><p className="ux-kicker text-accent">RECRUIT YOUR FIRST RIVAL</p><h3>Everybody knows that one person.</h3><div className="first-rival-art" aria-hidden="true"><span>YOU</span><b>VS</b><span>?</span></div><p>The one who’s never wrong. Allegedly.</p><Link className="ux-button mt-5" href="/friends">{ids.length?"Find your next matchup":"Send an invitation"}</Link></div>}
    </section>
  );
}
