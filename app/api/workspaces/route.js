import {admin} from '../../../lib/supabase.js';
import {realIdentity} from '../../../lib/session.js';
import {parseEmails,isUuid} from '../../../lib/workspace.mjs';
import {json,failure,sameOrigin} from '../../../lib/http.js';
export async function POST(request){
 if(!sameOrigin(request))return failure('Invalid request origin.',403);
 try{
 const actor=await realIdentity();if(!actor)return failure('Sign in with Google first.',401);
 const {action,workspaceId,input={}}=await request.json();
 if(!['create','rename','delete','invite','update-member','remove-member','leave','display-name'].includes(action))return failure('Invalid action.',400);
 if(action!=='create'&&!isUuid(workspaceId))return failure('Choose a workspace.',400);
 const payload={...input};
 if(action==='create')payload.displayName=actor.name;
 if(action==='invite'){payload.emails=parseEmails(input.text);delete payload.text;if(!payload.emails.length)return failure('Enter at least one valid email address.',400);}
 if(['update-member','remove-member'].includes(action)&&!isUuid(payload.memberId))return failure('Choose a member.',400);
 for(const k of ['name','department','title'])if(k in payload&&(typeof payload[k]!=='string'||payload[k].trim().length>100))return failure('Member labels must be 100 characters or fewer.',400);
 const {data,error}=await admin().rpc('manage_real_workspace',{p_actor:actor.email,p_action:action,p_workspace:action==='create'?null:workspaceId,p_input:payload});
 if(error)return failure('Workspace could not be updated. Please retry.',503);
 if(data.error)return failure(data.error,data.error.includes('denied')||data.error.startsWith('Only managers')?403:400);
 return json(data);
 }catch{return failure('Unable to update workspace.',503);}
}
