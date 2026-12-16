import test from 'node:test';
import assert from 'node:assert/strict';
import {parseEmails,localTone,isUuid} from '../lib/workspace.mjs';
test('CSV and pasted emails normalized, de-duplicated in input order',()=>{
 assert.deepEqual(parseEmails('name,email\nAlice,ALICE@example.com\nBob,bob@example.com; alice@example.com\ninvalid\nPerson <third@gmail.com>'),['alice@example.com','bob@example.com','third@gmail.com']);
});
test('bulk parsing retains more than ten unique addresses for server-side skip and cap',()=>{
 const list=Array.from({length:15},(_,i)=>'person'+i+'@example.com');
 assert.deepEqual(parseEmails(list.join('\n')),list);
});
test('tone fallback distinguishes positive, neutral, negative and missing feedback',()=>{
 assert.equal(localTone('Excellent and reliable work.').tone,'Positive');
 assert.equal(localTone('Missed deadlines and poor quality.').tone,'Negative');
 assert.equal(localTone('The meeting took place.').tone,'Neutral');
 assert.equal(localTone('').tone,null);
 assert.equal(localTone('Good work').tone_source,'Local');
});
test('workspace UUID validation',()=>{assert.equal(isUuid('d2719d17-4916-4a0e-a5cf-fbbf7fefa807'),true);assert.equal(isUuid('invalid'),false)});
