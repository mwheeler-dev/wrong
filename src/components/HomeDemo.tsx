"use client";
import Link from "next/link";
import { EdgeOutcomes } from "./EdgeOutcomes";
import { useState } from "react";
import { rememberPractice } from "@/lib/intro-preference";
import { QuestionCard } from "./QuestionCard";
import { ConfidenceSelector } from "./ConfidenceSelector";
import { ReasoningButtons } from "./ReasoningButtons";
import type { Answer, Confidence } from "@/lib/scoring";
import type { ReasoningToken } from "@/lib/reasoning";
export function HomeDemo() {
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [reason, setReason] = useState<ReasoningToken | null>(null);
  const [stage, setStage] = useState(0);
  return (
    <section className="home-demo-approved">
      <p className="ux-kicker text-muted">Try Wrong.</p>
      <h2 className="mt-4 text-xl">Make your first call.</h2>
      <div className="mt-4">
        {stage === 0 ? (
          <>
            <QuestionCard
              question={{
                id: "demo",
                text: "Will humans return to the surface of the Moon before 2030?",
                category: "Science",
                closesLabel: "Illustrative demo · not a live question",
              }}
              answer={answer}
              onSelectAnswer={setAnswer}
            />
            <div className="card mt-3">
              <ConfidenceSelector value={confidence} onChange={setConfidence} />
              {confidence !== null && <EdgeOutcomes confidence={confidence} />}
              <button
                type="button"
                disabled={!answer || !confidence}
                onClick={() => setStage(1)}
                className="btn-accent mt-4 w-full"
              >
                Lock It In
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="card">
              <p className="label">Your prediction</p>
              <p className="display mt-2 text-4xl">
                {answer} · {confidence}%
              </p>
            </div>
            {stage === 1 ? (
              <div className="card mt-3">
                <ReasoningButtons value={reason} onChange={setReason} />
                <button
                  type="button"
                  disabled={!reason}
                  onClick={() => { rememberPractice(); setStage(2); }}
                  className="btn-accent mt-3 w-full"
                >
                  Continue
                </button>
              </div>
            ) : (
              <div className="mt-3">
                <div className="rounded-3xl bg-ink p-5 text-paper">
                  <h3 className="display text-3xl">Reality keeps score.</h3>
                  <p className="mt-2">
                    You backed {answer} with {confidence}% confidence.
                  </p>
                  {confidence !== null && (
                    <EdgeOutcomes confidence={confidence} />
                  )}
                  <p className="mt-4 text-xs text-paper/70">
                    Demo predictions do not affect your Edge.
                  </p>
                </div>
                <h3 className="display mt-5 text-2xl">
                  Think you’ve got good judgment?
                </h3>
                <p className="mt-2 text-sm text-muted">
                  Live questions have a 30-second timer. Play for real, build your Edge and find out where you stand.
                </p>
                <Link href="/signup" className="btn-accent mt-4 w-full">
                  Play for real
                </Link>
                <button
                  type="button"
                  className="btn-ghost w-full"
                  onClick={() => {
                    setAnswer(null);
                    setConfidence(null);
                    setReason(null);
                    setStage(0);
                  }}
                >
                  Try again
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
