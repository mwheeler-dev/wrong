import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/admin";
import { hasSameOrigin } from "@/lib/requestOrigin";
import { settleQuestion } from "@/lib/settleQuestion";
import { OpsError } from "@/lib/questionOps";
import type { Answer } from "@/lib/scoring";
function invalidate(){for(const p of ["/dashboard","/admin","/admin/tools","/admin/archive","/play","/dashboard/resolved"])revalidatePath(p);}
export async function POST(req:Request,ctx:{params:{id:string}}){
 const {response,user}=await requireAdmin();if(response)return response;
 if(!hasSameOrigin(req))return NextResponse.json({error:"Forbidden"},{status:403});
 const body=await req.json().catch(()=>null),answer=String(body?.correctAnswer??"") as Answer;
 if(answer!=="YES"&&answer!=="NO")return NextResponse.json({error:"correctAnswer must be YES or NO"},{status:400});
 try{await settleQuestion(ctx.params.id,answer,body?.expectedUpdatedAt,user!.id);invalidate();return NextResponse.json({ok:true});}
 catch(e){return NextResponse.json({error:e instanceof OpsError?e.message:"Resolution failed. Refresh and try again."},{status:e instanceof OpsError?e.status:500});}
}
export async function DELETE(req:Request,ctx:{params:{id:string}}){
 const {response}=await requireAdmin();if(response)return response;
 if(!hasSameOrigin(req))return NextResponse.json({error:"Forbidden"},{status:403});
 const id=ctx.params.id;
 await prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT id FROM "Question" WHERE id = ${id} FOR UPDATE`;
   const changed=await tx.question.updateMany({where:{id,status:"RESOLVED"},data:{status:"PENDING",correctAnswer:null}});
   if(!changed.count)return;
   await tx.prediction.updateMany({where:{questionId:id},data:{score:null,resolvedAt:null}});
   await tx.questionOutcomeReview.updateMany({where:{questionId:id},data:{state:"INVALIDATED",answer:null,nextCheckAt:new Date(),approvedAt:null,approvedBy:null,reason:"Resolution was reopened. A fresh outcome check is required."}});
 });
 invalidate();return NextResponse.json({ok:true});
}
