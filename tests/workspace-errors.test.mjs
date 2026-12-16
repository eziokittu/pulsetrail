import test from 'node:test';
import assert from 'node:assert/strict';
import {configurationError,workspaceFailure} from '../lib/workspace-errors.mjs';

test('configuration failures preserve only safe diagnostic codes and statuses',()=>{
  assert.deepEqual(workspaceFailure(configurationError('workspace_initialization_failed',401)),{code:'workspace_initialization_failed',upstreamStatus:401});
  assert.deepEqual(workspaceFailure(configurationError('missing_session_secret')),{code:'missing_session_secret'});
  assert.deepEqual(workspaceFailure(new Error('sensitive-value-must-not-appear')),{code:'workspace_service_failed'});
  assert.deepEqual(workspaceFailure({workspaceCode:'sensitive-value',upstreamStatus:'token'}),{code:'workspace_service_failed'});
});
