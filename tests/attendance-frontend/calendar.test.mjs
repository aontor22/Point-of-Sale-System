import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { attendanceCalendarDisplay } from '../../frontend/src/utils/attendanceCalendar.js';
const workDate = '2026-12-02';
const regular = {workDate, holiday:false, leave:'NONE', reviewRequired:false, expectation:'NO_CALENDAR_EXEMPTION'};
const view = (overrides={}) => attendanceCalendarDisplay({workDate,calendar:{...regular,...overrides}});
test('regular day is not classified as present, absent or payroll decision',()=>{
  assert.equal(view().label,'No calendar exemption');
  assert.equal(view().review,false);
});
test('active holiday and approved full day leave display separately',()=>{
  assert.equal(view({holiday:true,expectation:'HOLIDAY'}).label,'Holiday');
  assert.equal(view({leave:'APPROVED_FULL_DAY',expectation:'APPROVED_LEAVE'}).label,'Approved full-day leave');
});
test('holiday and approved leave overlap retains both server flags',()=>{
  assert.equal(view({holiday:true,leave:'APPROVED_FULL_DAY',expectation:'HOLIDAY'}).label,'Holiday · Approved full-day leave');
});
test('fractional or ambiguous leave requires review without asserting exemption',()=>{
  const result=view({leave:'REVIEW_REQUIRED',reviewRequired:true,expectation:'REVIEW_REQUIRED'});
  assert.equal(result.label,'Calendar review required'); assert.equal(result.review,true);
  assert.equal(view({holiday:true,leave:'REVIEW_REQUIRED',reviewRequired:true,expectation:'REVIEW_REQUIRED'}).label,'Holiday · Calendar review required');
});
test('holiday ambiguity retains known approved leave and review',()=>{
  assert.equal(view({leave:'APPROVED_FULL_DAY',reviewRequired:true,expectation:'REVIEW_REQUIRED'}).label,'Approved full-day leave · Calendar review required');
});
test('older server, invalid metadata and contradictions fail closed',()=>{
  assert.equal(attendanceCalendarDisplay({workDate}).label,'Calendar information unavailable');
  for(const bad of [{holiday:'true'},{reviewRequired:null},{leave:'UNKNOWN'},{leave:'REVIEW_REQUIRED'},{expectation:'HOLIDAY'},{workDate:'2026-12-03'}]) assert.equal(view(bad).label,'Calendar information unavailable');
});
test('unresolved or invalid dates are not guessed; overnight work date remains canonical',()=>{
  for(const date of [null,undefined,'2026-02-30','2026-12-02T00:00:00Z']) assert.equal(attendanceCalendarDisplay({workDate:date,calendar:regular}).label,'Calendar date unavailable');
  assert.equal(attendanceCalendarDisplay({workDate,serverTime:'2026-12-03T01:00:00Z',calendar:{...regular,holiday:true,expectation:'HOLIDAY'}}).label,'Holiday');
});
test('portal calendar is informational and existing punch and credential actions stay server-driven',()=>{
  const source=readFileSync(new URL('../../frontend/src/pages/hrm/MyAttendance.jsx',import.meta.url),'utf8');
  assert.match(source,/attendanceCalendarDisplay\(status\)/);
  assert.match(source,/aria-label="Calendar expectation"/);
  assert.match(source,/\{calendar\.label\}/); assert.match(source,/\{calendar\.detail\}/);
  assert.match(source,/status\.canPunch && \["CHECK_IN", "CHECK_OUT"\]\.includes\(status\.nextAction\)/);
  assert.match(source,/prepareAttendancePunch\(status\.nextAction, signal\)/);
  assert.match(source,/verifyAttendancePunch\(request\.challengeId, response, signal\)/);
  assert.match(source,/revokeAttendancePasskey\(selection\.id, secret, signal\)/);
  assert.doesNotMatch(source,/Leave and holiday reconciliation is not yet included/);
});
