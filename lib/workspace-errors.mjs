// Only allowlisted labels and numeric HTTP statuses enter deployment logs.
// Never log SDK responses, credentials, URLs, identity data, or review comments.
const codes=new Set(['missing_database_url','missing_database_key','missing_auth_key','missing_session_secret','workspace_initialization_failed']);
export function configurationError(code,status) {
  const e=new Error('Workspace service unavailable');
  e.workspaceCode=codes.has(code)?code:'workspace_service_failed';
  if(Number.isInteger(status)&&status>=400&&status<=599)e.upstreamStatus=status;
  return e;
}
export function workspaceFailure(error) {
  const code=codes.has(error?.workspaceCode)?error.workspaceCode:'workspace_service_failed';
  const status=Number.isInteger(error?.upstreamStatus)&&error.upstreamStatus>=400&&error.upstreamStatus<=599?error.upstreamStatus:undefined;
  return {code,...(status===undefined?{}:{upstreamStatus:status})};
}
export function logWorkspaceFailure(operation,error) {
  console.error('[PulseTrail workspace]',operation,workspaceFailure(error));
}
