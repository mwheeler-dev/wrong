export const DAILY_CAP = 10;
export function dailyProgress(count: number, eligible: number) {
  const available = Math.max(0, Math.min(DAILY_CAP - count, eligible));
  const target = Math.min(DAILY_CAP, count + available);
  return {count, available, target, complete: count >= DAILY_CAP || (count > 0 && available === 0), paused: count === 0 && available === 0};
}
