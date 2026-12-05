"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const routePath = path.join(
  backendRoot,
  "src/modules/stock/stock.routes.js"
);
const source = fs.readFileSync(routePath, "utf8");

test("stock adjustment routes enforce granular permissions", () => {
  assert.match(
    source,
    /router\.get\("\/adjustments\/options",\s*auth,\s*permission\("stock\.adjustments\.view"\)/
  );
  assert.match(
    source,
    /router\.get\("\/adjustments",\s*auth,\s*permission\("stock\.adjustments\.view"\)/
  );
  assert.match(
    source,
    /router\.post\("\/adjustments",\s*auth,\s*permission\("stock\.adjustments\.create"\)/
  );
  assert.match(
    source,
    /router\.put\("\/adjustments\/:id",\s*auth,\s*permission\("stock\.adjustments\.update"\)/
  );
  assert.match(
    source,
    /router\.delete\("\/adjustments\/:id",\s*auth,\s*permission\("stock\.adjustments\.delete"\)/
  );
});
