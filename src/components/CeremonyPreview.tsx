"use client";
import { useState } from "react";
import { DISTINCTIONS } from "./DistinctionArt";
import { PromotionCeremony } from "./PromotionCeremony";
export function CeremonyPreview() {
  const [rank, setRank] = useState(0),
    [open, setOpen] = useState(false);
  return (
    <section className="ceremony-preview ux-dark mt-5">
      <h2 className="text-xl">The ceremony.</h2>
      <p className="ux-sub mt-3">
        Preview the six distinction ceremonies. A preview does not award a
        distinction or change your record.
      </p>
      <label htmlFor="ceremony-rank" className="block mt-4">
        Competitive distinction
      </label>
      <select
        id="ceremony-rank"
        className="input mt-2 !bg-ink !text-paper"
        value={rank}
        onChange={(e) => setRank(Number(e.target.value))}
      >
        {DISTINCTIONS.map((d, i) => (
          <option key={d.id} value={i}>
            {d.name}
          </option>
        ))}
      </select>
      <button className="ux-button mt-4" onClick={() => setOpen(true)}>
        Preview ceremony
      </button>
      {open && (
        <PromotionCeremony
          rank={rank}
          title={DISTINCTIONS[rank].name}
          preview
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}
