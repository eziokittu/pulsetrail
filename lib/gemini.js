import {admin} from './supabase.js';

export function geminiFailure(message,status=503,code='ai_unavailable'){return Object.assign(new Error(message),{status,code});}
export async function generateGemini(workspace,instructions,content) {
  if(!process.env.GEMINI_API_KEY)throw geminiFailure('AI is not configured. The manual workflow remains available.',503,'missing_gemini_key');
  // Shared limit across the coach and analytics. Never automatically retry or fall back to a paid service.
  const {data:allowed,error}=await admin().rpc('claim_ai_quota',{p_workspace:workspace});
  if(error)throw geminiFailure('Unable to confirm AI quota.',503,'quota_check_failed');
  if(!allowed)throw geminiFailure('Daily free AI limit reached. Please try again tomorrow.',429,'app_daily_limit');
  const model=process.env.GEMINI_MODEL||'gemini-3.5-flash-lite';
  // Use a supported low-latency reasoning setting. No retries, tool calls,
  // grounding, or paid fallback: a single quota reservation is a single call.
  const thinkingConfig=model==='gemini-3.8-flash'?{thinkingLevel:'LOW'}:model==='gemini-3.6-flash'||model==='gemini-3.5-flash-lite'?{thinkingLevel:'MINIMAL'}:undefined;
  let res;
  try{res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
    body:JSON.stringify({systemInstruction:{parts:[{text:instructions}]},contents:[{role:'user',parts:[{text:JSON.stringify(content)}]}],generationConfig:{temperature:0.25,maxOutputTokens:1500,responseMimeType:'application/json',...(thinkingConfig?{thinkingConfig}:{})}}),
    signal:AbortSignal.timeout(42000)
  });}catch(e){
    const timeout=e?.name==='TimeoutError'||e?.name==='AbortError';
    throw geminiFailure(timeout?'Gemini took too long to respond. Try again later or continue without AI.':'Could not reach Gemini. Your work has been preserved.',503,timeout?'gemini_timeout':'gemini_network_failure');
  }
  if(!res.ok){
    // Upstream status is safe; never log the raw error body, key, or prompt.
    console.warn('[PulseTrail AI] upstream_status',res.status);
    throw geminiFailure(res.status===429?'Gemini free quota is temporarily exhausted. Continue manually or try later.':'Gemini is temporarily unavailable. Your work has been preserved.',res.status===429?429:503,res.status===429?'gemini_rate_limit':'gemini_upstream_error');
  }
  const body=await res.json(),raw=body.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
  let result;try{result=JSON.parse(raw);}catch{throw geminiFailure('The AI returned an unreadable result. Please try again later.',502,'gemini_invalid_json');}
  if(!result||typeof result!=='object'||Array.isArray(result))throw geminiFailure('The AI returned an incomplete result.',502,'gemini_invalid_result');
  return {result,model};
}
const safeCodes=new Set(['missing_gemini_key','quota_check_failed','app_daily_limit','gemini_timeout','gemini_network_failure','gemini_rate_limit','gemini_upstream_error','gemini_invalid_json','gemini_invalid_result']);
export function logGeminiFailure(operation,error){console.warn('[PulseTrail AI]',operation,safeCodes.has(error?.code)?error.code:'ai_unavailable');}
export const hasText=(data,keys)=>keys.every(k=>typeof data[k]==='string'&&data[k].trim().length>0&&data[k].length<=1200);
