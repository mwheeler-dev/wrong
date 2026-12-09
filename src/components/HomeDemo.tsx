"use client";
import Link from "next/link";
import {useState} from "react";
import {QuestionCard} from "./QuestionCard";
import {ConfidenceSelector} from "./ConfidenceSelector";
import {ReasoningButtons} from "./ReasoningButtons";
import type {Answer,Confidence} from "@/lib/scoring";
import type {ReasoningToken} from "@/lib/reasoning";
export function HomeDemo(){
 const [answer,setAnswer]=useState<Answer|null>(null);
 const [confidence,setConfidence]=useState<Confidence|null>(null);
 const [reason,setReason]=useState<ReasoningToken|null>(null);
 const [stage,setStage]=useState(0);
 return <section className="wrap mt-14 sm:mt-20"><p className="label">Try Wrong.</p><h2 className="display mt-2 text-4xl">Make your first call.</h2><p className="mt-2 text-sm text-muted">One question. No account needed.</p><div className="mt-4">
 {stage===0?<><QuestionCard question={{id:"demo",text:"Will humans return to the surface of the Moon before 2030?",category:"Science",closesLabel:"Demo · 01/01"}} answer={answer} onSelectAnswer={setAnswer}/><div className="card mt-3"><ConfidenceSelector value={confidence} onChange={setConfidence}/>{confidence!==null&&<div className="mt-3 flex justify-between text-sm font-semibold"><span className="text-good">+{confidence} if right</span><span className="text-bad">−{confidence} if wrong</span></div>}<button type="button" disabled={!answer||!confidence} onClick={()=>setStage(1)} className="btn-accent mt-4 w-full">Lock It In</button></div></>:<><div className="card"><p className="label">Your prediction</p><p className="display mt-2 text-4xl">{answer} · {confidence}%</p></div>{stage===1?<div className="card mt-3"><ReasoningButtons value={reason} onChange={setReason}/><button type="button" disabled={!reason} onClick={()=>setStage(2)} className="btn-accent mt-3 w-full">Continue</button></div>:<div className="mt-3"><div className="rounded-3xl bg-ink p-5 text-paper"><h3 className="display text-3xl">Reality keeps score.</h3><p className="mt-2">You backed {answer} with {confidence}% confidence.</p><div className="mt-4 grid grid-cols-2 gap-3"><div><p className="text-xs text-paper/70">IF YOU’RE RIGHT</p><p className="display text-3xl text-accent">+{confidence}</p></div><div><p className="text-xs text-paper/70">IF YOU’RE WRONG</p><p className="display text-3xl">−{confidence}</p></div></div><p className="mt-4 text-xs text-paper/70">Demo predictions do not affect your Edge.</p></div><h3 className="display mt-5 text-2xl">Think you’ve got good judgment?</h3><p className="mt-2 text-sm text-muted">Play for real. Build your Edge and find out where you stand.</p><Link href="/signup" className="btn-accent mt-4 w-full">Play for real</Link><button type="button" className="btn-ghost w-full" onClick={()=>{setAnswer(null);setConfidence(null);setReason(null);setStage(0);}}>Try again</button></div>}</>}
 </div></section>;
}
