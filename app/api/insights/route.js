import {admin} from '../../../lib/supabase.js';
import {session,roster} from '../../../lib/session.js';
import {validMonth} from '../../../lib/domain.mjs';
import {makeAnalytics,aiAggregate} from '../../../lib/analytics.mjs';
import {makeAnnualAppraisal,annualAiAggregate,validYear,MIN_AI_COHORT} from '../../../lib/appraisal.mjs';
import {generateGemini,hasText,logGeminiFailure} from '../../../lib/gemini.js';
import {json,failure,sameOrigin} from '../../../lib/http.js';
import {createHash} from 'node:crypto';

export const maxDuration=60;
const keys=['summary','observation','limitation','processNextStep'];
// Best-effort instance cache for repeated aggregate snapshots. Database quota remains authoritative across instances.
const cached=new Map(),inFlight=new Map();
const monthlyPrompt='You explain team-level review process metrics to a manager. Only use the provided aggregate numbers. Describe review completion, rating distribution or changes from prior month with sample sizes and missing-data caveats. Do not rank or judge employees or departments, infer causation or traits, recommend hiring, firing, pay, promotions or other personnel decisions, or invent facts. Recommend a practical review-process improvement such as completing missing check-ins, calibrating rating criteria, or discussing examples. Distinguish averages among submitted reviews from the entire team. Return concise JSON: summary, observation, limitation, processNextStep (all strings), under 160 words total.';
const annualPrompt='You explain annual performance-review evidence to a manager using only anonymous workspace-level statistics. Explain the spread between the highest submitted average, median and mean, and the number sharing the highest submitted score. Discuss eligible members, coverage and dimensional patterns without naming, identifying, judging or ranking individuals, inventing scores, inferring personal traits or making pay, promotion, hiring or termination recommendations. Highlight missing months, varying role scope and current-roster limitations. Suggest a concrete calibration or documentation step for a human appraisal. Return concise JSON: summary, observation, limitation, processNextStep (all strings), under 160 words total.';
export async function POST(request){
 if(!sameOrigin(request))return failure('Invalid request origin.',403);
 try{
  const s=await session(request);if(s?.role!=='manager')return failure('Only managers can request team insights.',403);
  const input=await request.json(),annual=input?.period==='annual';
  if(!input||(!annual&&input.period&&input.period!=='monthly')||!(annual?validYear(input.year):validMonth(input.month))||(input.automatic!==true&&input.consent!==true))return failure('Choose a valid review period and enable aggregate analysis.',400);
  const db=admin();
  const [members,reviewRows]=await Promise.all([roster(s),db.from(s.mode==='demo'?'reviews':'member_reviews').select('employee_id,review_month,output_quality,attendance,teamwork').eq('workspace_id',s.workspace)]);
  if(reviewRows.error)return failure('Unable to load analytics.',503);
  let payload,prompt;
  if(annual){
   const annualData=makeAnnualAppraisal(members,reviewRows.data,input.year);
   if(annualData.eligible<MIN_AI_COHORT)return failure('Annual Gemini analysis needs at least three members with three reviewed months each.',400);
   payload=annualAiAggregate(annualData);prompt=annualPrompt;
  }else{
   const analytics=makeAnalytics(members,reviewRows.data,input.month);
   if(analytics.current.reviewed<MIN_AI_COHORT)return failure('Complete reviews for at least three members before sending aggregate metrics to Gemini.',400);
   payload=aiAggregate(analytics);prompt=monthlyPrompt;
  }
  const day=new Date().toISOString().slice(0,10),digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex'),cacheKey=[s.workspace,annual?'annual':'monthly',day,digest].join('|');
  for(const [k,v] of cached)if(v.expires<=Date.now())cached.delete(k);
  if(cached.has(cacheKey))return json(cached.get(cacheKey).body);
  if(!inFlight.has(cacheKey)){
   const pending=(async()=>{
    const {result,model}=await generateGemini(s.workspace,prompt,payload);
    if(!hasText(result,keys))throw Object.assign(Error('The AI returned an incomplete summary.'),{status:502});
    const body={...Object.fromEntries(keys.map(k=>[k,result[k]])),model,period:annual?'annual':'monthly',...(annual?{year:input.year}:{month:input.month})};
    if(cached.size>=100)cached.delete(cached.keys().next().value);
    cached.set(cacheKey,{body,expires:Date.now()+24*60*60*1000});
    return body;
   })();
   inFlight.set(cacheKey,pending);
   pending.then(()=>inFlight.delete(cacheKey),()=>inFlight.delete(cacheKey));
  }
  return json(await inFlight.get(cacheKey));
 }catch(e){logGeminiFailure('insights',e);return failure(e.status?e.message:'AI insights could not be generated. Your analytics remain available.',e.status||503);}
}
