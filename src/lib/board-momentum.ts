export type BoardCall = {userId:string;score:number|null;resolvedAt:Date|null};
/** Compare the same period/scope at yesterday's close. No snapshots are invented. */
export function boardMovement(calls:BoardCall[], now=new Date()) {
 const cutoff=new Date(now); cutoff.setUTCHours(0,0,0,0);
 const before=new Map<string,number>(),after=new Map<string,number>();
 for(const c of calls){if(c.score==null||!c.resolvedAt)continue;after.set(c.userId,(after.get(c.userId)??0)+c.score);if(c.resolvedAt<cutoff)before.set(c.userId,(before.get(c.userId)??0)+c.score);}
 const rank=(map:Map<string,number>,id:string)=>1+[...map.values()].filter(n=>n>map.get(id)!).length;
 return new Map([...after.keys()].map(id=>[id,before.has(id)?rank(before,id)-rank(after,id):null]));
}
export function boardCommentary(rows:{userId:string;score:number}[],ownId?:string,movement?:number|null) {
 const own=rows.find(r=>r.userId===ownId);if(!own)return null;
 const leader=rows[0], rank=1+rows.filter(r=>r.score>own.score).length;
 if(movement!=null&&movement>0)return {title:rank===1?'New management.':'Gaining ground.',body:`Up ${movement} ${movement===1?'position':'positions'} since yesterday’s close.`};
 if(rank===1&&rows.length>1){const gap=own.score-rows[1].score;return {title:gap===0?'Unfinished business.':'Comfortable up there?',body:gap===0?'The lead is shared. Reality has more to say.':`${gap.toLocaleString()} Edge separates you from second place.`};}
 if(rank>1)return {title:leader.score-own.score<=100?'Within striking distance.':'Closing the gap.',body:`${(leader.score-own.score).toLocaleString()} Edge from first place.`};
 return null;
}

/** Only the default global board may fall back to historical standings. */
export function shouldCheckHistoricalBoard(scope: string, period: string | undefined, tab: string | undefined, count: number): boolean {
  return scope === "global" && !period && !tab && count === 0;
}
