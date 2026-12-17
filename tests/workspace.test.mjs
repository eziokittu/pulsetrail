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
import {pathToView,routeFor,departureState,inviteMessage,inviteMailto} from '../lib/workspace.mjs';
test('workspace navigation has stable paths and demo query routes',()=>{
 assert.equal(pathToView('/workspace'),'directory');
 assert.equal(pathToView('/workspace/members'),'settings');
 assert.equal(routeFor('reviews'),'/workspace/reviews');
 assert.equal(pathToView('/demo','?view=analytics',true),'analytics');
 assert.equal(routeFor('analytics',true),'/demo?view=analytics');
});
test('departure guards final manager but permits confirmed final-member deletion',()=>{
 const a={id:'a',role:'manager'},b={id:'b',role:'employee'},c={id:'c',role:'manager'};
 assert.deepEqual(departureState([a],'a','a'),{allowed:true,deletesWorkspace:true});
 assert.equal(departureState([a,b],'a','a').allowed,false);
 assert.equal(departureState([a,b,c],'a','a').allowed,true);
 assert.equal(departureState([a,b],'a','b').allowed,true);
});
test('invitation message offers direct sign-in and no acceptance; recipients are BCC',()=>{
 assert.match(inviteMessage('Engineering','https://example.com/'),/no invitation acceptance/);
 const mail=inviteMailto(['a@example.com','b@example.com'],'Engineering','https://example.com/');
 assert.match(mail,/^mailto:\?bcc=a%40example.com,b%40example.com&subject=/);
});
