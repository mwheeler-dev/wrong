import { scoreFor, type Confidence } from "@/lib/scoring";
export function EdgeOutcomes({ confidence }: { confidence: Confidence }) {
  return (
    <div key={confidence} className="edge-values mx-auto mt-4 grid max-w-sm grid-cols-2 divide-x divide-current/15 text-center">
      <div className="px-4">
        <p className="text-xs uppercase tracking-wider opacity-70">
          If you’re right
        </p>
        <p className="display mt-1 text-3xl text-good">
          +{scoreFor("YES", "YES", confidence)}
        </p>
        <p className="text-xs opacity-70">Edge</p>
      </div>
      <div className="px-4">
        <p className="text-xs uppercase tracking-wider opacity-70">
          If you’re wrong
        </p>
        <p className="display mt-1 text-3xl text-bad">
          {scoreFor("YES", "NO", confidence)}
        </p>
        <p className="text-xs opacity-70">Edge</p>
      </div>
    </div>
  );
}
