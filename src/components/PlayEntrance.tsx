'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {authHref} from '@/lib/auth-return';
import {rememberPractice} from '@/lib/intro-preference';
import Link from 'next/link';
import {QuestionCard} from './QuestionCard';
import {ConfidenceSelector} from './ConfidenceSelector';
import {EdgeOutcomes} from './EdgeOutcomes';
import {ReasoningButtons} from './ReasoningButtons';
import {UIIcon} from './ApprovedUI';
import type {Answer,Confidence} from '@/lib/scoring';
import type {ReasoningToken} from '@/lib/reasoning';
export function PlayEntrance({returning,signedIn,practiceCompleted=false,count=0,streak=0,available=0,target=10,secured=false,question=''}:{returning:boolean;signedIn:boolean;practiceCompleted?:boolean;count?:number;streak?:number;available?:number;target?:number;secured?:boolean;question?:string}) {
 const router=useRouter();
 const destination='/play'+(question?'?question='+encodeURIComponent(question):'');
 const signup=authHref('signup',destination);
 const login=authHref('login',destination);
 const [completed,setCompleted]=useState(practiceCompleted);
 const [step,setStep]=useState(0),[answer,setAnswer]=useState<Answer|null>(null),[confidence,setConfidence]=useState<Confidence|null>(null),[reason,setReason]=useState<ReasoningToken|null>(null),[replay,setReplay]=useState(false);
 const ready=returning||completed;
 const daily=signedIn&&ready&&!replay;
 const guestReady=!signedIn&&completed&&!replay;
 function finishGuest(){rememberPractice();setCompleted(true);setReplay(false);router.push(signup);}
 return <div className="approved-ux ux-screen play-entrance">
 {guestReady?<section className="daily-entrance ux-dark"><p className="ux-kicker text-accent">You’re ready</p><h1>Make a real call.</h1><p className="onboarding-copy">You&rsquo;ve practiced the rules. Create an account to make your calls, earn Edge and challenge your friends.</p><Link className="ux-button" href={signup}>Create account & play</Link><Link className="entrance-help block text-center" href={login}>I have an account</Link><button className="entrance-help" onClick={()=>{setReplay(true);setStep(0);setAnswer(null);setConfidence(null);setReason(null)}}>Replay introduction</button></section> : daily?<section className="daily-entrance ux-dark"><div className="flex items-center justify-between gap-3"><p className="ux-kicker text-accent">Your daily reality check</p><UIIcon name="flame" className="h-6 w-6 text-accent"/></div><h1>{available===0?(count?'You’ve said your piece.':'Reality is quiet.'):count?'You’re not done yet.':'Let’s see what you know.'}</h1><div className="daily-entrance-stats"><div><strong>{target?`${count} / ${target}`:"No calls open"}</strong><p>Today’s calls</p><p>{available===0?(count?'All available calls are locked. Streak secured.':'No calls available right now. Your streak won’t be penalized for a shortage.'):count?'Your confidence still has somewhere to be.':'A fresh opportunity to be insufferably correct.'}</p></div><div className="daily-ring" style={{background:`conic-gradient(#B8F000 ${(target?Math.min(count/target,1)*360:0)}deg,#333 0)`}}><span>{target?Math.round(Math.min(count/target,1)*100)+"%":"—"}</span></div></div>{streak>0&&<p className="mb-5 text-accent">{streak}-day streak · {secured||available===0?'Protected.':'Don’t ruin a good thing.'}</p>}{available===0?<Link className="ux-button" href="/dashboard">{count?"Review your calls":"See your record"}</Link>:<form action="/api/play/start" method="post"><input type="hidden" name="question" value={question}/><button className="ux-button" type="submit">{count?'Continue':'Make your calls'}</button></form>}{available>0&&<p className="mt-3 text-center text-sm text-paper/70">{available} available {available===1?'call':'calls'} · Up to 10 a day</p>}<button className="entrance-help" onClick={()=>{setReplay(true);setStep(0);}}>30 seconds per question · How to play</button></section>
 :<section className="ux-dark onboarding"><div className="flex justify-between"><p className="ux-kicker text-accent">The rules of Wrong.</p><span>{step+1} / 3</span></div><div className="onboarding-progress" aria-label={`Step ${step+1} of 3`}>{[0,1,2].map(n=><i key={n} className={n<=step?'active':''}/>)}</div>
 {step===0?<><h1>Make your call.</h1><p className="onboarding-copy">YES or NO. Thirty seconds when the real question starts. The clock keeps running if you leave.</p><QuestionCard question={{id:'introduction',text:'Will your next call stand up to reality?',category:'Practice',closesLabel:'Practice · no timer'}} answer={answer} onSelectAnswer={setAnswer}/><button className="ux-button mt-5" disabled={!answer} onClick={()=>setStep(1)}>Back your confidence</button></>
 :step===1?<><h1>How sure are you?</h1><p className="onboarding-copy">Correct adds your confidence to Edge. Incorrect subtracts the same amount. Up to ten real calls each day.</p><div className="onboarding-controls"><ConfidenceSelector value={confidence} onChange={setConfidence}/>{confidence&&<EdgeOutcomes confidence={confidence}/>}</div><button className="ux-button mt-5" disabled={!confidence} onClick={()=>setStep(2)}>Lock in practice call</button><button className="entrance-help" onClick={()=>setStep(0)}>Back</button></>
 :<><UIIcon name="trophy" className="onboarding-trophy"/><h1>Reality keeps score.</h1><p className="onboarding-copy">Being confident isn’t the same as being right.</p><div className="practice-result"><strong>+{confidence}</strong><h2>Reality agreed.</h2><p>Illustrative result. No real Edge awarded.</p></div><div className="onboarding-controls mt-5"><ReasoningButtons value={reason} onChange={setReason}/></div><p className="onboarding-copy !text-sm">After each real call, choose Intuition, Research or Experience. No written explanation needed.</p>{ready&&signedIn?<button className="ux-button" disabled={!reason} onClick={()=>setReplay(false)}>Return to today’s calls</button>:signedIn?<form action="/api/play/start" method="post" onSubmit={()=>rememberPractice()}><input type="hidden" name="question" value={question}/><button className="ux-button" disabled={!reason} type="submit">Make your calls</button></form>:<><button className="ux-button" disabled={!reason} onClick={finishGuest}>Create account & play</button><Link className="entrance-help block text-center" href={login}>I have an account</Link></>}<button className="entrance-help" onClick={()=>{setStep(0);setAnswer(null);setConfidence(null);setReason(null)}}>Replay introduction</button></>}
 </section>}
 </div>
}

