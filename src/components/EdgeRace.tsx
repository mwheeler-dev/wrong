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
  const W = 700,
    H = 350,
    pad = 20;
  const x = (i: number) =>
      pad + (i / Math.max(1, dates.length - 1)) * (W - pad * 2),
    y = (score: number) => H - pad - ((score - min) / range) * (H - pad * 2);
  const own = values.find((v) => v.s.id === ownId),
    ownScore = own?.points.at(-1)?.score ?? 0,
    leader = Math.max(0, ...values.map((v) => v.points.at(-1)?.score ?? 0));
  return (
    <section className="ux-dark">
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
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <line
              x1={pad}
              x2={W - pad}
              y1={pad + t * (H - pad * 2)}
              y2={pad + t * (H - pad * 2)}
              key={t}
              stroke="#444"
              strokeWidth="2"
              strokeDasharray="6 8"
            />
          ))}
          {values.map((v, i) => {
            const color =
              v.s.id === ownId ? "#b8f000" : i === 0 ? "white" : "#777";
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
                <circle
                  cx={x(v.points.length - 1)}
                  cy={y(v.points.at(-1)!.score)}
                  r="7"
                  fill={color}
                />
              </g>
            );
          })}
          {dates.map((date, i) =>
            i === 0 || i === dates.length - 1 || dates.length <= 7 ? (
              <text
                key={date}
                x={x(i)}
                y={H + 25}
                fill="#aaa"
                fontSize="16"
                textAnchor="middle"
              >
                {dates.length <= 7
                  ? new Date(date + "T12:00:00Z").toLocaleDateString("en-US", {
                      weekday: "narrow",
                      timeZone: "UTC",
                    })
                  : date.slice(5)}
              </text>
            ) : null
          )}
        </svg>
      ) : (
        <p className="my-8 ux-sub">The race begins when your calls settle.</p>
      )}
      <div className="mt-4 space-y-4">
        {values.map((v, i) => (
          <div key={v.s.id} className="flex items-center justify-between gap-3">
            <span className="break-all text-xs">
              <i
                className="mr-2 inline-block h-2 w-2 rounded-full"
                style={{
                  background:
                    v.s.id === ownId ? "#b8f000" : i === 0 ? "white" : "#777",
                }}
              />
              {v.s.id === ownId ? "You" : v.s.username}
            </span>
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
  return (
    <section className="ux-dark">
      <p className="ux-kicker text-accent">The inner competition</p>
      <h2 className="mt-4 text-2xl">Who’s got the Edge?</h2>
      <div className="mt-6 grid grid-cols-3 items-end gap-3">
        {[1, 0, 2].map((index) => {
          const row = rows[index];
          if (!row) return <div key={index} />;
          return (
            <a
              href={`/players/${row.id}`}
              key={row.id}
              className="min-w-0 text-center"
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
