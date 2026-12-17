import {createHash,randomBytes} from 'node:crypto';
import {cookies} from 'next/headers';
import {configurationError} from './workspace-errors.mjs';
const config=()=>{const url=process.env.SUPABASE_URL; if(!url)throw configurationError('missing_database_url');return url.replace(/\/$/,'');};
function headers(key,token) {
  if(!key)throw Error('Supabase key not configured.');
  const head={'apikey':key,'Content-Type':'application/json'};
  if(token)head.Authorization='Bearer '+token;
  else if(key.startsWith('eyJ'))head.Authorization='Bearer '+key;
  return head;
}
async function execute(path,method,body,key,token,moreHeaders={}) {
  const res=await fetch(config()+path,{method,headers:{...headers(key,token),...moreHeaders},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!res.ok){return {data:null,error:{status:res.status,message:'Supabase request failed ('+res.status+').'}};}
  const text=await res.text();
  return {data:text?JSON.parse(text):null,error:null};
}
// Minimal server-only PostgREST adapter. Never export privileged credentials to browser code.
class Query {
  constructor(table,key){this.path='/rest/v1/'+table;this.key=key;this.params=new URLSearchParams();this.method='GET';this.extra={};}
  select(cols){this.params.set('select',cols);if(this.method==='POST')this.extra.Prefer='resolution=merge-duplicates,return=representation';return this;}
  order(col,{ascending=true}={}){const value=col+'.'+(ascending?'asc':'desc');this.params.set('order',this.params.has('order')?this.params.get('order')+','+value:value);return this;}
  eq(col,value){this.params.set(col,'eq.'+value);return this;}
  upsert(row,{onConflict}){this.method='POST';this.body=row;this.params.set('on_conflict',onConflict);this.extra.Prefer='resolution=merge-duplicates,return=representation';return this;}
  update(row){this.method='PATCH';this.body=row;this.extra.Prefer='return=minimal';return this;}
  single(){this.extra.Accept='application/vnd.pgrst.object+json';return this;}
  then(resolve,reject){return execute(this.path+'?'+this.params.toString(),this.method,this.body,this.key,null,this.extra).then(resolve,reject);}
}
export function admin() {
  const key=process.env.SUPABASE_SECRET_KEY;
  if(!key)throw configurationError('missing_database_key');
  return {from:table=>new Query(table,key),rpc:(name,payload)=>execute('/rest/v1/rpc/'+name,'POST',payload,key)};
}
const options={httpOnly:true,sameSite:'lax',secure:process.env.APP_URL?.startsWith('https://'),path:'/'};
const access='pt-access',refresh='pt-refresh',verifierName='pt-pkce';
export async function authClient() {
  const store=await cookies(), key=process.env.SUPABASE_PUBLISHABLE_KEY;
  if(!key)throw configurationError('missing_auth_key');
  const authReq=(path,method='GET',body,token)=>execute('/auth/v1/'+path,method,body,key,token);
  const saveTokens=data=>{
    store.set(access,data.access_token,{...options,maxAge:Math.max(60,data.expires_in||3600)});
    store.set(refresh,data.refresh_token,{...options,maxAge:60*60*24*7});
  };
  return {auth:{
    async signInWithOAuth({provider,options:opts}){
      const verifier=randomBytes(48).toString('base64url');
      const challenge=createHash('sha256').update(verifier).digest('base64url');
      store.set(verifierName,verifier,{...options,maxAge:600});
      const url=new URL(config()+'/auth/v1/authorize');
      url.searchParams.set('provider',provider);url.searchParams.set('redirect_to',opts.redirectTo);
      url.searchParams.set('code_challenge',challenge);url.searchParams.set('code_challenge_method','s256');
      return {data:{url:url.toString()},error:null};
    },
    async exchangeCodeForSession(code){
      const verifier=store.get(verifierName)?.value;store.delete(verifierName);
      if(!verifier)return {data:null,error:Error('Missing PKCE verifier.')};
      const {data,error}=await authReq('token?grant_type=pkce','POST',{auth_code:code,code_verifier:verifier});
      if(!error)saveTokens(data);
      return {data,error};
    },
    async getUser(){
      let token=store.get(access)?.value;
      let result=token?await authReq('user','GET',undefined,token):{error:{status:401}};
      if(result.error?.status===401){
        const rt=store.get(refresh)?.value;
        if(!rt)return {data:{user:null},error:result.error};
        const renewed=await authReq('token?grant_type=refresh_token','POST',{refresh_token:rt});
        if(renewed.error)return {data:{user:null},error:renewed.error};
        saveTokens(renewed.data);token=renewed.data.access_token;
        result=await authReq('user','GET',undefined,token);
      }
      return {data:{user:result.data||null},error:result.error};
    },
    async signOut(){
      const token=store.get(access)?.value;
      try{if(token)await authReq('logout?scope=local','POST',undefined,token);}finally{store.delete(access);store.delete(refresh);store.delete(verifierName);}
      return {error:null};
    }
  }};
}
export async function getGoogleUser() {
  try{const client=await authClient();const {data,error}=await client.auth.getUser();return error?null:data.user;}catch{return null;}
}
export async function ensureWorkspace(owner) {
  const {data,error}=await admin().rpc('ensure_workspace',{p_owner:owner});
  if(error||!data)throw configurationError('workspace_initialization_failed',error?.status);
  return data;
}
