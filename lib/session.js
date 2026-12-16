import {createHmac,timingSafeEqual,randomUUID} from 'node:crypto';
import {cookies} from 'next/headers';
import {getGoogleUser,ensureWorkspace} from './supabase.js';
import {configurationError} from './workspace-errors.mjs';
const COOKIE='pt-session';
const AGE=60*60*24*7;
function secret() {
  const key=process.env.SESSION_SECRET;
  if(!key||key.length<32) throw configurationError('missing_session_secret');
  return key;
}
function sign(payload) {
  const body=Buffer.from(JSON.stringify(payload)).toString('base64url');
  return body+'.'+createHmac('sha256',secret()).update(body).digest('base64url');
}
function parse(token) {
  try {
    const [body,mac,extra]=token.split('.');
    if(!body||!mac||extra) return null;
    const expected=createHmac('sha256',secret()).update(body).digest();
    const actual=Buffer.from(mac,'base64url');
    if(actual.length!==expected.length||!timingSafeEqual(actual,expected)) return null;
    const p=JSON.parse(Buffer.from(body,'base64url').toString());
    return p.exp>Date.now() && ['manager','employee',null].includes(p.role) ? p:null;
  } catch{return null;}
}
async function raw() {const store=await cookies();return parse(store.get(COOKIE)?.value||'');}
export async function session() {
  const p=await raw();
  if(!p)return null;
  if(p.mode==='google') { const u=await getGoogleUser(); if(!u||p.owner!=='google:'+u.id)return null; }
  return p;
}
async function set(p) {
  const store=await cookies();
  store.set(COOKIE,sign({...p,exp:Date.now()+AGE*1000}),{httpOnly:true,sameSite:'lax',secure:process.env.APP_URL?.startsWith('https://'),path:'/',maxAge:AGE});
}
export async function createSession({mode,role=null,employeeId=null}) {
  secret(); // Fail before writing a workspace if sessions cannot be securely signed.
  const prior=await session();
  let owner, name;
  if(mode==='google') {
    const user=await getGoogleUser(); if(!user)throw new Error('Google session expired.');
    owner='google:'+user.id; name=user.user_metadata?.full_name||user.email||'Google user';
  } else {mode='demo';owner=prior?.mode==='demo'?prior.owner:'demo:'+randomUUID();name='Demo workspace';}
  const workspace=await ensureWorkspace(owner);
  const p={owner,workspace,mode,name,role,employeeId:role==='employee'?employeeId:null};
  await set(p); return p;
}
export async function changeRole(role,employeeId) {
  const p=await session();if(!p) return null;
  const next={...p,role,employeeId:role==='employee'?employeeId:null};await set(next);return next;
}
export async function clearSession() {(await cookies()).delete(COOKIE);}
export const publicSession=p=>p?{mode:p.mode,name:p.name,role:p.role,employeeId:p.employeeId}:null;
