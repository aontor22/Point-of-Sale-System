"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const read = (relativePath) => fs.readFileSync(path.join(backendRoot, relativePath), "utf8");

test("offline POS sync keeps a company-scoped idempotency key", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260712070000_add_sale_client_order_id/migration.sql");
  const controller = read("src/modules/pos/pos.controller.js");

  assert.match(schema, /@@unique\(\[companyId, clientOrderId\]\)/);
  assert.match(migration, /Sale_companyId_clientOrderId_key/);
  assert.match(
    controller,
    /where:\s*\{\s*companyId:\s*req\.user\.companyId,\s*clientOrderId:\s*normalizedClientOrderId/s
  );
  assert.match(controller, /message:\s*["']POS order already synced["']/);
});

test("completed POS orders are created inside a database transaction", () => {
  const controller = read("src/modules/pos/pos.controller.js");

  assert.match(controller, /const sale = await prisma\.\$transaction\(async \(tx\) =>/);
  assert.match(controller, /companyId:\s*req\.user\.companyId/);
  assert.match(controller, /await tx\.sale\.create\(/);
});

test("FIFO batch allocation prioritizes earliest expiry then oldest creation", () => {
  const posController = read("src/modules/pos/pos.controller.js");
  const stockController = read("src/modules/stock/stock.controller.js");

  assert.match(posController, /orderBy:\s*\[\{ expiryDate: ["']asc["'] \}, \{ createdAt: ["']asc["'] \}\]/);
  assert.match(stockController, /orderBy:\s*\[\{ expiryDate: ["']asc["'] \}, \{ createdAt: ["']asc["'] \}\]/);
});

test("stock and product lookups are company-scoped in POS checkout", () => {
  const controller = read("src/modules/pos/pos.controller.js");
  const promotions = read("src/modules/pos/pos.promotions.js");

  assert.match(
    promotions,
    /db\.product\.findMany\(\{\s*where:\s*\{ id:\s*\{ in: productIds \}, companyId, status:\s*true \}/s
  );
  assert.match(controller, /loadAuthoritativeSaleItems\(prisma, \{\s*companyId:\s*req\.user\.companyId/s);
  assert.match(controller, /allocateFifoBatches\(tx, \{\s*companyId:\s*req\.user\.companyId/s);
});

test("completed POS checkout atomically guards batch and product stock", () => {
  const controller = read("src/modules/pos/pos.controller.js");

  assert.match(
    controller,
    /tx\.productBatch\.updateMany\(\{[\s\S]*?companyId:\s*req\.user\.companyId,[\s\S]*?quantity:\s*\{ gte:\s*allocation\.quantity \}/
  );
  assert.match(
    controller,
    /tx\.product\.updateMany\(\{[\s\S]*?companyId:\s*req\.user\.companyId,[\s\S]*?quantity:\s*\{ gte:\s*item\.quantity \}/
  );
  assert.match(controller, /stockError\.statusCode = 409/);
});
