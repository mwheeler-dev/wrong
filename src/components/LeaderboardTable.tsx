import Link from 'next/link';
import {formatEdge} from '@/lib/edge';
export type LeaderboardRow={userId:string;username:string;score:number;accuracy:number|null;averageConfidence:number|null;predictions:number;rank?:number;movement?:number|null};
export function LeaderboardTable({rows,highlightUserId}:{rows:LeaderboardRow[];highlightUserId?:string}){
 if(!rows.length)return null;
 return <ol className="competitive-rows" aria-label="Competitive standings">{rows.map((r,i)=><li key={r.userId} className={r.userId===highlightUserId?'is-you':''}>
 <span className="board-row-rank">{r.rank??1+rows.filter(a=>a.score>r.score).length}</span>
 <Link className="board-row-identity" href={`/players/${r.userId}`}><strong>{r.userId===highlightUserId?'You':`@${r.username}`}</strong><span>{r.accuracy==null?'Awaiting outcomes':`${r.accuracy}% accuracy`}</span></Link>
 <span className="board-row-score"><span className="rank-movement" aria-label={r.movement==null?'Historical movement unavailable':r.movement===0?'Rank unchanged':`${Math.abs(r.movement)} positions ${r.movement>0?'up':'down'}`}>{r.movement==null?'':r.movement===0?'—':`${r.movement>0?'↑':'↓'}${Math.abs(r.movement)}`}</span><strong className={r.score<0?'text-bad':''}>{formatEdge(r.score)}</strong></span>
 </li>)}</ol>;
}
