'use client';
import {useEffect,useState} from 'react';
import {UIIcon} from './ApprovedUI';
export function SquadParticipation({teamId,day}:{teamId:string;day:string}){const [fresh,setFresh]=useState(false);useEffect(()=>{const key=`wrong:squad-complete:${teamId}:${day}`;try{if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');setFresh(true)}}catch{}},[teamId,day]);return <aside className={`squad-participation-complete ${fresh?'first-completion':''}`} role="status"><UIIcon name="check" className="h-10 w-10"/><div><h2>All present. All accounted for.</h2><p>The whole lineup made today’s calls. Reality takes it from here.</p></div></aside>}
