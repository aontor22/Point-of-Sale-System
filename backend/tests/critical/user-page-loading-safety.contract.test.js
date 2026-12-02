const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(projectRoot, file), "utf8");

test("user list service has a finite timeout and supports cancellation", () => {
  const source = read("frontend/src/services/userService.js");
  assert.match(source, /USER_LIST_TIMEOUT_MS\s*=\s*20000/);
  assert.match(source, /signal:\s*options\.signal/);
  assert.match(source, /timeout:\s*USER_LIST_TIMEOUT_MS/);
});

test("user page aborts stale requests and exposes a retry state", () => {
  const source = read("frontend/src/pages/userManagement/Users.jsx");
  assert.match(source, /new AbortController\(\)/);
  assert.match(source, /\.abort\(\)/);
  assert.match(source, /loadError/);
  assert.match(source, />\s*Retry\s*</);
  assert.match(source, /const getInitials\s*=/);
});

test("user summary uses one grouped query instead of four status count queries", () => {
  const source = read("backend/src/modules/user/user.controller.js");
  assert.match(source, /prisma\.user\.groupBy\(/);
  assert.doesNotMatch(source, /status:\s*"ACTIVE"\s*}\s*}\)/);
  assert.doesNotMatch(source, /status:\s*"INACTIVE"\s*}\s*}\)/);
  assert.doesNotMatch(source, /status:\s*"SUSPENDED"\s*}\s*}\)/);
});

test("PostgreSQL pool has finite connection and query timeouts", () => {
  const source = read("backend/src/config/prisma.js");
  assert.match(source, /DATABASE_POOL_MAX/);
  assert.match(source, /connectionTimeoutMillis/);
  assert.match(source, /query_timeout/);
  assert.match(source, /idleTimeoutMillis/);
});
