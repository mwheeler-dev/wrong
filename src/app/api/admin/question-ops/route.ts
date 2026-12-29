import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { hasSameOrigin } from "@/lib/requestOrigin";
import { prisma } from "@/lib/prisma";
import { generationOptions, GenerationError } from "@/lib/questionGeneration";
import { approveDraft, createDraft, deferReview, editDraft, enqueueJob, OpsError, readQuestionOps, scheduledAction, setDraftStatus, settings, activity } from "@/lib/questionOps";
import { validDurationWeights } from "@/lib/questionMix";
import { isDue } from "@/lib/questionOpsPolicy";
import { settleQuestion } from "@/lib/settleQuestion";
export const dynamic="force-dynamic";
export const runtime="nodejs";

function json(data:unknown,status=200){return NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});}
const err=(e:unknown)=>e instanceof OpsError||e instanceof GenerationError?e.message:e instanceof Error&&"code" in e&&e.code==="P2002"?"That question already exists in the draft inventory.":e instanceof Error&&"code" in e&&e.code==="P2034"?"Another review changed this record. Refresh and try again.":"Could not complete this action. Refresh and try again.";
const invalidate=()=>{for(const path of ["/admin","/admin/archive","/admin/tools","/","/play","/play/round","/dashboard","/dashboard/resolved"])revalidatePath(path);};
type Selected={id:string;version:string;answer?:string;checkedAt?:string};
function selection(body:Record<string,unknown>):Selected[]{
 if(!Array.isArray(body.items)||!body.items.length||body.items.length>50)throw new OpsError("Select 1–50 records.");
 const rows=body.items as Selected[];
 if(rows.some(x=>!x||typeof x.id!=="string"||typeof x.version!=="string"||x.id.length>100))throw new OpsError("Invalid selection.");
 return [...new Map(rows.map(x=>[x.id,x])).values()];
}
export async function GET(req:Request){
 const {response}=await requireAdmin();if(response)return response;
 const params=new URL(req.url).searchParams;
 try{return json(await readQuestionOps(params.get("q")??"",Number(params.get("page")??1)));}
 catch(e){console.error("[question-ops] snapshot failed",e instanceof Error?e.name:"unknown");return json({error:"Question center could not load. Try refreshing."},500);}
}
export async function POST(req:Request){
 const {response,user}=await requireAdmin();if(response)return response;
 if(!hasSameOrigin(req)||!req.headers.get("content-type")?.includes("application/json"))return json({error:"Forbidden"},403);
 const raw=await req.json().catch(()=>null);
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return json({error:"Invalid payload."},400);
 const body=raw as Record<string,unknown>,action=body.action,actor=user!.id;
 const id=typeof body.id==="string"?body.id:"";
 try{
  let message="",failures:{id:string;error:string}[]=[];
  if(action==="create") {await createDraft(body);message="Draft saved for review.";}
  else if(action==="edit-draft"){await editDraft(id,body.version,body);message="Draft edits saved.";}
  else if(action==="reject"||action==="restore"){await setDraftStatus(id,body.version,actor,action==="reject"?"REJECTED":"DRAFT");message=action==="reject"?"Draft rejected; it remains recoverable.":"Draft restored for review.";}
  else if(action==="approve"||action==="resolve"){
    const items=selection(body);let successes=0,published=0,scored=0;
    for(const item of items){
     try{
      if(action==="approve"){const result=await approveDraft(item.id,item.version,actor);if(result.published)published++;}
      else{if(item.answer!=="YES"&&item.answer!=="NO")throw new OpsError("Choose a verified YES/NO recommendation.");
       const result=await settleQuestion(item.id,item.answer,item.version,actor,true,item.checkedAt);scored+=result.count;}
      successes++;
     }catch(e){failures.push({id:item.id,error:err(e)});}
    }
    message=action==="approve"?`${successes} approved · ${successes-published} scheduled · ${published} released now.`:`${successes} outcomes approved · ${scored} player calls scored and archived.`;
    if(failures.length)message+=` ${failures.length} not applied: ${failures[0].error}`;
    if(!successes)return json({error:message,failures},409);
  }
  else if(action==="publish"||action==="return"||action==="edit-scheduled"){
   await scheduledAction(id,body.version,actor,action==="edit-scheduled"?"edit":action,body);
   message=action==="publish"?"Approved question is now live.":action==="return"?"Question returned to drafts.": "Release schedule updated.";
  }
  else if(action==="generate"){
   const opts=generationOptions({count:body.count,focus:body.focus??"",category:body.category??""});
   await enqueueJob("GENERATE",{count:opts.count,focus:opts.focus,category:opts.category},actor);message="Generation queued. Researched drafts will appear here as each batch completes.";
  }
  else if(action==="cycle"){
   await enqueueJob("CYCLE",{},actor);message="Automation cycle queued. Nothing is scored without your approval.";
  }
  else if(action==="check"){
   const items=selection(body);
   if(items.length>10)throw new OpsError("Research up to ten outcomes at once.");
   for(const item of items){
    const q=await prisma.question.findUnique({where:{id:item.id},include:{outcomeReview:true}});
    if(!q||!isDue(q,new Date())||q.updatedAt.toISOString()!==item.version)throw new OpsError("One or more outcomes are not due or changed. Refresh the queue.",409);
   }
   await enqueueJob("CHECK",{ids:items.map(x=>x.id),versions:Object.fromEntries(items.map(x=>[x.id,x.version]))},actor);
   message="Evidence research queued. No Edge awarded.";
  }
  else if(action==="defer"){await deferReview(id,body.version);message="Recheck deferred for 24 hours.";}
  else if(action==="settings"){
   await settings();
   const data:{enabled?:boolean;autoPublish?:boolean;dailyTarget?:number;reserveTarget?:number;durationWeights?:number[]}={};
   if(typeof body.enabled==="boolean")data.enabled=body.enabled;
   if(typeof body.autoPublish==="boolean")data.autoPublish=body.autoPublish;
   if(body.dailyTarget!==undefined||body.reserveTarget!==undefined){
    const dailyTarget=Number(body.dailyTarget),reserveTarget=Number(body.reserveTarget);
    if(!Number.isInteger(dailyTarget)||dailyTarget<1||dailyTarget>20||!Number.isInteger(reserveTarget)||reserveTarget<dailyTarget||reserveTarget>100)throw new OpsError("Daily target: 1–20; reserve: daily target through 100.");
    data.dailyTarget=dailyTarget;data.reserveTarget=reserveTarget;
   }
   if(body.durationWeights!==undefined){
    if(!validDurationWeights(body.durationWeights))throw new OpsError("Duration percentages must total 100 in 5-point increments; 50–80% within a week, with 1–3 days the largest short window.");
    data.durationWeights=body.durationWeights;
   }
   await prisma.questionOpsSettings.update({where:{id:"default"},data});
   await activity(data.enabled===undefined?"Question supply settings updated.":data.enabled?"Automated generation and research enabled.":"Automated generation and research paused.");
   message=data.enabled===false?"Automation paused; approved schedules still release.":"Automation settings saved.";
  }
  else throw new OpsError("Unknown action.");
  invalidate();
  return json({ok:true,message,failures});
 }catch(e){
  if(!(e instanceof OpsError))console.error("[question-ops] action failed",e instanceof Error?e.name:"unknown");
  return json({error:err(e)},e instanceof OpsError?e.status:e instanceof Error&&"status" in e&&typeof e.status==="number"?e.status:409);
 }
}


