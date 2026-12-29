"use client";
import {useCallback,useEffect,useRef,useState,type FormEvent} from "react";
import Link from "next/link";
import {CATEGORIES} from "@/lib/scoring";
import type {OpsRecord,OpsSnapshot,OpsTab} from "@/lib/questionOpsTypes";
import {UIIcon,type IconName} from "./ApprovedUI";

const tabs:{id:OpsTab;name:string;description:string;icon:IconName}[]=[
 {id:"draft",name:"Draft review",description:"Review new questions before players see them.",icon:"brain"},
 {id:"scheduled",name:"Scheduled",description:"Approved questions automatically release at the scheduled time.",icon:"clock"},
 {id:"live",name:"Live & awaiting",description:"Open predictions and closed questions awaiting their outcome.",icon:"bolt"},
 {id:"review",name:"Outcome review",description:"Review researched evidence before distributing Edge.",icon:"check"},
 {id:"exception",name:"Exceptions",description:"Inconclusive or outdated evidence. No Edge is awarded.",icon:"eye"},
 {id:"archive",name:"Archive",description:"Settled questions and their scoring receipts.",icon:"backpack"}
];
const format=(value:string|null|undefined)=>value?new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date(value)):"—";
const localValue=(value:string)=>{const d=new Date(value);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
function safeLink(value:string|null|undefined){if(!value)return null;try{const u=new URL(value);return ["https:","http:"].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function Source({url}:{url:string|null|undefined}){const href=safeLink(url);return href?<a href={href} target="_blank" rel="noopener noreferrer">{href}</a>:<span className="wo-small">No source specified.</span>;}
function tag(row:OpsRecord){if(row.queue==="draft")return row.status==="REJECTED"?"Rejected":"Draft";if(row.queue==="scheduled")return"Approved";if(row.queue==="review")return"Evidence ready";if(row.queue==="exception")return row.staleEvidence?"Recheck needed":"Needs evidence";if(row.queue==="archive")return(row.correctAnswer??"Outcome")+" · Resolved";return row.open?"Open now":"Closed · awaiting";}
function tagClass(row:OpsRecord){return row.queue==="review"||row.queue==="archive"?"ready":row.queue==="exception"?"warn":row.queue==="live"?"live":"";}
function jobName(kind:string){return kind==="GENERATE"?"Question generation":kind==="CHECK"?"Outcome research":"Automation cycle";}
function Button({children,onClick,disabled=false,variant=""}:{children:React.ReactNode;onClick:()=>void;disabled?:boolean;variant?:string}){return <button type="button" className={`wo-btn ${variant}`} disabled={disabled} onClick={onClick}>{children}</button>;}
function TimeCard({label,value}:{label:string;value:string|null|undefined}){return <div className="wo-time"><span className="wo-label">{label}</span><strong>{format(value)}</strong></div>;}
function DraftForm({record,mode,busy,onSave,onCancel}:{record?:OpsRecord;mode:"new"|"draft"|"scheduled";busy:boolean;onSave:(fields:Record<string,unknown>)=>void;onCancel:()=>void}){
 const now=Date.now();
 const [text,setText]=useState(record?.text??""),[category,setCategory]=useState(record?.category??"Culture"),[criteria,setCriteria]=useState(record?.resolutionCriteria??""),[source,setSource]=useState(record?.sourceUrl??"");
 const [publish,setPublish]=useState(localValue(record?.publishDate??new Date(now+60*60000).toISOString())),[close,setClose]=useState(localValue(record?.closesToPredictionsAt??new Date(now+3*86400000).toISOString())),[resolve,setResolve]=useState(localValue(record?.resolutionDate??new Date(now+4*86400000).toISOString()));
 const [error,setError]=useState("");
 function submit(e:FormEvent){e.preventDefault();const dates=[publish,close,resolve].map(v=>new Date(v));if(dates.some(d=>!Number.isFinite(+d))||dates[0]>=dates[1]||dates[1]>dates[2]||dates[1]<=new Date()){setError("Release must precede closing, and resolution must follow closing.");return;}
 onSave({action:mode==="new"?"create":mode==="draft"?"edit-draft":"edit-scheduled",id:record?.id,version:record?.updatedAt,text,category,resolutionCriteria:criteria,sourceUrl:source,publishDate:dates[0].toISOString(),closesToPredictionsAt:dates[1].toISOString(),resolutionDate:dates[2].toISOString()});}
 return <form className="wo-form" onSubmit={submit}>
 <label className="wo-field">Question<textarea required maxLength={600} value={text} onChange={e=>setText(e.target.value)} placeholder="Will…?"/></label>
 <label className="wo-field">Category<select value={category} onChange={e=>setCategory(e.target.value)}>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
 <label className="wo-field">Resolution criteria<textarea required maxLength={5000} value={criteria} onChange={e=>setCriteria(e.target.value)} placeholder="Exactly what counts as YES, NO, and by when?"/></label>
 <label className="wo-field">Primary source URL<input type="url" value={source} maxLength={2000} onChange={e=>setSource(e.target.value)} placeholder="https://…"/></label>
 <p className="wo-small">Dates use your device’s local timezone. Release times are displayed in Eastern Time.</p>
 <label className="wo-field">Publish<input type="datetime-local" required value={publish} onChange={e=>setPublish(e.target.value)}/></label>
 <div className="wo-grid2"><label className="wo-field">Closes<input type="datetime-local" required value={close} onChange={e=>setClose(e.target.value)}/></label><label className="wo-field">Resolves<input type="datetime-local" required value={resolve} onChange={e=>setResolve(e.target.value)}/></label></div>
 {error&&<p role="alert" className="wo-status wo-error">{error}</p>}
 <div className="wo-actions"><button className="wo-btn wo-primary" type="submit" disabled={busy}>{busy?"Saving…":"Save "+(mode==="new"?"draft":"changes")}</button><Button onClick={onCancel} disabled={busy}>Cancel</Button></div>
 </form>;
}
export function QuestionOperationsCenter({initial}:{initial:OpsSnapshot}){
 const [data,setData]=useState(initial),[tab,setTab]=useState<OpsTab>("draft"),[id,setId]=useState<string|null>(null);
 const [checked,setChecked]=useState<Set<string>>(new Set()),[editing,setEditing]=useState<"draft"|"scheduled"|"new"|null>(null);
 const [generate,setGenerate]=useState(false),[batchCount,setBatchCount]=useState(5),[focus,setFocus]=useState(""),[category,setCategory]=useState("");
 const [notice,setNotice]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false),[showRejected,setShowRejected]=useState(false);
 const [searchText,setSearchText]=useState(initial.archiveSearch),[archiveSearch,setArchiveSearch]=useState(initial.archiveSearch),[archivePage,setArchivePage]=useState(initial.archivePage);
 const requestCounter=useRef(0),detailRef=useRef<HTMLElement|null>(null),inFlight=useRef(false),queryRef=useRef({search:archiveSearch,page:archivePage});
 queryRef.current={search:archiveSearch,page:archivePage};
 const rows=tab==="draft"&&showRejected?data.rejected:data.rows[tab];
 const selected=rows.find(r=>r.id===id)??rows[0];
 const selectedRows=rows.filter(r=>checked.has(r.id));
 const bulk=(tab==="draft"&&!showRejected)||tab==="review";
 const openJob=data.jobs.find(j=>j.status==="RUNNING"||j.status==="QUEUED");
 const latestJob=openJob??data.jobs[0];
 const aiReady=data.aiConfigured;
 const heartbeat=data.settings.workerHeartbeatAt?Date.parse(data.settings.workerHeartbeatAt):0;
 const healthy=heartbeat>0&&Date.parse(data.now)-heartbeat<120000;
 const now=new Date(data.now);
 const refresh=useCallback(async (query=queryRef.current)=>{
  const n=++requestCounter.current;
  try{
   const r=await fetch("/api/admin/question-ops?"+new URLSearchParams({q:query.search,page:String(query.page)}),{cache:"no-store"});
   const payload=await r.json();
   if(!r.ok)throw Error(payload.error??"Refresh failed.");
   if(n===requestCounter.current)setData(payload);
  }catch(e){if(n===requestCounter.current)setError(e instanceof Error?e.message:"Could not refresh the queues.");}
 },[]);
 useEffect(()=>{const timer=setInterval(()=>void refresh(),openJob?5000:15000);return()=>clearInterval(timer);},[refresh,openJob?.id]);
 function choose(t:OpsTab){setTab(t);setChecked(new Set());setId(null);setEditing(null);setShowRejected(false);setGenerate(false);setError("");setNotice("");}
 function chooseRow(r:OpsRecord){setId(r.id);setEditing(null);if(window.innerWidth<=790)requestAnimationFrame(()=>detailRef.current?.scrollIntoView({block:"nearest",behavior:"smooth"}));}
 function toggle(id:string){setChecked(prev=>{const next=new Set(prev);next.has(id)?next.delete(id):next.add(id);return next;});}
 function payload(rows:OpsRecord[]){return rows.map(r=>({id:r.id,version:r.updatedAt,answer:r.review?.answer,checkedAt:r.review?.checkedAt}));}
 async function mutate(body:Record<string,unknown>,closeEditor=false){
  if(inFlight.current)return;
  inFlight.current=true;setBusy(true);setError("");setNotice("");
  try{
   const r=await fetch("/api/admin/question-ops",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   const result=await r.json();if(!r.ok)throw Error(result.error??"Action failed.");
   setNotice(result.message??"Saved.");
   if(closeEditor)setEditing(null);
   if(body.action==="generate")setGenerate(false);
   setChecked(new Set());await refresh();
  }catch(e){setError(e instanceof Error?e.message:"Could not connect.");await refresh();}
  finally{inFlight.current=false;setBusy(false);}
 }
 function approve(records:OpsRecord[]){if(!records.length)return;const immediate=records.filter(r=>new Date(r.publishDate)<=now).length;if(immediate&&!window.confirm(`${immediate} selected question(s) have reached their release time and will go live immediately. Approve?`))return;void mutate({action:"approve",items:payload(records)});}
 function settle(records:OpsRecord[]){if(!records.length)return;const calls=records.reduce((n,r)=>n+r.predictionsCount,0);if(!window.confirm(`Approve ${records.length} outcome(s) and score ${calls} player calls? This moves them into the archive.`))return;void mutate({action:"resolve",items:payload(records)});}
 function research(records:OpsRecord[]){void mutate({action:"check",items:payload(records)});}
 function changeArchive(q:string,p:number){setArchiveSearch(q);setArchivePage(p);setId(null);queryRef.current={search:q,page:p};void refresh({search:q,page:p});}
 const action=(a:string,r:OpsRecord)=>void mutate({action:a,id:r.id,version:r.updatedAt});
 const tabInfo=tabs.find(t=>t.id===tab)!;
 const status=(row:OpsRecord)=>row.queue==="draft"?`Release ${format(row.publishDate)}`:row.queue==="scheduled"?`Releases ${format(row.publishDate)}`:row.queue==="review"?`${row.review?.answer} recommended · ${row.predictionsCount} calls`:row.queue==="archive"?`${row.predictionsCount} calls · ${format(row.resolvedAt??row.resolutionDate)}`:row.queue==="exception"?"Check primary evidence":`${row.predictionsCount} calls · ${row.open?"Closes":"Resolves"} ${format(row.open?row.closesToPredictionsAt:row.resolutionDate)}`;
 const metrics=[["draft","Drafts",data.counts.draft,"Awaiting editorial review"],["scheduled","Scheduled",data.counts.scheduled,"Approved inventory"],["review","Outcomes",data.counts.review,"Ready to settle"],["exception","Exceptions",data.counts.exception,"Needs investigation"]] as const;
 const expired=(r:OpsRecord)=>new Date(r.closesToPredictionsAt)<=now;
 return <div className="wrap-wide py-6 pb-24"><div id="wrong-ops-center">
 <header className="wo-top"><div className="wo-brand">Wrong<b>.</b><span>Admin</span></div><div className="wo-clock">Production · <strong>{format(data.now)}</strong><Button onClick={()=>void refresh()} disabled={busy}>Refresh</Button></div></header>
 <div className="wo-shell">
 <aside className="wo-side" aria-label="Question operations"><p className="wo-label">Question operations</p>
 {tabs.map(t=><button className="wo-nav" key={t.id} type="button" onClick={()=>choose(t.id)} aria-current={t.id===tab?"page":undefined}><UIIcon name={t.icon} className="h-4 w-4"/><span>{t.name}</span><span className="wo-num">{data.counts[t.id]}</span></button>)}
 <div className="wo-supply"><p className="wo-label">Fresh releases today</p><strong>{data.supply.fresh} <span className="wo-small">/ {data.settings.dailyTarget} planned</span></strong><div className="wo-meter" role="progressbar" aria-label="Fresh question supply" aria-valuenow={Math.min(data.supply.fresh,data.settings.dailyTarget)} aria-valuemax={data.settings.dailyTarget} aria-valuemin={0}><span style={{width:Math.min(100,data.supply.fresh/data.settings.dailyTarget*100)+"%"}}/></div>
 <p className="wo-small">{data.supply.open} open · {data.supply.reserve} in reserve (drafts + scheduled)</p><p className="wo-small">{data.supply.closingSoon} closing in 24h · {data.supply.openTomorrow} open in 24h</p><p className="wo-small">{data.supply.fresh<data.settings.dailyTarget?"Fresh supply below target. Check automation and drafts.":"Daily release target met."}</p></div>
 <nav className="wo-linkrow"><Link href="/studio">Card studio</Link><Link href="/admin/tools">Manual tools</Link><Link href="/admin/archive">Full archive</Link></nav>
 </aside>
 <main className="wo-main">
 <div className="wo-header"><div><h1>Question center<span style={{color:"#83a900"}}>.</span></h1><p>Generate. Review. Release. Resolve.</p></div><Button onClick={()=>void mutate({action:"cycle"})} disabled={busy||!aiReady||data.jobs.some(j=>j.kind==="CYCLE"&&["RUNNING","QUEUED"].includes(j.status))} variant="wo-dark">Run automation now →</Button></div>
 <div className="wo-metrics">{metrics.map(([key,name,value,desc])=><button type="button" key={key} className={`wo-metric ${tab===key?"wo-active":""} ${key==="exception"&&value?"wo-attention":""}`} onClick={()=>choose(key)}><span className="wo-label">{name}</span><strong>{value}</strong><span className="wo-small">{desc}</span></button>)}</div>
 <div className="wo-mobile-supply"><strong>Fresh supply: {data.supply.fresh} / {data.settings.dailyTarget}</strong><span className="wo-small">{data.supply.open} open · {data.supply.reserve} reserve</span></div>
 <div className="wo-automation"><div><strong><span className={`wo-dot ${data.settings.enabled&&healthy&&aiReady?"":"off"}`}/>Automation {data.settings.enabled?healthy&&aiReady?"on":"waiting for worker":"paused"}</strong><p>{!aiReady?"AI research key is not configured.":!healthy?"Worker heartbeat is not recent. Manual tools remain available.":data.settings.enabled?"Replenishes question supply and researches due outcomes every six hours as needed.":"Approved schedules continue to release automatically."}</p></div><label className="wo-switch"><input type="checkbox" checked={data.settings.enabled} disabled={busy} onChange={e=>void mutate({action:"settings",enabled:e.target.checked})}/>Auto-research &amp; generate</label></div><div className="wo-automation"><div><strong>Automatic feed replenishment</strong><p>{data.settings.autoPublish?"Validated new questions can release or schedule without manual review.":"New questions wait for editorial approval."} Outcomes always require approval.</p></div><label className="wo-switch"><input type="checkbox" checked={data.settings.autoPublish} disabled={busy} onChange={e=>void mutate({action:"settings",autoPublish:e.target.checked})}/>Auto-publish</label></div>
 <section className="wo-settings wo-duration-panel"><h2>Resolution mix</h2><p className="wo-small">Open now · usable draft/scheduled reserve · inventory gap. Replenishment targets missing windows; it never bypasses review.</p>
 <div className="wo-duration-grid">{data.supply.mix.map(r=><div className="wo-duration-row" key={r.bucket}><div><strong>{r.label}</strong><span className="wo-small">{r.weight}% delivery target</span></div><div><strong>{r.open} open{r.open<r.dailyTarget?" · low":""}</strong><span className="wo-small">{r.reserve} reserve / {r.target} total target</span></div><strong className={r.gap?"wo-gap":""}>{r.gap?r.gap+" needed":"Covered"}</strong><span className="wo-small">{data.supply.exposed[r.bucket]} seen / 7d</span></div>)}</div>
 <p className="wo-small">{data.supply.audit.blocks?data.supply.audit.balanced+" / "+data.supply.audit.blocks+" complete ten-card player blocks matched the current short/long target in the last 7 days. ":"No complete ten-card player blocks yet. "}Unique first-visible exposures, not answered questions. {data.supply.beyond?data.supply.beyond+" legacy open calls resolve beyond 35 days. ":""}If supply is thin, Play remains available and the missing window is flagged here.</p></section>
 <details className="wo-settings"><summary>Automation settings</summary><form className="wo-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void mutate({action:"settings",dailyTarget:Number(f.get("dailyTarget")),reserveTarget:Number(f.get("reserveTarget")),durationWeights:data.supply.mix.map(r=>Number(f.get("duration-"+r.bucket)))});}}><div className="wo-grid2"><label className="wo-field">Daily fresh release target<input name="dailyTarget" type="number" min={1} max={20} defaultValue={data.settings.dailyTarget} required/></label><label className="wo-field">Draft + scheduled reserve target<input name="reserveTarget" type="number" min={1} max={100} defaultValue={data.settings.reserveTarget} required/></label></div><div className="wo-grid2">{data.supply.mix.map(r=><label className="wo-field" key={r.bucket}>{r.label} (%)<input name={"duration-"+r.bucket} type="number" min={5} max={80} step={5} defaultValue={r.weight} required/></label>)}</div><p className="wo-small">Percentages must total 100. The default is 60% within a week, 40% later. 1–3 days is the largest short window.</p><p className="wo-small">Automatic runs request at most five new drafts and research at most four overdue questions per six-hour cycle. Only newly generated questions passing all source, diversity, and timing checks are eligible for automatic publishing. Manual drafts and all outcomes still require approval.</p><p className="wo-small">Last generation: {format(data.settings.lastGenerationAt)} · Last research: {format(data.settings.lastResearchAt)}</p><button className="wo-btn" disabled={busy} type="submit">Save targets</button></form></details>
 {latestJob&&<div className="wo-job" role="status"><strong>{jobName(latestJob.kind)} · {latestJob.status==="RUNNING"?"Running":latestJob.status==="QUEUED"?"Queued":latestJob.status==="DONE"?"Complete":"Needs attention"}</strong><span className="wo-small">{latestJob.result??"The worker is researching in the background. You can leave this page; saved records will remain here."}</span>{openJob&&<span className="wo-small">Queued jobs: {data.jobs.filter(j=>j.status==="QUEUED").length}</span>}</div>}
 {notice&&<div className="wo-status" role="status">{notice}</div>}{error&&<div className="wo-status wo-error" role="alert">{error}</div>}
 <div className="wo-worktop"><div><h2>{showRejected?"Rejected drafts":tabInfo.name}</h2><p className="wo-small">{showRejected?"Restore rejected questions for another editorial review.":tabInfo.description}</p></div><div className="wo-actions">
 {tab==="draft"&&!showRejected&&<><Button variant="wo-primary" disabled={busy||!aiReady||!!data.jobs.find(j=>["GENERATE","CYCLE"].includes(j.kind)&&["QUEUED","RUNNING"].includes(j.status))} onClick={()=>{setGenerate(!generate);setEditing(null);}}>+ Generate drafts</Button><Button disabled={busy} onClick={()=>{setEditing("new");setGenerate(false);requestAnimationFrame(()=>detailRef.current?.scrollIntoView({block:"nearest",behavior:"smooth"}));}}>New draft</Button><Button disabled={busy||!selectedRows.length} onClick={()=>approve(selectedRows)}>Approve selected ({selectedRows.length})</Button></>}
 {tab==="review"&&<Button variant="wo-primary" disabled={busy||!selectedRows.length} onClick={()=>settle(selectedRows)}>Approve selected ({selectedRows.length})</Button>}
 {tab==="draft"&&<Button variant="wo-quiet" disabled={busy} onClick={()=>{setShowRejected(!showRejected);setId(null);setChecked(new Set());setEditing(null);setGenerate(false);}}>{showRejected?"Back to review":`Rejected (${data.rejected.length})`}</Button>}
 </div></div>
 {tab==="draft"&&!showRejected&&data.supply.expiredDrafts>0&&<div className="wo-info warn"><strong>{data.supply.expiredDrafts} draft answer windows have expired.</strong><p>Edit the dates only if the underlying event is still genuinely undecided, or reject the draft.</p></div>}
 {generate&&tab==="draft"&&!showRejected&&<form className="wo-formpanel wo-form" onSubmit={e=>{e.preventDefault();void mutate({action:"generate",count:batchCount,focus,category});}}><h3>Generate researched drafts</h3><div className="wo-grid2"><label className="wo-field">Batch size (1–20)<input type="number" min={1} max={20} value={batchCount} onChange={e=>setBatchCount(Number(e.target.value))} required/></label><label className="wo-field">Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">Mixed categories</option>{CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label></div><label className="wo-field">Optional topic focus<input value={focus} onChange={e=>setFocus(e.target.value)} maxLength={500} placeholder="Current events, gaming, music…"/></label><div className="wo-actions"><button type="submit" className="wo-btn wo-primary" disabled={busy}>Start generation</button><Button onClick={()=>setGenerate(false)}>Cancel</Button></div></form>}
 {tab==="archive"&&<form className="wo-controls" onSubmit={e=>{e.preventDefault();changeArchive(searchText,1);}}><input type="search" aria-label="Search archive" placeholder="Search question, category or outcome" value={searchText} onChange={e=>setSearchText(e.target.value)}/><div className="wo-actions"><button className="wo-btn" type="submit">Search</button><Button onClick={()=>{setSearchText("");changeArchive("",1);}}>Clear</Button><span className="wo-small">{data.archiveTotal} records</span></div></form>}
 <div className="wo-work">
 <div className="wo-list">
 {bulk&&rows.length>0&&<div className="wo-listbar"><label className="wo-check"><input type="checkbox" checked={rows.every(r=>checked.has(r.id))} onChange={e=>setChecked(e.target.checked?new Set(rows.map(r=>r.id)):new Set())}/> Select all</label><span>{rows.length} questions</span></div>}
 {rows.length?rows.map(r=><div key={r.id} className={`wo-item ${selected?.id===r.id?"selected":""}`}>{bulk&&<input type="checkbox" aria-label={`Select ${r.text}`} checked={checked.has(r.id)} onChange={()=>toggle(r.id)}/>}<button type="button" onClick={()=>chooseRow(r)} aria-current={selected?.id===r.id?"true":undefined}><div className="wo-meta"><span>{r.category}</span><span className={`wo-tag ${tagClass(r)}`}>{expired(r)&&r.queue==="draft"&&!showRejected?"Expired":tag(r)}</span></div><strong>{r.text}</strong><div className="wo-meta">{status(r)}</div></button></div>):<div className="wo-empty"><strong>Queue is clear.</strong><p className="wo-small">{tab==="draft"?"Generate a new batch or create a draft.":tab==="archive"?"No matching settled questions.":"Records appear here as they move through the pipeline."}</p></div>}
 {tab==="archive"&&data.archivePages>1&&<div className="wo-page"><Button disabled={data.archivePage<=1} onClick={()=>changeArchive(archiveSearch,data.archivePage-1)}>Previous</Button><span className="wo-small">{data.archivePage} / {data.archivePages}</span><Button disabled={data.archivePage>=data.archivePages} onClick={()=>changeArchive(archiveSearch,data.archivePage+1)}>Next</Button></div>}
 </div>
 <article className="wo-detail" ref={detailRef}>
 {editing==="new"?<><div className="wo-detailhead"><span className="wo-label">Manual creation</span><h3>New question draft</h3></div><div className="wo-detailbody"><DraftForm key="new" mode="new" busy={busy} onSave={b=>void mutate(b,true)} onCancel={()=>setEditing(null)}/></div></>:selected?<><div className="wo-detailhead"><div className="wo-meta"><span className="wo-tag">{selected.category}</span><span>{tag(selected)}</span></div><h3>{selected.text}</h3></div>
 <div className="wo-detailbody">
 {editing?<DraftForm key={selected.id} record={selected} mode={editing} busy={busy} onSave={b=>void mutate(b,true)} onCancel={()=>setEditing(null)}/>:<>
 {selected.queue==="review"&&<div className="wo-result"><span className="wo-answer">{selected.review?.answer}</span><div><strong>Recommended outcome</strong><div className="wo-small">{selected.predictionsCount} player calls · awaiting your approval</div></div></div>}
 {selected.queue==="archive"&&<><div className="wo-result"><span className="wo-answer">{selected.correctAnswer}</span><div><strong>Resolved &amp; archived</strong><div className="wo-small">{selected.resolvedAt?format(selected.resolvedAt):"Resolution time unavailable"}</div></div></div><div className="wo-archive-stats"><div><span className="wo-label">Correct calls</span><strong>{selected.correctCalls??0}/{selected.predictionsCount}</strong></div><div><span className="wo-label">Edge awarded</span><strong>+{(selected.edgeAwarded??0).toLocaleString()}</strong><span className="wo-small">−{(selected.edgeLost??0).toLocaleString()} on incorrect calls</span></div></div></>}
 {selected.queue==="exception"&&<div className="wo-info warn"><strong>{selected.staleEvidence?"Question changed since the last research":"Outcome not verified"}</strong><p>{selected.staleEvidence?"The prior receipt cannot settle this version. Research again.":selected.review?.reason??"No conclusive source yet."}</p>{selected.review?.nextCheckAt&&<span className="wo-small">Next check: {format(selected.review.nextCheckAt)}</span>}</div>}
 {selected.context&&<section><span className="wo-label">Why this question?</span><p>{selected.context}</p>{selected.contextSourceUrl&&<><Source url={selected.contextSourceUrl}/><span className="wo-small">{selected.contextSourceResearched?"Background researched":"Background URL needs editorial verification"}{selected.trendingSource?` · ${selected.trendingSource}`:""}</span></>}</section>}
 <section><span className="wo-label">Resolution criteria</span><p>{selected.resolutionCriteria}</p></section>
 <section><span className="wo-label">Designated source</span><Source url={selected.sourceUrl}/></section>
 {selected.review&&(selected.queue==="review"||selected.queue==="archive"||selected.queue==="exception")&&!selected.staleEvidence&&<section className="wo-info"><strong>Evidence receipt</strong><p>{selected.review.reason}</p><Source url={selected.review.sourceUrl}/><span className="wo-small">Researched {format(selected.review.checkedAt)}{selected.review.approvedAt?" · Approved "+format(selected.review.approvedAt):""}</span></section>}
 {selected.queue==="archive"&&!selected.review&&<p className="wo-small">This question was settled without a stored evidence receipt.</p>}
 <div className="wo-grid2"><TimeCard label="Closes" value={selected.closesToPredictionsAt}/><TimeCard label="Resolves" value={selected.resolutionDate}/><TimeCard label={selected.queue==="draft"||selected.queue==="scheduled"?"Release":"Published"} value={selected.publishDate}/>{selected.kind==="question"&&<div className="wo-time"><span className="wo-label">Player calls</span><strong>{selected.predictionsCount}</strong></div>}</div>
 {selected.queue==="draft"&&!showRejected&&<div className={`wo-info ${expired(selected)?"warn":""}`}><strong>{expired(selected)?"Answer window expired":new Date(selected.publishDate)<=now?"Approval releases this question now":"Ready for editorial review"}</strong><span>{expired(selected)?"Research or reject the outdated draft.":"Approval creates a real approved question with the displayed release time."}</span></div>}
 {selected.queue==="live"&&<p className="wo-small">{new Date(selected.resolutionDate)<=now?"Due for evidence research. No scoring until reviewed.":"The question text is locked while players may have predictions. Research begins when the resolution time arrives."}</p>}
 </>}
 </div>
 {!editing&&<div className="wo-detailfoot">
 {selected.queue==="draft"&&(showRejected?<Button variant="wo-primary" disabled={busy} onClick={()=>action("restore",selected)}>Restore to drafts</Button>:<><Button variant="wo-primary" disabled={busy||expired(selected)} onClick={()=>approve([selected])}>Approve &amp; {new Date(selected.publishDate)<=now?"release now":"schedule"}</Button><Button disabled={busy} onClick={()=>setEditing("draft")}>Edit</Button><Button variant="wo-danger" disabled={busy} onClick={()=>action("reject",selected)}>Reject</Button></>)}
 {selected.queue==="scheduled"&&<><Button variant="wo-primary" disabled={busy} onClick={()=>{if(window.confirm("Release this approved question to players now?"))action("publish",selected);}}>Publish now</Button><Button disabled={busy} onClick={()=>setEditing("scheduled")}>Reschedule / edit</Button><Button disabled={busy} onClick={()=>action("return",selected)}>Return to drafts</Button></>}
 {selected.queue==="live"&&<Button variant="wo-primary" disabled={busy||!aiReady||new Date(selected.resolutionDate)>now} onClick={()=>research([selected])}>Research outcome</Button>}
 {selected.queue==="review"&&<><Button variant="wo-primary" disabled={busy} onClick={()=>settle([selected])}>Approve {selected.review?.answer} &amp; archive</Button><Button disabled={busy||!aiReady} onClick={()=>research([selected])}>Request recheck</Button></>}
 {selected.queue==="exception"&&<><Button variant="wo-primary" disabled={busy||!aiReady} onClick={()=>research([selected])}>Recheck evidence</Button><Button disabled={busy} onClick={()=>action("defer",selected)}>Defer 24h</Button></>}
 {selected.queue==="archive"&&<span className="wo-small">Scores and player records retained. No further action needed.</span>}
 </div>}
 </>:<div className="wo-empty"><strong>No records to review.</strong><p className="wo-small">Select a question in another queue.</p>{tab==="draft"&&!showRejected&&<Button variant="wo-primary" disabled={busy||!aiReady} onClick={()=>setGenerate(true)}>Generate drafts</Button>}</div>}
 </article>
 </div>
 <section className="wo-log"><span className="wo-label">Recent activity</span>{data.activity.length?data.activity.slice(0,5).map(event=><p key={event.id}><span>·</span><span>{format(event.createdAt)} · {event.message}</span></p>):<p>New generation, approval and research activity will appear here.</p>}</section>
 </main></div></div></div>;
}


