"use client";
import {publicUsername} from "@/lib/usernames";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UIIcon, ShieldEmblem, type IconName } from "./ApprovedUI";
import QRCode from "qrcode";
export function Action({
  action,
  target = "",
  children,
  buttonClass,
  ...extra
}: {
  action: string;
  target?: string;
  children: React.ReactNode;
  buttonClass?: string;
  [key: string]: unknown;
}) {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div>
      <button
        data-gesture={action==="gesture"?true:undefined}
        aria-busy={busy}
        className={buttonClass ?? "btn-ghost min-h-11"}
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const r = await fetch("/api/social", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action, target, ...extra }),
            });
            const d = await r.json();
            if (!r.ok) throw Error(d.error);
            if (d.path) router.push(d.path);
            else router.refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Please try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Saving…" : children}
      </button>
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
export function InviteButton({
  kind = "FRIEND",
  target = "",
}: {
  kind?: string;
  target?: string;
}) {
  const [url, setUrl] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [copied, setCopied] = useState(false),
    [qr, setQr] = useState("");
  useEffect(() => {
    if (url)
      QRCode.toDataURL(url, {
        width: 256,
        margin: 2,
        errorCorrectionLevel: "M",
      })
        .then(setQr)
        .catch(() => setError("QR could not render. Use the invitation link."));
  }, [url]);
  return (
    <div>
      <button
        type="button"
        className="btn-accent"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const r = await fetch("/api/social", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "invite", kind, target }),
            });
            const d = await r.json();
            if (!r.ok) throw Error(d.error);
            setUrl(location.origin + d.path);
          } catch (e) {
            setError(
              e instanceof Error ? e.message : "Could not create invitation."
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Creating…" : "Create invitation"}
      </button>
      {url && (
        <div className="card mt-3 space-y-3">
          <p className="text-sm">Valid for seven days. Share privately.</p>
          <a className="block break-all text-sm underline" href={url}>
            {url}
          </a>
          {qr && (
            <img
              src={qr}
              alt="Scan to open this Wrong. invitation"
              width={256}
              height={256}
              className="max-w-full"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <button
              className="btn-primary"
              onClick={async () => {
                try {
                  if (navigator.share)
                    await navigator.share({
                      title: "Wrong. — make your call",
                      url,
                    });
                  else {
                    await navigator.clipboard.writeText(url);
                    setCopied(true);
                  }
                } catch {
                  setError("Use the invitation link above to share.");
                }
              }}
            >
              {copied ? "Copied" : "Share invitation"}
            </button>
            <button
              className="btn-ghost"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                } catch {
                  setError("Select and copy the link above.");
                }
              }}
            >
              Copy link
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      )}
    </div>
  );
}
export function PlayerSearch() {
  const [query, setQuery] = useState(""),
    [players, setPlayers] = useState<{ id: string; username: string }[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  useEffect(() => {
    if (query.trim().length < 2) {
      setPlayers([]);
      return;
    }
    const controller = new AbortController(),
      timer = setTimeout(async () => {
        setLoading(true);
        try {
          const r = await fetch(`/api/social?q=${encodeURIComponent(query)}`, {
            signal: controller.signal,
          });
          const d = await r.json();
          if (!r.ok) throw Error(d.error);
          setPlayers(d.players);
          setError("");
        } catch (e) {
          if (!controller.signal.aborted)
            setError("Search could not connect. Try again.");
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  return (
    <section className="card">
      <label htmlFor="find-player" className="label">
        Find your people
      </label>
      <input
        id="find-player"
        type="search"
        className="input mt-3 craft-search"
        placeholder="Search username"
        maxLength={24}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {loading && <p role="status">Finding players…</p>}
      {error && <p role="alert">{error}</p>}
      <ul>
        {players.map((p) => (
          <li
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-3"
            key={p.id}
          >
            <span className="break-all font-bold">@{p.username}</span>
            <Action action="request" target={p.id}>
              Add friend
            </Action>
          </li>
        ))}
      </ul>
      {query.length >= 2 && !loading && !players.length && !error && (
        <p className="mt-3 text-sm text-muted">
          No matching usernames. Invite someone with a link.
        </p>
      )}
    </section>
  );
}
type RevealCall = {
  answer: string;
  confidence: number;
  user: { id: string; username: string };
};
export function FriendReveal({ questionId }: { questionId: string }) {
  const [data, setData] = useState<{
      calls: RevealCall[];
      teams: { id: string; name: string; size: number; calls: RevealCall[] }[];
    } | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0),
    [scope, setScope] = useState("friends"),
    [open, setOpen] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    fetch(`/api/social?questionId=${encodeURIComponent(questionId)}`, {
      signal: c.signal,
    })
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        setData(d);
      })
      .catch(() => {
        if (!c.signal.aborted) setError("Could not load the calls.");
      });
    return () => c.abort();
  }, [questionId, attempt]);
  const team = data?.teams.find((t) => t.id === scope),
    calls = team?.calls ?? data?.calls ?? [],
    yes = calls.filter((c) => c.answer === "YES").length;
  return (
    <section className="card mt-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="!text-base">
          {data && !calls.length ? (team?"Waiting on your teammates.":"Waiting on your friends.") : team ? "Your squad has spoken." : "Friends have spoken."}
        </h2>
        <UIIcon name="users" className="h-5 w-5 text-[#85af00]" />
      </div>
      {data && data.teams.length > 0 && (
        <nav className="ux-tabs mt-3">
          <button
            className={scope === "friends" ? "selected" : ""}
            onClick={() => setScope("friends")}
          >
            Friends
          </button>
          {data.teams.map((t) => (
            <button
              className={scope === t.id ? "selected" : ""}
              onClick={() => setScope(t.id)}
              key={t.id}
            >
              {t.size === 2 ? "Duo" : "Squad"}
            </button>
          ))}
        </nav>
      )}
      {error ? (
        <p role="alert" className="mt-3">
          {error}{" "}
          <button
            className="underline"
            onClick={() => {
              setError("");
              setAttempt((n) => n + 1);
            }}
          >
            Retry
          </button>
        </p>
      ) : data === null ? (
        <p role="status" className="mt-3 text-sm text-muted">
          Gathering the calls…
        </p>
      ) : calls.length ? (
        open ? (
          <div className="reveal-sequence">
            <p className="mt-4 font-semibold">
              What your {team ? "team" : "friends"} think.
            </p>
            <div className="my-3 flex h-3 gap-1 overflow-hidden rounded-full">
              <i
                className="rounded-full bg-accent transition-all duration-700"
                style={{ width: (yes / calls.length) * 100 + "%" }}
              />
              <i className="flex-1 rounded-full bg-ink" />
            </div>
            <div className="flex justify-between text-xs"><span>{yes} YES</span><span>{calls.length-yes} NO</span></div><p className="mt-3 text-sm text-muted">{calls.length===1?"One other call is in.":yes===calls.length||yes===0?"One answer. Several witnesses.":"Different calls. Reality will decide."}</p>
            {calls.map((c) => (
              <Link
                href={`/players/${c.user.id}`}
                style={{animationDelay:`${calls.indexOf(c)*65}ms`}} className="reveal-player mt-3 flex items-center justify-between gap-3 text-sm"
                key={c.user.id}
              >
                <span className="break-all">
                  @{publicUsername(c.user)}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <b
                    className={`rounded-lg p-2 ${
                      c.answer === "YES" ? "bg-accent" : "bg-ink text-paper"
                    }`}
                  >
                    {c.answer}
                  </b>
                  <span>{c.confidence}%</span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <>
            <div className="mx-auto mb-4 mt-10 flex max-w-[480px] justify-center -space-x-1">
              {calls.slice(0, 4).map((c, i) => (
                <span
                  key={c.user.id}
                  className={`flex aspect-square w-1/4 max-w-32 items-center justify-center rounded-full border-4 border-white text-4xl font-extrabold sm:text-6xl ${
                    i % 2 ? "bg-[#e5e5e5] text-ink" : "bg-ink text-accent"
                  }`}
                >
                  ?
                </span>
              ))}
            </div>
            <p className="mb-6 text-center text-lg text-muted sm:text-2xl">
              {calls.length} {team ? (calls.length===1?"teammate":"teammates") : (calls.length===1?"friend":"friends")} {calls.length===1?"made their call.":"made their calls."}
            </p>
            <button className="ux-button" onClick={() => {setOpen(true);}}>
              Reveal {team ? "squad" : "their"} predictions
            </button>
          </>
        )
      ) : (
        <p className="mt-3 text-sm text-muted">
          Your {team ? "teammates" : "friends"} haven’t called this one yet.
        </p>
      )}
    </section>
  );
}
export function ChallengeButton({ questionId }: { questionId: string }) {
  const [friends, setFriends] = useState<
      { id: string; username: string }[] | null
    >(null),
    [open, setOpen] = useState(false),
    [error, setError] = useState(""),
    [available, setAvailable] = useState(true);
  useEffect(() => {
    const c = new AbortController();
    fetch("/api/social?questionId=" + encodeURIComponent(questionId), {
      signal: c.signal,
    })
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.challengeOpen === "boolean") setAvailable(d.challengeOpen);
      })
      .catch(() => {});
    return () => c.abort();
  }, [questionId]);
  return (
    <section className="mt-3">
      <button
        className="ux-dark flex w-full items-center gap-3 text-left"
        disabled={!available}
        onClick={async () => {
          setOpen(!open);
          if (friends) return;
          try {
            const r = await fetch("/api/social");
            const d = await r.json();
            if (!r.ok) throw Error();
            setFriends(
              d.friends
                .filter((f: { status: string }) => f.status === "ACCEPTED")
                .map(
                  (f: { player: { id: string; username: string } }) => f.player
                )
            );
          } catch {
            setError("Could not load friends. Try again.");
          }
        }}
      >
        <UIIcon name="swords" className="h-6 w-6 shrink-0 text-accent" />
        <span className="flex-1">
          <strong className="block text-lg">Think you know better?</strong>
          <span className="mt-1 block text-xs font-bold text-accent">
            {available
              ? "Challenge a friend"
              : "Calls closed for this question"}
          </span>
        </span>
        <UIIcon name="share" className="h-4 w-4 text-accent" />
      </button>
      {open && available && (
        <div className="card mt-2">
          <p className="text-sm text-muted">
            Choose friends to make the same call.
          </p>
          {error && <p role="alert">{error}</p>}
          {friends?.map((f) => (
            <div
              className="flex flex-wrap items-center justify-between gap-2"
              key={f.id}
            >
              <span className="break-all">@{f.username}</span>
              <Action action="challenge" target={f.id} questionId={questionId}>
                Challenge
              </Action>
            </div>
          ))}
          <InviteButton kind="CHALLENGE" target={questionId} />
        </div>
      )}
    </section>
  );
}
export function TeamForm({ initialSize = 3 }: { initialSize?: number }) {
  const router = useRouter(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [name, setName] = useState(""),
    [size, setSize] = useState(initialSize),
    [emblem, setEmblem] = useState("compass");
  const icons: IconName[] = [
    "brain",
    "bolt",
    "flame",
    "target",
    "eye",
    "crown",
    "fingerprint",
    "swords",
    "compass",
    "shield",
  ];
  return (
    <form
      className="approved-ux ux-screen mt-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const r = await fetch("/api/social", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "team-create", name, size, emblem }),
          });
          const d = await r.json();
          if (!r.ok) throw Error(d.error);
          router.push(d.path);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="text-2xl">
        Build your {size === 2 ? "duo" : "squad"}
        <span className="text-accent">.</span>
      </h2>
      <div className="ux-dark mt-4 text-center">
        {size===2?<div className="duo-alliance" aria-label="Two players, one alliance"><span>1</span><span>2</span></div>:<svg viewBox="0 0 200 180" className="squad-collective mx-auto" aria-label="Five players, one shield"><path d="M100 5 185 40 170 120Q145 157 100 177 55 157 30 120L15 40Z" fill="currentColor"/>{[[100,45],[58,78],[142,78],[75,125],[125,125]].map(([x,y])=><circle key={x+','+y} cx={x} cy={y} r="14" fill="#0a0a0a"/>)}</svg>}
        <h3 className="mt-4 text-3xl">{size===2?"Two minds.":"Assemble."}</h3><p className="mt-3">{size===2?"One questionable alliance.":"Make collective judgment everybody’s problem."}</p>
        <span className="mx-auto mt-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-ink">
          <UIIcon name={emblem as IconName} className="h-7 w-7" />
        </span>
        <h3 className="mt-4 break-words text-2xl">
          {name || "Your " + (size === 2 ? "duo" : "squad")}
        </h3>
        <p className="ux-sub mt-3">EST. {new Date().getFullYear()}</p>
      </div>
      <label className="mt-4 block text-xs text-muted" htmlFor="team-name">
        {size === 2 ? "Duo" : "Squad"} name
      </label>
      <input
        id="team-name"
        required
        minLength={2}
        maxLength={32}
        className="input mt-3 !rounded-full"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <p className="ux-sub mt-4">Choose your emblem</p>
      <div className="mt-3 grid grid-cols-5 gap-1">
        {icons.map((i) => (
          <button
            type="button"
            className={`flex min-h-11 items-center justify-center rounded-xl border border-line ${
              i === emblem ? "bg-accent" : "bg-white"
            }`}
            aria-label={i}
            aria-pressed={i === emblem}
            key={i}
            onClick={() => setEmblem(i)}
          >
            <UIIcon name={i} />
          </button>
        ))}
      </div>
      <p className="ux-sub mt-4">{size === 2 ? "Duo" : "Squad"} size</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(initialSize === 2 ? [2] : [3, 4, 5]).map((n) => (
          <button
            type="button"
            className={`rounded-2xl border border-line p-4 ${
              size === n ? "bg-ink text-accent" : "bg-white"
            }`}
            aria-pressed={size === n}
            key={n}
            onClick={() => setSize(n)}
          >
            <strong className="text-xl">{n}</strong>
            <span className="mt-4 block text-xs text-muted">Players</span>
          </button>
        ))}
      </div>
      <button className="ux-button mt-3" disabled={busy}>
        {busy ? "Creating…" : "Create " + (size === 2 ? "duo" : "squad")}
      </button>
      <p className="mt-3 text-xs text-muted">
        One duo and one squad per monthly UTC season. Your roster locks for the
        season; shared competition counts calls made after joining.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-bad">
          {error}
        </p>
      )}
    </form>
  );
}
export function PrivacySettings({
  initial,
}: {
  initial: {
    thinking: boolean;
    activity: boolean;
    nudges: boolean;
    teasing: boolean;
    notifications: boolean;
  } | null;
}) {
  const [prefs, setPrefs] = useState(
      initial ?? {
        thinking: false,
        activity: false,
        nudges: true,
        teasing: false,
        notifications: true,
      }
    ),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <details className="card mt-5">
      <summary className="cursor-pointer font-bold">
        Social privacy & notifications
      </summary>
      <p className="my-3 text-sm text-muted">
        Private account data stays private. Thinking sharing reveals aggregate
        statistics only.
      </p>
      {(Object.keys(prefs) as (keyof typeof prefs)[]).map((k) => (
        <label key={k} className="flex min-h-12 items-center gap-3">
          <input
            type="checkbox"
            className="h-5 w-5 accent-ink"
            checked={prefs[k]}
            onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })}
          />
          {
            {
              thinking: "Share aggregate Thinking Profile",
              activity: "Share milestones with friends",
              nudges: "Allow team nudges",
              teasing: "Allow private squad teasing",
              notifications: "Receive social notifications",
            }[k]
          }
        </label>
      ))}
      <button
        className="btn-primary mt-3"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await fetch("/api/social", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "preferences", ...prefs }),
            });
            if (!r.ok) throw Error();
            setMessage("Preferences saved.");
          } catch {
            setMessage("Could not save. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        Save preferences
      </button>
      <p role="status" className="mt-2 text-sm">
        {message}
      </p>
    </details>
  );
}

