import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewScope,reviewJobKey,replaceReview,mergeFetchedReviews} from '../lib/review-jobs.mjs';
const row=(id,employee_id,review_month,updated_at,tone='Local')=>({id,employee_id,review_month,updated_at,tone_source:tone});
test('background job keys distinguish member and month, and workspace scope isolates managers',()=>{
 assert.equal(reviewJobKey(1,'2026-12-01'),'1|2026-12');
 assert.notEqual(reviewJobKey(1,'2026-11'),reviewJobKey(1,'2026-12'));
 assert.notEqual(reviewJobKey('a','2026-12'),reviewJobKey('b','2026-12'));
 assert.notEqual(reviewScope({role:'manager',mode:'google',workspace:'a',employeeId:'x'}),reviewScope({role:'manager',mode:'google',workspace:'b',employeeId:'x'}));
 assert.equal(reviewScope({role:'employee',mode:'google',workspace:'a',employeeId:'x'}),null);
});
test('completed saves replace only the matching employee/month, regardless of response order',()=>{
 const old=row('old',1,'2026-12-01','2026-12-01'),a=row('a',1,'2026-12-01','2026-12-17'),b=row('b',2,'2026-12-01','2026-12-17'),prior=row('p',1,'2026-11-01','2026-11-30');
 assert.deepEqual(replaceReview(replaceReview([old,prior],b),a),[a,b,prior]);
});
test('a fetch in flight cannot overwrite a newer save or lose refined AI tone',()=>{
 const old=row('old',1,'2026-12-01','2026-12-01'),saved=row('new',1,'2026-12-01','2026-12-17'),refined=row('new',1,'2026-12-01','2026-12-17','Gemini');
 assert.deepEqual(mergeFetchedReviews([old],[saved]),[saved]);
 assert.deepEqual(mergeFetchedReviews([refined],[saved]),[refined]);
});
