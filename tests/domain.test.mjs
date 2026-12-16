import test from 'node:test';import assert from 'node:assert/strict';import {validateReview,monthNow,average,validMonth} from '../lib/domain.mjs';
const good={employee_id:1,month:monthNow(),output_quality:4,attendance:5,teamwork:3,comment:'Consistent delivery.'};
test('valid review and average',()=>{assert.equal(validateReview(good),null);assert.equal(average(good),4)});
test('score validation',()=>{for(const n of [0,6,2.2,'4',null])assert.ok(validateReview({...good,attendance:n}));});
test('employee and month boundaries',()=>{assert.ok(validateReview({...good,employee_id:21}));assert.equal(validMonth('2025-13'),false);assert.equal(validMonth('2999-01'),false)});
test('optional and bounded comment',()=>{assert.equal(validateReview({...good,comment:' '}),null);assert.equal(validateReview({...good,comment:''}),null);assert.ok(validateReview({...good,comment:'x'.repeat(1501)}));});

test('real reviews require workspace member UUIDs',()=>{const id='d2719d17-4916-4a0e-a5cf-fbbf7fefa807';assert.equal(validateReview({...good,employee_id:id},'google'),null);assert.ok(validateReview(good,'google'));assert.ok(validateReview({...good,employee_id:id},'demo'));});
