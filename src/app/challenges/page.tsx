import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { friendIds } from "@/lib/social/data";
import { Action } from "@/components/SocialActions";
import { EmptyPrompt, UIIcon } from "@/components/ApprovedUI";
export const dynamic = "force-dynamic";
export default async function Challenges({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/challenges");
  const ids = await friendIds(user.id);
  const rows = await prisma.challenge.findMany({
      where: {
        OR: [
          { fromId: user.id, toId: { in: ids } },
          { toId: user.id, fromId: { in: ids } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    questions = await prisma.question.findMany({
      where: { id: { in: rows.map((r) => r.questionId) } },
      select: { id: true, text: true, status: true, category: true },
    }),
    players = await prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, username: true },
    });
  const tab = ["incoming", "pending", "resolved"].includes(
      searchParams.tab ?? ""
    )
      ? searchParams.tab!
      : "incoming",
    filter = (t: string) =>
      rows.filter((r) => {
        const q = questions.find((q) => q.id === r.questionId);
        return t === "incoming"
          ? r.toId === user.id &&
              r.status === "PENDING" &&
              r.expiresAt > new Date() &&
              q?.status === "PENDING"
          : t === "resolved"
          ? q?.status === "RESOLVED"
          : q?.status !== "RESOLVED" &&
            (r.fromId === user.id || r.status !== "PENDING");
      }),
    filtered = filter(tab);
  return (
    <div className="approved-ux ux-screen">
      <h1 className="ux-title">
        Challenges<span className="text-accent">.</span>
      </h1>
      <nav className="mb-4 grid grid-cols-3 gap-2">
        {["incoming", "pending", "resolved"].map((t, i) => (
          <Link
            href={`/challenges?tab=${t}`}
            className={`rounded-2xl border border-line p-3 ${
              i === 0 ? "bg-accent" : i === 1 ? "bg-ink text-paper" : "bg-white"
            } ${
              tab === t ? "outline outline-2 outline-offset-2 outline-ink" : ""
            }`}
            key={t}
          >
            <p className={`text-2xl ${i === 1 ? "text-accent" : ""}`}>
              {filter(t).length}
            </p>
            <p className="mt-2 text-xs capitalize">{t}</p>
          </Link>
        ))}
      </nav>
      <h2 className="ux-section-heading">
        {tab === "incoming"
          ? "You’ve been challenged."
          : tab === "pending"
          ? "Reality hasn’t decided yet."
          : "The receipts are in."}
      </h2>
      <div className="space-y-3">
        {filtered.map((r) => {
          const id = r.fromId === user.id ? r.toId : r.fromId,
            q = questions.find((q) => q.id === r.questionId),
            name = players.find((p) => p.id === id)?.username ?? "player";
          return (
            <article id={`challenge-${r.id}`} className="ux-panel scroll-mt-24" key={r.id}>
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink font-bold text-accent">
                  {name[0].toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-all font-semibold">{name}</p>
                  <p className="ux-kicker mt-1 text-muted">{q?.category}</p>
                </div>
                <UIIcon name="swords" className="h-4 w-4 text-[#8cb700]" />
              </div>
              <h3 className="my-4 text-base">{q?.text}</h3>
              {r.toId === user.id &&
              r.status === "PENDING" &&
              r.expiresAt > new Date() &&
              q?.status === "PENDING" ? (
                <>
                  <Action
                    action="challenge-accept"
                    target={id}
                    id={r.id}
                    buttonClass="ux-button"
                  >
                    Make your call
                  </Action>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-xs text-muted">
                      Manage invitation
                    </summary>
                    <Action action="challenge-decline" target={id} id={r.id}>
                      Decline
                    </Action>
                  </details>
                </>
              ) : (
                <Link
                  className="ux-button dark"
                  href={`/rivalries/${id}?tab=${
                    q?.status === "RESOLVED" ? "result" : "battleground"
                  }&question=${r.questionId}`}
                >
                  View matchup
                </Link>
              )}
            </article>
          );
        })}
        {!filtered.length && (
          <EmptyPrompt
            kind="swords"
            title="Apparently, nobody wants the smoke."
            body="Challenge someone and give the numbers something to talk about."
            href="/play"
            label="Challenge a friend"
          />
        )}
      </div>
      <Link href="/friends" className="ux-button outline mt-4">
        Your friends
      </Link>
    </div>
  );
}
