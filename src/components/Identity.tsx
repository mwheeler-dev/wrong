"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { DistinctionArt } from "./DistinctionArt";
import { PromotionCeremony } from "./PromotionCeremony";
import { RecordShare } from "./RecordShare";
type Honor = {
  id: string;
  key?: string;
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
  accuracy = null,
  standing = null,
  streak = 0,
  self = true,
}: {
  username: string;
  rank: number;
  title: string;
  edge: number;
  honors: Honor[];
  eventId?: string;
  memberSince?: string;
  accuracy?: number | null;
  standing?: number | null;
  streak?: number;
  self?: boolean;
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
  const collection = [
    {
      id: "current-rank",
      key: "current-rank",
      title,
      description:
        "Current competitive distinction. Eligibility follows the existing population, Edge, accuracy, breadth and calibration rules.",
      edition: null,
      createdAt: "",
    },
    ...honors,
  ];
  return (
    <section className="identity-collection">
      <div className="identity-hero">
        <div className="identity-header">
          <span className="identity-avatar">{username[0]?.toUpperCase()}</span>
          <div>
            <h1>{self ? "Your identity." : "@" + username}</h1>
            <p className="text-accent">{title}</p>
            <span className="identity-handle">@{username}</span>
          </div>
          {self && (
            <Link
              href="/dashboard/account"
              aria-label="Account settings"
              className="identity-settings"
            >
              <svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="m9 3-1 3-3 1-2 4 2 3v4l4 3 3-1 3 1 4-3v-4l2-3-2-4-3-1-1-3Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            </Link>
          )}
        </div>
        <p className="ux-kicker identity-edge-label">Lifetime Edge</p>
        <strong className="identity-edge">
          {edge > 0 ? "+" : ""}
          {edge.toLocaleString("en-US")}
        </strong>
        <div className="identity-metrics">
          {[
            [accuracy == null ? "—" : accuracy + "%", "Accuracy"],
            [standing == null ? "—" : "#" + standing, "Standing"],
            [streak, "Day streak"],
          ].map(([value, label]) => (
            <div key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
      <div id="distinctions" className="distinction-collection scroll-mt-24">
        <div className="flex items-center justify-between">
          <h2>Distinctions</h2>
          <Link href="/distinctions">Collection</Link>
        </div>
        <div className="distinction-badges">
          {(expanded ? collection : collection.slice(0, 10)).map((h) => (
            <button
              key={h.id}
              onClick={() => setSelected(h)}
              aria-label={h.title}
            >
              <DistinctionArt
                rank={rank}
                achievementKey={
                  h.id === "current-rank" ? undefined : (h.key ?? h.id)
                }
              />
            </button>
          ))}
          {collection.length > 10 ? (
            <button
              className="collection-expand"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Less" : "+" + (collection.length - 10)}
            </button>
          ) : (
            <Link
              className="distinction-locked"
              href="/distinctions"
              aria-label="Explore upcoming distinctions"
            >
              <svg
                viewBox="0 0 24 24"
                width="28"
                height="28"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5Z" />
                <circle cx="12" cy="15" r="1" />
              </svg>
            </Link>
          )}
        </div>
        <p>
          {selected
            ? selected.description
            : "Your earned distinctions and upcoming milestones."}
        </p>
        {selected && selected.id !== "current-rank" && (
          <small>
            {selected.title} · Earned{" "}
            {new Date(selected.createdAt).toLocaleDateString("en-US", {
              timeZone: "UTC",
            })}
          </small>
        )}
        {selected&&<div className="identity-collection-actions">
          <button onClick={() => setCeremony(true)}>Replay promotion</button>
          <RecordShare
            title={title}
            metric={`${edge > 0 ? "+" : ""}${edge}`}
            context="Lifetime Edge"
            username={username}
            punchline="Reality recognizes the record."
          />
        </div>}
      </div>
      {ceremony && (
        <PromotionCeremony
          rank={rank}
          title={title}
          onClose={() => setCeremony(false)}
        />
      )}
    </section>
  );
}
