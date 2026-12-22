import {publicUsername} from "@/lib/usernames";
import {ExperienceEmpty} from "@/components/ExperienceEmpty";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { friendIds } from "@/lib/social/data";
import { UIIcon } from "@/components/ApprovedUI";
import { RecordShare } from "@/components/RecordShare";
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
  return (
    <div className="approved-ux ux-screen">
      <section className="ux-dark">
        <div className="flex justify-between">
          <p className="text-lg font-bold">
            Wrong<span className="text-accent">.</span>
          </p>
          <p className="ux-kicker text-accent">Weekly recap</p>
        </div>
        {own.length ? (
          <>
            <div className="mx-auto my-8 flex aspect-square w-[65%] max-w-xs items-center justify-center rounded-full border border-accent/20">
              <UIIcon name="trophy" className="h-[70%] w-[70%] text-accent" />
            </div>
            <h1 className="text-center text-3xl font-extrabold sm:text-5xl">
              #{rank} THIS WEEK
            </h1>
            <p className="mt-6 text-center text-xl font-semibold">
              {edge > 0
                ? "Reality was on your side."
                : edge < 0
                ? "Reality had other plans."
                : "The record held its ground."}
            </p>
            <div className="ux-feature lime mt-5 text-center text-ink">
              <p className="ux-number">{formatEdge(edge)}</p>
              <p className="ux-kicker font-bold">Edge earned</p>
            </div>
            <div className="ux-feature-grid mt-3">
              {[
                [accuracy + "%", "Accuracy"],
                [days + "/7", "Days played"],
                [own.length, "Resolved calls"],
                [category?.category ?? "—", "Strongest category"],
              ].map(([n, label]) => (
                <div className="ux-feature dark" key={label}>
                  <p className="text-xl font-semibold">{n}</p>
                  <p className="ux-sub mt-2">{label}</p>
                </div>
              ))}
            </div>
            <hr className="ux-divider" />
            <p className="text-center font-bold text-accent">
              Think you can do it again?
            </p>
            <RecordShare
              title="Your week"
              metric={formatEdge(edge)}
              context={`#${rank} among your friends · ${accuracy}% accuracy · ${own.length} resolved calls`}
              username={publicUsername(user)}
              punchline={
                edge > 0
                  ? "Reality was on your side."
                  : "The comeback has next week booked."
              }
            />
          </>
        ) : (
          <>
            <h1 className="mt-6 text-3xl">
              Your next chapter starts with a call.
            </h1>
            <p className="ux-sub mt-4">
              No settled calls for the last completed UTC week. Your first recap
              appears when there is a real record to show.
            </p>
            <Link className="ux-button mt-5" href="/play">
              Play today
            </Link>
          </>
        )}
        <p className="mt-4 text-center text-xs text-paper/60">
          {start.toLocaleDateString("en-US", { timeZone: "UTC" })} –{" "}
          {new Date(+end - 1).toLocaleDateString("en-US", { timeZone: "UTC" })}{" "}
          · UTC
        </p>
      </section>
    </div>
  );
}
