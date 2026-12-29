import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { generateQuestions, generationOptions, GenerationError } from "./questionGeneration";
import { checkQuestion } from "./questionVerification";
import { settings, fingerprint, activity, approveDraft } from "./questionOps";
import { intervalElapsed, closesAt, isDue, recommendationCurrent, suggestedRelease, releaseDay, validWindow, OPS_ZONE, GENERATION_INTERVAL_MS, RESEARCH_INTERVAL_MS, AUTO_RESEARCH_BATCH, RETRY_INTERVAL_MS } from "./questionOpsPolicy";
import { durationBucket, durationWeights, inventoryMix, replenishmentBuckets, quotaCounts } from "./questionMix";
import type { DraftTopic } from "./questionDiversity";
import { publishCuratedRefill } from "./curatedRefill20261229";

const LEASE_MS=45*60_000;
const safeError=(e:unknown)=>e instanceof GenerationError?e.message:"Question operations failed. Check server logs; saved records were retained.";
function record(value:unknown):Record<string,unknown>{return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};}
async function ownsLease(token:string) {
 const s=await prisma.questionOpsSettings.findUnique({where:{id:"default"},select:{leaseToken:true,leaseUntil:true}});
 return !!s&&s.leaseToken===token&&!!s.leaseUntil&&s.leaseUntil>new Date();
}
async function assertLease(token:string){if(!await ownsLease(token))throw Error("Worker lease expired.");}

