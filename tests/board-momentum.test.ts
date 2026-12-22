import {test} from 'node:test';import assert from 'node:assert/strict';
import {boardMovement,boardCommentary} from '../src/lib/board-momentum';
import {participationHistory} from '../src/lib/streaks';
const now=new Date('2026-12-22T16:00:00Z');
test('movement compares resolved scores at yesterday close and leaves new entrants unknown',()=>{const m=boardMovement([{userId:'a',score:80,resolvedAt:new Date('2026-12-21T12:00Z')},{userId:'b',score:60,resolvedAt:new Date('2026-12-21T12:00Z')},{userId:'b',score:90,resolvedAt:now},{userId:'new',score:90,resolvedAt:now}],now);assert.equal(m.get('a'),-2);assert.equal(m.get('b'),1);assert.equal(m.get('new'),null)});
test('tied scores share a rank and commentary does not invent an advantage',()=>{const c=boardCommentary([{userId:'a',score:60},{userId:'b',score:60}],'a',0);assert.match(c!.body,/shared/);assert.equal(boardCommentary([{userId:'a',score:60}],'missing'),null)});
test('negative leaders still produce the actual signed-score gap',()=>{const c=boardCommentary([{userId:'a',score:-20},{userId:'b',score:-90}],'b');assert.match(c!.body,/70 Edge/)});
test('participation uses the existing ten-call local-day threshold',()=>{const dates=[...Array.from({length:10},()=>new Date('2026-12-21T18:00Z')),...Array.from({length:9},()=>now)];const h=participationHistory(dates,'America/New_York',now);assert.equal(h.best,1);assert.equal(h.week.at(-1)!.complete,false);assert.equal(h.week.at(-2)!.complete,true)});
