import { CONFIDENCE_LEVELS, type Confidence } from "./scoring";

export type CalibrationRow = {
  level: Confidence;
  total: number;
  correct: number;
  accuracy: number | null; // 0-100, null if no data
  gap: number | null; // accuracy - level; negative = overconfident
};

export type ResolvedCalibrationRow = CalibrationRow & {
  accuracy: number;
  gap: number;
};

function hasResolvedData(row: CalibrationRow): row is ResolvedCalibrationRow {
  return row.accuracy != null && row.gap != null;
}

export function computeCalibration(
  resolvedPredictions: { confidence: number; score: number | null }[],
): CalibrationRow[] {
  return CONFIDENCE_LEVELS.map((level) => {
    const inLevel = resolvedPredictions.filter(
      (p) => p.confidence === level && p.score != null,
    );
    const total = inLevel.length;
    const correct = inLevel.filter((p) => (p.score ?? 0) > 0).length;
    const accuracy = total === 0 ? null : Math.round((correct / total) * 100);
    const gap = accuracy == null ? null : accuracy - level;
    return { level, total, correct, accuracy, gap };
  });
}

// ─── Copy generator ─────────────────────────────────────────────────────
// Per-row copy is intentionally short. Each row produces three pieces:
//   - "lede"     : narrative about the confidence bet itself (e.g. "You wager 60% confidence.")
//   - "response" : reality's response, fact-based ("Reality agrees 50% of the time.")
//   - "verdict"  : label + line + tone, the editorial flourish
//
// Tone is tunable: we mix observational ("Close. Tight but not perfect."),
// reflective ("Sharp call. Reality nods."), and sharp ("Reality pushes back.")
// We avoid mean-spirited copy — the goal is psychological revelation, not insult.

type Tone = "elite" | "good" | "ok" | "bad" | "neutral";

export type CalibrationVerdict = {
  label: string;
  line: string;
  tone: Tone;
};

export type CalibrationCopy = {
  lede: string;
  response: string;
  verdict: CalibrationVerdict;
};

// Per-row lede now spells out the bet AND the resolved count, so the
// sentence stands alone even if a user skims past the eyebrow header
// above. Past tense ("selected", "agreed") so the row reads as history,
// not as a real-time wager.
function ledeFor(level: Confidence, total: number): string {
  if (total === 0) {
    return `No ${level}% confidence predictions resolved yet.`;
  }
  return `You selected ${level}% confidence on ${total} resolved question${
    total === 1 ? "" : "s"
  }.`;
}

export function calibrationCopyFor(
  level: Confidence,
  accuracy: number | null,
  total: number,
): CalibrationCopy {
  const lede = ledeFor(level, total);

  if (accuracy == null || total === 0) {
    return {
      lede,
      response: "Reality hasn’t weighed in yet.",
      verdict: { label: "—", line: "Need more reps.", tone: "neutral" },
    };
  }

  // Match the lede's past tense — these are resolved outcomes, not a
  // running average that's still moving.
  const response = `Reality agreed ${accuracy}% of the time.`;

  if(total<10)return {lede,response,verdict:{label:"Developing evidence.",line:"This sample is descriptive, not a reliable pattern.",tone:"neutral"}};
  const gap=accuracy-level;
  return {lede,response,verdict:gap < -5 ? {label:"Overconfident.",line:`Accuracy is ${-gap} percentage points below stated confidence.`,tone:"bad"}:gap>5?{label:"Underconfident.",line:`Accuracy is ${gap} percentage points above stated confidence.`,tone:"ok"}:{label:"Well calibrated.",line:"Observed accuracy closely matches stated confidence.",tone:"good"}};
}

// ─── Top-level verdict (one-liner above the table) ──────────────────────

export function calibrationVerdict(rows: CalibrationRow[]): string {
  const withData = rows.filter(hasResolvedData);
  if (withData.length === 0) return "Reality hasn’t weighed in yet.";

  const candidates=withData.filter(r=>r.total>=10);
  if(!candidates.length)return "Early evidence. More resolved calls are needed.";
  const best=[...candidates].sort((a,b)=>Math.abs(a.gap)-Math.abs(b.gap))[0];
  return `At ${best.level}% confidence, observed accuracy is ${best.accuracy}% across ${best.total} settled calls. Your closest match to reality so far.`;
}
