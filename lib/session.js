import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
import {cookies} from 'next/headers';
import {admin,getGoogleUser,ensureWorkspace} from './supabase.js';
import {configurationError} from './workspace-errors.mjs';
import {isUuid} from './workspace.mjs';
const COOKIE='pt-session',DEMO_COOKIE='pt-demo';
const AGE=60*60*24*7;
function secret(){const key=process.env.SESSION_SECRET;if(!key||key.length<32)throw configurationError('missing_session_secret');return key;}
function sign(payload){const body=Buffer.from(JSON.stringify(payload)).toString('base64url');return body+'.'+createHmac('sha256',secret()).update(body).digest('base64url');}
function parse(token){try{const [body,mac,extra]=token.split('.');if(!body||!mac||extra)return null;const expected=createHmac('sha256',secret()).update(body).digest(),actual=Buffer.from(mac,'base64url');if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return null;const p=JSON.parse(Buffer.from(body,'base64url').toString());return p.exp>Date.now()?p:null;}catch{return null;}}
export const demoRequest=request=>request&&new URL(request.url).searchParams.get('mode')==='demo';
async function raw(demo=false){return parse((await cookies()).get(demo?DEMO_COOKIE:COOKIE)?.value||'');}
async function set(p){(await cookies()).set(p.mode==='demo'?DEMO_COOKIE:COOKIE,sign({...p,exp:Date.now()+AGE*1000}),{httpOnly:true,sameSite:'lax',secure:process.env.APP_URL?.startsWith('https://'),path:'/',maxAge:AGE});}
export async function realIdentity(){
 const u=await getGoogleUser();
 if(!u?.id||!u.email||!u.email_confirmed_at)return null;
 return {mode:'google',owner:'google:'+u.id,email:u.email.toLowerCase(),name:u.user_metadata?.full_name||u.email};
}
export async function workspacesFor(email){
 const {data,error}=await admin().from('workspace_members').select('id,name,role,workspace_id,workspaces!inner(id,name,created_at)').eq('email',email).order('created_at');
 if(error)throw new Error('Could not load workspaces. Complete the database migration.');
 return data.map(m=>({id:m.workspace_id,name:m.workspaces.name,role:m.role,memberId:m.id,displayName:m.name}));
}
export async function session(request){
 if(demoRequest(request)){const p=await raw(true);return p?.mode==='demo'?p:null;}
 const p=await realIdentity();if(!p)return null;
 const workspaces=await workspacesFor(p.email);
 const wanted=request?new URL(request.url).searchParams.get('workspace'):null;
 const active=wanted?workspaces.find(w=>w.id===wanted):workspaces[0];
 return {...p,workspaces,workspace:active?.id||null,role:active?.role||null,employeeId:active?.memberId||null,displayName:active?.displayName||p.name};
}
export async function createSession({mode,role='manager',employeeId=null}){
 secret();
 if(mode==='google'){const identity=await realIdentity();if(!identity)throw Error('Google session expired.');await set(identity);return identity;}
 const prior=await raw(true),owner=prior?.mode==='demo'?prior.owner:'demo:'+randomUUID();
 const workspace=await ensureWorkspace(owner),p={owner,workspace,mode:'demo',name:'Demo workspace',role,employeeId:role==='employee'?employeeId:null};
 await set(p);return p;
}
export async function changeRole(role,employeeId){
 const p=await raw(true);if(p?.mode!=='demo')return null;
 const next={...p,role,employeeId:role==='employee'?employeeId:null};await set(next);return next;
}
export async function clearSession(demo=false){(await cookies()).delete(demo?DEMO_COOKIE:COOKIE);}
export const publicSession=p=>p?{mode:p.mode,name:p.name,displayName:p.displayName||p.name,role:p.role,employeeId:p.employeeId,workspace:p.workspace,workspaces:p.workspaces||[]}:null;
export async function roster(s){
 if(!s?.workspace)return [];
 const db=admin();
 let query=s.mode==='demo'?db.from('employees').select('id,name,department,title').order('id'):db.from('workspace_members').select(s.role==='manager'?'id,name,email,role,department,title':'id,name,department,title').eq('workspace_id',s.workspace).order('name');
 if(s.mode!=='demo'&&s.role!=='manager')query=query.eq('id',s.employeeId);
 const {data,error}=await query;if(error)throw Error('Unable to load team.');return data;
}
