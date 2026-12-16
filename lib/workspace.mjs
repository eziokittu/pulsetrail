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
