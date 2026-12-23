"use client";
import { useEffect, useRef } from "react";
import { DistinctionArt, DISTINCTIONS } from "./DistinctionArt";
export function PromotionCeremony({
  rank,
  title,
  onClose,
  preview = false,
}: {
  rank: number;
  title: string;
  onClose: () => void;
  preview?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    tier = Math.max(0, Math.min(5, rank));
  useEffect(() => {
    const modal=ref.current;
    modal?.showModal();
    return ()=>modal?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={`promotion-ceremony ceremony-${tier}`}
      onCancel={onClose}
      onClose={onClose}
      aria-labelledby="promotion-title"
    >
      <div className="ceremony-stage" aria-hidden>
        {tier === 0 ? (
          <div className="ceremony-outline" />
        ) : tier === 1 ? (
          <div className="ceremony-checks">
            <i />
            <i />
          </div>
        ) : tier === 2 ? (
          <div className="ceremony-crosshair">
            <i />
            <i />
            <i />
            <i />
          </div>
        ) : tier === 3 ? (
          <div className="ceremony-facets">
            {[0, 1, 2, 3].map((i) => (
              <i key={i} style={{ "--facet": i } as React.CSSProperties} />
            ))}
          </div>
        ) : tier === 4 ? (
          <div className="ceremony-oracle">
            <i />
            <i />
            <i />
            <b />
          </div>
        ) : (
          <div className="ceremony-coronation">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <i key={i} style={{ "--pillar": i } as React.CSSProperties} />
            ))}
            <b />
            <b />
          </div>
        )}
      </div>
      <p className="ux-kicker">Competitive distinction</p>
      <DistinctionArt rank={tier} className="ceremony-insignia" />
      <h2 id="promotion-title">{title || DISTINCTIONS[tier].name}</h2>
      <p>
        {preview
          ? "Ceremony preview. No distinction awarded."
          : "Reality recognizes the record."}
      </p>
      <button autoFocus className="ux-button" onClick={()=>{ref.current?.close();onClose();}}>
        Continue
      </button>
    </dialog>
  );
}
