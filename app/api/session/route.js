import {authClient} from '../../../lib/supabase.js';
import {session,createSession,changeRole,clearSession,publicSession,roster,demoRequest} from '../../../lib/session.js';
import {json,failure,sameOrigin} from '../../../lib/http.js';
import {logWorkspaceFailure} from '../../../lib/workspace-errors.mjs';
export const dynamic='force-dynamic';
export async function GET(request){
 try{const s=await session(request);return json({session:publicSession(s),employees:await roster(s)});}catch(error){logWorkspaceFailure('session_load',error);return failure('Unable to load your workspace. Please retry.',503);}
}
export async function POST(request){
 if(!sameOrigin(request))return failure('Invalid request origin.',403);
 try{
  const {action,role,employeeId}=await request.json(),demo=demoRequest(request);
  if(action==='logout'){if(!demo){try{const a=await authClient();await a.auth.signOut();}catch{}}await clearSession(demo);return json({ok:true});}
  if(!demo||!['demo','switch'].includes(action))return failure('Role switching is only available in the demo.',403);
  if(!['manager','employee'].includes(role)||(role==='employee'&&(!Number.isInteger(employeeId)||employeeId<1||employeeId>20)))return failure('Choose a valid demo role.',400);
  const s=action==='demo'?await createSession({mode:'demo',role,employeeId}):await changeRole(role,employeeId);
  if(!s)return failure('Open the demo first.',401);
  return json({session:publicSession(s)});
 }catch(error){logWorkspaceFailure('session_create',error);return failure('Workspace service unavailable. Please try again shortly.',503);}
}
