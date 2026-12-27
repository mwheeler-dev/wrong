// Streak computation grouped by the USER'S local day (timezone-aware).

import { DAILY_CAP } from "./daily-progress";
export type SupplyCredit = {dayKey:string;count:number};
import { dayKeyInTz, dayKeyOffsetInTz } from "./timezone";

export const DAILY_TARGET = DAILY_CAP;

/**
 * The streak's relationship to TODAY.
 *
 *   "active"  — user completed today's daily cap (todayComplete === true).
 *   "at-risk" — user completed at least yesterday (streak > 0) but has not
 *               yet completed today.
 *   "broken"  — user hasn't completed yesterday or earlier. May or may not
 *               have predictions on today; either way, no streak to protect.
 *
 * Used to drive copy + visual state. NEVER used to gate play eligibility —
 * cap-reached is decided solely by `todayCount >= DAILY_CAP`.
 */
export type StreakState = "active" | "at-risk" | "broken";

export type StreakStats = {
  streak: number;
  todayCount: number;
  todayTarget: number;
  todayComplete: boolean;
  todayProtected: boolean;
  totalCompleteDays: number;
  state: StreakState;
};

function streakStateFor(todayComplete: boolean, streak: number): StreakState {
  if (todayComplete) return "active";
  if (streak > 0) return "at-risk";
  return "broken";
}

/**
 * Computes streak / today stats given:
 *   - every prediction's createdAt (UTC instants)
 *   - the user's IANA timezone (so "day" is their local calendar day)
 */
export function computeStreak(
  predictionCreatedAts: Date[],
  timeZone: string,
  now: Date = new Date(),
  credits: SupplyCredit[] = [],
  target = DAILY_TARGET,
): StreakStats {
  const counts = new Map<string, number>();
  for (const at of predictionCreatedAts) {
    const k = dayKeyInTz(at, timeZone);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  const completeDays = new Set<string>();
  for (const [k, n] of counts.entries()) {
    if (n >= DAILY_TARGET) completeDays.add(k);
  }

  for (const c of credits) if (c.count > 0 && (counts.get(c.dayKey) ?? 0) >= c.count) completeDays.add(c.dayKey);
  const pauses = new Set(credits.filter(c => c.count === 0).map(c => c.dayKey));
  const todayKey = dayKeyInTz(now, timeZone);
  const todayCount = counts.get(todayKey) ?? 0;
  const todayComplete = completeDays.has(todayKey);
  const todayProtected = pauses.has(todayKey);

  // Walk back from today (or yesterday if today isn't done yet).
  let streak = 0;
  let offset = todayComplete ? 0 : -1;
  while (true) {
    const k = dayKeyOffsetInTz(offset, timeZone, now);
    if (completeDays.has(k)) {
      streak += 1;
      offset -= 1;
    } else if (pauses.has(k)) {
      offset -= 1;
    } else {
      break;
    }
  }

  return {
    streak,
    todayCount,
    todayTarget: target,
    todayComplete,
    todayProtected,
    totalCompleteDays: completeDays.size,
    state: streakStateFor(todayComplete, streak),
  };
}

/** Participation presentation derives from the same local-day counts as streak eligibility. */
export function participationHistory(ats:Date[],timeZone:string,now=new Date(),credits:SupplyCredit[] = []) {
 const counts=new Map<string,number>();for(const at of ats){const key=dayKeyInTz(at,timeZone);counts.set(key,(counts.get(key)??0)+1);}
 const completed=new Set([...counts].filter(([,n])=>n>=DAILY_TARGET).map(([d])=>d));
 for(const c of credits)if(c.count>0&&(counts.get(c.dayKey)??0)>=c.count)completed.add(c.dayKey);
 const pauses=new Set(credits.filter(c=>c.count===0).map(c=>c.dayKey));
 let best=0,run=0,last=0;for(const d of [...new Set([...completed,...pauses])].sort()){const ms=Date.parse(d+'T12:00:00Z');if(ms-last!==86400000)run=0;if(completed.has(d))run++;best=Math.max(best,run);last=ms;}
 return {best,week:Array.from({length:7},(_,i)=>{const key=dayKeyOffsetInTz(i-6,timeZone,now);return {key,label:new Date(key+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'narrow',timeZone:'UTC'}),count:counts.get(key)??0,complete:completed.has(key),protected:pauses.has(key)};})};
}

