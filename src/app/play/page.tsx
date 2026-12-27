import {getCurrentUser,getUserTimezone} from '@/lib/session';
import { cookies } from 'next/headers';
import { PRACTICE_COOKIE } from '@/lib/intro-preference';
import {prisma} from '@/lib/prisma';
import {computeStreak} from '@/lib/streaks';
import {PlayEntrance} from '@/components/PlayEntrance';
export const dynamic='force-dynamic';
export default async function PlayIntroPage({searchParams}:{searchParams:{question?:string}}){
 const user=await getCurrentUser();
 const [calls,available]=user?await Promise.all([prisma.prediction.findMany({where:{userId:user.id},select:{createdAt:true}}),prisma.question.count({where:{status:'PENDING',publishDate:{lte:new Date()},predictions:{none:{userId:user.id}},OR:[{closesToPredictionsAt:{gt:new Date()}},{closesToPredictionsAt:null,resolutionDate:{gt:new Date()}}]}})]):[[],0];
 const stats=computeStreak(calls.map(p=>p.createdAt),user?getUserTimezone(user):'America/New_York');
 return <PlayEntrance signedIn={!!user} practiceCompleted={cookies().get(PRACTICE_COOKIE)?.value === '1'} returning={!!user&&(!!user.playIntroStartedAt||calls.length>0)} count={stats.todayCount} streak={stats.streak} available={Math.min(10-stats.todayCount,available)} question={searchParams.question}/>;
}
