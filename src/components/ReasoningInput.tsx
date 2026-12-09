"use client";
import {useEffect,useRef,useState} from "react";
import type {ReasoningToken} from "@/lib/reasoning";
import {ReasoningButtons} from "./ReasoningButtons";
import {hapticLight,hapticSuccess} from "@/lib/native";
export function ReasoningInput({predictionId,onSubmitted}:{predictionId:string;onSubmitted?:()=>void}) {
 const [selected,setSelected]=useState<ReasoningToken|null>(null);
 const [busy,setBusy]=useState(false);
 const [done,setDone]=useState(false);
 const [error,setError]=useState("");
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(window.matchMedia("(max-width: 768px)").matches)ref.current?.scrollIntoView({block:"center",behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});},[]);
 async function submit(){if(!selected||busy||done)return;setBusy(true);setError("");try{const res=await fetch(`/api/play/predict/${predictionId}/reflection`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({reasoning:[selected]})});if(!res.ok)throw new Error("Could not save. Try again.");setDone(true);hapticSuccess();onSubmitted?.();}catch{setError("Could not save. Try again.");}finally{setBusy(false);}}
 return <div ref={ref} className="card mt-3"><ReasoningButtons value={selected} disabled={busy||done} onChange={v=>{hapticLight();setSelected(v);}}/>{error&&<p role="alert" className="mt-2 text-sm text-bad">{error}</p>}{done?<p role="status" className="mt-3 text-sm text-muted">Reasoning saved.</p>:<button type="button" className="btn-primary mt-3 w-full" disabled={!selected||busy} onClick={submit}>{busy?"Saving…":"Continue"}</button>}</div>;
}
