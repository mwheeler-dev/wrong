import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { computeThinkingProfile } from "@/lib/thinkingProfile";
import { readReasoning } from "@/lib/reasoning";
import { ThinkingProfile } from "@/components/ThinkingProfile";
import Link from "next/link";
export const dynamic = "force-dynamic";
export default async function ThinkingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard/thinking");
  const calls = await prisma.prediction.findMany({
    where: { userId: user.id },
    select: {
      score: true,
      question: { select: { category: true } },
      reflection: { select: { reasoning: true } },
    },
  });
  return (
    <div className="approved-ux ux-screen">
      <Link href="/dashboard" className="ux-sub">
        Your identity
      </Link>
      <h1 className="ux-title">Thinking Profile.</h1>
      <ThinkingProfile
        profile={computeThinkingProfile(
          calls.map((p) => ({
            score: p.score,
            category: p.question.category,
            reasoning: readReasoning(p.reflection?.reasoning),
          })),
        )}
      />
    </div>
  );
}