async function generate(payload:Record<string,unknown>,token:string,autoRelease=false){
 const opts=generationOptions({count:payload.count??5,focus:payload.focus??"",category:payload.category??""});
 const config=await settings(),now=new Date();
 const weights=durationWeights(config.durationWeights);
 const releaseAutomatically=autoRelease&&config.enabled&&config.autoPublish;
 const [recent,oldDrafts,planned]=await Promise.all([
   prisma.question.findMany({orderBy:{createdAt:"desc"},take:1000,select:{text:true,category:true,editorialDraft:{select:{subjectKey:true,storyKey:true,contextSourceUrl:true}}}}),
   prisma.editorialQuestionDraft.findMany({orderBy:{createdAt:"desc"},take:150,select:{text:true,category:true,subjectKey:true,storyKey:true,researchSlot:true,contextSourceUrl:true}}),
   prisma.question.findMany({where:{status:{in:["PENDING","RESOLVED"]},publishDate:{gte:new Date(+now-86400000),lte:new Date(+now+8*86400000)}},select:{publishDate:true}}),
 ]);
 const priorTopics:DraftTopic[]=[...recent.map(q=>({text:q.text,category:q.category,subjectKey:q.editorialDraft?.subjectKey??undefined,storyKey:q.editorialDraft?.storyKey??undefined,contextSourceUrl:q.editorialDraft?.contextSourceUrl??undefined})),...oldDrafts.map(d=>({text:d.text,category:d.category,subjectKey:d.subjectKey??undefined,storyKey:d.storyKey??undefined,researchSlot:d.researchSlot??undefined,contextSourceUrl:d.contextSourceUrl??undefined}))];
 const queuedDrafts=await prisma.editorialQuestionDraft.findMany({where:{status:"DRAFT",closesToPredictionsAt:{gt:now}},select:{publishDate:true}});
 const occupancy=new Map<string,number>();
 for(const q of [...planned,...(releaseAutomatically?[]:queuedDrafts)]){const key=releaseDay(q.publishDate);occupancy.set(key,(occupancy.get(key)??0)+1);}
 const accepted:DraftTopic[]=[];let saved=0, skipped=0, released=0, scheduled=0;const errors:string[]=[];
 const seed=randomUUID();
 for(let offset=0;offset<opts.count;offset+=5){
  await assertLease(token);
  const size=Math.min(5,opts.count-offset);
  try{
   const group=generationOptions({count:size,focus:opts.focus,category:opts.category,totalCount:opts.count,offset,seed,weights,assignedBuckets:payload.assignedBuckets,excludeTopics:accepted.slice(0,20)});
   const result=await generateQuestions(group,[...priorTopics.map(d=>d.text),...accepted.map(d=>d.text)].slice(0,300),OPS_ZONE,priorTopics);
   await assertLease(token);
   for(const draft of result.drafts){
    const now=new Date(),closesToPredictionsAt=new Date(draft.closesToPredictionsAt),resolutionDate=new Date(draft.resolutionDate);
    const proposed=new Date(draft.publishDate);
    let publishDate=suggestedRelease(now,proposed,closesToPredictionsAt,occupancy,config.dailyTarget);
    // During a shortage do not strand validated replenishment until the morning.
    // Respect the model's earliest safe release and never move the prediction cutoff.
    if(releaseAutomatically){
      const pending=await prisma.question.findMany({where:{status:"PENDING",resolutionDate:{gt:now}},select:{status:true,publishDate:true,closesToPredictionsAt:true,resolutionDate:true}});
      const open=pending.filter(q=>q.publishDate<=now&&closesAt(q)>now), upcoming=pending.filter(q=>q.publishDate>now&&q.publishDate<=new Date(+now+3600000)&&q.publishDate<closesAt(q));
      const mix=inventoryMix([...open,...upcoming],[],now,config.dailyTarget,config.reserveTarget,weights);
      const b=durationBucket(resolutionDate,now);
      if(b!==null&&mix.rows[b].open<mix.rows[b].dailyTarget)publishDate=new Date(Math.max(+now,+proposed));
    }
    const bucket=durationBucket(resolutionDate,now);
    if(bucket!==durationBucket(resolutionDate,publishDate))publishDate=new Date(Math.max(+now+5*60000,+proposed));
    if(bucket===null||durationBucket(resolutionDate,publishDate)!==bucket){skipped++;continue;}
    // Relative wording must never turn yesterday's "tomorrow" into a new event.
    if(/\b(today|tonight|tomorrow)\b/i.test(draft.text)){
      publishDate=new Date(Math.max(+now+5*60000,+proposed));
      if(releaseDay(publishDate)!==releaseDay(now)||releaseDay(closesToPredictionsAt)!==releaseDay(now)){skipped++;continue;}
    }
    if(!validWindow(publishDate,closesToPredictionsAt,resolutionDate)||closesToPredictionsAt<=now){skipped++;continue;}
    if(await prisma.question.findFirst({where:{text:{equals:draft.text,mode:"insensitive"},status:{not:"DRAFT"}},select:{id:true}})){skipped++;continue;}
    const created=await prisma.editorialQuestionDraft.createMany({data:[{text:draft.text,category:draft.category,resolutionCriteria:draft.resolutionCriteria,sourceUrl:draft.sourceUrl,context:draft.context,contextSourceUrl:draft.contextSourceUrl,contextSourceResearched:!!draft.contextSourceResearched,trendingSource:draft.trendingSource,subjectKey:draft.subjectKey,storyKey:draft.storyKey,researchSlot:draft.researchSlot,publishDate,closesToPredictionsAt,resolutionDate,fingerprint:fingerprint(draft.text)}],skipDuplicates:true});
    if(created.count){
      saved++;accepted.push(draft);
      if(releaseAutomatically){
        await assertLease(token);
        const inserted=await prisma.editorialQuestionDraft.findUnique({where:{fingerprint:fingerprint(draft.text)}});
        if(inserted)try{
          const approved=await approveDraft(inserted.id,inserted.updatedAt.toISOString(),"automation:validated",true);
          if(approved.published)released++;else scheduled++;
        }catch(e){console.warn("[question-ops] auto-release deferred",e instanceof Error?e.name:"unknown");}
      }
    }else skipped++;
   }
   skipped+=result.skipped;
   if(result.skipReasons.length)errors.push(result.skipReasons[0]);
  }catch(e){
   errors.push(safeError(e));skipped+=size;
   // A billing/rate/access issue is not a reason to burn further requests.
   if(e instanceof GenerationError&&[429,503].includes(e.status))break;
  }
 }
 const message=`${released} released, ${scheduled} scheduled, ${saved-released-scheduled} new drafts saved for review (${opts.count} requested)${skipped?"; "+skipped+" skipped":""}.${errors.length?" "+errors[0]:""}`;
 await activity(message);
 if(!saved&&errors.length)throw new GenerationError(message);
 return message;
}

