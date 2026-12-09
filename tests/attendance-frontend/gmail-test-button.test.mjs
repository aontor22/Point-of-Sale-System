import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('Email editors have a test-only action without saving SMTP settings',()=>{
 const s=readFileSync(new URL('../../frontend/src/pages/settings/SettingsPage.jsx',import.meta.url),'utf8');
 assert.match(s,/emailTestAllowed\(\) && canUpdateSettings && \([\s\S]*?onClick=\{\(\) => handleTestEmail\(false\)\}[\s\S]*?Test Saved Email/);
 assert.match(s,/if \(saveFirst\) \{[\s\S]*?await updateSettingsPage/);
 assert.match(s,/onClick=\{\(\) => handleTestEmail\(canUpdateSettings\)\}/);
});
