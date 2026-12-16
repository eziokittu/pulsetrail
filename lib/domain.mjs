import {isUuid} from './workspace.mjs';
export const dimensions = [
  {key:'output_quality',label:'Output quality',description:'Accuracy, quality and delivery of work.'},
  {key:'attendance',label:'Attendance',description:'Reliability, punctuality and presence.'},
  {key:'teamwork',label:'Teamwork',description:'Collaboration and contribution to the team.'},
];
export const ratingLabels = ['','Needs support','Developing','Meets expectations','Exceeds expectations','Outstanding'];
export const monthNow = () => new Date().toISOString().slice(0,7);
export const monthLabel = (month, short=false) => new Date(month.slice(0,7)+'-01T12:00:00Z').toLocaleDateString('en-US',{month:short?'short':'long',year:'numeric',timeZone:'UTC'});
export const average = r => dimensions.reduce((sum,d)=>sum+Number(r[d.key]),0)/3;
export const score = n => Number(n).toFixed(1);
export const initials = name => name.split(' ').map(n=>n[0]).slice(0,2).join('');
export function validMonth(value) { return typeof value==='string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value>='2020-01' && value<=monthNow(); }
export function validateReview(value,mode='demo') {
  if (!value || (mode==='demo' ? (!Number.isInteger(value.employee_id) || value.employee_id<1 || value.employee_id>20) : !isUuid(value.employee_id))) return 'Choose a team member.';
  if (!validMonth(value.month)) return 'Choose a valid current or past month.';
  for(const d of dimensions) if (!Number.isInteger(value[d.key]) || value[d.key]<1 || value[d.key]>5) return 'Rate each dimension from 1 to 5.';
  if (typeof value.comment!=='string' || value.comment.trim().length>1500) return 'Feedback must be 1500 characters or fewer.';
  return null;
}
