import Link from "next/link";
import { RANKS } from "@/lib/social/rules";
import { UIIcon, type IconName } from "@/components/ApprovedUI";
const editions: [string, string, string, IconName][] = [
  [
    "Platform milestones",
    "The Originals.",
    "Exclusive to the founding competitive era.",
    "compass",
  ],
  [
    "Special tournaments",
    "The Final Boss.",
    "Win a one-time championship event.",
    "swords",
  ],
  [
    "Historic world events",
    "History Maker.",
    "Exceptional judgment during a designated prediction event.",
    "target",
  ],
  [
    "Rare calendar events",
    "The Anomaly.",
    "Earned during a unique leap-year competition.",
    "eye",
  ],
  [
    "Cultural occasions",
    "Dead Right.",
    "A limited Halloween competitive distinction.",
    "shield",
  ],
  [
    "Season finales",
    "The Last Word.",
    "Deliver an extraordinary performance in a designated season finale.",
    "trophy",
  ],
  [
    "Community milestones",
    "The Hundred.",
    "Qualify during a one-time platform milestone event.",
    "crown",
  ],
  [
    "Special challenges",
    "Against All Odds.",
    "Complete a designated high-difficulty prediction challenge.",
    "bolt",
  ],
];
export default function Distinctions() {
  return (
    <div className="approved-ux ux-screen">
      <h1 className="ux-title">Competitive distinctions.</h1>
      <p className="ux-sub">
        Your record earns your reputation. Current ranks remain visible; earned
        honors stay on your profile.
      </p>
      <div className="mt-4 space-y-2">
        {[...RANKS].reverse().map((rank, i) => (
          <article className="ux-dark flex items-center gap-4" key={rank}>
            <UIIcon
              name={
                (
                  [
                    "crown",
                    "target",
                    "brain",
                    "shield",
                    "eye",
                    "shield",
                  ] as IconName[]
                )[i]
              }
              className="h-10 w-10 shrink-0 text-accent"
            />
            <div>
              <h2 className="text-lg text-accent">{rank}.</h2>
              <p className="ux-sub mt-2">
                {i === 5
                  ? "The entry rank. Start your record with a call."
                  : `Top ${
                      [1, 5, 15, 30, 60][i]
                    }% threshold, subject to population, sample, accuracy, breadth, and calibration gates.`}
              </p>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted">
        Eligibility requires at least 20 resolved calls, 55% accuracy, three
        categories, and a confidence/accuracy gap of at most 25 points. Upper
        tiers require larger populations and records; The Know It Alls requires
        at least 100 eligible players, 100 resolved calls, 70% accuracy, five
        categories, and a gap of at most 15 points. Equal Edge shares standing.
        Ranks are provisional; purchases never affect scores.
      </p>
      <h2 className="ux-section-heading">Limited editions.</h2>
      <div className="ux-dark space-y-4">
        {editions.map(([label, title, description, icon]) => (
          <article className="flex items-start gap-3" key={title}>
            <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-2xl border border-accent text-accent">
              <UIIcon name={icon} />
            </span>
            <div>
              <p className="ux-sub">{label}</p>
              <h3 className="mt-1 text-lg text-accent">{title}</h3>
              <p className="ux-sub mt-1">{description}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted">
        Edition concepts shown above require a published event window and
        earning criteria before activation. An expired exact edition is never
        reissued. Founding Class 2026 is awarded for an actual call made before
        January 1, 2027, 00:00 UTC. No other event edition is currently active.
      </p>
      <Link href="/play" className="ux-button mt-5">
        Build your record
      </Link>
    </div>
  );
}
