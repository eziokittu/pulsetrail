import {admin} from './supabase.js';

export function geminiFailure(message,status=503){return Object.assign(new Error(message),{status});}
export async function generateGemini(workspace,instructions,content) {
  if(!process.env.GEMINI_API_KEY)throw geminiFailure('AI is not configured. The manual workflow remains available.');
  // Shared limit across the coach and analytics. Never automatically retry or fall back to a paid service.
  const {data:allowed,error}=await admin().rpc('claim_ai_quota',{p_workspace:workspace});
  if(error)throw geminiFailure('Unable to confirm AI quota.');
  if(!allowed)throw geminiFailure('Daily free AI limit reached. Please try again tomorrow.',429);
  const model=process.env.GEMINI_MODEL||'gemini-3.8-flash';
  const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{
    method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},
    body:JSON.stringify({systemInstruction:{parts:[{text:instructions}]},contents:[{role:'user',parts:[{text:JSON.stringify(content)}]}],generationConfig:{temperature:0.25,maxOutputTokens:1500,responseMimeType:'application/json'}}),
    signal:AbortSignal.timeout(22000)
  });
  if(!res.ok)throw geminiFailure(res.status===429?'Gemini free quota is temporarily exhausted. Continue manually or try later.':'Gemini is temporarily unavailable. Your work has been preserved.',res.status===429?429:503);
  const body=await res.json(),raw=body.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text||'').join('');
  let result;try{result=JSON.parse(raw);}catch{throw geminiFailure('The AI returned an unreadable result. Please try again later.',502);}
  if(!result||typeof result!=='object'||Array.isArray(result))throw geminiFailure('The AI returned an incomplete result.',502);
  return {result,model};
}
export const hasText=(data,keys)=>keys.every(k=>typeof data[k]==='string'&&data[k].trim().length>0&&data[k].length<=1200);
