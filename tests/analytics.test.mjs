import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeAnalytics,shiftMonth,aiAggregate} from '../lib/analytics.mjs';
const employees=[{id:1,department:'Ops',name:'Fictional one'},{id:2,department:'Ops',name:'Fictional two'},{id:3,department:'IT',name:'Fictional three'}];
const r=(id,month,q,a,t)=>({employee_id:id,review_month:month+'-01',output_quality:q,attendance:a,teamwork:t,comment:'Do not transmit this text'});
test('coverage, dimensional means, distribution and prior month',()=>{
  const data=makeAnalytics(employees,[r(1,'2026-12',4,5,3),r(2,'2026-12',2,4,3),r(1,'2026-11',3,3,3),r(99,'2026-12',5,5,5)],'2026-12');
  assert.equal(data.current.reviewed,2);assert.equal(data.completion,67);
  assert.equal(data.current.average,3.5);assert.equal(data.prior.average,3);assert.equal(data.change,.5);
  assert.deepEqual(data.scores.map(x=>x.average),[3,4.5,3]);assert.deepEqual(data.distribution.map(x=>x.count),[0,1,2,2,1]);
  assert.deepEqual(data.departments,[{department:'IT',total:1,reviewed:0},{department:'Ops',total:2,reviewed:2}]);
  assert.equal(data.ratingCount,6);
});
test('no ratings or changes fabricated for empty months',()=>{
  const data=makeAnalytics(employees,[],'2026-01');assert.equal(data.current.average,null);assert.equal(data.change,null);assert.equal(data.completion,0);assert.equal(data.trend[0].month,'2025-08');assert.equal(shiftMonth('2026-01',-1),'2025-12');
});
test('AI payload omits person identifiers, comments and departmental groups',()=>{
  const aggregate=JSON.stringify(aiAggregate(makeAnalytics(employees,[r(1,'2026-12',4,5,3)],'2026-12')));
  for(const excluded of ['name','employee_id','comment','Do not transmit','departments','Ops'])assert.ok(!aggregate.includes(excluded),excluded);
});
test('AI suppresses rating details for cohorts smaller than three',()=>{
 const a=aiAggregate(makeAnalytics(employees,[r(1,'2026-12',4,5,3),r(2,'2026-12',3,4,4)],'2026-12'));
 assert.equal(a.current.average,null);assert.deepEqual(a.scores,[]);assert.deepEqual(a.distribution,[]);
});
