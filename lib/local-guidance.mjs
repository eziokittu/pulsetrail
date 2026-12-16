import {monthLabel,score} from './domain.mjs';

// These summaries are deterministic, not AI. They never infer employee traits,
// rank people/departments, or treat missing reviews as zero scores.
export function localReviewSummary(a) {
  const {current,prior,completion,ratingCount,change}=a;
  const pending=Math.max(0,current.total-current.reviewed);
  const summary=`${current.reviewed} of ${current.total} check-ins are complete for ${monthLabel(current.month)} (${completion}%). ${pending} remain outstanding.`;
  const observation=current.average===null?'No submitted ratings are available yet.':`The mean submitted rating is ${score(current.average)}/5 across ${ratingCount} ratings from ${current.reviewed} completed reviews.${change===null?'':` The change versus ${monthLabel(prior.month)} is ${change>0?'+':''}${change.toFixed(2)} points, based on ${prior.reviewed} prior reviews.`}`;
  const limitation=pending?'Submitted reviews do not represent the whole team. Missing check-ins are excluded from score averages.': 'Ratings are descriptive and do not establish causes or individual employment outcomes.';
  const processNextStep=pending?`Complete the ${pending} outstanding check-ins before drawing a team-wide conclusion; use specific examples to calibrate the three rating dimensions.`:'Review the consistency of rating criteria and agree on specific follow-up actions for the next check-in cycle.';
  return {summary,observation,limitation,processNextStep};
}

// A simple wording checklist, never a classifier or assessment of a person.
export function draftChecklist(comment) {
  const text=String(comment||'').trim();
  const items=[];
  if(text.split(/\s+/).filter(Boolean).length<15)items.push('Add a concrete example of a task, outcome, or observable behavior.');
  else items.push('Check that each observation refers to a specific example rather than a personal trait.');
  if(/\b(always|never|everyone|nobody|lazy|useless|hopeless|terrible)\b/i.test(text))items.push('Review absolute or loaded terms. Describe an observed behavior and its impact instead.');
  else items.push('Use neutral, respectful wording that describes work, not character.');
  if(!/\b(next|follow.up|check.in|by|agree|plan|practice|improve|continue)\b/i.test(text))items.push('Include one practical next step, a timeframe, and a way to follow up.');
  else items.push('Check that the proposed next step is actionable and has a clear follow-up point.');
  return items;
}
