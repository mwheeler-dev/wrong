// Shared by the editor, supply worker and player scheduler. All durations are
// measured to expected outcome publication, never to the prediction cutoff.
export const DURATION_LABELS = ["2–24 hours", "1–3 days", "4–7 days", "8–14 days", "15–35 days"] as const;
export type DurationBucket = 0 | 1 | 2 | 3 | 4;
export const DEFAULT_DURATION_WEIGHTS = [10, 35, 15, 25, 15] as const;
const HOUR = 3600000;
export const MIN_PLAY_LEAD_MS = 2 * 60000;
export const DURATION_LIMITS = [24, 72, 168, 336, 840].map(h => h * HOUR);
export function validDurationWeights(value: unknown): value is number[] {
  return Array.isArray(value) && value.length === 5 && value.every(n => Number.isInteger(n) && n >= 5 && n <= 80 && n % 5 === 0) &&
    value.reduce((a,b) => a+b,0) === 100 && value.slice(0,3).reduce((a,b)=>a+b,0) >= 50 &&
    value.slice(0,3).reduce((a,b)=>a+b,0) <= 80 && value[1] >= value[0] && value[1] >= value[2];
}
export const durationWeights = (value: unknown): number[] => validDurationWeights(value) ? [...value] : [...DEFAULT_DURATION_WEIGHTS];
export function durationBucket(resolve: Date|string, now: Date): DurationBucket|null {
  const ms = +new Date(resolve) - +now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const index = DURATION_LIMITS.findIndex(limit => ms <= limit);
  return index < 0 ? null : index as DurationBucket;
}
export function usableBucket(q: {resolutionDate:Date|string;closesToPredictionsAt:Date|string|null}, reference:Date): DurationBucket|null {
  const close = +new Date(q.closesToPredictionsAt ?? q.resolutionDate);
  if (close - +reference < MIN_PLAY_LEAD_MS) return null;
  return durationBucket(q.resolutionDate, reference);
}
// Largest remainder: exact integer counts, regardless of requested batch size.
export function quotaCounts(total:number, weights:readonly number[]): number[] {
  const exact=weights.map(w=>total*w/100), counts=exact.map(Math.floor);
  const order=exact.map((_,i)=>i).sort((a,b)=>(exact[b]-counts[b])-(exact[a]-counts[a])||weights[b]-weights[a]||a-b);
  const missing=total-counts.reduce((a,b)=>a+b,0);
  for(let i=0;i<missing;i++)counts[order[i]]++;
  return counts;
}
function hash(s:string) {let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);n=Math.imul(n^(n>>>16),0x85ebca6b);n=Math.imul(n^(n>>>13),0xc2b2ae35);return (n^(n>>>16))>>>0;}
export function generationBuckets(total:number, weights:readonly number[], seed:string): DurationBucket[] {
  const counts=quotaCounts(total,weights);
  if(total>=5&&counts[0]===0&&weights[0]>0){const donor=counts[2]>0?2:counts[1]>1?1:-1;if(donor>=0){counts[donor]--;counts[0]++;}}
  // Shuffle assignments independently of category lane order.
  return counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>({bucket:i as DurationBucket,key:hash(seed+":"+i+":"+j)})))
    .sort((a,b)=>a.key-b.key).map(x=>x.bucket);
}
export type MixCard = {id:string;text:string;category:string;resolutionDate:Date;closesToPredictionsAt:Date|null;subjectKey?:string|null;storyKey?:string|null};
export type Exposure = {id:string;bucket:number;category:string;text:string;subjectKey?:string|null;storyKey?:string|null};
const short=(bucket:number)=>bucket<3;
// A stable superficial shape is used only as a repetition penalty, not as an
// adjudication rule. Generic "Will" is not itself a prediction structure.
export function predictionShape(text:string):string {
  const t=text.toLowerCase();
  if(/\b(record|all.time|first ever|consecutive|repeat as)\b/.test(t))return "record";
  if(/\b(more than|less than|at least|at most|under|over|exceed|reach \d|double digits|combine for)\b/.test(t))return "threshold";
  if(/\b(remain|still|return|regain|lose its|drop out|overtake|revers|change|reinstat)\w*/.test(t))return "change";
  if(/\b(beat|defeat|outperform|outsell|win|knock out|keep .+ from scoring)\b/.test(t))return "contest";
  if(/\b(release|launch|roll out|debut|unveil|introduce|open)\b/.test(t))return "milestone";
  if(/\b(vote|approve|pass|sign|ban|rule|tariff|elect|resign|announce|declare)\w*/.test(t))return "decision";
  return "event";
}
const stop=new Set("will would can could does do did is are has have had the a an of in on to for from with by before after within at this next last today tonight tomorrow week weeks day days month months year years monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december jan feb mar apr jun jul aug sep sept oct nov dec".split(" "));
function tokens(text:string){return new Set(text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/\d+(?:[.,]\d+)?/g," ").split(/[^\p{L}]+/u).filter(t=>t.length>2&&!stop.has(t)));}
export function nearDuplicate(a:string,b:string):boolean {
  const x=tokens(a),y=tokens(b),common=[...x].filter(t=>y.has(t)).length;
  return (common>=3 && common/Math.max(x.size,y.size)>=.72)||(common>=2&&common===x.size&&common===y.size);
}
function repeatedSubject(a:MixCard,b:Exposure) {
  if(a.storyKey&&b.storyKey&&a.storyKey.toLowerCase()===b.storyKey.toLowerCase())return true;
  if(a.subjectKey&&b.subjectKey&&a.subjectKey.toLowerCase()===b.subjectKey.toLowerCase())return true;
  return nearDuplicate(a.text,b.text);
}
export function selectMixed<T extends MixCard>(cards:T[], history:Exposure[], totalSeen:number, limit:number, now:Date, weights:readonly number[], seed:string): T[] {
  const chosen:T[]=[], seen=[...history]; // chronological, most recent last
  const pool=cards.filter(q=>usableBucket(q,now)!==null);
  for(let i=0;i<limit&&pool.length;i++){
    const n=totalSeen+i, pos=n%10, cycle=n%20;
    const targetShort=weights.slice(0,3).reduce((a,b)=>a+b,0);
    const band=Math.floor(cycle/10), wanted=Math.round((band+1)*targetShort/10)-Math.round(band*targetShort/10);
    const block=seen.slice(seen.length-pos); // slice(length) for first slot
    const shortUsed=block.filter(x=>short(x.bucket)).length;
    const longUsed=block.length-shortUsed, shortLeft=wanted-shortUsed, longLeft=10-wanted-longUsed;
    const trailingLong=seen.slice(-2).reverse().findIndex(x=>short(x.bucket));
    const longRun=trailingLong<0?Math.min(2,seen.length):trailingLong;
    const onboard=n<3&&!seen.some(x=>x.bucket===0)&&pool.some(q=>usableBucket(q,now)===0);
    // Prefer the group still owed by the current ten-card block. If both
    // remain, use a seeded choice while leaving enough shorts to break long runs.
    let wantShort=shortLeft>0&&(longLeft<=0||longRun>=2||hash(seed+":"+n)%Math.max(1,shortLeft+longLeft)<shortLeft);
    if(longRun>=2)wantShort=true;
    if(!wantShort&&longLeft<=0&&shortLeft>0)wantShort=true;
    if(wantShort&&shortLeft>0&&longLeft>2*shortLeft-longRun)wantShort=false;
    if(longRun>=2)wantShort=true;
    if(onboard)wantShort=true;
    const group=pool.filter(q=>short(usableBucket(q,now)!)===wantShort);
    // A shortage must not reduce the actual daily play cap or hide eligible
    // cards. The admin supply report exposes these missing duration buckets.
    const available=onboard?pool.filter(q=>usableBucket(q,now)===0):group.length?group:pool;
    const quotas=quotaCounts(20,weights);
    const cycleHistory=seen.slice(seen.length-cycle);
    const counts=quotas.map((_,b)=>cycleHistory.filter(x=>x.bucket===b).length);
    const recent=seen.slice(-4);
    const ranked=available.map(q=>{
      const b=usableBucket(q,now)!;
      const deficit=quotas[b]-counts[b];
      const shape=predictionShape(q.text);
      const penalty=recent.reduce((sum,x,j)=>sum+(x.category===q.category?3+j:0)+(predictionShape(x.text)===shape?1+j/2:0)+(repeatedSubject(q,x)?20:0),0);
      return {q,score:(deficit>0?100:0)+deficit*4-penalty+(hash(seed+":"+n+":"+q.id)%1000)/1000};
    }).sort((a,b)=>b.score-a.score);
    const q=ranked[0].q,bucket=usableBucket(q,now)!;
    chosen.push(q);seen.push({...q,bucket});
    pool.splice(pool.findIndex(x=>x.id===q.id),1);
  }
  return chosen;
}

