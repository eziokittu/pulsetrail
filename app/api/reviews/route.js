import {admin} from '../../../lib/supabase.js';
import {session} from '../../../lib/session.js';
import {validateReview} from '../../../lib/domain.mjs';
import {json,failure,sameOrigin} from '../../../lib/http.js';
export const dynamic='force-dynamic';
export async function GET() {
  try {
    const s=await session();
    if(!s?.role)return failure('Sign in and select a role.',401);
    let query=admin().from('reviews').select('id,employee_id,review_month,output_quality,attendance,teamwork,comment,created_at,updated_at').eq('workspace_id',s.workspace).order('review_month',{ascending:false}).order('employee_id');
    if(s.role==='employee')query=query.eq('employee_id',s.employeeId);
    const {data,error}=await query;
    if(error)return failure('Unable to load performance reviews.');
    return json({reviews:data});
  }catch{return failure('Unable to load review history.');}
}
export async function POST(request) {
  if(!sameOrigin(request))return failure('Invalid request origin.',403);
  try {
    const s=await session();if(s?.role!=='manager')return failure('Only managers can save reviews.',403);
    const input=await request.json(),validation=validateReview(input);
    if(validation)return failure(validation,400);
    const row={workspace_id:s.workspace,employee_id:input.employee_id,review_month:input.month+'-01',output_quality:input.output_quality,attendance:input.attendance,teamwork:input.teamwork,comment:input.comment.trim(),updated_at:new Date().toISOString()};
    const {data,error}=await admin().from('reviews').upsert(row,{onConflict:'workspace_id,employee_id,review_month'}).select('id,employee_id,review_month,output_quality,attendance,teamwork,comment,created_at,updated_at').single();
    if(error)return failure('Review could not be saved. Please retry.');
    return json({review:data});
  }catch{return failure('Unable to save review.');}
}
