import { dayKeyInTz } from "./timezone";
export const OPS_ZONE = "America/New_York";
export const GENERATION_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const RESEARCH_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const AUTO_GENERATION_BATCH = 5;
export const AUTO_RESEARCH_BATCH = 4;
export const RETRY_INTERVAL_MS = 24 * 60 * 60 * 1000;

type TimedQuestion = { status:string; publishDate:Date; closesToPredictionsAt:Date|null; resolutionDate:Date };
export const closesAt = (q:TimedQuestion) => q.closesToPredictionsAt ?? q.resolutionDate;
export const isOpen = (q:TimedQuestion, now:Date) => q.status==="PENDING" && q.publishDate<=now && closesAt(q)>now;
export const isDue = (q:TimedQuestion, now:Date) => q.status==="PENDING" && q.publishDate<=now && q.resolutionDate<=now && closesAt(q)<=now;
export function validWindow(publish:Date, close:Date, resolve:Date) {
  return [publish,close,resolve].every(d=>Number.isFinite(+d)) && publish<close && close<=resolve;
}
export function normalizedQuestion(text:string) { return text.normalize("NFKC").trim().toLocaleLowerCase("en-US").replace(/\s+/g," ").replace(/[?!.]+$/,""); }
export function recommendationCurrent(q:{updatedAt:Date;status:string}, review:{questionVersion:Date;state:string;answer:string|null;sourceUrl:string|null}|null) {
 return !!review && q.status==="PENDING" && +q.updatedAt===+review.questionVersion && review.state==="READY" && (review.answer==="YES"||review.answer==="NO") && !!review.sourceUrl;
}
export function automaticDraftCount(reserve:number,target:number) { return Math.max(0, Math.min(AUTO_GENERATION_BATCH,target-reserve)); }
export function intervalElapsed(last:Date|null, now:Date, interval:number) {return !last || +now-+last>=interval;}
export function releaseDay(date:Date) {return dayKeyInTz(date, OPS_ZONE);}
// 09:00 Eastern on the given calendar day, accounting for DST.
export function morningSlot(key:string) {
 const naive=new Date(key+"T09:00:00Z");
 const asEastern=new Intl.DateTimeFormat("en-CA",{timeZone:OPS_ZONE,hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"}).formatToParts(naive);
 const parts=Object.fromEntries(asEastern.filter(p=>p.type!=="literal").map(p=>[p.type,Number(p.value)]));
 const local=Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute,parts.second);
 return new Date(+naive+(+naive-local));
}
export function suggestedRelease(now:Date, earliest:Date, close:Date, occupancy:Map<string,number>, target:number) {
 const first=new Date(Math.max(+earliest,+now+5*60000));
 // Fill today's remaining supply first; later drafts occupy tomorrow/next days.
 for(let i=0;i<7;i++){
   const dateKey=new Date(releaseDay(now)+"T12:00:00Z");dateKey.setUTCDate(dateKey.getUTCDate()+i);
   const key=dateKey.toISOString().slice(0,10);
   const candidate=i===0?new Date(Math.max(+first,+morningSlot(key))):new Date(Math.max(+earliest,+morningSlot(key)));
   if(releaseDay(candidate)!==key || +candidate>=+close-2*3600000)continue;
   if((occupancy.get(key)??0)<target){occupancy.set(key,(occupancy.get(key)??0)+1);return candidate;}
 }
 // Short-window calls are never silently pushed beyond their usable window.
 const key=releaseDay(first);occupancy.set(key,(occupancy.get(key)??0)+1);return first;
}
