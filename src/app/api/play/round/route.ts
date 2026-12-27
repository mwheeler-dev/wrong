import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { durationBucket } from "@/lib/questionMix";
import { signRoundToken, PER_QUESTION_MS, ROUND_GRACE_MS } from "@/lib/round";

export async function POST(req: Request) {
  const userId = await getCurrentUserId();
  if (!userId) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const questionIds = Array.isArray(body?.questionIds)
    ? (body.questionIds as unknown[]).filter((x): x is string => typeof x === "string")
    : [];

  if (questionIds.length === 0) {
    return NextResponse.json({ error: "questionIds required" }, { status: 400 });
  }

  // Only a visible card requests its token in PlayClient. Idempotent first
  // exposure, independent of whether the player answers, skips or times out.
  // Legacy multi-card round calls must not mark unseen cards as viewed.
  if(questionIds.length===1){
    const now=new Date();
    const question=await prisma.question.findFirst({where:{id:questionIds[0],status:"PENDING",publishDate:{lte:now},predictions:{none:{userId}},OR:[{closesToPredictionsAt:{gt:now}},{closesToPredictionsAt:null,resolutionDate:{gt:now}}]},select:{id:true,status:true,publishDate:true,resolutionDate:true,closesToPredictionsAt:true}});
    if(question?.status==="PENDING"&&question.publishDate<=now&&(question.closesToPredictionsAt??question.resolutionDate)>now){
      await prisma.questionExposure.createMany({data:[{userId,questionId:question.id,bucket:durationBucket(question.resolutionDate,now)??4,seenAt:now}],skipDuplicates:true});
    }
  }
  const { token, startedAt } = await signRoundToken({ userId, questionIds });
  return NextResponse.json({
    roundToken: token,
    startedAt,
    perQuestionMs: PER_QUESTION_MS,
    graceMs: ROUND_GRACE_MS,
  });
}

