"use client";
import {useState} from "react";
import Link from "next/link";
import {ExperienceEmpty} from "./ExperienceEmpty";
import { formatEdge } from "@/lib/edge";
export function EdgeRace({
  series,
  ownId,
  period,
}: {
  series: {
    id: string;
    username: string;
    points: { date: string; score: number }[];
  }[];
  ownId?: string;
  period: string;
}) {
  const [selected,setSelected]=useState<{name:string;date:string;score:number}|null>(null);
  const dates = [
    ...new Set(series.flatMap((s) => s.points.map((p) => p.date))),
  ].sort();
  const values = series.map((s) => {
    let score = 0;
    return {
      s,
      points: dates.map((date) => ({
        date,
        score: (score += s.points
          .filter((p) => p.date === date)
          .reduce((a, p) => a + p.score, 0)),
      })),
    };
  });
  const all = values.flatMap((v) => v.points.map((p) => p.score)),
    min = Math.min(0, ...all),
    max = Math.max(1, ...all),
    range = max - min || 1;
  const W = 700, H = 350, pad = 20, left = 76, right = 28;
  const day = (date: string) => Date.parse(date + "T12:00:00Z");
  const span = dates.length > 1 ? day(dates.at(-1)!) - day(dates[0]) : 0;
  const x = (i: number) => span
    ? left + ((day(dates[i]) - day(dates[0])) / span) * (W - left - right)
    : (left + W - right) / 2;
  const y = (score: number) => H - pad - ((score - min) / range) * (H - pad * 2);
  const seriesColor = (id: string, i: number) =>
    id === ownId ? "#b8f000" : ["#fff","#999","#61cbe8","#e7c574"][i%4];
  const dateLabel = (date: string) => new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  });
  const labeledDates = dates.reduce<number[]>((indices, _, i) => {
    if (i === 0 || i === dates.length - 1) indices.push(i);
    else if (x(i) - x(indices.at(-1) ?? 0) >= 105 && x(dates.length - 1) - x(i) >= 105) indices.push(i);
    return indices;
  }, []);
  const own = values.find((v) => v.s.id === ownId),
    ownScore = own?.points.at(-1)?.score ?? 0,
    leader = values.length ? Math.max(...values.map((v) => v.points.at(-1)?.score ?? 0)) : 0;
  if(!dates.length)return <ExperienceEmpty kind="race"/>;
  return (
    <section className="ux-dark edge-race">
      <p className="ux-kicker text-accent">The Edge Race · {period}</p>
      <h2 className="mt-5 text-2xl">
        {own && leader > ownScore ? "Closing the gap." : "Reality keeps score."}
      </h2>
      {own && (
        <>
          <p className="mt-3 ux-sub">Your Edge</p>
          <p className="ux-number mt-2 text-accent">{formatEdge(ownScore)}</p>
          <p className="mt-2 ux-sub">
            {leader > ownScore
              ? `${leader - ownScore} points behind first place`
              : "On the board."}
          </p>
        </>
      )}
      {dates.length ? (
        <svg
          viewBox={`0 0 ${W} ${H + 45}`}
          className="mt-8 w-full"
          role="img"
          aria-label="Cumulative resolved Edge history"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const gridY = pad + t * (H - pad * 2);
            return <g key={t}>
              <line x1={left} x2={W-right} y1={gridY} y2={gridY}
                stroke="#444" strokeWidth="2" strokeDasharray="6 8"/>
              <text x={left - 9} y={gridY + 5} fill="#aaa" fontSize="16" textAnchor="end">
                {formatEdge(Math.round(max - t * range))}
              </text>
            </g>;
          })}
          {values.map((v, i) => {
            const color = seriesColor(v.s.id, i);
            return (
              <g key={v.s.id}>
                {v.s.id === ownId && (
                  <polygon
                    points={`${x(0)},${y(0)} ${v.points
                      .map((p, i) => `${x(i)},${y(p.score)}`)
                      .join(" ")} ${x(v.points.length - 1)},${y(0)}`}
                    fill="#b8f000"
                    opacity=".12"
                  />
                )}
                <polyline
                  points={v.points
                    .map((p, i) => `${x(i)},${y(p.score)}`)
                    .join(" ")}
                  fill="none"
                  stroke={color}
                  strokeWidth={v.s.id === ownId ? 7 : 4}
                  strokeLinejoin="round"
                />
                {v.points.map((p,n)=><circle key={p.date} cx={x(n)} cy={y(p.score)} r={selected?.name===v.s.username&&selected.date===p.date?9:6} fill={color} stroke="transparent" strokeWidth="72" style={{paintOrder:"stroke",cursor:"pointer"}} tabIndex={0} role="button" aria-label={`${v.s.username}, ${p.date}, ${formatEdge(p.score)} Edge`} onFocus={()=>setSelected({name:v.s.username,...p})} onMouseEnter={()=>setSelected({name:v.s.username,...p})} onClick={()=>setSelected({name:v.s.username,...p})} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setSelected({name:v.s.username,...p})}}}><title>{`${v.s.username} · ${p.date} · ${formatEdge(p.score)}`}</title></circle>)}
              </g>
            );
          })}
          {labeledDates.map(i => <text key={dates[i]} x={x(i)} y={H+25}
            fill="#aaa" fontSize="16" textAnchor={dates.length === 1 ? "middle" : i === 0 ? "start" : i === dates.length-1 ? "end" : "middle"}>
            {dateLabel(dates[i])}
          </text>)}
        </svg>
      ) : (
        <p className="my-8 ux-sub">The race begins when your calls settle.</p>
      )}
      <p className="mt-2 text-xs text-paper/70">Cumulative Edge · {dates[0]?.slice(0,4)}{dates.at(-1)?.slice(0,4)!==dates[0]?.slice(0,4) ? "–"+dates.at(-1)?.slice(0,4) : ""}</p>
      <p className="race-readout" aria-live="polite">{selected?`${selected.name} · ${selected.date} · ${formatEdge(selected.score)} Edge`:"Tap a point to inspect the record."}</p>
      <div className="mt-4 space-y-4">
        {values.map((v, i) => (
          <div key={v.s.id} className="flex items-center justify-between gap-3">
            <Link href={`/players/${v.s.id}`} className="break-all text-sm underline-offset-4 hover:underline">
              <i
                className="mr-2 inline-block h-2 w-2 rounded-full"
                style={{
                  background: seriesColor(v.s.id, i),
                }}
              />
              {v.s.id === ownId ? "You" : v.s.username}
            </Link>
            <strong className={v.s.id === ownId ? "text-accent" : ""}>
              {formatEdge(v.points.at(-1)?.score ?? 0)}
            </strong>
          </div>
        ))}
      </div>
    </section>
  );
}
export function Podium({
  rows,
  ownId,
}: {
  rows: { id: string; name: string; edge: number; rank: number }[];
  ownId?: string;
}) {
  if(!rows.length)return <ExperienceEmpty kind="boards"/>;
  return (
    <section className="ux-dark podium-display">
      <p className="ux-kicker text-accent">The inner competition</p>
      <h2 className="mt-4 text-2xl">Who’s got the Edge?</h2>
      <div className="podium-lineup">
        {[1, 0, 2].map((index) => {
          const row = rows[index];
          if (!row) return <div key={index} />;
          return (
            <a
              href={`/players/${row.id}`}
              key={row.id}
              className={`podium-player podium-place-${index} min-w-0 text-center`}
            >
              <div
                className={`mx-auto flex aspect-square w-[72%] max-w-[110px] items-center justify-center rounded-full text-4xl font-extrabold sm:text-5xl ${
                  index === 0
                    ? "bg-accent text-ink"
                    : index === 1
                    ? "bg-white text-ink"
                    : "bg-[#777] text-ink"
                }`}
              >
                {row.id === ownId ? "Y" : row.name.slice(0, 1).toUpperCase()}
              </div>
              <p className="mt-4 break-all text-base font-extrabold sm:text-xl">
                {row.id === ownId ? "You" : row.name}
              </p>
              <p
                className={`mt-1 break-words text-2xl font-extrabold sm:text-4xl ${
                  index === 0 ? "text-accent" : ""
                }`}
              >
                {formatEdge(row.edge)}
              </p>
              <div
                className={`mt-4 flex items-center justify-center rounded-xl text-5xl font-extrabold sm:text-7xl ${
                  index === 0
                    ? "h-40 bg-accent text-ink sm:h-56"
                    : index === 1
                    ? "h-28 bg-[#444] sm:h-36"
                    : "h-24 bg-[#262626] sm:h-32"
                }`}
              >
                {row.rank}
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
