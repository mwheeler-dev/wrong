import { ExperienceEmpty, emptyExperiences, type EmptyExperience } from "./ExperienceEmpty";
import Link from "next/link";
export type IconName =
  | "users"
  | "user"
  | "swords"
  | "shield"
  | "brain"
  | "target"
  | "crown"
  | "flame"
  | "trophy"
  | "check"
  | "clock"
  | "eye"
  | "bolt"
  | "fingerprint"
  | "backpack"
  | "bell"
  | "share"
  | "compass"
  | "lock"
  | "chart";
const paths: Record<IconName, string> = {
  users:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  user: "M20 21v-2a7 7 0 0 0-14 0v2 M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8",
  swords:
    "M14.5 3 21 3 21 9.5 7 23 1 17 14.5 3 M3 3l6 1 11 13-4 4L3 9V3 M3 21l4-4 M17 17l4 4",
  shield: "M12 2 3 6l2 10q3 5 7 7 4-2 7-7l2-10-9-4Z",
  brain:
    "M12 4c-4-4-8 0-7 4-4 1-3 7-1 8-1 4 5 7 8 3 3 4 9 1 8-3 2-1 3-7-1-8 1-4-3-8-7-4v15 M7 8v5 M17 8v5",
  target:
    "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12 M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4",
  crown: "M2 5l4 13h12l4-13-7 6-3-9-3 9-7-6 M6 22h12",
  flame:
    "M12 2c2 6-4 7-2 11 3-1 5-4 5-6 10 10 4 16-3 16S1 17 5 11c0 5 5 5 4 0-1-3 0-6 3-9Z",
  trophy:
    "M7 3h10v8a5 5 0 0 1-10 0V3 M7 5H3v3a4 4 0 0 0 4 4 M17 5h4v3a4 4 0 0 1-4 4 M12 16v5 M7 21h10",
  check: "M5 12l5 5L20 7",
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M12 6v6l4 2",
  eye: "M2 12q10-15 20 0-10 15-20 0 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8",
  bolt: "M13 2 3 14h8l-1 8L21 9h-9l1-7Z",
  fingerprint:
    "M5 18c0-4-2-13 7-13s7 9 7 13 M9 20c1-4-3-11 3-11s2 7 3 12 M2 10c0-11 20-11 20 0 M12 13v10 M4 22l1-2",
  backpack: "M8 5V3h8v2 M6 7h12l2 4v11H4V11l2-4Z M8 11h8 M8 15h8v7 M10 18h4",
  bell: "M4 17h16l-2-3V9a6 6 0 0 0-12 0v5l-2 3 M10 21h4 M2 7l2-4 M20 3l2 4",
  share:
    "M6 12l11-7 M6 12l11 7 M4 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M19 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M19 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6",
  compass: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M16 8l-2 6-6 2 2-6 6-2Z",
  lock: "M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v12H5V10 M12 14v4",
  chart: "M4 3h16v18H4V3 M7 15l4-5 3 3 3-5",
};
export function UIIcon({
  name,
  className = "h-5 w-5",
  ...props
}: { name: IconName; className?: string } & React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function ShieldEmblem({
  kind = "shield",
  initial,
  className = "w-48",
}: {
  kind?: "shield" | "crown" | "bolt" | "duo";
  initial?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 250 280" className={className} aria-hidden>
      <path
        d="M125 8 15 52l16 115q30 65 94 103 64-38 94-103l16-115Z"
        fill="currentColor"
      />
      {initial ? (
        <text
          x="125"
          y="170"
          textAnchor="middle"
          fill="#0a0a0a"
          fontSize="100"
          fontWeight="800"
          fontFamily="Arial"
        >
          {initial.slice(0, 1).toUpperCase()}
        </text>
      ) : kind === "crown" ? (
        <path d="m55 95 42 65 28-48 28 48 42-65-28 112H83Z" fill="#0a0a0a" />
      ) : kind === "bolt" ? (
        <path d="m136 63-62 91h48l-8 72 64-98h-51Z" fill="#0a0a0a" />
      ) : kind === "duo" ? (
        <>
          <circle
            cx="98"
            cy="130"
            r="42"
            fill="#0a0a0a"
            stroke="#b8f000"
            strokeWidth="8"
          />
          <circle
            cx="150"
            cy="130"
            r="42"
            fill="none"
            stroke="white"
            strokeWidth="8"
          />
        </>
      ) : (
        <path
          d="m125 26-90 37 13 96q27 53 77 87 50-34 77-87l13-96Z"
          fill="#0a0a0a"
        />
      )}
    </svg>
  );
}
export function EmptyPrompt({
  kind,
  title,
  body,
  href,
  label,
}: {
  kind: IconName;
  title: string;
  body: string;
  href: string;
  label: string;
}) {
  const match = (Object.keys(emptyExperiences) as EmptyExperience[]).find(k => emptyExperiences[k][0] === title);
  if(match) return <ExperienceEmpty kind={match} actionHref={href}/>;
  return <section className={`experience-empty empty-${kind}`}><div className="empty-art"><UIIcon name={kind} className="h-20 w-20 text-accent"/></div><h2>{title}</h2><p className="empty-context">{body}</p><Link className="ux-button" href={href}>{label}</Link></section>;
}
export function SplitBar({
  left,
  right,
  dark = false,
}: {
  left: number;
  right: number;
  dark?: boolean;
}) {
  const total = left + right;
  return (
    <div className="ux-split" aria-label={`${left} versus ${right}`}>
      <i style={{ width: total ? `${(left / total) * 100}%` : "50%" }} />
      <i style={{ flex: 1, background: dark ? "#fff" : "#0a0a0a" }} />
    </div>
  );
}
export function ProgressRing({
  emphasis = false,
  label,
  count,
  target = 10,
  href,
}: {
  label: string;
  count: number;
  target?: number;
  href?: string;
  emphasis?: boolean;
}) {
  const percent = Math.min(1, count / Math.max(1, target)),
    contents = (
      <>
        <div
          className="ux-ring"
          style={{
            background: `conic-gradient(${emphasis ? "#B8F000" : "#9acc00"} ${percent * 360}deg,${emphasis ? "#555" : "#ddd"} 0)`,
          }}
        >
          <span className={count > 0 ? "played" : ""}>
            {emphasis ? <UIIcon name={count >= target ? "check" : "clock"} className="h-8 w-8" /> : label === "You" ? "Y" : label.slice(0, 1).toUpperCase()}
          </span>
          {!emphasis && count >= target && (
            <b>
              <UIIcon name="check" className="h-3 w-3" />
            </b>
          )}
        </div>
        <p className="mt-2 break-all text-xs">{label}</p>
        <p className="mt-1 text-xs text-muted">
          {count}/{target}
        </p>
      </>
    );
  return href ? (
    <Link href={href} className="min-w-0 text-center">
      {contents}
    </Link>
  ) : (
    <div className="min-w-0 text-center">{contents}</div>
  );
}
