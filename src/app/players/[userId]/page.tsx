import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { playerSummary, relation } from "@/lib/social/data";
import { Identity } from "@/components/Identity";
export const dynamic = "force-dynamic";
export default async function Player({
  params,
}: {
  params: { userId: string };
}) {
  const u = await getCurrentUser();
  if (u && (await relation(u.id, params.userId))?.status === "BLOCKED")
    notFound();
  const p = await playerSummary(params.userId);
  if (!p) notFound();
  return (
    <div className="approved-ux ux-screen">
      <Identity
        self={u?.id===p.id}
        accuracy={p.accuracy}
        streak={p.currentStreak}
        username={p.username}
        rank={p.rank}
        title={p.rankTitle}
        edge={p.edge}
        honors={p.honors.map((h) => ({
          ...h,
          createdAt: h.createdAt.toISOString(),
        }))}
      />
      <div className="mt-4 grid grid-cols-3 gap-3">
        {[
          ["Accuracy", p.accuracy === null ? "—" : p.accuracy + "%"],
          ["Day streak", p.currentStreak],
          ["Resolved calls", p.samples],
        ].map(([label, v]) => (
          <div key={label}>
            <p className="text-xl font-semibold">{v}</p>
            <p className="ux-sub mt-2">{label}</p>
          </div>
        ))}
      </div>
      {p.thinking && (
        <section className="mt-6">
          <h2 className="text-lg">Thinking profile</h2>
          {p.thinking.map((t) => (
            <div key={t.style} className="mt-3">
              <div className="flex justify-between text-sm capitalize">
                <span>{t.style}</span>
                <span>
                  {t.accuracy === null ? "—" : t.accuracy + "%"} · {t.samples}{" "}
                  resolved
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-[#eee]">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: (t.accuracy ?? 0) + "%" }}
                />
              </div>
            </div>
          ))}
        </section>
      )}
      {u && (
        <Link className="ux-button dark mt-6" href={`/rivalries/${p.id}`}>
          Your matchup
        </Link>
      )}
    </div>
  );
}
