import Link from 'next/link';
import { UIIcon, type IconName } from './ApprovedUI';
export const emptyExperiences = {
 boards:['Somebody has to go first.','The standings are waiting for reality to settle the first calls.','Make your calls','/play','chart'],
 friendsBoards:['Nobody to prove wrong. Yet.','Your inner competition starts with one invitation.','Find your rivals','/friends','users'],
 race:['The starting line is open.','Resolved calls will draw the first trajectories.','Make your calls','/play','chart'],
 rivalries:['No beef on record.','A disagreement today. A documented rivalry tomorrow.','Challenge a friend','/play','swords'],
 challenges:['Apparently, nobody wants the smoke.','Make a call, then invite someone to disagree.','Make your calls','/play','bolt'],
 friends:['Recruit some questionable judgment.','Everybody knows that one person. The one who’s never wrong. Allegedly.','Find friends','/friends?tab=find','users'],
 duos:['Two heads are allegedly better.','Find the other half of your questionable alliance.','Find a partner','/leagues?mode=duos','users'],
 squads:['Going solo?','Make collective judgment everybody’s problem.','Build your squad','/leagues?mode=squads','shield'],
 honors:['Nothing in the trophy cabinet. Yet.','A shared record is how a team becomes a legacy.','View your league','/leagues','trophy'],
 distinctions:['Nothing to flex. Yet.','Your first confirmed calls are the beginning of a collection.','Make your calls','/play','crown'],
 calibration:['Reality needs more evidence.','Your confidence needs confirmed outcomes before a pattern can emerge.','Make your calls','/play','target'],
 thinking:['Still figuring you out.','Intuition, Research or Experience? Your choices build your thinking profile.','Make your calls','/play','brain'],
 pending:['Nothing for reality to settle.','The next receipt starts with a call.','Make your calls','/play','clock'],
 resolved:['The receipts are coming.','Your calls are on record. Their outcomes are still with reality.','View pending calls','/dashboard','target'],
 weekly:['Not enough evidence to roast you. Yet.','A week of confirmed calls will give us something to work with.','Make your calls','/play','bolt'],
 notifications:['Suspiciously quiet around here.','Challenges, results and competitive milestones will find you here.','Find your competition','/friends','bell'],
 complete:['You’ve said your piece.','Your calls are locked. Reality gets the next word.','Review your calls','/dashboard','check'],
 archive:['History hasn’t been written yet.','Completed seasons will keep the records, titles and receipts.','Current competition','/leagues','trophy'],
 minds:['Too early to diagnose the disagreement.','More shared calls will reveal where your judgment takes different paths.','Make your calls','/play','fingerprint'],
 collective:['The hive mind is still forming.','Shared resolved calls will reveal your team’s collective strengths.','Make your calls','/play','brain'],
} as const;
export type EmptyExperience = keyof typeof emptyExperiences;
export function ExperienceEmpty({kind, compact=false,actionHref}: {kind:EmptyExperience;compact?:boolean;actionHref?:string}) {
 const [title,body,label,href,icon]=emptyExperiences[kind];
 return <section className={`experience-empty empty-${kind} ${compact?'compact':''}`} data-empty={kind}>
  <p className="ux-kicker text-accent">{kind==='boards'?'The race is open':kind==='friends'?'Recruit your first rival':'Reality keeps score'}</p><h2>{title}</h2>
  <div className="empty-art" aria-hidden>
   {kind==='boards'||kind==='friendsBoards'?<div className="empty-podium">{[2,1,3].map(n=><div key={n}><i>?</i><b style={{height:n===1?94:n===2?64:48}}>{n}</b></div>)}</div>
   :kind==='friends'||kind==='rivalries'||kind==='minds'?<div className="empty-match"><b>YOU</b><span>VS</span><i>?</i></div>
   :<svg viewBox="0 0 320 140"><g fill="none" stroke="currentColor" opacity=".22">{[30,48,66].map(r=><circle key={r} cx="160" cy="70" r={r} strokeDasharray={kind==='race'?'8 9':undefined}/>)}<path d={kind==='race'?'M15 110 80 90 140 100 205 60 300 25':kind==='calibration'?'M80 125 240 15':kind==='archive'?'M50 90h220 M80 110V30 M160 110V30 M240 110V30':'M20 70h280'}/></g><UIIcon name={icon as IconName} x="135" y="45" width="50" height="50" className="empty-symbol"/></svg>}
  </div><p className="empty-context">{body}</p><Link className="ux-button" href={actionHref??href}>{label}</Link>
 </section>
}
