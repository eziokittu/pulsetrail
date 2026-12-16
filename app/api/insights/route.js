import {admin} from '../../../lib/supabase.js';
import {session} from '../../../lib/session.js';
import {validMonth} from '../../../lib/domain.mjs';
import {makeAnalytics,aiAggregate} from '../../../lib/analytics.mjs';
import {generateGemini,hasText,logGeminiFailure} from '../../../lib/gemini.js';
import {json,failure,sameOrigin} from '../../../lib/http.js';

export const maxDuration=60;
export async function POST(request){
  if(!sameOrigin(request))return failure('Invalid request origin.',403);
  try{
    const s=await session();if(s?.role!=='manager')return failure('Only managers can request team insights.',403);
    const input=await request.json();
    if(!validMonth(input?.month)||input.consent!==true)return failure('Choose a valid month and confirm aggregate analysis.',400);
    const db=admin();
    const [roster,reviewRows]=await Promise.all([db.from('employees').select('id,department'),db.from('reviews').select('employee_id,review_month,output_quality,attendance,teamwork').eq('workspace_id',s.workspace)]);
    if(roster.error||reviewRows.error)return failure('Unable to load analytics.',503);
    const analytics=makeAnalytics(roster.data,reviewRows.data,input.month);
    if(!analytics.current.reviewed)return failure('No completed reviews in this month yet.',400);
    const prompt='You explain fictional team-level review process metrics to a manager. Only use the provided aggregate numbers. Describe review completion, rating distribution or changes from prior month with sample sizes and missing-data caveats. Do not rank or judge employees or departments, infer causation or traits, recommend hiring, firing, pay, promotions or other personnel decisions, or invent facts. Recommend a practical review-process improvement such as completing missing check-ins, calibrating rating criteria, or discussing examples. Distinguish averages among submitted reviews from the entire team. Return concise JSON: summary, observation, limitation, processNextStep (all strings), under 160 words total.';
    const {result,model}=await generateGemini(s.workspace,prompt,aiAggregate(analytics));
    if(!hasText(result,['summary','observation','limitation','processNextStep']))return failure('The AI returned an incomplete summary.',502);
    return json({...Object.fromEntries(['summary','observation','limitation','processNextStep'].map(k=>[k,result[k]])),model,month:input.month});
  }catch(e){logGeminiFailure('insights',e);return failure(e.status?e.message:'AI insights could not be generated. The analytics remain available.',e.status||503);}
}
