import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = path => readFileSync(new URL('../../frontend/src/'+path,import.meta.url),'utf8');
test('recorded presence is distinct from working now and recorded absence from missing data',()=>{
 const view=src('components/view/AttendanceView.jsx');
 assert.match(view,/Includes Late & Half Day/);assert.match(view,/Recorded Absent/);
 assert.match(view,/summary\.unrecorded/);assert.match(view,/Recorded Leave/);
 assert.doesNotMatch(view,/Currently Working|Not Checked In|Approved Leave/);
});
test('loading, request failure and zero denominator do not display a fabricated zero rate',()=>{
 const page=src('pages/hrm/Attendance.jsx'), header=src('components/ui/AttendanceHeader.jsx');
 assert.ok(page.includes('attendanceRate={awaitingPage || loadError || !summary.totalEmployees ? null : summary.attendanceRate}'));
 assert.ok(page.includes('<EmployeeView summary={awaitingPage || loadError ? {} : summary} />'));
 assert.ok(header.includes('safeAttendanceRate == null ? "—"'));
 assert.match(header,/Recorded presence \/ matched staff/);
});
