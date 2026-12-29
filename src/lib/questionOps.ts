import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { prisma } from "./prisma";
import { CATEGORIES } from "./scoring";
import { startOfDayInTz } from "./timezone";
import { closesAt, isOpen, isDue, validWindow, normalizedQuestion, recommendationCurrent, OPS_ZONE } from "./questionOpsPolicy";
import { durationWeights, inventoryMix, durationBucket } from "./questionMix";
import type { OpsSnapshot, OpsRecord, OpsTab } from "./questionOpsTypes";

export class OpsError extends Error { constructor(message:string, public status=400){super(message);} }
export const activity = (message:string) => prisma.questionOpsActivity.create({data:{message:message.slice(0,500)}});
export const settings = () => prisma.questionOpsSettings.upsert({where:{id:"default"},update:{},create:{id:"default"}});
export const fingerprint = (text:string) => createHash("sha256").update(normalizedQuestion(text)).digest("hex");
const iso = (d:Date|null|undefined) => d?.toISOString()??null;
const fields = {id:true,text:true,category:true,resolutionCriteria:true,sourceUrl:true,status:true,publishDate:true,closesToPredictionsAt:true,resolutionDate:true,updatedAt:true,correctAnswer:true, outcomeReview:true, _count:{select:{predictions:true}}} as const;
type QuestionRow=Prisma.QuestionGetPayload<{select:typeof fields}>;
type DraftRow=Prisma.EditorialQuestionDraftGetPayload<{}>;
function draftRecord(d:DraftRow):OpsRecord {
 return {id:d.id,kind:"draft",queue:"draft",status:d.status,text:d.text,category:d.category,resolutionCriteria:d.resolutionCriteria,sourceUrl:d.sourceUrl,publishDate:d.publishDate.toISOString(),closesToPredictionsAt:d.closesToPredictionsAt.toISOString(),resolutionDate:d.resolutionDate.toISOString(),updatedAt:d.updatedAt.toISOString(),predictionsCount:0,open:false,context:d.context,contextSourceUrl:d.contextSourceUrl,contextSourceResearched:d.contextSourceResearched,trendingSource:d.trendingSource};
}
function questionRecord(q:QuestionRow, now:Date):OpsRecord {
 const r=q.outcomeReview;
 const current=recommendationCurrent(q,r);
 const queue:OpsTab=q.status==="RESOLVED"?"archive":q.publishDate>now?"scheduled":isDue(q,now)&&current?"review":isDue(q,now)&&r?"exception":"live";
 const showReview=queue==="archive"?r?.state==="APPROVED"&&r.answer===q.correctAnswer:!!r;
 return {id:q.id,kind:"question",queue,status:q.status,text:q.text,category:q.category,resolutionCriteria:q.resolutionCriteria,sourceUrl:q.sourceUrl,publishDate:q.publishDate.toISOString(),closesToPredictionsAt:closesAt(q).toISOString(),resolutionDate:q.resolutionDate.toISOString(),updatedAt:q.updatedAt.toISOString(),predictionsCount:q._count.predictions,open:isOpen(q,now),correctAnswer:q.correctAnswer,staleEvidence:!!r&&q.status==="PENDING"&&+r.questionVersion!==+q.updatedAt,
 review:r&&showReview?{state:r.state,answer:r.answer,reason:r.reason,sourceUrl:r.sourceUrl,checkedAt:r.checkedAt.toISOString(),nextCheckAt:iso(r.nextCheckAt),approvedAt:iso(r.approvedAt),questionVersion:r.questionVersion.toISOString(),attempts:r.attempts}:null};
}
export async function readQuestionOps(search="",page=1):Promise<OpsSnapshot> {
 const now=new Date(),dayStart=startOfDayInTz(now,OPS_ZONE),tomorrow=new Date(+now+86400000);
 const qsearch=search.trim().slice(0,200);
 const archiveWhere:Prisma.QuestionWhereInput={status:"RESOLVED",...(qsearch?{OR:[{text:{contains:qsearch,mode:"insensitive"}},{category:{contains:qsearch,mode:"insensitive"}},{resolutionCriteria:{contains:qsearch,mode:"insensitive"}},{correctAnswer:{equals:qsearch.toUpperCase()}}]}:{})};
 const [config,pending,drafts,rejected,archiveTotal,archiveCount,fresh,jobs,events]=await Promise.all([
  settings(),prisma.question.findMany({where:{status:"PENDING"},select:fields,orderBy:[{resolutionDate:"asc"},{id:"asc"}]}),
  prisma.editorialQuestionDraft.findMany({where:{status:"DRAFT"},orderBy:[{createdAt:"desc"},{id:"desc"}]}),
  prisma.editorialQuestionDraft.findMany({where:{status:"REJECTED"},take:30,orderBy:{reviewedAt:"desc"}}),
  prisma.question.count({where:archiveWhere}),prisma.question.count({where:{status:"RESOLVED"}}),
  prisma.question.count({where:{status:{in:["PENDING","RESOLVED"]},publishDate:{gte:dayStart,lte:now}}}),
  prisma.questionOpsJob.findMany({orderBy:{createdAt:"desc"},take:12}),
  prisma.questionOpsActivity.findMany({orderBy:{createdAt:"desc"},take:10}),
 ]);
 const archivePages=Math.max(1,Math.ceil(archiveTotal/25));
 const archivePage=Math.max(1,Math.min(archivePages,Number.isFinite(page)?Math.floor(page):1));
 const archived=await prisma.question.findMany({where:archiveWhere,select:fields,take:25,skip:(archivePage-1)*25,orderBy:[{resolutionDate:"desc"},{id:"desc"}]});
 const totals=archived.length?await prisma.prediction.groupBy({by:["questionId","score"],where:{questionId:{in:archived.map(q=>q.id)},score:{not:null}},_count:{_all:true},_max:{resolvedAt:true}}):[];
 const rows:Record<OpsTab,OpsRecord[]>={draft:drafts.map(draftRecord),scheduled:[],live:[],review:[],exception:[],archive:[]};
 for(const q of pending){const r=questionRecord(q,now);rows[r.queue].push(r);}
 rows.scheduled.sort((a,b)=>a.publishDate.localeCompare(b.publishDate));
 rows.live.sort((a,b)=>Number(a.open)-Number(b.open)||a.resolutionDate.localeCompare(b.resolutionDate));
 for(const q of archived){const r=questionRecord(q,now),stats=totals.filter(t=>t.questionId===q.id);
  r.correctCalls=stats.reduce((n,t)=>n+((t.score??0)>0?t._count._all:0),0);
  r.edgeAwarded=stats.reduce((n,t)=>n+Math.max(0,t.score??0)*t._count._all,0);
  r.edgeLost=stats.reduce((n,t)=>n+Math.max(0,-(t.score??0))*t._count._all,0);
  const resolved=stats.map(t=>t._max.resolvedAt).filter((d):d is Date=>!!d).sort((a,b)=>+b-+a)[0];
  r.resolvedAt=iso(resolved??q.outcomeReview?.approvedAt);rows.archive.push(r);
 }
 const opened=pending.filter(q=>isOpen(q,now));
 const usableDrafts=drafts.filter(d=>d.closesToPredictionsAt>now&&d.publishDate<d.closesToPredictionsAt);
 const weights=durationWeights(config.durationWeights);
 const scheduled=pending.filter(q=>q.publishDate>now&&q.publishDate<closesAt(q));
 const mix=inventoryMix(opened,[...usableDrafts,...scheduled],now,config.dailyTarget,config.reserveTarget,weights);
 const exposureGroups=await prisma.questionExposure.groupBy({by:["bucket"],where:{seenAt:{gte:new Date(+now-7*86400000)}},_count:{_all:true}});
 const exposed=mix.rows.map(r=>exposureGroups.find(x=>x.bucket===r.bucket)?._count._all??0);
 // Audit complete non-overlapping ten-exposure blocks, not just global averages.
 // A shortage is visible rather than silently claiming compliance.
 const shortTarget=weights.slice(0,3).reduce((a,b)=>a+b,0)/10;
 const blockAudit=await prisma.$queryRaw<{blocks:number;balanced:number}[]>`
 WITH ordered AS (
  SELECT "userId", bucket, "seenAt", (row_number() OVER (PARTITION BY "userId" ORDER BY "seenAt","questionId")-1)/10 AS block
  FROM "QuestionExposure"
 ), completed AS (
  SELECT count(*) AS size, count(*) FILTER (WHERE bucket < 3) AS shorts, max("seenAt") AS last_seen
  FROM ordered GROUP BY "userId", block
 )
 SELECT count(*)::int AS blocks,
  count(*) FILTER (WHERE shorts BETWEEN ${Math.floor(shortTarget)} AND ${Math.ceil(shortTarget)})::int AS balanced
 FROM completed WHERE size=10 AND last_seen>=${new Date(+now-7*86400000)}
 `;
 const audit=blockAudit[0]??{blocks:0,balanced:0};
 return {now:now.toISOString(),settings:{enabled:config.enabled,autoPublish:config.autoPublish,dailyTarget:config.dailyTarget,reserveTarget:config.reserveTarget,durationWeights:weights,lastGenerationAt:iso(config.lastGenerationAt),lastResearchAt:iso(config.lastResearchAt),lastCycleAt:iso(config.lastCycleAt),workerHeartbeatAt:iso(config.workerHeartbeatAt)},
 counts:{draft:rows.draft.length,scheduled:rows.scheduled.length,live:rows.live.length,review:rows.review.length,exception:rows.exception.length,archive:archiveCount},rows,
 supply:{fresh,open:opened.length,closingSoon:opened.filter(q=>closesAt(q)<=tomorrow).length,openTomorrow:pending.filter(q=>q.publishDate<=tomorrow&&closesAt(q)>tomorrow).length,reserve:usableDrafts.length+pending.filter(q=>q.publishDate>now&&q.publishDate<closesAt(q)).length,due:pending.filter(q=>isDue(q,now)).length,expiredDrafts:drafts.length-usableDrafts.length,mix:mix.rows,beyond:mix.beyond,exposed,audit},
 rejected:rejected.map(draftRecord),archivePage,archivePages,archiveTotal,archiveSearch:qsearch,jobs:jobs.map(j=>({id:j.id,kind:j.kind,status:j.status,createdAt:j.createdAt.toISOString(),startedAt:iso(j.startedAt),finishedAt:iso(j.finishedAt),result:j.result})),activity:events.map(e=>({id:e.id,message:e.message,createdAt:e.createdAt.toISOString()})),aiConfigured:!!process.env.OPENAI_API_KEY&&process.env.QUESTION_OPS_DISABLED!=="true"};
}

