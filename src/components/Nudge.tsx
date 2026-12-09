"use client";
import { useState } from "react";
import { UIIcon, type IconName } from "./ApprovedUI";
const presets: { title: string; body: string; icon: IconName }[] = [
  {
    title: "The squad is waiting.",
    body: "A friendly reminder.",
    icon: "bell",
  },
  {
    title: "My back is starting to hurt.",
    body: "For the teammate you’re carrying.",
    icon: "backpack",
  },
  {
    title: "We could use that big brain.",
    body: "Call in the reinforcements.",
    icon: "brain",
  },
  { title: "Still with us?", body: "Check for signs of life.", icon: "eye" },
  {
    title: "Don’t let the streak die.",
    body: "Protect the squad’s progress.",
    icon: "flame",
  },
];
export function Nudge({
  target,
  teamId,
  name,
  label = "Wake them up",
}: {
  target: string;
  teamId: string;
  name: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false),
    [selected, setSelected] = useState(0),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  return (
    <div>
      <button className="ux-button dark" onClick={() => setOpen(!open)}>
        <UIIcon name="bell" className="h-4 w-4 text-accent" />
        {label}
      </button>
      {open && (
        <div className="ux-panel mt-3">
          <h2 className="text-lg">{name}</h2>
          <h3 className="my-4 text-lg">A little encouragement.</h3>
          <div className="space-y-3">
            {presets.map((p, i) => (
              <button
                className={`ux-panel flex w-full items-start gap-3 text-left ${
                  selected === i ? "!border-ink" : ""
                }`}
                key={p.title}
                onClick={() => setSelected(i)}
                aria-pressed={selected === i}
              >
                <UIIcon name={p.icon} className="h-5 w-5 shrink-0" />
                <span className="flex-1">
                  <strong className="block text-xs">{p.title}</strong>
                  <span className="ux-sub mt-1 block">{p.body}</span>
                </span>
                <i
                  className={`mt-2 h-4 w-4 shrink-0 rounded-full ${
                    selected === i ? "bg-accent" : "bg-[#aaa]"
                  }`}
                />
              </button>
            ))}
          </div>
          <button
            className="ux-button dark mt-4"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await fetch("/api/social", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "nudge",
                    target,
                    teamId,
                    preset: selected,
                  }),
                });
                const d = await r.json();
                if (!r.ok) throw Error(d.error);
                setMessage("Nudge sent.");
              } catch (e) {
                setMessage(e instanceof Error ? e.message : "Try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Send nudge
          </button>
          {message && (
            <p role="status" className="mt-3 text-sm">
              {message}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
