"use client";
import { forwardRef } from "react";
export type PosterProps = {
  title: string;
  eyebrow: string;
  metric: string;
  context: string;
  punchline: string;
  username?: string;
  lime?: boolean;
  story?: boolean;
  progress?: number | null;
  secondary?: string;
};
function wrap(text: string, width: number) {
  const out: string[] = [];
  let row = "";
  for (const word of text.split(/\s+/)) {
    if ((row + " " + word).trim().length > width && row) {
      out.push(row);
      row = "";
    }
    if (word.length > width) {
      if (row) {
        out.push(row);
        row = "";
      }
      for (let i = 0; i < word.length; i += width)
        out.push(word.slice(i, i + width));
    } else row += (row ? " " : "") + word;
  }
  if (row) out.push(row);
  return out;
}
/** Independent Feed and Story compositions in export pixel coordinates. */
export const SocialPoster = forwardRef<SVGSVGElement, PosterProps>(
  function SocialPoster(p, ref) {
    const h = p.story ? 1920 : 1350,
      fg = p.lime ? "#0A0A0A" : "#FAFAFA",
      accent = p.lime ? "#0A0A0A" : "#B8F000";
    const title = wrap(p.title, 23),
      context = wrap(p.context, 36);
    const titleY = p.story ? 310 : 220,
      metricY = titleY + title.length * 92 + (p.story ? 250 : 150);
    const metricSize = Math.min(
      p.story ? 300 : 230,
      900 / (Math.max(p.metric.length, 1) * 0.63),
    );
    const contextY = metricY + 85,
      dividerY = Math.max(
        p.story ? 1100 : 845,
        contextY + context.length * 45 + 48,
      );
    let punchSize=50,punch=wrap(p.punchline,29);
    while(punchSize>14&&(punch.length*(punchSize+13)>h-dividerY-290)){
      punchSize-=2;
      punch=wrap(p.punchline,Math.floor(900/(punchSize*.61)));
    }
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 1080 ${h}`}
        width="1080"
        height={h}
        className="social-poster"
        role="img"
        aria-label={`${p.title} ${p.metric}. ${p.context}. ${p.punchline}`}
        style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
      >
        <rect width="1080" height={h} fill={p.lime ? "#B8F000" : "#0A0A0A"} />
        <g fill="none" stroke={accent} strokeWidth="3" opacity=".12">
          {[120, 205, 290].map((r) => (
            <circle key={r} cx="1030" cy={p.story ? 210 : 80} r={r} />
          ))}
        </g>
        <g fill={fg}>
          <text
            x="80"
            y={p.story ? 170 : 125}
            fontSize="28"
            fontWeight="700"
            letterSpacing="4"
          >
            {p.eyebrow}
          </text>
          {title.map((line, i) => (
            <text
              key={i}
              x="80"
              y={titleY + i * 92}
              fontSize="80"
              fontWeight="800"
            >
              {line}
            </text>
          ))}
          <text
            x="72"
            y={metricY}
            fontSize={metricSize}
            fill={accent}
            fontWeight="800"
            letterSpacing="-3"
          >
            {p.metric}
          </text>
          {context.map((line, i) => (
            <text key={i} x="80" y={contextY + i * 45} fontSize="36">
              {line}
            </text>
          ))}
          {p.progress != null && (
            <g>
              <rect
                x="80"
                y={dividerY - 65}
                width="920"
                height="23"
                rx="12"
                fill={accent}
                opacity=".2"
              />
              <rect
                x="80"
                y={dividerY - 65}
                width={(920 * Math.max(0, Math.min(100, p.progress))) / 100}
                height="23"
                rx="12"
                fill={accent}
              />
            </g>
          )}
          <path
            d={`M80 ${dividerY}H1000`}
            stroke={fg}
            opacity=".3"
            strokeWidth="2"
          />
          {punch.map((line, i) => (
            <text
              key={i}
              x="80"
              y={dividerY + 90 + i * (punchSize + 13)}
              fontSize={punchSize}
              fontWeight="700"
            >
              {line}
            </text>
          ))}
          {p.secondary && (
            <text x="80" y={h - 260} fontSize="32">
              {p.secondary}
            </text>
          )}
          {p.username && (
            <text
              x="80"
              y={h - 185}
              fontSize={Math.min(32, 900 / (p.username.length * 0.65 + 1))}
            >
              @{p.username}
            </text>
          )}
          <text x="80" y={h - 70} fontSize="88" fontWeight="800">
            Wrong.
          </text>
        </g>
      </svg>
    );
  },
);
