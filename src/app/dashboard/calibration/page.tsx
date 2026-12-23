import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { computeCalibration } from "@/lib/calibration";
import { intellectualInsights } from "@/lib/calibrationInsights";
import { readReasoning } from "@/lib/reasoning";
import { publicUsername } from "@/lib/usernames";
import { Calibration } from "@/components/Calibration";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function CalibrationPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/calibration");
  const calls = await prisma.prediction.findMany({
    where: { userId: user.id, score: { not: null } },
    select: {
      confidence: true,
      score: true,
      resolvedAt: true,
      question: { select: { category: true } },
      reflection: { select: { reasoning: true } },
    },
  });
  const evidence = calls.map((p) => ({
    ...p,
    category: p.question.category,
    reasoning: readReasoning(p.reflection?.reasoning),
  }));
  return (
    <div className="approved-ux ux-screen">
      <Link href="/dashboard" className="ux-sub">
        Your identity
      </Link>
      <h1 className="ux-title">Calibration.</h1>
      <Calibration
        rows={computeCalibration(calls)}
        insights={intellectualInsights(evidence)}
        username={publicUsername(user)}
      />
    </div>
  );
}
