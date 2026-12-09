import Link from "next/link";
import { HomeDemo } from "./HomeDemo";
import { UIIcon } from "./ApprovedUI";
export function PublicHome() {
  return (
    <div className="approved-ux ux-screen">
      <h1 className="ux-title large">
        Wrong<span className="text-accent">.</span>
      </h1>
      <h2 className="text-2xl">How wrong are you today?</h2>
      <p className="mt-4 text-base text-muted">
        Make your calls. Challenge your friends. Let reality settle the
        argument.
      </p>
      <Link className="ux-button mt-4" href="/signup">
        Play today
      </Link>
      <Link className="mt-3 block text-center text-xs" href="/login">
        I have an account
      </Link>
      <hr className="ux-divider" />
      <HomeDemo />
      <section className="-mx-4 mt-6 bg-ink px-4 py-4 text-paper">
        <p className="ux-kicker text-accent">The competition</p>
        <h2 className="my-4 text-2xl">
          Opinions are free. Bragging rights are earned.
        </h2>
        <div className="ux-feature-grid">
          <Link
            className="ux-feature lime text-ink"
            href="/signup?next=/friends"
          >
            <UIIcon name="swords" />
            <p className="my-3 text-2xl">38–21</p>
            <h3 className="!text-base">Settle the rivalry.</h3>
            <p>Challenge your friends.</p>
          </Link>
          <Link className="ux-feature dark" href="/signup?next=/leagues">
            <UIIcon name="shield" className="h-5 w-5 text-accent" />
            <div className="my-2 flex gap-1">
              {["J", "M", "K", "T"].map((x) => (
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full border border-accent text-accent"
                  key={x}
                >
                  {x}
                </span>
              ))}
            </div>
            <h3 className="!text-base">Strength in judgment.</h3>
            <p>Build your squad.</p>
          </Link>
        </div>
        <Link
          href="/distinctions"
          className="mt-4 flex items-center gap-4 rounded-2xl bg-[#191919] p-4"
        >
          <UIIcon name="crown" className="h-8 w-8 shrink-0 text-accent" />
          <div>
            <p className="ux-kicker text-accent">The highest distinction</p>
            <h3 className="mt-2 text-lg">The Know It Alls.</h3>
            <p className="mt-2 text-sm text-paper/75">
              Earn your reputation. Make it impossible to ignore.
            </p>
          </div>
        </Link>
        <p className="mt-2 text-[10px] text-paper/50">
          Illustrative competition preview.
        </p>
      </section>
      <h2 className="mt-5 text-2xl">Get to know your own mind.</h2>
      <div className="ux-panel mt-3">
        <p className="ux-kicker text-muted">Your Thinking Profile · example</p>
        <div className="mt-3 flex h-3 gap-1">
          <i className="w-[48%] rounded-full bg-accent" />
          <i className="w-[32%] rounded-full bg-ink" />
          <i className="flex-1 rounded-full bg-[#aaa]" />
        </div>
        <div className="mt-3 flex justify-between text-xs text-muted">
          <span>Research</span>
          <span>Experience</span>
          <span>Intuition</span>
        </div>
        <div className="mt-4 grid grid-cols-2">
          <div>
            <p className="text-2xl font-semibold">84%</p>
            <p className="mt-3 text-xs text-muted">Accuracy</p>
          </div>
          <div>
            <p className="text-2xl font-semibold">78%</p>
            <p className="mt-3 text-xs text-muted">Avg. confidence</p>
          </div>
        </div>
      </div>
      <h3 className="mt-4 text-xl">Being right is only half the game.</h3>
      <p className="mt-3 text-xs text-muted">
        Discover your strengths, blind spots and how well your confidence
        matches reality.
      </p>
      <hr className="ux-divider" />
      <h2 className="text-2xl">How it works.</h2>
      <ol className="my-4 space-y-4">
        {[
          ["Predict.", "Up to ten yes-or-no questions each day."],
          ["Commit.", "Choose how confident you are."],
          [
            "Compete.",
            "Earn Edge when you’re right. Lose Edge when you’re wrong.",
          ],
        ].map(([title, body], i) => (
          <li className="flex items-center gap-3" key={title}>
            <span className="text-xl font-bold text-[#86b000]">0{i + 1}</span>
            <div>
              <h3 className="text-lg">{title}</h3>
              <p className="text-xs text-muted">{body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="ux-dark">
        <h2 className="text-2xl">Stop being vaguely confident.</h2>
        <p className="mt-4 text-paper/75">No money. Just Edge.</p>
        <Link className="ux-button mt-4" href="/signup">
          Prove it.
        </Link>
      </div>
    </div>
  );
}
