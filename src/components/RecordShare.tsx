"use client";
import { useRef, useState, useEffect } from "react";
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
function lines(text: string, max: number) {
  const result: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if ((line + " " + word).trim().length > max && line) {
      result.push(line);
      line = "";
    }
    if (word.length > max) {
      if (line) {
        result.push(line);
        line = "";
      }
      for (let i = 0; i < word.length; i += max)
        result.push(word.slice(i, i + max));
    } else line += (line ? " " : "") + word;
  }
  if (line) result.push(line);
  return result;
}
export function RecordShare(props: Props) {
  const [open, setOpen] = useState(false),
    [story, setStory] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [type, setType] = useState<"rivalry" | "league" | "combined">(
      props.combined ? "combined" : props.lime ? "rivalry" : "league"
    );
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const hasRecords = props.wins !== undefined,
    black = hasRecords ? type !== "rivalry" : !props.lime,
    ink = black ? "#fff" : "#0a0a0a",
    accent = black ? "#b8f000" : "#0a0a0a",
    H = story ? 604.444 : 425,
    top = story ? 122 : 45;
  const wins = props.wins ?? 0,
    losses = props.losses ?? 0,
    draws = props.draws ?? 0,
    total = wins + losses + draws,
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
  const punchLines =
    punchline === "The numbers are starting to get personal."
      ? ["The numbers are starting", "to get personal."]
      : punchline === "Just put my name on the trophy."
      ? ["Just put my name", "on the trophy."]
      : lines(punchline, 31);
  const combined = hasRecords && type === "combined",
    metricSize = combined
      ? 48
      : Math.min(
          type === "league" && hasRecords ? 94 : 68,
          Math.floor(280 / (Math.max(1, metric.length) * 0.6))
        ),
    punchY = combined ? top + 288 : top + 240;
  async function exportImage(share: boolean) {
    setBusy(true);
    setError("");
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
            "image/png"
          )
        );
        const file = new File(
          [png],
          `wrong-${type}-${story ? "story" : "feed"}.png`,
          { type: "image/png" }
        );
        if (share && navigator.canShare?.({ files: [file] }))
          await navigator.share({ files: [file], title: props.title });
        else {
          const download = URL.createObjectURL(png),
            a = document.createElement("a");
          a.href = download;
          a.download = file.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(download), 60000);
        }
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share your competitive record"
          className="fixed inset-0 z-[90] overflow-y-auto bg-ink/60 p-3 py-6"
        >
          <div className="ux-panel mx-auto max-w-[620px] !p-4 text-ink">
            <div className="mb-3 flex justify-end">
              <button
                autoFocus
                className="btn-ghost"
                onClick={() => setOpen(false)}
              >
                Close preview
              </button>
            </div>
            <div className="ux-tabs !justify-start">
              {hasRecords &&
                (["rivalry", "league", "combined"] as const).map((t) => (
                  <button
                    key={t}
                    className={`!flex-none capitalize ${
                      type === t ? "selected" : ""
                    }`}
                    onClick={() => setType(t)}
                  >
                    {t[0].toUpperCase() + t.slice(1)}
                  </button>
                ))}
            </div>
            <div className="ux-tabs mt-3 !justify-start">
              <button
                className={`!flex-none ${!story ? "selected" : ""}`}
                onClick={() => setStory(false)}
              >
                Feed · 4:5
              </button>
              <button
                className={`!flex-none ${story ? "selected" : ""}`}
                onClick={() => setStory(true)}
              >
                Story · 9:16
              </button>
            </div>
            <svg
              ref={svg}
              xmlns="http://www.w3.org/2000/svg"
              viewBox={`0 0 340 ${H}`}
              width="340"
              height={H}
              className="mx-auto mt-4 h-auto w-full max-w-[340px] overflow-hidden rounded-lg"
              role="img"
              aria-label={`${title} ${metric}. ${context}. ${punchline}`}
              style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
            >
              <rect
                width="340"
                height={H}
                fill={black ? "#0a0a0a" : "#b8f000"}
              />
              <g
                fill="none"
                stroke={black ? "#b8f000" : "#0a0a0a"}
                opacity=".13"
              >
                {[26, 46, 66].map((r) => (
                  <circle key={r} cx="322" cy={story ? 106 : 24} r={r} />
                ))}
              </g>
              <g fill={ink}>
                <text
                  x="30"
                  y={top}
                  fontSize={Math.min(
                    12,
                    280 / ((props.username.length + 1) * 0.6)
                  )}
                >
                  @{props.username}
                </text>
                <text x="30" y={top + 64} fontSize="23" fontWeight="700">
                  {title}
                </text>
                <text
                  x="30"
                  y={top + (combined ? 122 : 146)}
                  fill={accent}
                  fontSize={metricSize}
                  fontWeight="700"
                  letterSpacing=".3"
                >
                  {metric}
                </text>
                {lines(context, combined ? 45 : 40).map((line, i) => (
                  <text
                    key={line + i}
                    x="30"
                    y={top + (combined ? 148 : 176) + i * 18}
                    fontSize="14"
                  >
                    {line}
                  </text>
                ))}
                {hasRecords && type !== "league" && (
                  <>
                    <rect
                      x="30"
                      y={top + (combined ? 164 : 210)}
                      width="280"
                      height="4"
                      rx="2"
                      fill={black ? "#333" : "#0a0a0a"}
                      opacity={black ? 1 : 0.2}
                    />
                    {rate !== null && (
                      <rect
                        x="30"
                        y={top + (combined ? 164 : 210)}
                        width={(280 * rate) / 100}
                        height="4"
                        rx="2"
                        fill={accent}
                      />
                    )}
                  </>
                )}
                {hasRecords &&
                  type === "league" &&
                  titles > 0 &&
                  Array.from({ length: Math.min(10, titles) }, (_, i) => (
                    <rect
                      key={i}
                      x={30 + i * 24}
                      y={top + 194}
                      width="18"
                      height="5"
                      rx="2.5"
                      fill="#b8f000"
                    />
                  ))}
                {combined && (
                  <>
                    <text
                      x="30"
                      y={top + 226}
                      fontSize="48"
                      fontWeight="700"
                      fill="#b8f000"
                    >
                      {titles}×
                    </text>
                    <text x="30" y={top + 248} fontSize="14">
                      League champion
                    </text>
                  </>
                )}
                {punchLines.map((line, i) => (
                  <text key={i} x="30" y={punchY + i * 24} fontSize="16">
                    {line}
                  </text>
                ))}
                <text
                  x="30"
                  y={H - (story ? 76 : 32)}
                  fontSize="34"
                  fontWeight="800"
                  fill={accent}
                >
                  Wrong.
                </text>
              </g>
            </svg>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                disabled={busy}
                className="btn-accent"
                onClick={() => exportImage(true)}
              >
                Share PNG
              </button>
              <button
                disabled={busy}
                className="btn-primary"
                onClick={() => exportImage(false)}
              >
                Save PNG
              </button>
            </div>
            {error && (
              <p role="alert" className="mt-3 text-sm text-bad">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
