import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { friendIds, rivalryData } from "@/lib/social/data";
import { SplitBar, EmptyPrompt } from "@/components/ApprovedUI";
export const dynamic = "force-dynamic";
export default async function Rivalries() {
  const u = await getCurrentUser();
  if (!u) redirect("/login?next=/rivalries");
  const ids = await friendIds(u.id);
  const data = (await Promise.all(ids.map((id) => rivalryData(u.id, id))))
    .filter((d) => d && d.player && d.matches.length)
    .sort(
      (a, b) =>
        Math.abs(a!.record.wins - a!.record.losses) -
        Math.abs(b!.record.wins - b!.record.losses)
    );
  const closest = data[0];
  return (
    <div className="approved-ux ux-screen">
      <h1 className="ux-title">
        Rivalries<span className="text-accent">.</span>
      </h1>
      {closest ? (
        <>
          <Link
            href={`/rivalries/${closest.player!.id}`}
            className="ux-dark block"
          >
            <p className="ux-kicker text-accent">Your closest rivalry</p>
            <div className="mt-8 grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-center">
              <div>
                <div className="ux-orbital-avatar mx-auto w-24 sm:w-32">Y</div>
                <p className="mt-4 text-xl">You</p>
                <p className="mt-4 text-6xl font-bold text-accent sm:text-8xl">
                  {closest.record.wins}
                </p>
              </div>
              <span className="text-4xl font-bold text-[#777]">VS</span>
              <div>
                <div className="ux-orbital-avatar mx-auto w-24 !bg-white sm:w-32">
                  {closest.player!.username[0].toUpperCase()}
                </div>
                <p className="mt-4 break-all text-xl">
                  {closest.player!.username}
                </p>
                <p className="mt-4 text-6xl font-bold sm:text-8xl">
                  {closest.record.losses}
                </p>
              </div>
            </div>
            <SplitBar
              left={closest.record.wins}
              right={closest.record.losses}
              dark
            />
            <p className="mt-4 text-center font-bold">
              {Math.abs(closest.record.wins - closest.record.losses) === 1
                ? "One call separates you."
                : closest.record.wins === closest.record.losses
                ? "Neither of you will let this go."
                : "The record is still being written."}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                ["Resolved", closest.matches.filter((m) => !m.pending).length],
                ["Draws", closest.record.draws],
                ["Pending", closest.matches.filter((m) => m.pending).length],
              ].map(([label, n]) => (
                <div
                  className="rounded-xl bg-[#222] p-3 text-center"
                  key={label}
                >
                  <strong className="text-lg">{n}</strong>
                  <p className="mt-3 ux-sub">{label}</p>
                </div>
              ))}
            </div>
          </Link>
          <h2 className="ux-section-heading">Your rivals</h2>
          {data.map((d) => (
            <Link
              className="ux-panel mt-3 block"
              key={d!.player!.id}
              href={`/rivalries/${d!.player!.id}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex min-w-0 items-center gap-2">
                  <i className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink font-bold not-italic text-accent">
                    {d!.player!.username[0].toUpperCase()}
                  </i>
                  <span className="break-all text-xs font-semibold">
                    {d!.player!.username}
                  </span>
                </span>
                <span className="text-xl">
                  {d!.record.wins} — {d!.record.losses}
                </span>
              </div>
              <SplitBar left={d!.record.wins} right={d!.record.losses} />
            </Link>
          ))}
        </>
      ) : (
        <EmptyPrompt
          kind="swords"
          title="No beef on record."
          body="Challenge someone and give the numbers something to talk about."
          href="/play"
          label="Challenge a friend"
        />
      )}
    </div>
  );
}
