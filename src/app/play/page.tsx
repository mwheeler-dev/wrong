import {getCurrentUser,getUserTimezone} from '@/lib/session';
import { cookies } from 'next/headers';
import { PRACTICE_COOKIE } from '@/lib/intro-preference';
import {prisma} from '@/lib/prisma';
import {computeStreak} from '@/lib/streaks';
import {readDailyProgress} from '@/lib/daily';
import {PlayEntrance} from '@/components/PlayEntrance';
export const dynamic='force-dynamic';
export default async function PlayIntroPage({searchParams}:{searchParams:{question?:string}}){
 const user=await getCurrentUser();
 const now=new Date(), zone=user?getUserTimezone(user):'America/New_York';
 const [calls,progress]=user?await Promise.all([prisma.prediction.findMany({where:{userId:user.id},select:{createdAt:true}}),readDailyProgress(user.id,zone,now)]):[[],null] as const;
 const stats=computeStreak(calls.map(p=>p.createdAt),zone,now,progress?.credits,progress?.target);
 return <PlayEntrance signedIn={!!user} practiceCompleted={cookies().get(PRACTICE_COOKIE)?.value === '1'} returning={!!user&&(!!user.playIntroStartedAt||calls.length>0)} count={stats.todayCount} streak={stats.streak} available={progress?.available??0} target={progress?.target??0} secured={progress?.secured??false} question={searchParams.question}/>;
}
