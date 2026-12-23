"use client";
import { useRef, useState } from "react";
import { RecordShare } from "./RecordShare";
export type ShowdownSlide = {
  title: string;
  metric: string;
  context: string;
  punchline: string;
};
export function WeeklyShowdown({
  slides,
  username,
  period,
}: {
  slides: ShowdownSlide[];
  username: string;
  period: string;
}) {
  const rail = useRef<HTMLDivElement>(null),
    [active, setActive] = useState(0);
  return (
    <section className="showdown">
      <header>
        <p className="ux-kicker">{period}</p>
        <h1>Weekly Showdown.</h1>
        <p>Your week in judgment.</p>
      </header>
      <div
        className="showdown-progress"
        aria-label={`Slide ${active + 1} of ${slides.length}`}
      >
        {slides.map((s, i) => (
          <button
            key={i}
            aria-label={`Show slide ${i + 1}: ${s.title}`}
            aria-current={i === active ? "step" : undefined}
            onClick={() => {
              rail.current?.children[i].scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                  .matches
                  ? "auto"
                  : "smooth",
                block: "nearest",
                inline: "start",
              });
              setActive(i);
            }}
          />
        ))}
      </div>
      <div
        ref={rail}
        data-craft-carousel className="showdown-rail"
        onScroll={() => {
          const r = rail.current;
          if (r) {
            let best = 0,
              d = Infinity;
            Array.from(r.children).forEach((n, i) => {
              const v = Math.abs(
                n.getBoundingClientRect().left - r.getBoundingClientRect().left,
              );
              if (v < d) {
                d = v;
                best = i;
              }
            });
            setActive(best);
          }
        }}
      >
        {slides.map((s, i) => (
          <article
            key={i}
            className={`showdown-slide ${i % 2 ? "lime" : ""}`}
            aria-label={`Weekly Showdown ${i + 1} of ${slides.length}`}
          >
            <div className="showdown-line" />
            <p className="ux-kicker">
              WEEKLY SHOWDOWN · {i + 1}/{slides.length}
            </p>
            <h2>{s.title}</h2>
            <p className="showdown-metric">{s.metric}</p>
            <p className="showdown-context">{s.context}</p>
            <hr />
            <p className="showdown-punch">{s.punchline}</p>
            <div className="showdown-bottom">
              <strong>Wrong.</strong>
              <RecordShare {...s} username={username} lime={!!(i % 2)} />
            </div>
          </article>
        ))}
      </div>
      <p className="ux-sub mt-4">
        Only settled results from your completed week appear here. Swipe to see
        your receipts.
      </p>
    </section>
  );
}
