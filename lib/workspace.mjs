export const isUuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function parseEmails(text){
  if(typeof text!=='string')return [];
  // Supports pasted lists and CSV/TSV with names, headers and quoted fields.
  return [...new Set((text.slice(0,150000).match(/[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+/gi)||[]).map(e=>e.toLowerCase()).filter(e=>e.length<=254))];
}
export function localTone(comment){
 const text=String(comment||'').trim().toLowerCase();
 if(!text)return {tone:null,tone_source:null};
 const positive=(text.match(/\b(good|great|excellent|outstanding|strong|consistent|constructive|reliable|improved|progress|well|supported|success|effective|appreciate|commend)\b/g)||[]).length;
 const negative=(text.match(/\b(poor|bad|unacceptable|failed|failure|careless|late|missed|inadequate|weak|disappointing|unsatisfactory|terrible|unreliable|struggled)\b/g)||[]).length;
 return {tone:positive>negative?'Positive':negative>positive?'Negative':'Neutral',tone_source:'Local'};
}
export const viewToPath={directory:'/workspace',overview:'/workspace/overview',reviews:'/workspace/reviews',analytics:'/workspace/insights',appraisal:'/workspace/appraisal',settings:'/workspace/members'};
export function pathToView(path,search='',demo=false){
 if(demo){const v=new URLSearchParams(search).get('view');return ['overview','reviews','analytics','appraisal'].includes(v)?v:'overview';}
 return Object.keys(viewToPath).find(k=>viewToPath[k]===path.replace(/\/$/,''))||'overview';
}
export function routeFor(view,demo=false){
 if(demo)return '/demo'+(view==='overview'?'':'?view='+encodeURIComponent(view));
 return viewToPath[view]||viewToPath.overview;
}
export function departureState(members,selfId,targetId){
 const self=targetId===selfId, target=members.find(m=>m.id===targetId);
 if(!target)return {allowed:false,reason:'Member not found.',deletesWorkspace:false};
 if(self&&members.length===1)return {allowed:true,deletesWorkspace:true};
 if(target.role==='manager'&&members.filter(m=>m.role==='manager').length<=1)return {allowed:false,reason:'Assign another manager before removing or leaving this workspace.',deletesWorkspace:false};
 return {allowed:true,deletesWorkspace:false};
}
export function inviteMessage(workspace,link){return 'You have been added to '+workspace+' on PulseTrail.\n\nOpen '+link+' and sign in with the Google account matching your added email. Your workspace will be available automatically; no invitation acceptance is required.';}
export function inviteMailto(emails,workspace,link){
 const recipients=emails.map(e=>encodeURIComponent(e)).join(',');
 return 'mailto:?bcc='+recipients+'&subject='+encodeURIComponent('You have been added to '+workspace+' on PulseTrail')+'&body='+encodeURIComponent(inviteMessage(workspace,link));
}
