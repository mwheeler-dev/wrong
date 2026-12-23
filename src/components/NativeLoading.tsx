import { UIIcon, type IconName } from "./ApprovedUI";
export function NativeLoading({
  kind = "play",
}: {
  kind?: "play" | "boards" | "friends" | "leagues" | "rivalry" | "profile" | "results" | "notifications";
}) {
  const configs: Record<string, { icon: IconName; label: string }> = {
    profile: {icon:"fingerprint",label:"Building your profile."},
    results: {icon:"target",label:"Checking receipts."},
    notifications: {icon:"bell",label:"Reality is weighing in."},
    play: { icon: "target", label: "Preparing today’s calls." },
    boards: { icon: "chart", label: "Updating the standings." },
    friends: { icon: "users", label: "Finding your competition." },
    leagues: { icon: "shield", label: "Gathering your lineup." },
    rivalry: { icon: "swords", label: "Getting the receipts." },
  };
  const c = configs[kind];
  return (
    <div className="approved-ux mx-auto max-w-3xl px-4">
      <div
        role="status"
        aria-live="polite"
        className="ux-dark flex min-h-[300px] flex-col items-center justify-center text-center"
      >
        <div className="ux-loader-rings">
          <span />
          <span />
          {kind === "play" ? (
            <span className="text-4xl font-extrabold text-accent">?</span>
          ) : kind === "boards" ? (
            <svg
              viewBox="0 0 24 24"
              className="h-10 w-10 text-accent"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M12 22V2M7 7l5-5 5 5" />
            </svg>
          ) : (
            <UIIcon name={c.icon} className="h-10 w-10 text-accent" />
          )}
        </div>
        <p className="mt-6 font-semibold">{c.label}</p>
        <div className="skeleton-handoff mt-5 flex gap-2" aria-hidden>
          {[0, 1, 2].map((i) => (
            <i
              key={i}
              style={{ animationDelay: `${i * 0.2}s` }}
              className="social-loader-dot h-1 w-1 rounded-full bg-accent"
            />
          ))}
        </div>
        <div className="loading-skeleton" aria-hidden><i/><i/><i/></div><p className="mt-7 text-2xl font-extrabold text-accent">Wrong.</p>
      </div>
    </div>
  );
}
