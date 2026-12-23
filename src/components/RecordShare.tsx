"use client";
import { useRef, useState, useEffect } from "react";
import { deliverImage } from "@/lib/shareImage";
import { SocialPoster } from "./SocialPoster";
import { UIIcon } from "./ApprovedUI";
type Props = {
  title: string;
  metric: string;
  context: string;
  username: string;
  punchline: string;
  lime?: boolean;
  wins?: number;
  losses?: number;
  draws?: number;
  championships?: number;
  combined?: boolean;
};
export function RecordShare(props: Props) {
  const [open, setOpen] = useState(false),
    [story, setStory] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [type, setType] = useState<"rivalry" | "league" | "combined">(
      props.combined ? "combined" : props.lime ? "rivalry" : "league",
    );
  const svg = useRef<SVGSVGElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [lime, setLime] = useState(!!props.lime),
    [showIdentity, setShowIdentity] = useState(true);
  useEffect(() => {
    if (!open) return;
    const modal=dialog.current;
    modal?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => {
      modal?.close();
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const hasRecords = props.wins !== undefined;
  const wins = props.wins ?? 0,
    losses = props.losses ?? 0,
    draws = props.draws ?? 0,
    total = wins + losses,
    rate = total ? Math.round((wins / total) * 100) : null,
    titles = props.championships ?? 0;
  const title = hasRecords
    ? type === "rivalry"
      ? "RECEIPTS."
      : type === "combined"
        ? "THE RECORD."
        : titles >= 3
          ? "THE DYNASTY."
          : "THE RECORD."
    : props.title.toUpperCase();
  const metric = hasRecords
    ? type === "league"
      ? `${titles}×`
      : `${wins}–${losses}`
    : props.metric;
  const context = hasRecords
    ? type === "league"
      ? "League champion"
      : `Rivalry record${rate === null ? "" : ` · ${rate}% win rate`}${
          draws ? ` · ${draws} draws` : ""
        }`
    : props.context;
  const punchline = hasRecords
    ? type === "combined"
      ? "Unfortunately, it’s on record."
      : type === "league"
        ? titles
          ? "Just put my name on the trophy."
          : "The first title is still out there."
        : "The numbers are starting to get personal."
    : props.punchline;
  const combined = hasRecords && type === "combined";
  async function exportImage(share: boolean) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await document.fonts.ready;
      const markup = new XMLSerializer().serializeToString(svg.current!),
        blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" }),
        url = URL.createObjectURL(blob),
        img = new Image();
      try {
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = reject;
          img.src = url;
        });
        const canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = story ? 1920 : 1350;
        canvas
          .getContext("2d")!
          .drawImage(img, 0, 0, canvas.width, canvas.height);
        const png = await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(Error("Export failed."))),
            "image/png",
          ),
        );
        const result = await deliverImage(
          png,
          `wrong-${type}-${story ? "story" : "feed"}.png`,
          props.title,
          share,
        );
        setNotice(
          result.startsWith("Saved")
            ? result
            : result === "downloaded"
              ? "Your PNG download is ready."
              : "",
        );
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setError("Could not export. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="approved-ux">
      <button
        type="button"
        className="btn-ghost gap-2"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <UIIcon name="share" className="h-4 w-4" />
        Share record
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="share-studio"
          aria-label="Share your competitive record"
          onCancel={() => setOpen(false)}
          onClose={() => setOpen(false)}
        >
          <div className="share-studio-head">
            <h2>The group chat needs to see this.</h2>
            <button
              autoFocus
              onClick={() => setOpen(false)}
              aria-label="Close preview"
            >
              ×
            </button>
          </div>
          {hasRecords && (
            <div className="share-format">
              {(["rivalry", "league", "combined"] as const).map((t) => (
                <button
                  key={t}
                  aria-pressed={type === t}
                  onClick={() => setType(t)}
                >
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          )}
          <div className="share-format">
            <button aria-pressed={!story} onClick={() => setStory(false)}>
              Feed · 4:5
            </button>
            <button aria-pressed={story} onClick={() => setStory(true)}>
              Story · 9:16
            </button>
          </div>
          <div className="receipt-share-stage"><div className="receipt-share-award" aria-hidden="true"><strong>{metric}</strong><span>On the record.</span></div><SocialPoster
            ref={svg}
            title={
              hasRecords
                ? type === "league"
                  ? "Build your legacy."
                  : type === "combined"
                    ? "The record."
                    : "Unfinished business."
                : props.title
            }
            eyebrow={
              hasRecords
                ? type === "league"
                  ? "LEAGUE TITLES"
                  : "RIVALRY RECORD"
                : "THE RECEIPTS"
            }
            metric={metric}
            context={context}
            punchline={punchline}
            username={showIdentity ? props.username : undefined}
            lime={lime}
            story={story}
            progress={hasRecords && type !== "league" ? rate : null}
            secondary={
              combined
                ? `${titles} league title${titles === 1 ? "" : "s"}`
                : undefined
            }
          />
          </div>
          <div className="share-appearance">
            <span>Card appearance</span>
            <div>
              <button
                aria-label="Lime appearance"
                aria-pressed={lime}
                className="lime"
                onClick={() => setLime(true)}
              >
                {lime ? "✓" : ""}
              </button>
              <button
                aria-label="Black appearance"
                aria-pressed={!lime}
                className="black"
                onClick={() => setLime(false)}
              >
                {!lime ? "✓" : ""}
              </button>
            </div>
          </div>
          <label className="share-identity">
            <input
              type="checkbox"
              checked={showIdentity}
              onChange={(e) => setShowIdentity(e.target.checked)}
            />
            Include my username
          </label>
          <div className="share-actions">
            <button disabled={busy} onClick={() => exportImage(true)}>
              <UIIcon name="share" />
              Share PNG
            </button>
            <button disabled={busy} onClick={() => exportImage(false)}>
              <UIIcon name="share" />
              Save PNG
            </button>
          </div>
          {notice && <p role="status">{notice}</p>}
          {busy && <p role="status">Preparing your receipt.</p>}
          {error && <p role="alert">{error}</p>}
        </dialog>
      )}
    </div>
  );
}
