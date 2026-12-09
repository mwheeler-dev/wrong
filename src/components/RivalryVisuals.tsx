import { SplitBar, UIIcon } from "./ApprovedUI";
export function RivalryHero({
  name,
  wins,
  losses,
  draws = 0,
  label = "Lifetime rivalry",
  large = false,
}: {
  name: string;
  wins: number;
  losses: number;
  draws?: number;
  label?: string;
  large?: boolean;
}) {
  const diff = Math.abs(wins - losses);
  return (
    <div className="ux-dark">
      <p className="ux-kicker text-accent">{label}</p>
      <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center">
        <div>
          <p className="ux-sub uppercase">You</p>
          <p className={`${large ? "text-7xl" : "ux-number"} mt-2 text-accent`}>
            {wins}
          </p>
        </div>
        <span className="text-xl text-[#777]">VS</span>
        <div className="text-right">
          <p className="ux-sub break-all uppercase">{name}</p>
          <p className={`${large ? "text-7xl" : "ux-number"} mt-2`}>{losses}</p>
        </div>
      </div>
      <SplitBar left={wins} right={losses} dark />
      <p className="mt-4 text-center font-bold">
        {diff === 1
          ? "One call separates you."
          : diff === 0
          ? "Neither of you will let this go."
          : "The long game continues."}
      </p>
      {draws > 0 && (
        <p className="mt-2 text-center text-xs text-paper/60">
          {draws} draws · equal earned Edge
        </p>
      )}
    </div>
  );
}
export function DuelAvatars({
  left,
  right,
  team = false,
}: {
  left: string;
  right: string;
  team?: boolean;
}) {
  return (
    <div className="my-10 grid grid-cols-[1fr_auto_1fr] items-center gap-5 text-center">
      <div>
        <div className="ux-orbital-avatar rings mx-auto w-[70%] max-w-[170px]">
          {left === "You" ? "Y" : left[0].toUpperCase()}
        </div>
        <p className="mt-6 break-words text-xl font-bold">{left}</p>
      </div>
      <span className="text-4xl font-extrabold text-accent sm:text-7xl">
        VS
      </span>
      <div>
        <div className="ux-orbital-avatar rings mx-auto w-[70%] max-w-[170px] !bg-white">
          {right === "You" ? "Y" : right[0].toUpperCase()}
        </div>
        <p className="mt-6 break-words text-xl font-bold">{right}</p>
      </div>
    </div>
  );
}
export function Radar({
  labels,
  left,
  right,
  leftName = "You",
  rightName = "Rival",
}: {
  labels: string[];
  left: number[];
  right: number[];
  leftName?: string;
  rightName?: string;
}) {
  const n = labels.length,
    cx = 300,
    cy = 265,
    R = 180;
  const point = (i: number, value: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    return [cx + Math.cos(a) * R * value, cy + Math.sin(a) * R * value];
  };
  const poly = (values: number[]) =>
    values
      .map((v, i) => point(i, Math.max(0, Math.min(100, v)) / 100).join(","))
      .join(" ");
  return (
    <>
      <svg
        viewBox="0 0 600 520"
        className="mt-6 w-full"
        role="img"
        aria-label={`${leftName} and ${rightName} comparison on a 0–100 scale`}
      >
        {[0.25, 0.5, 0.75, 1].map((t) => (
          <polygon
            points={labels.map((_, i) => point(i, t).join(",")).join(" ")}
            key={t}
            fill="none"
            stroke="#444"
            strokeWidth="2"
          />
        ))}
        {labels.map((label, i) => {
          const [x, y] = point(i, 1.24),
            [lx, ly] = point(i, 1);
          return (
            <g key={label}>
              <line
                x1={cx}
                y1={cy}
                x2={lx}
                y2={ly}
                stroke="#444"
                strokeWidth="2"
              />
              <text
                x={x}
                y={y + 5}
                textAnchor="middle"
                fill="#ccc"
                fontFamily="Arial"
                fontSize="17"
              >
                {label}
              </text>
            </g>
          );
        })}
        <polygon
          points={poly(left)}
          fill="#b8f000"
          fillOpacity=".22"
          stroke="#b8f000"
          strokeWidth="5"
        />
        <polygon
          points={poly(right)}
          fill="#fff"
          fillOpacity=".08"
          stroke="#fff"
          strokeWidth="4"
          strokeDasharray="8 6"
        />
      </svg>
      <div className="flex justify-center gap-4 text-xs">
        <span>
          <i className="mr-1 inline-block h-2 w-2 rounded-full bg-accent" />
          {leftName}
        </span>
        <span>
          <i className="mr-1 inline-block h-2 w-2 rounded-full bg-white" />
          {rightName}
        </span>
      </div>
    </>
  );
}
export function RivalryTimeline({
  values,
  name,
  wins,
  losses,
}: {
  values: { id: string; value: number }[];
  name: string;
  wins: number;
  losses: number;
}) {
  const max = Math.max(1, ...values.map((p) => Math.abs(p.value))),
    x = (i: number) => 20 + (i / Math.max(1, values.length - 1)) * 660,
    y = (v: number) => 180 - (v / max) * 130;
  return (
    <section className="ux-dark">
      <p className="ux-kicker text-accent">You vs. {name}</p>
      <h2 className="mt-5 text-2xl">The story so far.</h2>
      <div className="mt-4 flex justify-between">
        <div>
          <p className="ux-number text-accent">{wins}</p>
          <p className="ux-sub">Your wins</p>
        </div>
        <div className="text-right">
          <p className="ux-number">{losses}</p>
          <p className="ux-sub">Their wins</p>
        </div>
      </div>
      <svg
        viewBox="0 0 700 410"
        className="mt-6 w-full"
        role="img"
        aria-label="Cumulative rivalry win differential"
      >
        <rect
          x="10"
          y="10"
          width="680"
          height="170"
          rx="12"
          fill="#b8f000"
          opacity=".07"
        />
        <rect
          x="10"
          y="180"
          width="680"
          height="170"
          rx="12"
          fill="#fff"
          opacity=".04"
        />
        <text x="25" y="42" fill="#b8f000" fontSize="20">
          YOUR LEAD
        </text>
        <text x="25" y="330" fill="#aaa" fontSize="20">
          THEIR LEAD
        </text>
        <line
          x1="10"
          x2="690"
          y1="180"
          y2="180"
          stroke="#777"
          strokeDasharray="8 8"
          strokeWidth="2"
        />
        {values.length > 0 && (
          <>
            <polyline
              points={values.map((v, i) => `${x(i)},${y(v.value)}`).join(" ")}
              stroke="#b8f000"
              strokeWidth="7"
              fill="none"
            />
            {values
              .filter((_, i) => i === 0 || i === values.length - 1)
              .map((v) => {
                const i = values.indexOf(v);
                return (
                  <g key={v.id}>
                    <circle
                      cx={x(i)}
                      cy={y(v.value)}
                      r="13"
                      fill="#b8f000"
                      opacity=".2"
                    />
                    <circle cx={x(i)} cy={y(v.value)} r="7" fill="#b8f000" />
                    <text
                      x={x(i)}
                      y={y(v.value) - 18}
                      fontSize="20"
                      fill="#b8f000"
                      textAnchor="middle"
                    >
                      {v.value > 0 ? "+" : ""}
                      {v.value}
                    </text>
                  </g>
                );
              })}
          </>
        )}
        <text x="10" y="390" fill="#aaa" fontSize="18">
          FIRST MATCHUP
        </text>
        <text x="690" y="390" fill="#aaa" fontSize="18" textAnchor="end">
          NOW
        </text>
      </svg>
      <hr className="ux-divider" />
      <div className="flex items-start gap-3">
        <UIIcon name="chart" className="h-5 w-5 shrink-0 text-accent" />
        <div>
          <p className="font-bold">Where it began</p>
          <p className="ux-sub mt-2">
            {values.length
              ? "Your first shared prediction."
              : "Make shared calls to begin your rivalry."}
          </p>
        </div>
      </div>
    </section>
  );
}
