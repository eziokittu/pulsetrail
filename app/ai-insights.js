'use client';
import {useEffect,useState,useRef} from 'react';
import {Sparkles,RefreshCw,Info} from 'lucide-react';

const prefix='pt-insights-v2:',preference='pt-insights-auto';
const pending=new Map(),memory=new Map();
let generation=0;
const day=()=>new Date().toISOString().slice(0,10);
function read(k){if(memory.has(k))return memory.get(k);try{const v=JSON.parse(sessionStorage.getItem(prefix+k)||'null');if(v)memory.set(k,v);return v;}catch{return null;}}
function write(k,v){memory.set(k,v);try{sessionStorage.setItem(prefix+k,JSON.stringify(v));}catch{}}
export function clearInsightCache(){generation++;memory.clear();pending.clear();try{for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith(prefix))sessionStorage.removeItem(k);}}catch{}}
function fingerprint(value){const raw=JSON.stringify(value);let h=2166136261;for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);return (h>>>0).toString(36);}
async function generate(apiUrl,payload,key){
 if(pending.has(key))return pending.get(key);
 const request=(async()=>{const res=await fetch(apiUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});let body;try{body=await res.json()}catch{throw Error('AI service returned an unexpected response.')}if(!res.ok)throw Error(body.error||'Unable to generate insights.');return body;})();
 pending.set(key,request);request.then(()=>pending.delete(key),()=>pending.delete(key));return request;
}
export default function AIInsights({scope,apiUrl,period='monthly',month,year,aggregate,local,eligible,compact=false}){
 const [auto,setAuto]=useState(null),[busy,setBusy]=useState(false),[record,setRecord]=useState(null),[error,setError]=useState(''),[expanded,setExpanded]=useState(!compact);
 const epoch=useRef(0),active=useRef('');
 const stamp=day(),selection=period==='annual'?String(year):month,cacheKey=[scope,period,selection,stamp].join('|'),attemptKey=[scope,period,stamp,'automatic'].join('|'),revision=fingerprint(aggregate);
 const viewKey=cacheKey+'|'+revision;active.current=viewKey;
 useEffect(()=>{try{setAuto(localStorage.getItem(preference)!=='off');}catch{setAuto(true);}},[]);
 const toggle=e=>{const yes=e.target.checked;setAuto(yes);try{localStorage.setItem(preference,yes?'on':'off');}catch{}};
 const refresh=async(automatic=false)=>{
  if(!scope||!eligible||(!automatic&&busy))return;const key=viewKey,v=++epoch.current,g=generation;setBusy(true);setError('');if(automatic)write(attemptKey,{attempted:true,selection});
  try{const result=await generate(apiUrl,{period,...(period==='annual'?{year}:{month}),...(automatic?{automatic:true}:{consent:true})},key);const entry={revision,result,at:Date.now()};if(g===generation){write(cacheKey,entry);if(active.current===key&&epoch.current===v)setRecord(entry);}}
  catch(e){if(active.current===key&&epoch.current===v)setError(e.message);}finally{if(active.current===key&&epoch.current===v)setBusy(false);}
 };
 useEffect(()=>{epoch.current++;const found=read(cacheKey);setRecord(found);setError('');setBusy(false);if(auto===true&&scope&&eligible&&!found&&(!read(attemptKey)||pending.has(viewKey)))refresh(true);return()=>{epoch.current++};},[cacheKey,revision,auto,eligible]);
 const result=record?.result,stale=!!result&&record.revision!==revision,isGemini=!!result&&!stale,shown=isGemini?result:local;
 return <section className={'panel insights-card smart-insights '+(compact?'compact-insights':'')}><header className="panel-header"><div className="row"><div className="insight-icon"><Sparkles size={22}/></div><div><h2>{period==='annual'?'AI appraisal insights':'AI review insights'}</h2><p className="muted">{period==='annual'?'Evidence for annual review conversations':'Automatic insights from submitted team ratings'}</p></div></div><span className={'pill '+(isGemini?'gold-pill':'')}>{isGemini?'Gemini analysis':busy?'Analyzing':'Local summary'}</span></header><div className="insights-body">
  <div className="insight-controls smart-controls"><label className="consent"><input type="checkbox" checked={auto!==false} disabled={auto===null} onChange={toggle}/> Auto analysis</label><button className="button outline" disabled={!eligible||busy||!scope} onClick={()=>refresh(false)}><RefreshCw size={15}/>{busy?'Analyzing…':isGemini?'Refresh analysis':'Generate AI analysis'}</button></div>
  <p className="muted small">Gemini receives aggregate counts and ratings only. Names and written feedback stay out of team and annual requests. Automatic analysis runs once per period type per browser session/day.</p>
  {!eligible&&<p className="muted small">{period==='annual'?'AI needs at least 3 members with 3 reviewed months each.':'AI needs at least 3 reviewed members for this month.'} Local calculations remain available.</p>}
  {busy&&<div className="ai-loading" role="status"><span className="mini-spinner"/> Generating Gemini insights in the background. You can keep working.</div>}
  {error&&<div className="error-banner" role="status"><Info size={17}/><span>{error} The local summary remains available.</span></div>}{stale&&<p className="muted small">Ratings changed since the saved AI analysis. Refresh to generate a new one.</p>}
  {shown&&<div className="insight-result" aria-live="polite"><div><strong>{isGemini?'AI executive summary':'Review summary'}</strong><p>{shown.summary}</p></div>{expanded?<><div><strong>Observed pattern</strong><p>{shown.observation}</p></div><div><strong>Data limitation</strong><p>{shown.limitation}</p></div><div><strong>Next step</strong><p>{shown.processNextStep}</p></div></>:<><p className="muted small">{shown.processNextStep}</p><button className="insight-detail-button" onClick={()=>setExpanded(true)}>Show full analysis</button></>}{compact&&expanded&&<button className="insight-detail-button" onClick={()=>setExpanded(false)}>Show less</button>}<small className="muted">{isGemini?'Gemini-generated interpretation. Verify against the displayed scores.':'Calculated locally; not an AI response.'} Managers retain responsibility for appraisal decisions.</small></div>}
 </div></section>;
}
