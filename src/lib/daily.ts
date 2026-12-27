// Daily-cap + reset helpers. All helpers are per-user-timezone aware —
// pass the user's IANA timezone string (resolved via session.ts helpers).
//
// "Day" means the calendar day in the user's local timezone. Two users
// in different timezones see different "today"s at the same UTC instant.

import {
  dayKeyInTz,
  msUntilNextMidnightInTz,
  nextMidnightInTz,
  startOfDayInTz,
} from "./timezone";
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { MIN_PLAY_LEAD_MS } from "./questionMix";

import { DAILY_CAP, dailyProgress } from "./daily-progress";
export { DAILY_CAP };

export { DEFAULT_TIMEZONE } from "./timezone";

/** The UTC instant of "today's 00:00" in `timeZone`. */
export function startOfToday(timeZone: string, now: Date = new Date()): Date {
  return startOfDayInTz(now, timeZone);
}

/** The UTC instant of "tomorrow's 00:00" in `timeZone`. */
export function nextMidnight(timeZone: string, now: Date = new Date()): Date {
  return nextMidnightInTz(now, timeZone);
}

/** Millis until the next local midnight. */
export function msUntilMidnight(
  timeZone: string,
  now: Date = new Date()
): number {
  return msUntilNextMidnightInTz(now, timeZone);
}

/**
 * SINGLE source of truth for "how many predictions has this user made today
 * (in their local timezone)?" — used by /play, /api/play/predict, and the
 * predict-response payload so the client never has to derive this number.
 *
 * Always query through this helper. Inlining the filter in callers is the
 * exact mistake that let the count drift between /play and /dashboard.
 */
export async function countTodaysPredictions(
  userId: string,
  timeZone: string,
  now: Date = new Date(),
  db: Pick<Prisma.TransactionClient, "prediction"> = prisma
): Promise<number> {
  return db.prediction.count({
    where: { userId, createdAt: { gte: startOfToday(timeZone, now) } },
  });
}


export function eligibleQuestionWhere(userId: string, now: Date): Prisma.QuestionWhereInput {
  const cutoff=new Date(+now+MIN_PLAY_LEAD_MS);
  return {status: "PENDING", publishDate: {lte: now}, predictions: {none: {userId}}, OR: [{closesToPredictionsAt: {gt: cutoff}}, {closesToPredictionsAt: null, resolutionDate: {gt: cutoff}}]};
}

// Persist observed shortages; never erase a previously earned completion.
export async function readDailyProgress(userId: string, timeZone: string, now = new Date()) {
  const [count, eligible] = await Promise.all([
    countTodaysPredictions(userId, timeZone, now),
    prisma.question.count({where: eligibleQuestionWhere(userId, now)}),
  ]);
  const progress = dailyProgress(count, eligible);
  const dayKey = dayKeyInTz(now, timeZone);
  if (progress.available === 0 && count < DAILY_CAP) {
    await prisma.dailySupplyCredit.createMany({data: [{userId, dayKey, count}], skipDuplicates: true});
    if (count > 0) await prisma.dailySupplyCredit.updateMany({where: {userId, dayKey, count: {lt: count}}, data: {count}});
  } else if (progress.available > 0) {
    // A zero-call pause is no longer justified once fresh supply is available.
    await prisma.dailySupplyCredit.deleteMany({where: {userId, dayKey, count: 0}});
  }
  const credits = await prisma.dailySupplyCredit.findMany({where: {userId}, select: {dayKey: true, count: true}});
  return {...progress, credits, secured: progress.complete || credits.some(c => c.dayKey === dayKey && c.count > 0)};
}