function stringValue(v:unknown,max:number,required=true) {
 const s=typeof v==="string"?v.trim():"";
 if((required&&!s)||s.length>max)throw new OpsError(required?"Check all required fields and field lengths.":"Field is too long.");
 return s;
}
function urlValue(v:unknown){const s=stringValue(v,2000,false);if(!s)return null;try{const u=new URL(s);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)throw Error();return u.href;}catch{throw new OpsError("Use a valid http(s) source URL.");}}
function dateValue(v:unknown){if(typeof v!=="string"||!v||!/(Z|[+-]\d\d:\d\d)$/.test(v))throw new OpsError("Choose a date and time.");const d=new Date(v);if(!Number.isFinite(+d))throw new OpsError("Invalid date.");return d;}
export function draftFields(body:Record<string,unknown>) {
 const text=stringValue(body.text,600),category=stringValue(body.category,50);
 if(!CATEGORIES.includes(category as typeof CATEGORIES[number]))throw new OpsError("Choose a valid category.");
 const resolutionCriteria=stringValue(body.resolutionCriteria,5000),sourceUrl=urlValue(body.sourceUrl);
 const publishDate=dateValue(body.publishDate),closesToPredictionsAt=dateValue(body.closesToPredictionsAt),resolutionDate=dateValue(body.resolutionDate);
 if(!validWindow(publishDate,closesToPredictionsAt,resolutionDate)||closesToPredictionsAt<=new Date())throw new OpsError("Release must precede a future closing time; resolution must be at or after closing.");
 return {text,category,resolutionCriteria,sourceUrl,publishDate,closesToPredictionsAt,resolutionDate,fingerprint:fingerprint(text)};
}
function expected(d:{updatedAt:Date},version:unknown) {
 if(typeof version!=="string"||d.updatedAt.toISOString()!==version)throw new OpsError("This record changed. Refresh before reviewing again.",409);
}
async function duplicate(tx:Prisma.TransactionClient,text:string,except?:string|null){
 if(await tx.question.findFirst({where:{status:{not:"DRAFT"},text:{equals:text,mode:"insensitive"},...(except?{id:{not:except}}:{})},select:{id:true}}))throw new OpsError("A question with this wording already exists.",409);
}
export async function createDraft(body:Record<string,unknown>){
 const data=draftFields(body);
 return prisma.$transaction(async tx=>{
  await duplicate(tx,data.text);
  const draft=await tx.editorialQuestionDraft.create({data});
  await tx.questionOpsActivity.create({data:{message:"Manual question draft saved."}});return draft;
 });
}
export async function editDraft(id:string, version:unknown,body:Record<string,unknown>){
 const data=draftFields(body);
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "EditorialQuestionDraft" WHERE id = ${id} FOR UPDATE`;
  const d=await tx.editorialQuestionDraft.findUnique({where:{id}});
  if(!d||d.status!=="DRAFT")throw new OpsError("Draft is no longer available.",409);
  expected(d,version);await duplicate(tx,data.text,d.questionId);
  return tx.editorialQuestionDraft.update({where:{id},data});
 });
}
export async function setDraftStatus(id:string,version:unknown,actor:string,status:"REJECTED"|"DRAFT"){
 const prior=status==="REJECTED"?"DRAFT":"REJECTED";
 const d=await prisma.editorialQuestionDraft.findUnique({where:{id}});
 if(!d||d.status!==prior)throw new OpsError("Draft has already changed.",409);
 expected(d,version);
 const changed=await prisma.editorialQuestionDraft.updateMany({where:{id,status:prior,updatedAt:d.updatedAt},data:{status,reviewedAt:new Date(),reviewedBy:actor}});
 if(!changed.count)throw new OpsError("Draft has already changed.",409);
}
export async function approveDraft(id:string,version:unknown,actor:string,automatic=false) {
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "EditorialQuestionDraft" WHERE id = ${id} FOR UPDATE`;
  const draft=await tx.editorialQuestionDraft.findUnique({where:{id}});
  if(!draft||draft.status!=="DRAFT")throw new OpsError("Draft was already reviewed.",409);
  expected(draft,version);
  const now=new Date(),publishDate=draft.publishDate>now?draft.publishDate:now;
  if(automatic){
   // A pause takes effect even during an in-flight generation request.
   const cfg=await tx.questionOpsSettings.findUnique({where:{id:"default"}});
   if(!cfg?.enabled||!cfg.autoPublish)throw new OpsError("Automatic publishing paused.",409);
   if(!draft.contextSourceResearched||!draft.contextSourceUrl||!draft.sourceUrl||!draft.context||!draft.subjectKey||!draft.storyKey||!draft.researchSlot||now.getTime()-draft.createdAt.getTime()>3600000||draft.closesToPredictionsAt.getTime()-publishDate.getTime()<2*3600000||durationBucket(draft.resolutionDate,publishDate)===null)throw new OpsError("Draft requires editorial review.",409);
  }
  if(!validWindow(publishDate,draft.closesToPredictionsAt,draft.resolutionDate))throw new OpsError("The answer window expired. Edit or reject this draft.",409);
  await duplicate(tx,draft.text,draft.questionId);
  const data={text:draft.text,category:draft.category,resolutionCriteria:draft.resolutionCriteria,sourceUrl:draft.sourceUrl,publishDate,closesToPredictionsAt:draft.closesToPredictionsAt,resolutionDate:draft.resolutionDate,status:"PENDING",correctAnswer:null};
  let questionId:string;
  if(draft.questionId){
   const changed=await tx.question.updateMany({where:{id:draft.questionId,status:"DRAFT",predictions:{none:{}}},data});
   if(!changed.count)throw new OpsError("Linked question is no longer an unpublished draft.",409);
   questionId=draft.questionId;
  }else questionId=(await tx.question.create({data})).id;
  await tx.editorialQuestionDraft.update({where:{id},data:{status:"APPROVED",questionId,reviewedAt:now,reviewedBy:actor,publishDate}});
  await tx.questionOpsActivity.create({data:{message:automatic?(publishDate<=now?"Validated question automatically released.":"Validated question automatically scheduled."):(publishDate<=now?"Question approved and released.":"Question approved and scheduled.")}});
  return {questionId,published:publishDate<=now};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
}
export async function scheduledAction(id:string,version:unknown,actor:string,action:"publish"|"return"|"edit",body:Record<string,unknown>={}){
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "Question" WHERE id = ${id} FOR UPDATE`;
  const q=await tx.question.findUnique({where:{id},include:{editorialDraft:true,_count:{select:{predictions:true}}}});
  const now=new Date();
  if(!q||q.status!=="PENDING"||q.publishDate<=now||q._count.predictions>0)throw new OpsError("This question is no longer scheduled or already has player calls.",409);
  expected(q,version);
  if(action==="return"){
   const data={text:q.text,category:q.category,resolutionCriteria:q.resolutionCriteria,sourceUrl:q.sourceUrl,publishDate:q.publishDate,closesToPredictionsAt:closesAt(q),resolutionDate:q.resolutionDate,fingerprint:fingerprint(q.text),status:"DRAFT",reviewedAt:now,reviewedBy:actor};
   if(q.editorialDraft)await tx.editorialQuestionDraft.update({where:{id:q.editorialDraft.id},data});
   else await tx.editorialQuestionDraft.create({data:{...data,questionId:id}});
   await tx.question.update({where:{id},data:{status:"DRAFT"}});
  }else if(action==="publish"){
   if(closesAt(q)<=now)throw new OpsError("Question has closed.",409);
   await tx.question.update({where:{id},data:{publishDate:now}});
   if(q.editorialDraft)await tx.editorialQuestionDraft.update({where:{id:q.editorialDraft.id},data:{publishDate:now}});
  }else{
   const {fingerprint:hash,...data}=draftFields(body);
   if(data.publishDate<=now)throw new OpsError("Choose a future release or use Publish now.");
   await duplicate(tx,data.text,id);
   await tx.question.update({where:{id},data});
   if(q.editorialDraft)await tx.editorialQuestionDraft.update({where:{id:q.editorialDraft.id},data:{...data,fingerprint:hash}});
  }
  await tx.questionOpsActivity.create({data:{message:action==="return"?"Approved question returned to drafts.":action==="publish"?"Approved question released now.":"Scheduled question updated."}});
 });
}
export async function enqueueJob(kind:"GENERATE"|"CHECK"|"CYCLE",payload:Prisma.InputJsonValue,actor:string|null){
 if(!process.env.OPENAI_API_KEY)throw new OpsError("The question research API is not configured.",503);
 await settings();
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM "QuestionOpsSettings" WHERE id = 'default' FOR UPDATE`;
  const active=await tx.questionOpsJob.findMany({where:{status:{in:["QUEUED","RUNNING"]}},select:{id:true,kind:true,payload:true}});
  if(active.length>=12)throw new OpsError("The research queue is full. Wait for the current jobs.",429);
  if(kind==="GENERATE"&&active.some(j=>j.kind==="GENERATE"||j.kind==="CYCLE"))throw new OpsError("A generation or cycle is already queued or running.",409);
  if(kind==="CYCLE"&&active.some(j=>j.kind==="CYCLE"))throw new OpsError("A cycle is already queued or running.",409);
  if(kind==="CHECK"){
   const request=payload as {ids?:string[];versions?:Record<string,string>};
   const ids=[...new Set(request.ids??[])].sort();
   if(!ids.length||ids.length>10)throw new OpsError("Research 1–10 due questions.");
   if(active.some(j=>j.kind==="CHECK"&&ids.some(id=>((j.payload as {ids?:string[]})?.ids??[]).includes(id))))throw new OpsError("One of these checks is already queued or running.",409);
   for(const id of ids){
    await tx.$queryRaw`SELECT id FROM "Question" WHERE id = ${id} FOR UPDATE`;
    const q=await tx.question.findUnique({where:{id}});
    if(!q||!isDue(q,new Date())||q.updatedAt.toISOString()!==request.versions?.[id])throw new OpsError("A question changed or its outcome is not due.",409);
   }
   await tx.questionOutcomeReview.updateMany({where:{questionId:{in:ids},state:{in:["READY","EXCEPTION"]}},data:{state:"EXCEPTION",answer:null,nextCheckAt:new Date(),reason:"A fresh evidence check is queued. Previous recommendations cannot be approved."}});
  }
  return tx.questionOpsJob.create({data:{kind,payload,requestedBy:actor}});
 });
}
export async function deferReview(id:string,version:unknown){
 await prisma.$transaction(async tx=>{
 await tx.$queryRaw`SELECT id FROM "Question" WHERE id = ${id} FOR UPDATE`;
 const q=await tx.question.findUnique({where:{id},include:{outcomeReview:true}});
 if(!q||!isDue(q,new Date())||!q.outcomeReview)throw new OpsError("No due outcome to defer.",409);
 expected(q,version);
 const nextCheckAt=new Date(Date.now()+24*3600000);
 const r=await tx.questionOutcomeReview.updateMany({where:{questionId:id,questionVersion:q.outcomeReview.questionVersion,updatedAt:q.outcomeReview.updatedAt,state:{not:"APPROVED"}},data:{state:"EXCEPTION",answer:null,nextCheckAt}});
 if(!r.count)throw new OpsError("Outcome changed; refresh.",409);
 await tx.questionOpsActivity.create({data:{message:"Outcome recheck deferred by 24 hours."}});
 });
}


