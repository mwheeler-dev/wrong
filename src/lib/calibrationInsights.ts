import { computeCalibration, type CalibrationRow } from "./calibration";
export const INSIGHT_SAMPLE = 10;
export type EvidenceCall = {
  confidence: number;
  score: number | null;
  resolvedAt?: Date | string | null;
  category?: string;
  reasoning?: string[];
};
export function calibrationStatement(row: CalibrationRow) {
  if (!row.total || row.accuracy == null)
    return {
      title: "Reality needs more evidence.",
      detail: "No confirmed outcomes at this confidence level.",
      kind: "empty",
    };
  const gap = row.accuracy - row.level,
    amount = Math.abs(gap);
  return {
    title:
      gap < -5
        ? "Confidence got ahead of the evidence."
        : gap > 5
          ? "You gave yourself too little credit."
          : "Confidence met reality.",
    detail: `Your accuracy is ${amount} percentage ${amount === 1 ? "point" : "points"} ${gap < 0 ? "below" : gap > 0 ? "above" : "from"} your stated confidence.${row.total < INSIGHT_SAMPLE ? " Early evidence; this is descriptive, not a reliable pattern." : ""}`,
    kind: gap < -5 ? "over" : gap > 5 ? "under" : "close",
  };
}
function interval(correct: number, n: number) {
  const z = 1.96,
    p = correct / n,
    d = 1 + (z * z) / n,
    c = (p + (z * z) / (2 * n)) / d,
    h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [100 * (c - h), 100 * (c + h)];
}
export function intellectualInsights(calls: EvidenceCall[]) {
  const done = calls.filter((c) => c.score != null),
    rows = computeCalibration(done),
    eligible = rows.filter((r) => r.total >= INSIGHT_SAMPLE && r.gap != null);
  const best =
    [...eligible].sort(
      (a, b) => Math.abs(a.gap!) - Math.abs(b.gap!) || b.total - a.total,
    )[0] ?? null;
  const biggest =
    [...eligible].sort(
      (a, b) => Math.abs(b.gap!) - Math.abs(a.gap!) || b.total - a.total,
    )[0] ?? null;
  const patterns = (key: "category" | "reasoning") =>
    [
      ...new Set(
        done.flatMap((c) =>
          key === "category"
            ? [c.category ?? "Uncategorized"]
            : (c.reasoning ?? []),
        ),
      ),
    ]
      .map((name) => {
        const group = done.filter((c) =>
            key === "category"
              ? c.category === name
              : c.reasoning?.includes(name),
          ),
          n = group.length,
          correct = group.filter((c) => c.score! > 0).length,
          confidence = n ? group.reduce((s, c) => s + c.confidence, 0) / n : 0;
        return {
          name,
          n,
          accuracy: n ? Math.round((100 * correct) / n) : null,
          confidence: Math.round(confidence),
          gap: n ? Math.round((100 * correct) / n - confidence) : null,
        };
      })
      .filter((r) => r.n >= INSIGHT_SAMPLE);
  const sorted = [...done]
    .filter((c) => c.resolvedAt)
    .sort((a, b) => +new Date(a.resolvedAt!) - +new Date(b.resolvedAt!));
  const ece = (part: EvidenceCall[]) =>
    computeCalibration(part).reduce(
      (s, r) => s + r.total * Math.abs(r.gap ?? 0),
      0,
    ) / Math.max(1, part.length);
  const middle = Math.floor(sorted.length / 2),
    trend =
      middle >= INSIGHT_SAMPLE
        ? {
            earlier: Math.round(ece(sorted.slice(0, middle))),
            recent: Math.round(ece(sorted.slice(middle))),
            n: sorted.length,
          }
        : null;
  let supported = false;
  if (biggest) {
    const [lo, hi] = interval(biggest.correct, biggest.total);
    supported =
      biggest.total >= 30 && (biggest.level < lo || biggest.level > hi);
  }
  return {
    best,
    biggest,
    supported,
    categories: patterns("category"),
    reasoning: patterns("reasoning"),
    trend,
    total: done.length,
  };
}
