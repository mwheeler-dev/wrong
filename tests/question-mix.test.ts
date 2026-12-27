import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_DURATION_WEIGHTS, durationBucket, durationWeights, generationBuckets,
  inventoryMix, nearDuplicate, predictionShape, quotaCounts, replenishmentBuckets,
  selectMixed, usableBucket, validDurationWeights, type Exposure
} from "../src/lib/questionMix";
const now=new Date("2026-12-27T12:00:00Z"), day=86400000;
const categories=["Sports","Politics","Science","Culture","Business","Tech","World","Entertainment"];
function fixtures(){
 return [.5,2,5,10,20].flatMap((d,b)=>Array.from({length:14},(_,i)=>({
  id:b+"-"+i,text:["Will the team beat its rival?","Will the new album debut?","Will the candidate win?","Will the record fall?","Will rainfall exceed two inches?","Will the policy change?","Will the device launch?","Will the film remain number one?"][i%8],
  category:categories[i%8],resolutionDate:new Date(+now+d*day),closesToPredictionsAt:new Date(+now+d*day-7200000),publishDate:now
 })));
}
test("duration is remaining time to expected result; closing lead and legacy long calls are separate",()=>{
 assert.equal(durationBucket(new Date(+now+day),now),0);
 assert.equal(durationBucket(new Date(+now+day+1),now),1);
 assert.equal(durationBucket(new Date(+now+3*day),now),1);
 assert.equal(durationBucket(new Date(+now+7*day),now),2);
 assert.equal(durationBucket(new Date(+now+14*day),now),3);
 assert.equal(durationBucket(new Date(+now+35*day),now),4);
 assert.equal(durationBucket(new Date(+now+36*day),now),null);
 assert.equal(durationBucket(new Date(+now+10*day),new Date(+now+5*day)),2);
 assert.equal(usableBucket({resolutionDate:new Date(+now+day),closesToPredictionsAt:new Date(+now+60_000)},now),null);
});
test("approved weights produce the exact 20-question quota and validated admin settings",()=>{
 assert.deepEqual(quotaCounts(20,DEFAULT_DURATION_WEIGHTS),[2,7,3,5,3]);
 assert.equal(quotaCounts(13,DEFAULT_DURATION_WEIGHTS).reduce((a,b)=>a+b,0),13);
 assert.ok(validDurationWeights([...DEFAULT_DURATION_WEIGHTS]));
 assert.equal(validDurationWeights([10,20,10,30,30]),false);
 assert.deepEqual(durationWeights([1,2]),[...DEFAULT_DURATION_WEIGHTS]);
 const b=generationBuckets(20,DEFAULT_DURATION_WEIGHTS,"fixture");
 assert.deepEqual([0,1,2,3,4].map(x=>b.filter(y=>x===y).length),[2,7,3,5,3]);
});
test("20 independent player histories get six short calls per ten, same-day onboarding, zero three-long runs",()=>{
 for(let u=0;u<20;u++){
  const cards=fixtures(),batch=selectMixed(cards,[],0,20,now,DEFAULT_DURATION_WEIGHTS,"user-"+u);
  const b=batch.map(q=>durationBucket(q.resolutionDate,now)!);
  assert.equal(new Set(batch.map(q=>q.id)).size,20);
  assert.ok(b.slice(0,3).includes(0));
  assert.equal(b.slice(0,10).filter(x=>x<3).length,6);
  assert.equal(b.slice(10).filter(x=>x<3).length,6);
  assert.equal(b.map(x=>x<3?"S":"L").join("").includes("LLL"),false);
  assert.deepEqual([0,1,2,3,4].map(x=>b.filter(y=>x===y).length),[2,7,3,5,3]);
 }
});
test("partial rounds and skipped exposed cards do not reset quotas",()=>{
 let pool=fixtures(),history:Exposure[]=[];
 for(let i=0;i<20;i++){
  const q=selectMixed(pool,history,i,3,now,DEFAULT_DURATION_WEIGHTS,"returning-user")[0];
  history.push({...q,bucket:durationBucket(q.resolutionDate,now)!});
  pool=pool.filter(c=>c.id!==q.id);
 }
 const b=history.map(x=>x.bucket);
 assert.equal(b.slice(0,10).filter(x=>x<3).length,6);
 assert.equal(b.slice(10).filter(x=>x<3).length,6);
 assert.equal(b.map(x=>x<3?"S":"L").join("").includes("LLL"),false);
 assert.deepEqual([0,1,2,3,4].map(x=>b.filter(y=>x===y).length),[2,7,3,5,3]);
});
test("shortage keeps usable questions available, and directs replenishment toward absent windows",()=>{
 const long=fixtures().filter(c=>durationBucket(c.resolutionDate,now)===4);
 assert.equal(selectMixed(long,[],0,10,now,DEFAULT_DURATION_WEIGHTS,"shortage").length,10);
 const mix=inventoryMix(long,long,now,10,20,DEFAULT_DURATION_WEIGHTS);
 const refill=replenishmentBuckets(mix,5);
 assert.equal(refill.length,5);
 assert.ok(refill.every(b=>b!==4));assert.ok(refill.includes(1));
 assert.equal(mix.rows[4].gap,0);
 const delayed={...long[0],publishDate:new Date(+now+15*day)};
 assert.equal(inventoryMix([], [delayed],now,10,20,DEFAULT_DURATION_WEIGHTS).rows[2].reserve,1);
});
test("structural and semantic backstops catch repeated templates and date rewrites",()=>{
 assert.ok(nearDuplicate("Will Liverpool beat Manchester United by 2 goals this Sunday?","Will Liverpool beat Manchester United by 3 goals next Monday?"));
 assert.equal(nearDuplicate("Will Liverpool beat Manchester United?","Will TikTok launch a new feature?"),false);
 assert.equal(predictionShape("Will Serrano break the knockout record?"),"record");
 assert.equal(predictionShape("Will a Christmas song still be number one?"),"change");
});
