import {average, dimensions} from './domain.mjs';

export function shiftMonth(month, offset) {
  const [year, m] = month.slice(0,7).split('-').map(Number);
  return new Date(Date.UTC(year, m-1+offset, 1)).toISOString().slice(0,7);
}
const rounded = n => Math.round(n*100)/100;
const mean = (rows, getter) => rows.length ? rounded(rows.reduce((sum,r)=>sum+getter(r),0)/rows.length) : null;

// Descriptive aggregates only. Missing reviews are excluded from rating averages.
export function makeAnalytics(employees, reviews, month) {
  const ids = new Set(employees.map(e=>e.id));
  const relevant = reviews.filter(r=>ids.has(r.employee_id));
  const rows = m=>relevant.filter(r=>r.review_month.slice(0,7)===m);
  const monthly = rows(month), previous = rows(shiftMonth(month,-1));
  const summary = (m, values) => ({month:m, reviewed:values.length, total:employees.length, average:mean(values,average)});
  const current = summary(month,monthly), prior = summary(shiftMonth(month,-1),previous);
  const trend = Array.from({length:6},(_,i)=>{const m=shiftMonth(month,i-5);return summary(m,rows(m));});
  const scores = dimensions.map(d=>({key:d.key,label:d.label,average:mean(monthly,r=>r[d.key])}));
  const distribution = [1,2,3,4,5].map(rating=>({rating,count:monthly.reduce((n,r)=>n+dimensions.filter(d=>r[d.key]===rating).length,0)}));
  const departments = [...new Set(employees.map(e=>e.department))].sort().map(department=>{
    const group = new Set(employees.filter(e=>e.department===department).map(e=>e.id));
    return {department,total:group.size,reviewed:monthly.filter(r=>group.has(r.employee_id)).length};
  });
  return {current,prior,trend,scores,distribution,departments,
    completion:employees.length?Math.round(monthly.length/employees.length*100):0,
    change:current.average===null||prior.average===null?null:rounded(current.average-prior.average),
    ratingCount:monthly.length*dimensions.length};
}

// Keep personnel identifiers, free-text comments and small departmental groups out of AI requests.
export function aiAggregate(analytics) {
  const safe=s=>s.reviewed>=3?s:{...s,average:null};
  const enough=analytics.current.reviewed>=3;
  return {current:safe(analytics.current),prior:safe(analytics.prior),completion:analytics.completion,
    trend:analytics.trend.map(safe),scores:enough?analytics.scores:[],distribution:enough?analytics.distribution:[],ratingCount:analytics.ratingCount};
}