async function dueQuestions(now:Date,ids?:string[],limit=AUTO_RESEARCH_BATCH) {
 const due=await prisma.question.findMany({where:{status:"PENDING",publishDate:{lte:now},resolutionDate:{lte:now},...(ids?{id:{in:ids}}:{})},include:{outcomeReview:true},orderBy:[{resolutionDate:"asc"},{id:"asc"}]});
 return due.filter(q=>{
  if(!isDue(q,now))return false;
  if(ids)return true;
  const r=q.outcomeReview;
  if(recommendationCurrent(q,r))return false;
  return !r||+r.questionVersion!==+q.updatedAt||!r.nextCheckAt||r.nextCheckAt<=now;
 }).slice(0,limit);
}
async function checkDue(ids:string[]|undefined,token:string){
 const due=await dueQuestions(new Date(),ids,ids?Math.min(ids.length,10):AUTO_RESEARCH_BATCH);
 let ready=0,exceptions=0,skipped=0,failed=0;let firstError="";
 for(const q of due){
  await assertLease(token);
  const version=q.updatedAt;
  let result:{answer:"YES"|"NO"|null;reason:string;sourceUrl:string|null;checkedAt:string};
  try{result=await checkQuestion(q,OPS_ZONE);}
  catch(e){failed++;firstError ||=safeError(e);result={answer:null,reason:safeError(e),sourceUrl:null,checkedAt:new Date().toISOString()};}
  await assertLease(token);
  const saved=await prisma.$transaction(async tx=>{
   await tx.$queryRaw`SELECT id FROM "Question" WHERE id = ${q.id} FOR UPDATE`;
   const latest=await tx.question.findUnique({where:{id:q.id},include:{outcomeReview:true}});
   if(!latest||!isDue(latest,new Date())||+latest.updatedAt!==+version||(latest.outcomeReview?.updatedAt.toISOString()??null)!==(q.outcomeReview?.updatedAt.toISOString()??null))return false;
   const checkedAt=new Date(result.checkedAt),state=result.answer&&result.sourceUrl?"READY":"EXCEPTION";
   const data={questionVersion:version,state,answer:state==="READY"?result.answer:null,reason:result.reason,sourceUrl:state==="READY"?result.sourceUrl:null,checkedAt,nextCheckAt:state==="EXCEPTION"?new Date(+checkedAt+RETRY_INTERVAL_MS):null,approvedAt:null,approvedBy:null};
   await tx.questionOutcomeReview.upsert({where:{questionId:q.id},create:{questionId:q.id,...data},update:{...data,attempts:{increment:1}}});
   return true;
  });
  if(!saved)skipped++;else if(result.answer&&result.sourceUrl)ready++;else exceptions++;
  if(firstError&&failed>=2)break;
 }
 const summary=`${ready} outcomes ready; ${exceptions} need investigation${skipped?"; "+skipped+" changed during research":""}.${firstError?" "+firstError:""}`;
 await activity(summary);
 if(failed&&!ready&&failed===due.length)throw new GenerationError(summary);
 return summary;
}
async function supplyPlan(now:Date,config:Awaited<ReturnType<typeof settings>>){
 const [drafts,pending]=await Promise.all([
  prisma.editorialQuestionDraft.findMany({where:{status:"DRAFT",closesToPredictionsAt:{gt:now}},select:{publishDate:true,closesToPredictionsAt:true,resolutionDate:true}}),
  prisma.question.findMany({where:{status:"PENDING",resolutionDate:{gt:now}},select:{status:true,publishDate:true,closesToPredictionsAt:true,resolutionDate:true}}),
 ]);
 const live=pending.filter(q=>q.publishDate<=now&&closesAt(q)>now);
 const scheduled=pending.filter(q=>q.publishDate>now&&q.publishDate<closesAt(q));
 // Unapproved drafts are not playable stock. In auto-publish mode only
 // approved scheduled inventory can satisfy the replenishment target.
 const reserve=[...(config.autoPublish?[]:drafts.filter(q=>q.publishDate<q.closesToPredictionsAt)),...scheduled];
 const mix=inventoryMix(live,reserve,now,config.dailyTarget,config.reserveTarget,durationWeights(config.durationWeights));
 // Keep the paid worker bounded even if approval stalls on a lopsided reserve.
 const usableReserve=mix.rows.reduce((n,x)=>n+x.reserve,0);
 const headroom=Math.max(0,config.reserveTarget+config.dailyTarget*2-usableReserve);
 const limit=Math.min(5,headroom);
 const assigned=replenishmentBuckets(mix,limit);
 if(config.autoPublish&&config.enabled&&assigned.length<limit){
   // The standing reserve can be healthy while returning players have
   // exhausted today's new cards. Count approved releases/schedules today,
   // independent of draft count or total long-lived open inventory.
   const today=releaseDay(now);
   const released=await prisma.question.findMany({where:{status:{in:["PENDING","RESOLVED"]},publishDate:{gte:new Date(+now-86400000),lte:new Date(+now+86400000)}},select:{publishDate:true,resolutionDate:true}});
   const todays=released.filter(q=>releaseDay(q.publishDate)===today);
   const freshGap=Math.max(0,config.dailyTarget-todays.length);
   const quotas=quotaCounts(config.dailyTarget,durationWeights(config.durationWeights));
   const actual=quotas.map((_,b)=>todays.filter(q=>durationBucket(q.resolutionDate,q.publishDate)===b).length+assigned.filter(x=>x===b).length);
   while(assigned.length<Math.min(limit,freshGap)){
    const b=mix.rows.slice().sort((a,b)=>(quotas[b.bucket]-actual[b.bucket])-(quotas[a.bucket]-actual[a.bucket])||b.weight-a.weight)[0].bucket;
    assigned.push(b);actual[b]++;
   }
 }
 return assigned;
}

