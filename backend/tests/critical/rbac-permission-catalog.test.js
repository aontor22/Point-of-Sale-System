"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { PERMISSION_CATALOG, LEGACY_GUARD_KEYS, describePermission, listPermissionCatalog, ensurePermissionCatalog } = require("../../src/modules/role/permission-catalog");
const root = path.resolve(__dirname, "../..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const quote = value => "'" + value.replace(/'/g, "''") + "'";
const keys = new Set(PERMISSION_CATALOG.map(p => p.key));

test("v1 catalog contains the existing 104 unique canonical keys, not new broad aliases", () => {
  const v1 = require("../../src/modules/role/permission-catalog.v1.json");
  assert.equal(v1.length, 104);
  assert.equal(new Set(v1.map(p => p.key)).size, 104);
  for (const p of v1) {
    assert.equal(p.key, `${p.module}.${p.action}`);
    assert.ok(p.description);
    assert.ok(!p.key.includes("*"));
  }
  assert.ok(!keys.has("settings.manage"));
  assert.ok(keys.has("finance.bank.manage"));
  assert.ok(keys.has("manufacturing.reverse"));
  assert.ok(!keys.has("endance.view"));
  assert.ok(!keys.has("manufacturing.retoe"));
});

test("existing static backend route guards refer to catalog or explicitly documented legacy fallback", () => {
  const files = fs.readdirSync(path.join(root, "src/modules"), { recursive: true }).filter(f => f.endsWith(".routes.js"));
  assert.ok(files.length >= 35);
  const known = new Set([...keys, ...LEGACY_GUARD_KEYS]);
  for (const file of files) {
    const src = read(path.join("src/modules", file));
    const used = [...src.matchAll(/\bpermission\(\s*["']([^"']+)["']/g)].map(m => m[1]);
    for (const [, group] of src.matchAll(/\banyPermission\(\s*\[([^\]]*)\]/gs)) {
      used.push(...[...group.matchAll(/["']([^"']+)["']/g)].map(m => m[1]));
    }
    for (const key of used) assert.ok(known.has(key), `${file}: ${key}`);
  }
});

test("v1 migration exactly matches snapshot and only inserts missing permission rows", () => {
  const v1 = require("../../src/modules/role/permission-catalog.v1.json");
  const sql = read("prisma/migrations/20261203090000_seed_permission_catalog_v1/migration.sql");
  const expected = v1.map(p => `  (gen_random_uuid()::text, ${[p.module, p.action, p.key, p.description].map(quote).join(", ")}, CURRENT_TIMESTAMP)`).join(",\n");
  assert.equal(sql.split("VALUES\n")[1].split("\nON CONFLICT")[0], expected);
  assert.match(sql, /ON CONFLICT \("key"\) DO NOTHING;/);
  assert.equal((sql.match(/INSERT INTO /g) || []).length, 1);
  assert.doesNotMatch(sql, /"RolePermission"|"User"|DELETE FROM|UPDATE "|ALTER TABLE/);
});

test("catalog display is canonical by key and retains IDs and unknown legacy rows", () => {
  const known = { id: "old-id", module: "wrong label", action: "Wrong", key: "manufacturing.reverse", description: "old" };
  const legacy = { id: "legacy-id", module: "Legacy", action: "Old", key: "legacy.old" };
  const mapped = describePermission(known);
  assert.equal(mapped.id, known.id);
  assert.equal(mapped.module, "manufacturing");
  assert.equal(mapped.action, "reverse");
  assert.equal(known.action, "Wrong");
  const result = listPermissionCatalog([known, legacy, { id: "audit", module: "Audit Logs", action: "View", key: "auditLogs.view" }]);
  assert.equal(result.permissions.length, 3);
  assert.equal(result.grouped.manufacturing[0].id, "old-id");
  assert.equal(result.grouped.auditLogs[0].key, "auditLogs.view");
  assert.deepEqual(result.grouped.Legacy[0], legacy);
});

test("seed helper inserts catalog rows only and leaves original development grants explicit", async () => {
  let calls = 0;
  const db = { permission: { createMany: async ({ data, skipDuplicates }) => {
    calls++;
    assert.equal(skipDuplicates, true);
    assert.deepEqual(data, PERMISSION_CATALOG);
    return { count: 0 };
  } } };
  assert.deepEqual(await ensurePermissionCatalog(db), { count: 0 });
  assert.equal(calls, 1);
  const seed = read("prisma/seed.js");
  assert.match(seed, /await ensurePermissionCatalog\(prisma\)/);
  assert.match(seed, /for \(const \[, , key\] of permissionList\)/);
  assert.doesNotMatch(seed, /for \(const .* of PERMISSION_CATALOG\)/);
});
