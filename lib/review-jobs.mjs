// Background saves are scoped to the authenticated workspace and manager identity.
export function reviewScope(session){
 return session?.workspace&&session.role==='manager'?[session.mode,session.workspace,session.employeeId??'manager'].join('|'):null;
}
export function reviewJobKey(employeeId,month){return String(employeeId)+'|'+String(month).slice(0,7);}
export function replaceReview(reviews,review){
 const key=reviewJobKey(review.employee_id,review.review_month);
 return [review,...reviews.filter(r=>reviewJobKey(r.employee_id,r.review_month)!==key)];
}
export function mergeFetchedReviews(fetched,savedDuringFetch){
 return savedDuringFetch.reduce((current,review)=>{
   const found=current.find(r=>reviewJobKey(r.employee_id,r.review_month)===reviewJobKey(review.employee_id,review.review_month));
   // An equal-version fetch may already contain the asynchronous Gemini refinement.
   if(found&&String(found.updated_at)>=String(review.updated_at))return current;
   return replaceReview(current,review);
 },fetched);
}
