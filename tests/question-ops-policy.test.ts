import {test} from "node:test";
import assert from "node:assert/strict";
import {isOpen,isDue,recommendationCurrent,validWindow,automaticDraftCount,morningSlot,suggestedRelease,releaseDay,intervalElapsed,GENERATION_INTERVAL_MS,normalizedQuestion} from "../src/lib/questionOpsPolicy";
const now=new Date("2026-12-27T14:00:00Z");
const q={status:"PENDING",publishDate:new Date("2026-12-26T14:00:00Z"),closesToPredictionsAt:new Date("2026-12-27T13:00:00Z"),resolutionDate:new Date("2026-12-27T13:30:00Z"),updatedAt:new Date("2026-12-26T14:00:00Z")};
test("scheduled/closed/private questions cannot be played and checks only start once due",()=>{
 assert.equal(isOpen(q,now),false);assert.equal(isDue(q,now),true);
 assert.equal(isDue({...q,resolutionDate:new Date(+now+1)},now),false);
 assert.equal(isOpen({...q,closesToPredictionsAt:new Date(+now+1)},now),true);
 assert.equal(isOpen({...q,status:"DRAFT",closesToPredictionsAt:new Date(+now+1)},now),false);
 assert.equal(isDue({...q,publishDate:new Date(+now+1)},now),false);
});
test("source-backed recommendation must match exact pending question version",()=>{
 const r={questionVersion:q.updatedAt,state:"READY",answer:"YES",sourceUrl:"https://example.com/source"};
 assert.equal(recommendationCurrent(q,r),true);
 assert.equal(recommendationCurrent({...q,updatedAt:new Date(+q.updatedAt+1)},r),false);
 assert.equal(recommendationCurrent(q,{...r,sourceUrl:null}),false);
 assert.equal(recommendationCurrent(q,{...r,state:"EXCEPTION"}),false);
 assert.equal(recommendationCurrent({...q,status:"RESOLVED"},r),false);
});
test("generation is bounded, respects reserve and cadence",()=>{
 assert.equal(automaticDraftCount(4,20),5);assert.equal(automaticDraftCount(18,20),2);assert.equal(automaticDraftCount(20,20),0);
 assert.equal(intervalElapsed(new Date(+now-1),now,GENERATION_INTERVAL_MS),false);
 assert.equal(intervalElapsed(new Date(+now-GENERATION_INTERVAL_MS),now,GENERATION_INTERVAL_MS),true);
});
test("release slots use real Eastern daytime and never cross near deadlines",()=>{
 assert.equal(morningSlot("2027-01-06").toISOString(),"2027-01-06T14:00:00.000Z");
 assert.equal(morningSlot("2027-07-06").toISOString(),"2027-07-06T13:00:00.000Z");
 const occupied=new Map([["2026-12-27",10]]);
 const close=new Date("2026-12-30T20:00:00Z");
 const p=suggestedRelease(now,now,close,occupied,10);
 assert.equal(releaseDay(p),"2026-12-28");assert.equal(occupied.get("2026-12-28"),1);assert(validWindow(p,close,new Date(+close+1000)));
 const short=new Date(+now+3600000);assert(suggestedRelease(now,now,short,occupied,10)<short);
 assert.equal(validWindow(close,p,close),false);
 assert.equal(normalizedQuestion("  WILL   It happen?  "),"will it happen");
});
