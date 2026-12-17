import {average,dimensions,monthNow} from './domain.mjs';

const round=n=>Math.round(n*100)/100;
const mean=values=>values.length?round(values.reduce((a,b)=>a+b,0)/values.length):null;
export const MIN_APPRAISAL_MONTHS=3;
export const MIN_AI_COHORT=3;
export function validYear(year,now=monthNow()){
 return Number.isInteger(year)&&year>=2020&&year<=Number(now.slice(0,4));
}
export function makeAnnualAppraisal(members,reviews,year,now=monthNow()){
 const months=year===Number(now.slice(0,4))?Number(now.slice(5,7)):12;
 const period=String(year)+'-';
 const byMember=new Map(members.map(m=>[m.id,new Map()]));
 for(const r of reviews){
  const m=r.review_month?.slice(0,7);
  if(!m?.startsWith(period)||m>now||!byMember.has(r.employee_id)||!dimensions.every(d=>Number.isInteger(r[d.key])&&r[d.key]>=1&&r[d.key]<=5))continue;
  const records=byMember.get(r.employee_id),previous=records.get(m);
  if(!previous||String(r.updated_at||'')>=String(previous.updated_at||''))records.set(m,r);
 }
 const rows=members.map(member=>{
  const values=[...byMember.get(member.id).values()].sort((a,b)=>a.review_month.localeCompare(b.review_month));
  const scores=Object.fromEntries(dimensions.map(d=>[d.key,mean(values.map(r=>r[d.key]))]));
  return {member,count:values.length,average:mean(values.map(average)),scores,eligible:values.length>=MIN_APPRAISAL_MONTHS};
 });
 const eligible=rows.filter(r=>r.eligible).sort((a,b)=>b.average-a.average||a.member.name.localeCompare(b.member.name));
 const ranked=eligible.map((r,i)=>({...r,rank:i&&r.average===eligible[i-1].average?eligible.findIndex(x=>x.average===r.average)+1:i+1}));
 const ineligible=rows.filter(r=>!r.eligible).sort((a,b)=>b.count-a.count||a.member.name.localeCompare(b.member.name));
 const count=rows.reduce((n,r)=>n+r.count,0),possible=members.length*months;
 const highest=ranked[0]?.average??null,lowest=ranked.at(-1)?.average??null;
 const median=!ranked.length?null:ranked.length%2?ranked[Math.floor(ranked.length/2)].average:round((ranked[ranked.length/2-1].average+ranked[ranked.length/2].average)/2);
 const perMonth=Array.from({length:months},(_,i)=>{
  const month=period+String(i+1).padStart(2,'0');
  return {month,reviewed:[...byMember.values()].filter(m=>m.has(month)).length};
 });
 return {year,months,rows:[...ranked,...ineligible],total:members.length,eligible:ranked.length,count,possible,coverage:possible?Math.round(count/possible*100):0,
  highest,lowest,median,mean:mean(ranked.map(r=>r.average)),leaders:ranked.filter(r=>r.rank===1),perMonth,
  dimensionMeans:dimensions.map(d=>({label:d.label,average:mean(ranked.map(r=>r.scores[d.key]))}))};
}
// Only cohort statistics; never names, identifiers, comments, department or individual history.
export function annualAiAggregate(a){
 return {year:a.year,monthsElapsed:a.months,currentRoster:a.total,eligibleCount:a.eligible,minimumReviewedMonths:MIN_APPRAISAL_MONTHS,
  submittedReviews:a.count,possibleReviewSlots:a.possible,coverage:a.coverage,mean:a.mean,median:a.median,highest:a.highest,lowest:a.lowest,
  tiedHighest:a.leaders.length,dimensionMeans:a.dimensionMeans,monthlyCoverage:a.perMonth};
}
export function localAnnualSummary(a){
 return {
  summary:a.total?`${a.eligible} of ${a.total} current team members have at least ${MIN_APPRAISAL_MONTHS} reviewed months. ${a.count} of ${a.possible} current-roster review slots contain ratings.`:'Add members and complete monthly reviews to build annual evidence.',
  observation:a.eligible?`Among eligible members, the mean of individual submitted averages is ${a.mean.toFixed(2)}/5; the highest submitted average is ${a.highest.toFixed(2)}/5${a.leaders.length>1?` (shared by ${a.leaders.length} members)`:''}.`:'There is not yet enough review history for a comparison.',
  limitation:'Coverage uses the current roster, not historical employment dates. Ratings reflect observed reviews only; missing months are not scored.',
  processNextStep:'Check differences in role scope, review coverage and documented examples before discussing development and recognition.'};
}