async function cycle(token:string,manual:boolean){
 const now=new Date(),config=await settings();
 const assignedBuckets=await supplyPlan(now,config),amount=assignedBuckets.length;
 const runGeneration=amount>0&&(manual||intervalElapsed(config.lastGenerationAt,now,GENERATION_INTERVAL_MS));
 const runResearch=(manual||intervalElapsed(config.lastResearchAt,now,RESEARCH_INTERVAL_MS))&&(await dueQuestions(now,undefined,1)).length>0;
 const summaries:string[]=[];let failures=0;
 // Research before new generation: never make unresolved players wait on drafting.
 if(runResearch){
  await prisma.questionOpsSettings.update({where:{id:"default"},data:{lastResearchAt:new Date()}});
  try{summaries.push(await checkDue(undefined,token));}catch(e){failures++;summaries.push(safeError(e));}
 }
 if(runGeneration){
  await prisma.questionOpsSettings.update({where:{id:"default"},data:{lastGenerationAt:new Date()}});
  try{summaries.push(await generate({count:amount,assignedBuckets},token,true));}catch(e){failures++;summaries.push(safeError(e));}
 }
 await prisma.questionOpsSettings.update({where:{id:"default"},data:{lastCycleAt:new Date()}});
 const summary=summaries.length?summaries.join(" "):"No replenishment or due research needed. Approved release dates continue to take effect automatically.";
 if(failures&&failures===summaries.length)throw new GenerationError(summary);
 return summary;
}
async function automaticNeeded(now:Date){
 const c=await settings();
 if(!c.enabled||!process.env.OPENAI_API_KEY)return false;
 if(intervalElapsed(c.lastResearchAt,now,RESEARCH_INTERVAL_MS)&&(await dueQuestions(now,undefined,1)).length)return true;
 return intervalElapsed(c.lastGenerationAt,now,GENERATION_INTERVAL_MS)&&(await supplyPlan(now,c)).length>0;
}