// Supply is measured separately from player delivery. Scheduled and draft
// inventory is classified at its proposed release (or now if overdue).
export type SupplyQuestion = {publishDate:Date;resolutionDate:Date;closesToPredictionsAt:Date|null};
export function inventoryMix(live:SupplyQuestion[], reserve:SupplyQuestion[], now:Date, dailyTarget:number, reserveTarget:number, weights:readonly number[]) {
  const open=weights.map(()=>0), buffered=weights.map(()=>0);
  let beyond=0;
  for(const q of live){
    const b=usableBucket(q,now);if(b!==null)open[b]++;else if(+q.resolutionDate-+now>DURATION_LIMITS[4])beyond++;
  }
  for(const q of reserve){
    const reference=new Date(Math.max(+now,+q.publishDate));
    const b=usableBucket(q,reference);if(b!==null)buffered[b]++;
  }
  const target=quotaCounts(dailyTarget+reserveTarget,weights);
  const daily=quotaCounts(dailyTarget,weights);
  const rows=DURATION_LABELS.map((label,i)=>({bucket:i as DurationBucket,label,weight:weights[i],open:open[i],reserve:buffered[i],target:target[i],dailyTarget:daily[i],gap:Math.max(0,target[i]-open[i]-buffered[i])}));
  return {rows,beyond};
}
export function replenishmentBuckets(mix:ReturnType<typeof inventoryMix>,max:number):DurationBucket[]{
  const remaining=mix.rows.map(x=>({...x}));
  const selected:DurationBucket[]=[];
  while(selected.length<max){
    const needy=remaining.filter(x=>x.gap>0).sort((a,b)=>
      Number(b.open<b.dailyTarget)-Number(a.open<a.dailyTarget)||
      b.gap/Math.max(1,b.target)-a.gap/Math.max(1,a.target)||
      b.weight-a.weight||a.bucket-b.bucket);
    if(!needy.length)break;
    selected.push(needy[0].bucket);needy[0].gap--;
  }
  return selected;
}
