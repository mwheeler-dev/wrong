import test from 'node:test';
import assert from 'node:assert/strict';
import {computeCalibration,calibrationCopyFor,calibrationVerdict} from '../src/lib/calibration';
import {intellectualInsights,calibrationStatement} from '../src/lib/calibrationInsights';
const calls=(confidence:number,n:number,correct:number)=>Array.from({length:n},(_,i)=>({confidence,score:i<correct?80:-80}));
test('64% accuracy at 80% confidence is overconfidence, independent of chance',()=>{const row=computeCalibration(calls(80,100,64))[2];assert.equal(row.gap,-16);assert.equal(calibrationStatement(row).kind,'over');assert.equal(calibrationCopyFor(80,64,100).verdict.label,'Overconfident.');assert.match(calibrationVerdict([row]),/80% confidence.*64%/);});
test('all four confidence levels are retained without manufacturing 90% evidence',()=>{const rows=computeCalibration(calls(70,12,8));assert.deepEqual(rows.map(r=>r.level),[60,70,80,90]);assert.equal(rows[3].accuracy,null);});
test('sweet spot measures absolute calibration gap and requires ten calls',()=>{const result=intellectualInsights([...calls(60,10,9),...calls(70,12,8),...calls(90,2,2)]);assert.equal(result.best?.level,70);assert.equal(result.biggest?.level,60);assert.equal(result.supported,false);assert.equal(intellectualInsights(calls(80,9,9)).best,null);});
test('structured reasoning and category insights require sufficient evidence per group',()=>{const result=intellectualInsights(calls(80,10,7).map(c=>({...c,category:'Sports',reasoning:['research']})));assert.equal(result.reasoning[0].n,10);assert.equal(result.categories[0].accuracy,70);assert.equal(result.trend,null);});
