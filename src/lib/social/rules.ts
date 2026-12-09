export const RANKS = [
  "Barely Qualified",
  "The Occasionally Right",
  "The Usual Suspects",
  "The Savant",
  "The Oracles",
  "The Know It Alls",
] as const;
export const seasonKey = (date = new Date()) => date.toISOString().slice(0, 7);
export function pair(a: string, b: string) {
  return a < b ? { a, b } : { a: b, b: a };
}
export function rankFor(
  eligible: number,
  higher: number,
  samples: number,
  accuracy: number,
  calibrationGap: number,
  categories: number
) {
  if (
    eligible < 20 ||
    samples < 20 ||
    accuracy < 55 ||
    calibrationGap > 25 ||
    categories < 3
  )
    return 0;
  const pct = higher / eligible;
  const tier =
    pct < 0.01
      ? 5
      : pct < 0.05
      ? 4
      : pct < 0.15
      ? 3
      : pct < 0.3
      ? 2
      : pct < 0.6
      ? 1
      : 0;
  // Prestige requires population and a larger resolved record, not a tiny top slice.
  return Math.min(
    tier,
    eligible >= 100 &&
      samples >= 100 &&
      accuracy >= 70 &&
      calibrationGap <= 15 &&
      categories >= 5
      ? 5
      : eligible >= 40 && samples >= 50 && accuracy >= 65
      ? 4
      : 3
  );
}
export type MatchCall = {
  questionId: string;
  score: number | null;
  answer: string;
  confidence: number;
  createdAt: Date;
  resolvedAt: Date | null;
};
export function matchups(left: MatchCall[], right: MatchCall[]) {
  const index = new Map(right.map((p) => [p.questionId, p]));
  return left.flatMap((a) => {
    const b = index.get(a.questionId);
    return b
      ? [
          {
            questionId: a.questionId,
            left: a,
            right: b,
            pending: a.score === null || b.score === null,
            winner:
              a.score === null || b.score === null
                ? null
                : a.score > b.score
                ? "left"
                : a.score < b.score
                ? "right"
                : "draw",
            resolvedAt:
              a.resolvedAt && b.resolvedAt
                ? new Date(Math.max(+a.resolvedAt, +b.resolvedAt))
                : null,
          },
        ]
      : [];
  });
}
export function seriesRecord(
  matches: ReturnType<typeof matchups>,
  bestOf: number
) {
  let wins = 0,
    losses = 0,
    draws = 0;
  const played = [];
  const timeline: {
    questionId: string;
    wins: number;
    losses: number;
    draws: number;
  }[] = [];
  for (const m of [...matches]
    .filter((m) => !m.pending)
    .sort(
      (a, b) =>
        +(a.resolvedAt ?? 0) - +(b.resolvedAt ?? 0) ||
        a.questionId.localeCompare(b.questionId)
    )) {
    if (wins > bestOf / 2 || losses > bestOf / 2) break;
    played.push(m.questionId);
    if (m.winner === "left") wins++;
    else if (m.winner === "right") losses++;
    else draws++;
    timeline.push({ questionId: m.questionId, wins, losses, draws });
  }
  return {
    wins,
    losses,
    draws,
    played,
    timeline,
    complete: wins > bestOf / 2 || losses > bestOf / 2,
  };
}
export function safeReturn(value: string | null) {
  return value &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
    ? value
    : "/play";
}
