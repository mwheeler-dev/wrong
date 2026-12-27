import {DailyCompletion} from "./DailyCompletion";
import Link from "next/link";
import {Countdown} from "./Countdown";
import type {StreakState} from "@/lib/streaks";
export function PlayEmptyState({variant,todayCount,streak,nextMidnightIso}:{variant:"cap-reached"|"pool-empty";todayCount:number;streak:number;streakState:StreakState;nextMidnightIso:string}) {
 if(todayCount>0)return <div className="approved-ux ux-screen"><DailyCompletion count={todayCount} target={variant==="cap-reached"?10:todayCount} inventoryLimited={variant==="pool-empty"} nextMidnightIso={nextMidnightIso}/></div>;
 return <div className="approved-ux ux-screen"><section className="daily-completion ux-dark"><p className="ux-kicker text-accent">No calls available right now</p><h1>Reality is quiet.</h1><p>There are no unanswered calls open to you. A supply shortage will not break your streak or award a day you did not play.</p>{streak>0&&<p className="completion-note">{streak}-day streak protected.</p>}<Link className="ux-button mt-6" href="/dashboard">See your record</Link><Link className="entrance-help" href="/leaderboards">See your competition</Link><p className="mt-6 text-sm text-paper/70">New calls may arrive before the next daily allowance.</p><Countdown targetIso={nextMidnightIso}/></section></div>;
}
