import { UIIcon, type IconName } from "./ApprovedUI";
export const DISTINCTIONS = [
  { id: "barely-qualified", name: "Barely Qualified", glyph: "question" },
  { id: "occasionally-right", name: "The Occasionally Right", glyph: "check" },
  { id: "usual-suspects", name: "The Usual Suspects", glyph: "target" },
  { id: "savant", name: "The Savant", glyph: "diamond" },
  { id: "oracles", name: "The Oracles", glyph: "eye" },
  { id: "know-it-alls", name: "The Know It Alls", glyph: "crown" },
] as const;
const honorArt: Record<string, IconName> = {
  "all-present": "users",
  "no-weak-links": "shield",
  "hive-mind": "brain",
  "perfect-attendance": "check",
  comeback: "bolt",
  "against-the-odds": "compass",
  dynasty: "crown",
  "collective-genius": "fingerprint",
  "first-call": "bolt",
  polymath: "brain",
  "insufferably-correct": "target",
  "founding-class-2026": "compass",
  immortal: "crown",
  foresighted: "eye",
  "peoples-menace": "swords",
  undisputed: "shield",
  "i-told-you-so": "check",
  "streak-3": "flame",
  "streak-7": "flame",
  "streak-30": "flame",
  "streak-100": "flame",
  "streak-365": "flame",
};
export function DistinctionArt({
  rank = 0,
  achievementKey,
  className = "",
}: {
  rank?: number;
  achievementKey?: string;
  className?: string;
}) {
  const tier = Math.max(0, Math.min(5, rank)),
    glyph = DISTINCTIONS[tier].glyph;
  const honor = achievementKey
    ? (honorArt[achievementKey] ??
      (achievementKey.startsWith("championship:")
        ? "trophy"
        : achievementKey.startsWith("season:")
          ? "trophy"
          : "fingerprint"))
    : null;
  // Unknown historical keys retain a fixed key-derived engraving, independent of collection order.
  const engraving = achievementKey
    ? [...achievementKey].reduce(
        (n, c) => (n * 31 + c.charCodeAt(0)) >>> 0,
        17,
      ) % 12
    : 0;
  return (
    <svg
      className={`distinction-art ${className}`}
      viewBox="0 0 180 200"
      role="img"
      aria-label={
        achievementKey ? "Earned honor insignia" : DISTINCTIONS[tier].name
      }
    >
      {(tier >= 3 || honor) && (
        <g fill="none" stroke="currentColor" opacity=".25">
          {[64, 76, 86].map((r) => (
            <circle key={r} cx="90" cy="96" r={r} />
          ))}
        </g>
      )}
      <path
        className="insignia-shield"
        d="M90 13 28 40l11 81q16 36 51 61 35-25 51-61l11-81Z"
        fill={tier === 5 && !honor ? "currentColor" : "#1d1d1d"}
        stroke="currentColor"
        strokeWidth={tier >= 3 ? 5 : 2.8}
      />
      <g
        fill="none"
        stroke={tier === 5 && !honor ? "#0a0a0a" : "currentColor"}
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {honor ? (
          <>
            <UIIcon name={honor} x="58" y="60" width="64" height="64" />
            <path
              d={`M${54 + engraving} 142h${72 - engraving * 2}`}
              strokeWidth="2"
            />
          </>
        ) : glyph === "question" ? (
          <>
            <path d="M70 71q21-23 38-4t-18 34v13" />
            <path d="M90 133h.1" />
          </>
        ) : glyph === "check" ? (
          <path d="m60 97 22 22 40-49" />
        ) : glyph === "target" ? (
          <>
            <circle cx="90" cy="96" r="35" />
            <circle cx="90" cy="96" r="16" />
            <path d="M90 50v20m0 53v20M44 96h20m52 0h20" />
          </>
        ) : glyph === "diamond" ? (
          <>
            <path d="m90 54 37 43-37 45-37-45Z M90 54v88 M53 97h74" />
          </>
        ) : glyph === "eye" ? (
          <>
            <path d="M44 96q46-62 92 0-46 62-92 0Z" />
            <circle cx="90" cy="96" r="19" />
          </>
        ) : (
          <>
            <path d="m52 74 19 24 19-43 19 43 19-24-14 56H66Z" fill="#0a0a0a" />
            <path d="M65 143h50" />
          </>
        )}
      </g>
    </svg>
  );
}
