import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { notify } from "./notifications/enqueue";
import { OpsError } from "./questionOps";
import { isDue, recommendationCurrent } from "./questionOpsPolicy";
import type { Answer } from "./scoring";

// One transactional scoring path for the old manual tool and the new queue.
export async function settleQuestion(id:string,correctAnswer:Answer,expectedVersion:unknown,actor:string,requireReview=false,expectedCheckedAt?:unknown) {
 const settled=await prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT id FROM "Question" WHERE id = ${id} FOR UPDATE`;
   const q=await tx.question.findUnique({where:{id},include:{outcomeReview:true}});
   if(!q)throw new OpsError("Question not found.",404);
   if(q.status==="RESOLVED"&&!requireReview&&q.correctAnswer===correctAnswer)return {already:true,count:0};
   if(q.status!=="PENDING")throw new OpsError("Question is no longer pending.",409);
   if((requireReview||expectedVersion!==undefined)&&expectedVersion!==q.updatedAt.toISOString())throw new OpsError("Question changed; research it again.",409);
   const r=q.outcomeReview;
   if(requireReview&&(!isDue(q,new Date())||!recommendationCurrent(q,r)||r?.answer!==correctAnswer||r?.checkedAt.toISOString()!==expectedCheckedAt))throw new OpsError("Only a current, source-backed, due recommendation can be approved.",409);
   await tx.question.update({where:{id},data:{status:"RESOLVED",correctAnswer}});
   const wrongAnswer=correctAnswer==="YES"?"NO":"YES";
   const correct=await tx.$executeRaw(Prisma.sql`UPDATE "Prediction" SET "score" = "confidence", "resolvedAt" = NOW() WHERE "questionId" = ${id} AND "answer" = ${correctAnswer} AND "score" IS NULL`);
   const wrong=await tx.$executeRaw(Prisma.sql`UPDATE "Prediction" SET "score" = -"confidence", "resolvedAt" = NOW() WHERE "questionId" = ${id} AND "answer" = ${wrongAnswer} AND "score" IS NULL`);
   if(r&&recommendationCurrent(q,r)&&r.answer===correctAnswer){
     await tx.questionOutcomeReview.update({where:{questionId:id},data:{state:"APPROVED",approvedAt:new Date(),approvedBy:actor,nextCheckAt:null}});
   }else if(r)await tx.questionOutcomeReview.update({where:{questionId:id},data:{state:"INVALIDATED",answer:null,nextCheckAt:null,approvedAt:null,approvedBy:null}});
   await tx.questionOpsActivity.create({data:{message:`Outcome approved: ${correctAnswer}. ${correct+wrong} player calls scored; question archived.`}});
   return {already:false,count:correct+wrong};
 });
 if(!settled.already){
   const players=await prisma.prediction.findMany({where:{questionId:id},select:{userId:true}});
   // Scoring is already committed. Notification failure must not cause duplicate scoring.
   for(let i=0;i<players.length;i+=8){
    const results=await Promise.allSettled(players.slice(i,i+8).map(p=>notify(p.userId,`resolved:${id}:${p.userId}`,"Reality has spoken. · Your call just resolved. The receipts are in.",`/dashboard/resolved?question=${encodeURIComponent(id)}`)));
    if(results.some(r=>r.status==="rejected"))console.error("[question-ops] player notification failed");
   }
 }
 return settled;
}
