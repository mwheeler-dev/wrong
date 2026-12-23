import { prisma } from "@/lib/prisma";
import { friendIds } from "@/lib/social/data";
import { matchups } from "@/lib/social/rules";
import { UIIcon } from "./ApprovedUI";
import { RecordShare } from "./RecordShare";
export async function CompetitiveRecord({
  userId,
  username,
}: {
  userId: string;
  username: string;
}) {
  const ids = await friendIds(userId),
    calls = await prisma.prediction.findMany({
      where: { userId: { in: [userId, ...ids] } },
      select: {
        userId: true,
        questionId: true,
        score: true,
        confidence: true,
        answer: true,
        createdAt: true,
        resolvedAt: true,
      },
    }),
    own = calls.filter((p) => p.userId === userId),
    matches = ids
      .flatMap((id) =>
        matchups(
          own,
          calls.filter((p) => p.userId === id)
        )
      )
      .filter((m) => !m.pending),
    wins = matches.filter((m) => m.winner === "left").length,
    losses = matches.filter((m) => m.winner === "right").length,
    draws = matches.filter((m) => m.winner === "draw").length,
    titles = await prisma.playerHonor.count({
      where: { userId, key: { startsWith: "championship:" } },
    }),
    rate = wins+losses ? Math.round((wins / (wins+losses)) * 100) : null;
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl">Competitive record.</h2>
        <RecordShare
          title="The Record"
          metric={`${wins}–${losses}`}
          context="Lifetime competitive record"
          username={username}
          punchline="Unfortunately, it’s on record."
          wins={wins}
          losses={losses}
          draws={draws}
          championships={titles}
          combined
        />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="relative overflow-hidden rounded-2xl bg-accent p-4 text-ink">
          <UIIcon name="swords" className="h-6 w-6" />
          <p className="mt-6 break-words text-4xl font-semibold tabular-nums tracking-normal sm:text-5xl">
            {wins}–{losses}
          </p>
          <p className="mt-2 text-xs">Rivalry record</p>
          <div className="mt-4 h-1 rounded-full bg-ink/15">
            {rate !== null && (
              <div
                className="h-full rounded-full bg-ink"
                style={{ width: rate + "%" }}
              />
            )}
          </div>
          <p className="mt-3 text-xs">
            {rate === null ? "No settled matchups" : rate + "% win rate"} ·{" "}
            {draws} draws
          </p>
          <RecordShare
            title="Receipts"
            metric={`${wins}–${losses}`}
            context="Rivalry record"
            username={username}
            punchline="The numbers are starting to get personal."
            wins={wins}
            losses={losses}
            draws={draws}
            championships={titles}
            lime
          />
        </div>
        <div className="rounded-2xl bg-ink p-4 text-paper">
          <UIIcon name="trophy" className="h-6 w-6 text-accent" />
          <p className="mt-6 text-4xl font-semibold text-accent sm:text-5xl">
            {titles}×
          </p>
          <p className="mt-2 text-xs">League titles</p>
          <div className="mt-4 flex gap-1">
            {Array.from({ length: Math.min(titles, 10) }, (_, i) => (
              <i key={i} className="h-1 w-4 rounded-full bg-accent" />
            ))}
          </div>
          <p className="mt-3 text-xs text-paper/60">Permanent season titles</p>
          <div className="record-on-dark">
            <RecordShare
              title="The Record"
              metric={titles + "×"}
              context="Championships"
              username={username}
              punchline="Just put my name on the trophy."
              wins={wins}
              losses={losses}
              draws={draws}
              championships={titles}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
