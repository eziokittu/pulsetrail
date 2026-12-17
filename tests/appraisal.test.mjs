import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeAnnualAppraisal,annualAiAggregate,localAnnualSummary,validYear} from '../lib/appraisal.mjs';
import {routeFor,pathToView} from '../lib/workspace.mjs';
const m=[{id:'A',name:'Alpha',department:'Ops'},{id:'B',name:'Beta',department:'Ops'},{id:'C',name:'Gamma',department:'IT'},{id:'D',name:'Delta',department:'IT'}];
const r=(id,mo,q,a=q,t=q,updated_at='2026-06-01')=>({employee_id:id,review_month:'2026-'+mo+'-01',output_quality:q,attendance:a,teamwork:t,updated_at,comment:'private comment'});
const rows=[...['01','02','03'].flatMap(mo=>[r('A',mo,5,4,3),r('B',mo,4),r('C',mo,3)]),r('D','01',5),r('A','07',1),r('E','01',5),r('A','01',1,1,1,'2026-01-01'),r('D','02',5,0,5)];
test('annual comparison uses equal weight, shares ties, excludes unreviewed and future months',()=>{
 const a=makeAnnualAppraisal(m,rows,2026,'2026-06');
 assert.equal(a.eligible,3);assert.equal(a.count,10);assert.equal(a.possible,24);assert.equal(a.coverage,42);
 assert.deepEqual(a.rows.map(x=>[x.member.id,x.count,x.rank,x.average]),[['A',3,1,4],['B',3,1,4],['C',3,3,3],['D',1,undefined,5]]);
 assert.equal(a.highest,4);assert.equal(a.leaders.length,2);assert.equal(a.median,4);assert.equal(a.mean,3.67);
});
test('annual payload only contains anonymous cohort summary',()=>{
 const a=makeAnnualAppraisal(m,rows,2026,'2026-06'),payload=annualAiAggregate(a);
 for(const secret of ['Alpha','Beta','Ops','private comment','employee_id','member.name'])assert.ok(!JSON.stringify(payload).includes(secret));
 assert.equal(payload.eligibleCount,3);assert.equal(payload.tiedHighest,2);assert.match(localAnnualSummary(a).limitation,/current roster/);
});
test('empty periods, past year coverage and navigation',()=>{
 const a=makeAnnualAppraisal(m,[],2025,'2026-06');assert.equal(a.highest,null);assert.equal(a.mean,null);assert.equal(a.months,12);assert.equal(a.rows.every(x=>!x.eligible),true);
 assert.equal(validYear(2027,'2026-06'),false);assert.equal(validYear(2026,'2026-06'),true);
 assert.equal(routeFor('appraisal'),'/workspace/appraisal');assert.equal(pathToView('/workspace/appraisal'),'appraisal');assert.equal(pathToView('/demo','?view=appraisal',true),'appraisal');
});
