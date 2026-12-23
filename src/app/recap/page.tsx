import {readReasoning} from "@/lib/reasoning";
import {publicUsername} from "@/lib/usernames";
import {ExperienceEmpty} from "@/components/ExperienceEmpty";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { friendIds } from "@/lib/social/data";
import { UIIcon } from "@/components/ApprovedUI";
import { WeeklyShowdown, type ShowdownSlide } from "@/components/WeeklyShowdown";
import { formatEdge } from "@/lib/edge";
export const dynamic = "force-dynamic";
export default async function Recap() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/recap");
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  end.setUTCDate(end.getUTCDate() - ((end.getUTCDay() + 6) % 7));
  const start = new Date(+end - 7 * 86400000),
    ids = await friendIds(user.id),
    all = await prisma.prediction.findMany({
      where: {
        userId: { in: [user.id, ...ids] },
        score: { not: null },
        resolvedAt: { gte: start, lt: end },
      },
      select: {
        userId: true,
        score: true,
        confidence: true,
        reflection: { select: { reasoning: true } },
        question: { select: { category: true } },
      },
    }),
    own = all.filter((p) => p.userId === user.id),
    edge = own.reduce((s, p) => s + p.score!, 0),
    rank = own.length
      ? ids.filter(
          (id) =>
            all
              .filter((p) => p.userId === id)
              .reduce((s, p) => s + p.score!, 0) > edge
        ).length + 1
      : null,
    accuracy = own.length
      ? Math.round((own.filter((p) => p.score! > 0).length / own.length) * 100)
      : null,
    played = await prisma.prediction.findMany({
      where: { userId: user.id, createdAt: { gte: start, lt: end } },
      select: { createdAt: true },
    }),
    days = new Set(played.map((p) => p.createdAt.toISOString().slice(0, 10)))
      .size,
    category = [...new Set(own.map((p) => p.question.category))]
      .map((category) => ({
        category,
        edge: own
          .filter((p) => p.question.category === category)
          .reduce((s, p) => s + p.score!, 0),
      }))
      .sort((a, b) => b.edge - a.edge)[0];
  if(!own.length)return <div className="approved-ux ux-screen"><ExperienceEmpty kind="weekly"/></div>;
  const slides:ShowdownSlide[]=[{title:"Your week in judgment.",metric:formatEdge(edge),context:`Edge earned this week · ${own.length} settled calls.`,punchline:edge>0?"Reality was unusually cooperative.":edge<0?"The comeback has next week booked.":"Reality called it even."}, {title:"The receipts are in.",metric:`${accuracy}%`,context:`${own.filter(p=>p.score!>0).length} correct from ${own.length} resolved calls.`,punchline:own.length<10?"Early evidence. Keep the sample size in mind.":"Every call. Every receipt."}];
  const intuition=own.filter(p=>readReasoning(p.reflection?.reasoning).includes("intuition"));
  if(intuition.length>=10)slides.push({title:"Source: Trust Me Bro.",metric:`${Math.round(100*intuition.filter(p=>p.score!>0).length/intuition.length)}%`,context:`Accuracy on ${intuition.length} intuition-based calls.`,punchline:"No sources. No explanation. The record speaks."});
  const miss=[...own].filter(p=>p.score!<0).sort((a,b)=>b.confidence-a.confidence)[0];
  if(miss)slides.push({title:"The Audacity.",metric:`${miss.confidence}%`,context:"Confidence on your biggest-confidence miss this week.",punchline:"Confidence made its position clear. Reality disagreed."});
  if(days)slides.push({title:"You showed up.",metric:`${days}/7`,context:"Days you made calls this week.",punchline:"An opinion is a commitment when there is a record."});
  return <div className="approved-ux ux-screen"><WeeklyShowdown slides={slides} username={publicUsername(user)} period={`${start.toLocaleDateString("en-US",{timeZone:"UTC"})} – ${new Date(+end-1).toLocaleDateString("en-US",{timeZone:"UTC"})}`}/></div>;
}
