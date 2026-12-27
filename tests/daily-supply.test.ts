import {test} from "node:test";
import assert from "node:assert/strict";
import {dailyProgress} from "../src/lib/daily-progress";
import {computeStreak,participationHistory} from "../src/lib/streaks";
const now=new Date("2026-12-27T17:00:00Z"),tz="America/New_York";
const calls=(day:number,n:number)=>Array.from({length:n},()=>new Date(`2026-12-${day}T16:00:00Z`));
test("live target stays within cap and shortage completes available calls",()=>{
 assert.deepEqual(dailyProgress(6,0),{count:6,available:0,target:6,complete:true,paused:false});
 assert.equal(dailyProgress(6,20).target,10);
 assert.equal(dailyProgress(6,2).available,2);
 assert.equal(dailyProgress(0,0).paused,true);
 assert.equal(dailyProgress(10,100).complete,true);
});
test("observed shortage counts; zero-call pause preserves but does not inflate streak",()=>{
 const ats=[...calls(24,10),...calls(26,6),...calls(27,3)];
 const credits=[{dayKey:"2026-12-25",count:0},{dayKey:"2026-12-26",count:6},{dayKey:"2026-12-27",count:3}];
 const stats=computeStreak(ats,tz,now,credits,8);
 assert.equal(stats.streak,3);assert.equal(stats.todayComplete,true);assert.equal(stats.todayTarget,8);
 assert.equal(participationHistory(ats,tz,now,credits).best,3);
 assert.equal(computeStreak(calls(27,6),tz,now).todayComplete,false);
});
test("a zero-call shortage never earns a streak day",()=>{
 const stats=computeStreak(calls(26,10),tz,now,[{dayKey:"2026-12-27",count:0}],0);
 assert.equal(stats.streak,1);assert.equal(stats.todayProtected,true);assert.equal(stats.todayComplete,false);
});
