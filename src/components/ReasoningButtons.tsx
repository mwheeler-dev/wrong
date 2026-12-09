"use client";
import { REASONING_OPTIONS, type ReasoningToken } from "@/lib/reasoning";
export function ReasoningButtons({value,onChange,disabled=false}:{value:ReasoningToken|null;onChange:(v:ReasoningToken)=>void;disabled?:boolean}) {
 return <div><h2 className="display text-2xl">How did you answer this?</h2><div className="mt-3 grid gap-2">{[...REASONING_OPTIONS].sort((a,b)=>["intuition","research","experience"].indexOf(a.token)-["intuition","research","experience"].indexOf(b.token)).map(opt=><button key={opt.token} type="button" disabled={disabled} aria-pressed={value===opt.token} onClick={()=>onChange(opt.token)} className={`btn w-full border ${value===opt.token?"bg-accent border-accent":"bg-white border-line"}`}>{opt.label}</button>)}</div></div>;
}
