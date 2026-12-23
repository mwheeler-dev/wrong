import Link from "next/link";
const entries = [
  [
    "How does Wrong. work?",
    "Make up to ten YES/NO calls each day. Choose 60%, 70%, 80%, or 90% confidence. You have thirty seconds per question. After locking in, tag your thinking with Research, Experience, or Intuition.",
  ],
  [
    "What is Edge?",
    "A correct call adds your confidence points. An incorrect call subtracts the same amount. A 90% call earns +90 Edge if correct and −90 if incorrect. Edge has no cash value.",
  ],
  [
    "When do results arrive?",
    "Calls stay pending until an administrator verifies the outcome against the stated resolution criteria. Expected resolution dates can change. You can review the source and criteria on the question.",
  ],
  [
    "Can I change an answer?",
    "Locked calls are final. Your question timer keeps running when you switch away. Your daily allowance resets at midnight in your saved timezone.",
  ],
  [
    "How do friends and rivalries work?",
    "Friendships require mutual approval. Friends’ calls stay concealed until you answer the same question yourself. Rivalries compare shared predictions: higher actual Edge wins the matchup, equal Edge is a draw.",
  ],
  [
    "Do challenges give extra questions or points?",
    "No. Friend and team challenges use the normal daily pool and existing scores. A question counts only once toward your personal Edge. Closed questions cannot be challenged.",
  ],
  [
    "How do teams work?",
    "Join one duo and one squad per monthly UTC season. Squads have three, four, or five players and compete in size divisions. Only shared questions answered by the full roster after joining contribute to collective Edge. Rosters are fixed for the season.",
  ],
  [
    "How do series work?",
    "Players or full teams mutually accept a best of 3, 7, or 15. Only shared calls made after acceptance qualify. Settled matches are ordered by resolution time, then question ID. The first majority of decisive wins takes the series; draws do not advance wins. Invitations expire after thirty days, and team series are scoped to their UTC season.",
  ],
  [
    "How are ranks earned?",
    "Six ranks range from Barely Qualified to The Know It Alls. Rank is provisional and based on real Edge standing with minimum population, resolved sample, accuracy, category breadth, and calibration gates. Cosmetics never affect scores.",
  ],
  [
    "What do other players see?",
    "Public usernames, aggregate scores, and earned distinctions. Accepted friends see calls only after making their own. Thinking statistics and activity sharing require opt-in. Private names, email addresses and historical private notes are never included in social views.",
  ],
  [
    "How can I manage notifications?",
    "Open Friends, then Social privacy & notifications. You can disable team nudges, social notifications, milestone sharing, and private teasing. The in-app inbox stores your notifications.",
  ],
  [
    "Is money involved?",
    "No. Wrong. is a prediction game with no financial stakes, deposits, payouts, or redeemable Edge.",
  ],
];
export default function FAQs() {
  return (
    <div className="wrap py-8">
      <p className="label">A few answers</p>
      <h1 className="display mt-2 text-5xl">FAQs.</h1>
      <div className="mt-6 space-y-3">
        {entries.map(([q, a]) => (
          <details className="card" key={q}>
            <summary className="cursor-pointer font-bold">{q}</summary>
            <p className="mt-3 text-sm leading-relaxed text-muted">{a}</p>
          </details>
        ))}
      </div>
      <Link className="btn-ghost mt-5" href="/support">
        Need a hand?
      </Link>
    </div>
  );
}
