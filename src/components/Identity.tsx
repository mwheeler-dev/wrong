"use client";
import { useEffect, useState } from "react";
import { UIIcon, type IconName } from "./ApprovedUI";
import { RecordShare } from "./RecordShare";
type Honor = {
  id: string;
  title: string;
  description: string;
  edition: string | null;
  createdAt: string;
};
export function Identity({
  username,
  rank,
  title,
  edge,
  honors,
  eventId,
  memberSince,
}: {
  username: string;
  rank: number;
  title: string;
  edge: number;
  honors: Honor[];
  eventId?: string;
  memberSince?: string;
}) {
  const [expanded, setExpanded] = useState(false),
    [selected, setSelected] = useState<Honor | null>(null),
    [ceremony, setCeremony] = useState(false);
  useEffect(() => {
    if (!eventId) return;
    try {
      if (!localStorage.getItem("rank-seen:" + eventId)) {
        setCeremony(true);
        localStorage.setItem("rank-seen:" + eventId, "1");
      }
    } catch {}
  }, [eventId]);
  const rankIcon: IconName = (
    ["shield", "eye", "shield", "brain", "target", "crown"] as IconName[]
  )[rank];
  const collection = [
    {
      id: "current-rank",
      title,
      description:
        rank === 0
          ? "Entry rank. Build a resolved record to qualify for higher distinctions."
          : `Current provisional competitive rank: ${title}. Earned through eligible Edge standing, accuracy, confidence calibration, and category breadth.`,
      edition: null,
      createdAt: new Date().toISOString(),
    },
    ...honors,
  ];
  return (
    <section className="approved-ux mt-5 overflow-hidden rounded-[20px] border border-line">
      <div className="bg-ink p-4 text-paper">
        <div className="relative h-[210px] overflow-hidden">
          <svg
            viewBox="0 0 734 220"
            className="absolute inset-0 h-full w-full"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden
          >
            <g stroke="#b8f000" opacity=".24" strokeWidth="2" fill="none">
              {[
                40, 80, 120, 160, 200, 240, 280, 320, 360, 400, 440, 480, 520,
              ].map((r) => (
                <circle key={r} cx="580" cy="270" r={r} />
              ))}
              {[0, 70, 140, 210, 490, 560, 630, 700].map((x) => (
                <path key={x} d={`M${x} 240 ${x + 250} -20`} />
              ))}
            </g>
          </svg>
          <p className="relative pt-1 text-[52px] font-extrabold text-accent">
            Wrong.
          </p>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-accent text-5xl text-ink">
            {username[0]?.toUpperCase()}
          </span>
          <div>
            <p className="break-all text-xl font-semibold">@{username}</p>
            <h2 className="mt-2 flex items-center gap-2 text-base text-accent">
              <UIIcon name={rankIcon} className="h-4 w-4" />
              {title}.
            </h2>
            {memberSince && (
              <p className="mt-2 text-xs text-paper/70">
                Member since{" "}
                {new Date(memberSince).toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </p>
            )}
          </div>
        </div>
        <hr className="ux-divider" />
        <div className="flex justify-between gap-2">
          <h3 className="text-sm !font-bold">Distinctions</h3>
          <p className="text-xs text-paper/70">{collection.length} earned</p>
        </div>
        <div className="mt-4 flex flex-wrap items-start gap-2">
          {(expanded ? collection : collection.slice(0, 10)).map((h, i) => (
            <button
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#555] ${
                i === 0
                  ? "border-accent bg-accent text-ink"
                  : "bg-[#222] text-accent"
              }`}
              key={h.id}
              aria-label={h.title}
              onClick={() => setSelected(h)}
            >
              <UIIcon
                name={
                  i === 0
                    ? rankIcon
                    : (
                        [
                          "trophy",
                          "compass",
                          "flame",
                          "shield",
                          "eye",
                          "crown",
                          "target",
                          "swords",
                          "bolt",
                        ] as IconName[]
                      )[(i - 1) % 9]
                }
              />
            </button>
          ))}
          {collection.length > 10 && (
            <button
              className="h-11 min-w-11 rounded-xl bg-[#222] px-2 font-bold"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Less" : `+${collection.length - 10}`}
            </button>
          )}
        </div>
        <div className="mt-3 rounded-2xl bg-[#222] p-3">
          <p className="text-lg font-semibold text-accent">
            {selected?.title ?? title}
          </p>
          <p className="mt-2 text-xs text-paper/75">
            {selected?.description ?? collection[0].description}
          </p>
          {selected && selected.id !== "current-rank" && (
            <p className="mt-2 text-xs text-paper/60">
              Earned {new Date(selected.createdAt).toLocaleDateString()}
              {selected.edition ? " · " + selected.edition : ""}
            </p>
          )}
        </div>
        <button
          className="mt-3 text-xs text-paper/60 underline"
          onClick={() => setCeremony(true)}
        >
          Replay promotion
        </button>
      </div>
      <div className="bg-paper p-4">
        <p className="text-[48px] font-semibold leading-none">
          {edge > 0 ? "+" : ""}
          {edge.toLocaleString("en-US")}
        </p>
        <p className="ux-sub mt-3">Lifetime Edge</p>
        <RecordShare
          title="The Record"
          metric={`${edge > 0 ? "+" : ""}${edge}`}
          context={`${title} · lifetime Edge`}
          username={username}
          punchline={
            edge > 0
              ? "Confidence met reality. Reality kept the receipts."
              : edge < 0
              ? "The record is public. The comeback is pending."
              : "Every record starts somewhere."
          }
        />
      </div>
      {ceremony && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="promotion-title"
          className={`rank-ceremony rank-${rank} fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-ink p-6 text-center text-paper`}
        >
          <div aria-hidden className="rank-ring" />
          <div aria-hidden className="rank-ring rank-ring-two" />
          {Array.from({ length: 8 + rank * 4 }, (_, i) => (
            <i
              key={i}
              className="rank-fragment"
              style={
                {
                  "--angle": `${(i * 360) / (8 + rank * 4)}deg`,
                  "--delay": `${i * 0.04}s`,
                } as React.CSSProperties
              }
            />
          ))}
          <p className="relative label text-accent">Competitive distinction</p>
          <span
            aria-hidden
            className="rank-insignia relative my-8 text-8xl text-accent"
          >
            <svg
              viewBox="0 0 140 170"
              className="h-44 w-40 drop-shadow-[0_0_20px_#b8f00055]"
            >
              <path
                d="M70 4 8 30l9 75q15 35 53 60 38-25 53-60l9-75Z"
                fill="#0a0a0a"
                stroke="#b8f000"
                strokeWidth="3"
              />
              <UIIcon
                name={rankIcon}
                x="40"
                y="55"
                width="60"
                height="60"
                className="text-accent"
              />
            </svg>
          </span>
          <h2
            id="promotion-title"
            className="relative text-3xl font-extrabold uppercase text-accent sm:text-4xl"
          >
            {title}
          </h2>
          <p className="relative mt-3 text-paper/75">
            {edge > 0 ? "+" : ""}
            {edge} Edge · provisional current rank
          </p>
          <button
            autoFocus
            className="btn-accent relative mt-8"
            onClick={() => setCeremony(false)}
          >
            Continue
          </button>
          <p className="relative mt-6 text-2xl font-extrabold text-accent">
            Wrong.
          </p>
        </div>
      )}
    </section>
  );
}
