import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const serviceSource = readFileSync(new URL('../../frontend/src/services/backupService.js', import.meta.url), 'utf8');
const apiSource = readFileSync(new URL('../../frontend/src/lib/api.js', import.meta.url), 'utf8');
const moduleUrl = source => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

// Exercise the real service export with a capturing adapter, without dependencies.
test('stored backup verify uses an empty JSON object and preserves URL, scope and timeout', async () => {
  const stub = moduleUrl('export default {post: async (...args) => ({data:{data:args}})};');
  const { verifyStoredBackup } = await import(moduleUrl(serviceSource.replace('"@/lib/api"', JSON.stringify(stub))));
  assert.deepEqual(await verifyStoredBackup('a/b', 'tenant-a'), ['/backup/history/a%2Fb/verify', {}, { params: { companyId: 'tenant-a' }, timeout: 120000 }]);
  assert.deepEqual(await verifyStoredBackup('id'), ['/backup/history/id/verify', {}, { params: {}, timeout: 120000 }]);
});

// Use installed Axios, the actual frontend request interceptor and Express strict JSON parsing.
// Only Vite's environment variable and module import locations are substituted.
test('stored backup verify request reaches a strict Express JSON route over loopback HTTP', async t => {
  const require = createRequire(import.meta.url);
  const backendRequire = createRequire(new URL('../../backend/package.json', import.meta.url));
  const express = backendRequire('express');
  const app = express();
  const requests = [];
  let parseFailures = 0;
  app.use(express.json({ limit: '10mb' }));
  app.post('/backup/history/:backupId/verify', (req, res) => {
    requests.push({ id: req.params.backupId, companyId: req.query.companyId, body: req.body, type: req.get('content-type') });
    res.json({ data: { verified: true } });
  });
  app.use((err, req, res, next) => {
    if (err.type !== 'entity.parse.failed') return next(err);
    parseFailures++;
    return res.status(400).json({ message: 'Invalid JSON' });
  });
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
    listener.once('error', reject);
  });
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections(); }));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const axiosUrl = pathToFileURL(require.resolve('axios')).href;
  const realApiUrl = moduleUrl(apiSource.replace('"axios"', JSON.stringify(axiosUrl)).replaceAll('import.meta.env.VITE_API_URL', JSON.stringify(origin)));
  const { default: api } = await import(realApiUrl);
  api.defaults.proxy = false;
  const { verifyStoredBackup } = await import(moduleUrl(serviceSource.replace('"@/lib/api"', JSON.stringify(realApiUrl))));
  await assert.rejects(api.post('/backup/history/id/verify', null), error => error.response?.status === 400);
  assert.equal(parseFailures, 1);
  assert.equal(requests.length, 0);
  assert.deepEqual(await verifyStoredBackup('id', 'tenant-a'), { verified: true });
  assert.deepEqual(await verifyStoredBackup('id'), { verified: true });
  assert.equal(requests.length, 2);
  for (const req of requests) {
    assert.equal(req.id, 'id');
    assert.deepEqual(req.body, {});
    assert.match(req.type, /^application\/json\b/i);
  }
  assert.equal(requests[0].companyId, 'tenant-a');
  assert.equal(requests[1].companyId, undefined);
  assert.equal(parseFailures, 1);
});
