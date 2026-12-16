import {admin,authClient} from '../../../lib/supabase.js';
import {session,createSession,changeRole,clearSession,publicSession} from '../../../lib/session.js';
import {json,failure,sameOrigin} from '../../../lib/http.js';
import {logWorkspaceFailure} from '../../../lib/workspace-errors.mjs';
export const dynamic='force-dynamic';
export async function GET() {
  try {
    const s=await session();
    if(!s)return json({session:null,employees:[]});
    const {data,error}=await admin().from('employees').select('id,name,department,title').order('id');
    if(error) return failure('Unable to load team.');
    return json({session:publicSession(s),employees:data});
  } catch{return failure('Unable to load workspace.');}
}
export async function POST(request) {
  if(!sameOrigin(request))return failure('Invalid request origin.',403);
  try {
    const {action,role,employeeId}=await request.json();
    if(action==='logout') {try{const a=await authClient();await a.auth.signOut({scope:'local'});}catch{} await clearSession();return json({ok:true});}
    if(!['manager','employee'].includes(role)|| (role==='employee'&&(!Number.isInteger(employeeId)||employeeId<1||employeeId>20))) return failure('Choose a valid demo role.',400);
    const s=action==='demo'?await createSession({mode:'demo',role,employeeId}):action==='switch'?await changeRole(role,employeeId):null;
    if(!s)return failure('Sign in first.',401);
    return json({session:publicSession(s)});
  }catch(error){logWorkspaceFailure('session_create',error);return failure('Workspace service unavailable. Please try again shortly or contact the administrator.',503);}
}
