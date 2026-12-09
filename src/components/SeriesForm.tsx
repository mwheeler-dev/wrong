"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { DuelAvatars } from "./RivalryVisuals";
import { CATEGORIES } from "@/lib/scoring";
export function SeriesForm({
  target,
  name,
  teamId,
  ownName = "You",
}: {
  target: string;
  name: string;
  teamId?: string;
  ownName?: string;
}) {
  const [bestOf, setBestOf] = useState(3),
    [category, setCategory] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <section className="mt-5">
      <h2 className="ux-section-heading">
        {teamId ? "Declare a showdown." : "Start a new series"}
      </h2>
      {teamId && (
        <div className="ux-dark">
          <p className="ux-kicker text-accent">Team series</p>
          <DuelAvatars left={ownName} right={name} team />
          <p className="text-center text-lg font-bold">Best of {bestOf}</p>
          <p className="ux-sub mt-3 text-center">
            {category || "All categories"}
          </p>
        </div>
      )}
      <p className="ux-kicker mt-4 text-muted">Choose your format</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[3, 7, 15].map((n) => (
          <button
            className={`min-h-12 rounded-xl border border-line p-3 font-semibold ${
              n === bestOf ? "bg-accent" : "bg-white"
            }`}
            aria-pressed={n === bestOf}
            key={n}
            onClick={() => setBestOf(n)}
          >
            Best of {n}
          </button>
        ))}
      </div>
      <p className="ux-kicker mt-4 text-muted">Choose your battleground</p>
      <div className="my-3 flex flex-wrap gap-2">
        {["", ...CATEGORIES].map((c) => (
          <button
            className={`min-h-9 rounded-full border border-line px-2 text-xs ${
              category === c ? "bg-ink text-paper" : "bg-white"
            }`}
            key={c}
            onClick={() => setCategory(c)}
          >
            {c || "All categories"}
          </button>
        ))}
      </div>
      <button
        className="ux-button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await fetch("/api/social", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: teamId ? "team-series" : "series",
                target,
                teamId,
                bestOf,
                category,
              }),
            });
            const d = await r.json();
            if (!r.ok) throw Error(d.error);
            setMessage("Invitation sent.");
            router.refresh();
          } catch (e) {
            setMessage(e instanceof Error ? e.message : "Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Sending…" : `Challenge ${teamId ? "team" : name}`}
      </button>
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-muted">
          Series rules
        </summary>
        <p className="mt-2 text-xs text-muted">
          The first majority of decisive wins takes the series. Shared calls
          made after acceptance qualify, ordered by actual resolution time, then
          question ID. Draws do not advance wins. Thirty-day expiry. Team series
          belong to their monthly UTC season. Regular daily limits and existing
          Edge apply.
        </p>
      </details>
    </section>
  );
}
