import { hasStartedPlayToday } from "@/lib/play-intro";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getUserTimezone } from "@/lib/session";
import { PlayClient } from "@/components/PlayClient";
import { PlayEmptyState } from "@/components/PlayEmptyState";
import {
  DAILY_CAP,
  readDailyProgress,
  eligibleQuestionWhere,
  nextMidnight,
} from "@/lib/daily";
import { durationBucket, durationWeights, MIN_PLAY_LEAD_MS, selectMixed, type Exposure } from "@/lib/questionMix";
import { computeStreak } from "@/lib/streaks";
import {
  closesLabel,
  effectiveClosesAt,
  outcomeLabel,
} from "@/lib/timing";

export const dynamic = "force-dynamic";

export default async function PlayPage({searchParams}: {searchParams:{question?:string}}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const userId = user.id;
  const timeZone = getUserTimezone(user);
  if (!hasStartedPlayToday(user.playIntroStartedAt, timeZone)) redirect("/play");

  const now = new Date();
  const tomorrowMidnight = nextMidnight(timeZone, now);

  // SOLE source of truth for the daily cap.
  const [progress, predictionCreatedAts] = await Promise.all([
    readDailyProgress(userId, timeZone, now),
    prisma.prediction.findMany({
      where: { userId },
      select: { createdAt: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const todayCount = progress.count;
  // Streak is computed for COPY ONLY. It is never used to gate play.
  const streak = computeStreak(
    predictionCreatedAts.map((p) => p.createdAt),
    timeZone,
    now, progress.credits, progress.target,
  );

  const remainingToday = Math.max(0, DAILY_CAP - todayCount);

  // CAP-REACHED — driven solely by `todayCount >= DAILY_CAP`. No streak
  // status, no client cache, no done-screen state participates in this check.
  if (remainingToday === 0) {
    return (
      <PlayEmptyState
        variant="cap-reached"
        todayCount={todayCount}
        streak={streak.streak}
        streakState={streak.state}
        nextMidnightIso={tomorrowMidnight.toISOString()}
      />
    );
  }

  // ELIGIBILITY — strict server-side filter.
  //   status   = PENDING
  //   publish  <= now
  //   close    > now  (with legacy fallback to resolutionDate when null)
  //   user has not already predicted this question (by question id)
  //
  // CRITICAL: "already predicted" is keyed strictly on Question.id via the
  // relation filter below — never on text, category, or any copied field.
  // That's what makes Duplicate Card work: a duplicate gets a fresh id,
  // so even a user who answered the source row sees the duplicate here.
  //
  // Use explicit AND + equals:null inside the OR so the clause is robust
  // against Prisma shorthand differences. Same SQL, fewer footguns.
  // The server constructs a curated batch from actual visible-card history,
  // not from predictions (skips count too). Refreshes do not reroll a visible
  // question while its original timer is still running.
  const [eligible, exposureRows, totalSeen, config] = await Promise.all([
    prisma.question.findMany({
      where: eligibleQuestionWhere(userId, now),
      orderBy: [{publishDate:"desc"},{id:"asc"}],
      select: {id:true,text:true,category:true,resolutionDate:true,closesToPredictionsAt:true,sourceUrl:true,
        editorialDraft:{select:{subjectKey:true,storyKey:true}}},
    }),
    prisma.questionExposure.findMany({where:{userId},orderBy:[{seenAt:"desc"},{questionId:"desc"}],take:40,
      include:{question:{select:{text:true,category:true,editorialDraft:{select:{subjectKey:true,storyKey:true}}}}}}),
    prisma.questionExposure.count({where:{userId}}),
    prisma.questionOpsSettings.findUnique({where:{id:"default"},select:{durationWeights:true}}),
  ]);
  const history:Exposure[]=exposureRows.slice().reverse().map(x=>({id:x.questionId,bucket:x.bucket,
    text:x.question.text,category:x.question.category,...x.question.editorialDraft}));
  const seenIds=new Set(exposureRows.map(x=>x.questionId));
  // The complete exposed-ID set prevents repeats even after a long absence.
  // Fetch only IDs intersecting this player's currently eligible inventory.
  const olderSeen=eligible.length?await prisma.questionExposure.findMany({
    where:{userId,questionId:{in:eligible.map(q=>q.id)}},select:{questionId:true}}):[];
  olderSeen.forEach(x=>seenIds.add(x.questionId));
  const cards=eligible.map(q=>({...q,...q.editorialDraft}));
  const usable=cards.filter(q=>+effectiveClosesAt(q)-+now>=MIN_PLAY_LEAD_MS);
  const active=exposureRows[0]&&+now-+exposureRows[0].seenAt<=35_000
    ? usable.find(q=>q.id===exposureRows[0].questionId):undefined;
  const pinned=usable.find(q=>q.id===searchParams.question)??active;
  const batch= pinned?[pinned]:[];
  const pinnedNew=!!pinned&&!seenIds.has(pinned.id);
  const virtualHistory=pinnedNew&&pinned?[...history,{...pinned,bucket:durationBucket(pinned.resolutionDate,now)??4}]:history;
  const candidates=usable.filter(q=>!seenIds.has(q.id)&&q.id!==pinned?.id);
  batch.push(...selectMixed(candidates,virtualHistory,totalSeen+Number(pinnedNew),remainingToday-batch.length,now,durationWeights(config?.durationWeights),userId));
  // Keep legacy long-window and previously exposed, unanswered cards playable
  // when inventory is thin; never change daily cap/score or delete predictions.
  const chosenIds=new Set(batch.map(q=>q.id));
  const fallback=[...candidates,...usable.filter(q=>seenIds.has(q.id))];
  for(const q of fallback){if(batch.length>=remainingToday)break;if(!chosenIds.has(q.id)){batch.push(q);chosenIds.add(q.id);}}
  // POOL-EMPTY — no eligible questions for this user right now, but the
  // user is still within their daily cap. Copy acknowledges they CAN play
  // when reality publishes more; we never tell them "come back tomorrow"
  // here because their day has already started.
  if (batch.length === 0) {
    return (
      <PlayEmptyState
        variant="pool-empty"
        todayCount={todayCount}
        streak={streak.streak}
        streakState={streak.state}
        nextMidnightIso={tomorrowMidnight.toISOString()}
      />
    );
  }

  const questions = batch.map((q) => {
    const closesAt = effectiveClosesAt(q);
    const closesEqualsResolves =
      q.closesToPredictionsAt == null ||
      closesAt.getTime() === q.resolutionDate.getTime();
    return {
      id: q.id,
      text: q.text,
      category: q.category,
      sourceUrl: q.sourceUrl,
      closesLabel: closesLabel(closesAt, timeZone, now),
      outcomeLabel: closesEqualsResolves
        ? null
        : outcomeLabel(q.resolutionDate, timeZone),
    };
  });

  // NORMAL ROUND — eligible questions exist and the daily cap isn't reached.
  return (
    <PlayClient
      questions={questions}
      initialAnsweredIds={[]}
      todayProgress={todayCount}
      dailyCap={DAILY_CAP}
      initialTarget={progress.target}
      nextMidnightIso={tomorrowMidnight.toISOString()}
    />
  );
}


