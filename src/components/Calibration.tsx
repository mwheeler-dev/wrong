"use client";
import { useState } from "react";
import {authoredCopy} from "@/lib/social/personality";
import type { CalibrationRow } from "@/lib/calibration";
import {
  calibrationStatement,
  type intellectualInsights,
} from "@/lib/calibrationInsights";
import { ExperienceEmpty } from "./ExperienceEmpty";
import { RecordShare } from "./RecordShare";
type Insights = ReturnType<typeof intellectualInsights>;
export function Calibration({
  rows,
  verdict,
  insights,
  username = "",
}: {
  rows: CalibrationRow[];
  verdict?: string;
  insights?: Insights;
  username?: string;
}) {
  const [level, setLevel] = useState(
    rows.find((r) => r.level === 80 && r.total)?.level ??
      rows.find((r) => r.total)?.level ??
      60,
  );
  if (rows.every((r) => !r.total))
    return <ExperienceEmpty kind="calibration" />;
  const selected = rows.find((r) => r.level === level)!,
    copy = calibrationStatement(selected),
    best = insights?.best;
  const x = (n: number) => 80 + n * 4.85,
    y = (n: number) => 330 - n * 2.65;
  return (
    <section
      className="calibration-experience"
      aria-label="Confidence versus reality"
    >
      <div className="calibration-chart-panel">
        <p className="ux-kicker text-accent">Confidence vs. reality</p>
        <h2>
          How well do you
          <br />
          know yourself?
        </h2>
        <svg
          viewBox="0 0 640 410"
          role="group"
          aria-label="Observed accuracy by confidence"
        >
          <text x="590" y="38" textAnchor="end" fill="#aaa" fontSize="24">
            Perfect calibration
          </text>
          {[0, 25, 50, 75, 100].map((n) => (
            <g key={n}>
              <path d={`M80 ${y(n)}H565`} stroke="#333" />
              <text
                x="60"
                y={y(n) + 5}
                fill="#aaa"
                fontSize="24"
                textAnchor="end"
              >
                {n}%
              </text>
              <text
                x={x(n)}
                y="365"
                fill="#aaa"
                fontSize="24"
                textAnchor="middle"
              >
                {n}%
              </text>
            </g>
          ))}
          <path
            d="M80 330 565 65"
            stroke="#888"
            strokeDasharray="10 10"
            strokeWidth="3"
          />
          {rows.filter((r) => r.total).length > 1 && (
            <polyline
              points={rows
                .filter((r) => r.total)
                .map((r) => `${x(r.level)},${y(r.accuracy!)}`)
                .join(" ")}
              stroke="#b8f000"
              strokeWidth="5"
              fill="none"
            />
          )}
          {rows
            .filter((r) => r.total)
            .map((r, i) => (
              <g key={r.level}>
                {r.level === level && (
                  <circle
                    cx={x(r.level)}
                    cy={y(r.accuracy!)}
                    r="23"
                    fill="#b8f000"
                    opacity=".18"
                  />
                )}
                <circle
                  role="button"
                  tabIndex={0}
                  aria-label={`${r.level}% confidence, ${r.accuracy}% accuracy, ${r.total} resolved calls`}
                  onClick={() => setLevel(r.level)}
                  onFocus={() => setLevel(r.level)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setLevel(r.level);
                    }
                  }}
                  cx={x(r.level)}
                  cy={y(r.accuracy!)}
                  r="10"
                  fill="#b8f000"
                  stroke="#0a0a0a"
                  strokeWidth="5"
                />
                <text
                  x={x(r.level)}
                  y={y(r.accuracy!) + (r.accuracy!>85?(i%2?64:36):r.accuracy!<15?(i%2?-28:-58):(i%2?-28:36))}
                  fill="#b8f000"
                  fontSize="26"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {r.accuracy}%
                </text>
              </g>
            ))}
          <text x="330" y="400" fill="#aaa" fontSize="24" textAnchor="middle">
            Your confidence
          </text>
        </svg>
        <div className="calibration-sweet">
          <p className="ux-kicker text-accent">
            {best ? "Your sweet spot" : "Developing evidence"}
          </p>
          <h3>
            {best
              ? `${best.level}% confidence.`
              : "A record takes more than a hunch."}
          </h3>
          <p>
            {best
              ? `Of confidence levels with at least 10 resolved calls, this is where your judgment most closely matches reality. ${best.correct}/${best.total} correct.`
              : "Ten resolved calls at a confidence level unlock descriptive comparisons. Every observed point is shown above."}
          </p>
        </div>
      </div>
      <div
        className="confidence-evidence-cards"
        aria-label="Select confidence level"
      >
        {rows.map((r) => (
          <button
            key={r.level}
            aria-pressed={r.level === level}
            onClick={() => setLevel(r.level)}
          >
            <strong>{r.level}%</strong>
            <span>Confidence</span>
            <b>{r.accuracy == null ? "—" : `${r.accuracy}%`}</b>
            <span>Accuracy</span>
            <small>{r.total} resolved</small>
          </button>
        ))}
      </div>
      <div className={`calibration-detail ${copy.kind}`} aria-live="polite">
        <div>
          <h3>{level}% confidence</h3>
          <strong>
            {selected.gap == null
              ? "—"
              : `${selected.gap > 0 ? "+" : ""}${selected.gap} pp`}
          </strong>
        </div>
        <div className="calibration-fill">
          <i style={{ width: `${selected.accuracy ?? 0}%` }} />
        </div>
        <div className="calibration-counts">
          <span>
            {selected.correct}/{selected.total} correct
          </span>
          <span>
            {selected.accuracy == null
              ? "No results"
              : `${selected.accuracy}% accuracy`}
          </span>
        </div>
        <h4>{copy.title}</h4>
        <p>{copy.detail}</p>
      </div>
      {insights && (
        <div className="intellectual-insights">
          {insights.biggest && (
            <article>
              <p className="ux-kicker text-accent">
                {insights.biggest.gap! < 0
                  ? "Confidence Without Evidence."
                  : "Chronically Underestimated."}
              </p>
              <h3>{Math.abs(insights.biggest.gap!)} percentage-point gap.</h3>
              <p>
                {insights.biggest.level}% confidence ·{" "}
                {insights.biggest.accuracy}% accuracy · {insights.biggest.total}{" "}
                calls.{" "}
                {insights.supported
                  ? "The confidence level falls outside the observed accuracy’s 95% Wilson interval. This describes the record, not your personality."
                  : "A descriptive observation; more outcomes may change this pattern."}
              </p>
              <RecordShare
                title={
                  insights.biggest.gap! < 0
                    ? "The Audacity."
                    : "The Calculated Risk."
                }
                metric={`${insights.biggest.accuracy}%`}
                context={`Accuracy at ${insights.biggest.level}% confidence · ${insights.biggest.total} calls`}
                username={username}
                punchline={
                  insights.biggest.gap! < 0
                    ? authoredCopy("Overconfidence Remark",`${insights.biggest.level}:${insights.biggest.total}`)
                    : authoredCopy("Underconfidence Remark",`${insights.biggest.level}:${insights.biggest.total}`)
                }
              />
            </article>
          )}
          {insights.trend && (
            <article>
              <h3>Your confidence over time.</h3>
              <p>
                Weighted absolute calibration gap: {insights.trend.earlier} pp
                in the earlier half, {insights.trend.recent} pp in the recent
                half of {insights.trend.n} confirmed calls. Different question
                mixes can affect this comparison.
              </p>
            </article>
          )}
          {[
            ["Category patterns", insights.categories],
            ["Reasoning performance", insights.reasoning],
          ].map(([title, data]) => (
            <article key={title as string}>
              <h3>{title as string}</h3>
              {!(data as Insights["categories"]).length ? (
                <p>At least 10 resolved calls per group are needed.</p>
              ) : (
                (data as Insights["categories"]).map((r) => (
                  <p key={r.name}>
                    {r.name}: {r.accuracy}% accuracy · {r.confidence}% average
                    confidence · {r.n} calls.
                  </p>
                ))
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