export async function workerTick(){
 const now=new Date();await settings();
 // A heartbeat is independent of whether there is paid work to do.
 await prisma.questionOpsSettings.update({where:{id:"default"},data:{workerHeartbeatAt:now}});
 if(process.env.QUESTION_OPS_DISABLED==="true")return;
 const token=randomUUID(),leaseUntil=new Date(+now+LEASE_MS);
 const acquired=await prisma.questionOpsSettings.updateMany({where:{id:"default",OR:[{leaseUntil:null},{leaseUntil:{lt:now}}]},data:{leaseToken:token,leaseUntil}});
 if(!acquired.count)return;
 let heartbeat:ReturnType<typeof setInterval>|undefined;
 try{
  heartbeat=setInterval(()=>{void prisma.questionOpsSettings.updateMany({where:{id:"default",leaseToken:token},data:{workerHeartbeatAt:new Date(),leaseUntil:new Date(Date.now()+LEASE_MS)}}).catch(()=>console.error("[question-ops] heartbeat failed"));},30_000);
  await publishCuratedRefill();
  if(!process.env.OPENAI_API_KEY)return;
  // Interrupted paid work is never silently replayed. Its saved records stay.
  await prisma.questionOpsJob.updateMany({where:{status:"RUNNING"},data:{status:"FAILED",finishedAt:new Date(),result:"Previous worker stopped. Any saved drafts or evidence have been retained."}});
  let job=await prisma.questionOpsJob.findFirst({where:{status:"QUEUED"},orderBy:{createdAt:"asc"}});
  if(!job&&await automaticNeeded(now))job=await prisma.questionOpsJob.create({data:{kind:"CYCLE",payload:{automatic:true},requestedBy:null}});
  if(!job)return;
  await prisma.questionOpsJob.update({where:{id:job.id},data:{status:"RUNNING",startedAt:new Date()}});
  const payload=record(job.payload);
  try{
   let result:string;
   if(job.kind==="GENERATE"){
    await prisma.questionOpsSettings.update({where:{id:"default"},data:{lastGenerationAt:new Date()}});
    result=await generate(payload,token);
   }else if(job.kind==="CHECK"){
    await prisma.questionOpsSettings.update({where:{id:"default"},data:{lastResearchAt:new Date()}});
    const ids=Array.isArray(payload.ids)?payload.ids.filter((x):x is string=>typeof x==="string").slice(0,10):undefined;
    result=await checkDue(ids,token);
   }else if(job.kind==="CYCLE"){
    if(payload.automatic===true&&!(await settings()).enabled)result="Automation paused before the cycle started.";
    else result=await cycle(token,payload.automatic!==true);
   }else throw Error("Unknown job.");
   await assertLease(token);
   await prisma.questionOpsJob.update({where:{id:job.id},data:{status:"DONE",finishedAt:new Date(),result:result.slice(0,2000)}});
   console.info("[question-ops] completed",job.kind);
  }catch(e){
   if(await ownsLease(token)){
    const message=safeError(e);
    await prisma.questionOpsJob.update({where:{id:job.id},data:{status:"FAILED",finishedAt:new Date(),result:message.slice(0,2000)}});
    console.error("[question-ops] job failed",job.kind,message);
   }
  }
 }finally{
  if(heartbeat)clearInterval(heartbeat);
  await prisma.questionOpsSettings.updateMany({where:{id:"default",leaseToken:token},data:{leaseToken:null,leaseUntil:null}});
 }
}


