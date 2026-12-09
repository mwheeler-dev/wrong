import Link from "next/link";
import { UIIcon, type IconName } from "@/components/ApprovedUI";
export default function About() {
  return (
    <div className="approved-ux ux-screen !overflow-hidden !p-0">
      <header className="bg-ink px-5 py-6 text-paper">
        <p className="text-2xl font-bold text-accent">Wrong.</p>
        <h1 className="mt-8 text-[40px] sm:text-5xl">
          Everybody has an opinion.
          <br />
          <span className="mt-2 inline-block text-accent">
            Reality keeps score.
          </span>
        </h1>
        <p className="mt-4 text-base text-paper/75">
          Wrong. is a competitive prediction game where your judgment,
          confidence and ability to understand the world determine where you
          stand.
        </p>
        <Link className="ux-button mt-10" href="/play">
          Make your first call
        </Link>
      </header>
      <div className="p-4">
        <h2 className="text-2xl">How right are you, really?</h2>
        <p className="my-5">
          Being right is one thing. Knowing how confident you should be is
          another.
        </p>
        <div className="ux-feature-grid">
          {(
            [
              ["target", "Predict.", "Make calls about the real world."],
              ["compass", "Commit.", "Put your confidence to the test."],
              ["swords", "Compete.", "Challenge friends, rivals and squads."],
              ["brain", "Evolve.", "Discover how you actually think."],
            ] as [IconName, string, string][]
          ).map(([icon, title, body], i) => (
            <div key={title} className={`ux-feature ${i === 2 ? "lime" : ""}`}>
              <UIIcon name={icon} />
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          ))}
        </div>
        <hr className="ux-divider" />
        <h2 className="text-2xl">Being wrong is part of the game.</h2>
        <p className="mt-4 text-base leading-relaxed">
          Your mistakes reveal just as much about your judgment as your
          victories. Every resolved prediction gives you another opportunity to
          understand yourself.
        </p>
        <div className="ux-dark mt-4">
          <h2 className="text-2xl text-accent">No money. Just Edge.</h2>
          <p className="mt-3">
            No financial stakes. Your competitive standing is earned through
            your predictions.
          </p>
        </div>
        <h2 className="mt-4 text-2xl">Find your intellectual rivals.</h2>
        <p className="mt-4 text-base">
          Build your squad. Challenge your friends. Climb the ranks. Earn your
          place among The Know It Alls.
        </p>
        <hr className="ux-divider" />
        <h2 className="text-2xl">Think you know better?</h2>
        <Link className="ux-button mt-4" href="/play">
          Prove it.
        </Link>
        <details className="mt-5">
          <summary className="cursor-pointer font-semibold">
            Scoring, confidence, resolution and fairness
          </summary>
          <p className="mt-3">
            Up to ten calls a day. Thirty seconds per question. Choose 60%, 70%,
            80%, or 90% confidence. Correct calls add that number to Edge;
            incorrect calls subtract it. Outcomes are verified against each
            question’s criteria. Challenges and team competition reuse existing
            calls and never add personal points. Distinctions are earned from
            verified records, with no cosmetic scoring advantage.
          </p>
          <Link className="mt-3 block underline" href="/faqs">
            Read the FAQs
          </Link>
        </details>
      </div>
    </div>
  );
}
