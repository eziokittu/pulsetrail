import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAnalytics} from '../lib/analytics.mjs';
import {localReviewSummary,draftChecklist} from '../lib/local-guidance.mjs';

test('local review summary reflects missing information and actual submitted ratings',()=>{
  const sample=makeAnalytics([{id:1,department:'One'},{id:2,department:'Two'}],[{employee_id:1,review_month:'2026-12-01',output_quality:4,attendance:3,teamwork:5}],'2026-12');
  const summary=localReviewSummary(sample);
  assert.match(summary.summary,/1 of 2.*50%/);
  assert.match(summary.observation,/4.0\/5 across 3 ratings/);
  assert.match(summary.limitation,/Missing check-ins are excluded/);
  assert.match(summary.processNextStep,/1 outstanding/);
  const empty=localReviewSummary(makeAnalytics([{id:1,department:'One'}],[],'2026-12'));
  assert.match(empty.observation,/No submitted ratings/);
});
test('writing checklist flags wording only and recommends a concrete next step',()=>{
  const notes=draftChecklist('Always late.');
  assert.equal(notes.length,3);
  assert.match(notes[0],/concrete example/);
  assert.match(notes[1],/absolute or loaded/);
  assert.match(notes[2],/next step/);
  assert.match(draftChecklist('Completed the sample task with clear documentation and will share a status update before the next check-in.')[2],/actionable/);
});
