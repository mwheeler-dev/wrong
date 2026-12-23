/** Isolated review fixtures only. Never run against production or an arbitrary database. */
import {PrismaClient} from '@prisma/client';
import {hash} from 'bcryptjs';
import {scoreFor,type Answer,type Confidence} from '../src/lib/scoring';
const url=new URL(process.env.DATABASE_URL??'postgresql://invalid/invalid');
if(process.env.WRONG_PREVIEW!=='true'||url.pathname!=='/wrong_preview_wg09_11')throw Error('Refusing fixture initialization outside the isolated WG09–11 preview database.');
const db=new PrismaClient();
async function main(){
 const passwordHash=await hash('WrongPreview-09-11!',12);
 const users=await Promise.all(['player','gutcheck','oracle'].map((name,i)=>db.user.upsert({where:{email:`${name}@preview.invalid`},update:{},create:{username:`preview_${name}`,name:'Isolated QA fixture',email:`${name}@preview.invalid`,passwordHash,timezone:'America/New_York',playIntroStartedAt:new Date(Date.now()-86400000)}})));
 const now=new Date(),yesterday=new Date(+now-86400000);yesterday.setUTCHours(16,0,0,0);
 for(let i=0;i<10;i++){
  const id=`wg09-preview-resolved-${i}`;
  const question=await db.question.upsert({where:{id},update:{},create:{id,text:`QA fixture ${i+1}: did the scheduled event happen?`,category:['Science','Sports','Entertainment','Culture'][i%4],resolutionCriteria:'Isolated synthetic QA outcome. Not a live prediction.',publishDate:new Date(+yesterday-86400000),closesToPredictionsAt:new Date(+yesterday-3600000),resolutionDate:yesterday,status:'RESOLVED',correctAnswer:'YES'}});
  for(let n=0;n<users.length;n++){
   const answer:Answer=i<(n===0?7:n===1?6:4)?'YES':'NO',confidence:Confidence=n===0?80:n===1?70:90;
   await db.prediction.upsert({where:{userId_questionId:{userId:users[n].id,questionId:question.id}},update:{},create:{userId:users[n].id,questionId:question.id,answer,confidence,score:scoreFor(answer,'YES',confidence),createdAt:new Date(+yesterday-7200000),resolvedAt:yesterday}});
  }
 }
 const a=users[0].id,b=users[1].id,[left,right]=[a,b].sort();
 await db.friendship.upsert({where:{a_b:{a:left,b:right}},update:{},create:{a:left,b:right,status:'ACCEPTED',requestedBy:a}});
 const examples=['Will the next preview event start on time?','Will the test launch complete this week?','Will the home team win its next test match?','Will the next test update arrive tomorrow?','Will the simulated chart leader change this week?','Will the test livestream run longer than an hour?','Will the preview poll receive ten calls today?','Will the next fixture event end in a draw?','Will the next test release include a new level?','Will the sample team score in the first half?','Will the preview weather simulation show rain?','Will the next test event finish before midnight?'];
 for(let i=0;i<examples.length;i++){
  const q=await db.question.upsert({where:{id:`wg09-preview-live-${i}`},update:{},create:{id:`wg09-preview-live-${i}`,text:examples[i],category:['Science','Sports','Entertainment','Culture'][i%4],resolutionCriteria:'Isolated preview fixture only. No production outcome will be asserted.',publishDate:new Date(+now-60000),closesToPredictionsAt:new Date(+now+7*86400000),resolutionDate:new Date(+now+8*86400000)}});
  if(i>=2) await db.prediction.upsert({where:{userId_questionId:{userId:b,questionId:q.id}},update:{},create:{userId:b,questionId:q.id,answer:i%2?'YES':'NO',confidence:70}});
 }
 const evidence=await db.user.upsert({where:{email:'evidence@preview.invalid'},update:{},create:{username:'preview_evidence',name:'Isolated QA evidence',email:'evidence@preview.invalid',passwordHash,timezone:'America/New_York',playIntroStartedAt:now}});
 const monday=new Date(now);monday.setUTCHours(0,0,0,0);monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));const settled=new Date(+monday-3*86400000);
 for(const [confidence,n,correct] of [[60,15,8],[70,12,8],[80,11,7]])for(let i=0;i<n;i++){const id=`wg12-evidence-${confidence}-${i}`;await db.question.upsert({where:{id},update:{},create:{id,text:`QA evidence: scheduled test event ${confidence}-${i}`,category:'Sports',resolutionCriteria:'Synthetic QA evidence only. Never a production outcome.',publishDate:new Date(+settled-86400000),resolutionDate:settled,status:'RESOLVED',correctAnswer:i<correct?'YES':'NO'}});await db.prediction.upsert({where:{userId_questionId:{userId:evidence.id,questionId:id}},update:{},create:{userId:evidence.id,questionId:id,answer:'YES',confidence,score:scoreFor('YES',i<correct?'YES':'NO',confidence as Confidence),createdAt:new Date(+settled-3600000),resolvedAt:settled,reflection:{create:{reasoning:['intuition']}}}});}
 const team=await db.team.upsert({where:{id:'wg12-preview-squad'},update:{},create:{id:'wg12-preview-squad',name:'QA Squad',emblem:'shield',size:3,ownerId:a,createdAt:new Date(+yesterday-86400000)}});
 for(const u of users)await db.teamMember.upsert({where:{teamId_userId_season:{teamId:team.id,userId:u.id,season:now.toISOString().slice(0,7)}},update:{},create:{teamId:team.id,userId:u.id,season:now.toISOString().slice(0,7),division:'SQUAD',joinedAt:new Date(+yesterday-86400000)}});
 console.log('Isolated WG12–14 preview fixtures ready. No production data used.');
}
main().finally(()=>db.$disconnect());
