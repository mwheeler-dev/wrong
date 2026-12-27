"use client";
import {authoredCopy} from "@/lib/social/personality";
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {UIIcon} from './ApprovedUI';
import {Countdown} from './Countdown';
import {hapticSuccess} from '@/lib/native';
export function DailyCompletion({count,target,nextMidnightIso,inventoryLimited=false}:{count:number;target:number;nextMidnightIso:string;inventoryLimited?:boolean}){
 const [celebrate,setCelebrate]=useState(false);
 useEffect(()=>{const key=`wrong-completed:${nextMidnightIso}`;try{if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');setCelebrate(true);hapticSuccess();}}catch{}},[nextMidnightIso]);
 return <section className={`daily-completion ux-dark ${celebrate?'celebrating':''}`}><p className="ux-kicker text-accent">Daily round complete</p><div className="completion-orbit"><UIIcon name="check" className="h-16 w-16 text-accent"/></div><h1>You’ve said your piece.</h1><strong className="completion-number">{count}<span> / {target}</span></strong><p>{authoredCopy('Round Complete',nextMidnightIso)}</p><p className="completion-note">{inventoryLimited?"All available calls cleared. Your streak is secured; more calls may arrive before reset.":"Participation complete. Edge arrives only when outcomes are confirmed."}</p><Link className="ux-button mt-6" href="/dashboard">Review your calls</Link><Link className="entrance-help" href="/leaderboards">See your competition</Link><p className="mt-6 text-sm text-paper/70">Next daily allowance</p><div className="mt-2 text-2xl tabular-nums"><Countdown targetIso={nextMidnightIso}/></div></section>;
}

