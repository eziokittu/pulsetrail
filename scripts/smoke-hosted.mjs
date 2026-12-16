import assert from 'node:assert/strict';
import {monthNow} from '../lib/domain.mjs';
const base=new URL(process.env.PULSETRAIL_URL||'http://localhost:3070');
const ai=process.argv.includes('--ai');
class BrowserSession {
  cookie=new Map();
  async request(path, opts={}){
    const headers={'cookie':[...this.cookie].map(([k,v])=>k+'='+v).join(';'),...opts.headers};
    if(opts.body!==undefined){headers.origin=base.origin;headers['content-type']='application/json';}
    const res=await fetch(new URL(path,base),{method:opts.body===undefined?'GET':'POST',body:opts.body===undefined?undefined:JSON.stringify(opts.body),headers,redirect:'manual',signal:AbortSignal.timeout(40000)});
    for(const jar of res.headers.getSetCookie()){const pair=jar.split(';')[0];const at=pair.indexOf('=');if(at<0)continue;const name=pair.slice(0,at),value=pair.slice(at+1);if(!value||/max-age=0/i.test(jar))this.cookie.delete(name);else this.cookie.set(name,value);}
    const body=await res.text();let data;try{data=JSON.parse(body)}catch{data=body}
    return {status:res.status,data,headers:res.headers};
  }
}
const good=(r,desc)=>{assert.equal(r.status,200,desc+' HTTP '+r.status+' '+JSON.stringify(r.data).slice(0,300));return r.data};
const check=(name,fn)=>{fn();console.log('PASS '+name)};
const session=new BrowserSession(), stranger=new BrowserSession();
const root=await session.request('/');check('public page rendered',()=>assert.equal(root.status,200));
let result=await session.request('/api/reviews');check('unauthenticated reviews denied',()=>assert.equal(result.status,401));
good(await session.request('/api/session',{body:{action:'demo',role:'manager'}}),'manager login');
let me=good(await session.request('/api/session'),'manager session');check('20 fictional employees, manager role',()=>{assert.equal(me.employees.length,20);assert.equal(me.session.role,'manager');});
let rows=good(await session.request('/api/reviews'),'initial reviews').reviews;const month=monthNow(),employee=me.employees.find(e=>!rows.some(r=>r.employee_id===e.id&&r.review_month.startsWith(month)))||me.employees[0];
const draft={employee_id:employee.id,month,output_quality:4,attendance:3,teamwork:5,comment:'Fictional smoke test: delivered the agreed sample task; document next steps during the next check-in.'};
let invalid=await session.request('/api/reviews',{body:{...draft,output_quality:6}});check('out-of-range rating rejected',()=>assert.equal(invalid.status,400));
const saved=good(await session.request('/api/reviews',{body:draft}),'create review').review;
const modified={...draft,comment:'Fictional smoke test update: delivered the agreed sample task; record a specific example next month.'};
const edited=good(await session.request('/api/reviews',{body:modified}),'update review').review;
check('review upsert maintains unique ID',()=>{assert.equal(saved.id,edited.id);assert.equal(edited.comment,modified.comment)});
if(ai){
 const coach=good(await session.request('/api/coach',{body:{...modified,consent:true}}),'AI feedback coach');
 check('AI tone and feedback response validated',()=>{assert.ok(coach.feedback);assert.ok(coach.nextStep);assert.ok(coach.toneReason);assert.ok(['Constructive','Direct','Needs care','Unclear'].includes(coach.tone))});
 const insights=good(await session.request('/api/insights',{body:{month,consent:true}}),'AI aggregate insight');
 check('AI analytics response validated',()=>{assert.ok(insights.summary);assert.ok(insights.limitation);assert.ok(insights.processNextStep)});
}
good(await session.request('/api/session',{body:{action:'switch',role:'employee',employeeId:employee.id}}),'employee switch');
rows=good(await session.request('/api/reviews'),'employee history').reviews;
check('employee sees selected identity and updated feedback only',()=>{assert.ok(rows.length);assert.ok(rows.every(r=>r.employee_id===employee.id));assert.ok(rows.some(r=>r.id===edited.id&&r.comment===modified.comment))});
result=await session.request('/api/reviews',{body:modified});check('employee cannot write reviews',()=>assert.equal(result.status,403));
result=await session.request('/api/insights',{body:{month,consent:true}});check('employee cannot use manager aggregate AI',()=>assert.equal(result.status,403));
good(await stranger.request('/api/session',{body:{action:'demo',role:'manager'}}),'separate demo');
rows=good(await stranger.request('/api/reviews'),'separate demo reviews').reviews;
check('independent workspace does not contain smoke-test ID',()=>assert.ok(!rows.some(r=>r.id===edited.id)));
good(await session.request('/api/session',{body:{action:'logout'}}),'logout');
me=good(await session.request('/api/session'),'post-logout session');check('logout clears session',()=>assert.equal(me.session,null));
const oauth=await session.request('/auth/google');check('Google OAuth PKCE redirect prepared',()=>{assert.ok([302,303,307,308].includes(oauth.status));const url=new URL(oauth.headers.get('location'),base);assert.equal(url.searchParams.get('provider'),'google');assert.ok(url.searchParams.get('code_challenge'));assert.equal(url.searchParams.get('redirect_to'),base.origin+'/auth/callback')});
console.log('Hosted API smoke test passed'+(ai?' including Gemini':' (AI not exercised; add --ai)')+'. Interactive Google consent/callback and visual testing are separate.');

