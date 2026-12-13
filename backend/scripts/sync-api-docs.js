"use strict";

// Offline documentation generator: reads source, never imports controllers or connects to a database.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const accessPath = path.join(root, "src/docs/route-access.generated.json");
const guidePath = path.join(root, "../docs/API_DOCUMENTATION.md");
const methods = new Set(["get", "post", "put", "patch", "delete"]);
const { PERMISSION_CATALOG, LEGACY_GUARD_KEYS } = require("../src/modules/role/permission-catalog");
const keys = new Set([...PERMISSION_CATALOG.map(row => row.key), ...LEGACY_GUARD_KEYS]);
const nonAccessMiddleware = new Set([
  'peopleImageUpload.single("image")', 'productImageUpload.single("image")',
  'subCategoryImageUpload.single("image")', 'upload.single("file")',
  'backupUpload.single("backup")', "brandLogoFields", "employeePhotoUpload",
  "userAvatarUpload", "profileAvatarUpload", "registrationIpLimit", "registrationUserLimit",
  "punchIpLimit", "punchUserLimit", "selfStatusIpLimit", "selfStatusUserLimit",
  "requireSaleTenant", "requireAdvancedFinanceCompany", "requireReportTenant", "requirePromoTenant", "selfRevokeIpLimit", "selfRevokeUserLimit", "loginPreviewRateLimit", "loginRateLimit", "posRemoteScanRateLimit", "emailTestActorLimit", "emailTestCompanyLimit",
]);
const normalize = value => value.replace(/:([A-Za-z0-9_]+)/g, "{$1}");

function collectRouteAccess() {
  const index = fs.readFileSync(path.join(root, "src/routes/index.js"), "utf8");
  const mounts = [...index.matchAll(/^router\.use\(\s*"([^"]+)"\s*,\s*require\("(\.\.\/modules\/[^"\n]+\.routes)"\)\s*\);/gm)];
  assert.equal(mounts.length, [...index.matchAll(/^router\.use\(/gm)].length, "Review changed router mounts");
  assert.ok(mounts.length, "No API routers found");
  assert.doesNotMatch(index, /^router\.(get|post|put|patch|delete)\(/m, "Review new direct API routes");
  const rows = {};
  for (const [, base, moduleFile] of mounts) {
    const source = fs.readFileSync(path.resolve(root, "src/routes", `${moduleFile}.js`), "utf8");
    // Existing route definitions use literal paths and simple middleware arguments.
    // Fail closed when their syntax changes instead of silently dropping routes or guards.
    const calls = [...source.matchAll(/^router\.(get|post|put|patch|delete)\(\s*"([^"]+)"\s*,\s*([\s\S]*?)\);/gm)];
    assert.equal(calls.length, [...source.matchAll(/^router\.(get|post|put|patch|delete)\(/gm)].length, `Review route syntax: ${moduleFile}`);
    const inherited = [...source.matchAll(/^router\.use\(/gm)];
    assert.equal(inherited.length, base === "/auth" ? 1 : 0, `Review inherited middleware: ${moduleFile}`);
    if (base === "/auth") assert.match(source, /router\.use\(\(_req, res, next\) => \{\s*res\.setHeader\("Cache-Control", "no-store, max-age=0"\);\s*res\.setHeader\("Pragma", "no-cache"\);\s*next\(\);\s*\}\);/);
    for (const [, method, route, args] of calls) {
      const routePath = normalize(route === "/" ? base : base + route);
      const id = `${method.toUpperCase()} ${routePath}`;
      assert.ok(!Object.hasOwn(rows, id), `Duplicate route: ${id}`);
      const allOf = [];
      const anyOf = [];
      const conditional = [];
      // Consume the known permission syntax before splitting remaining simple middleware arguments.
      const remaining = args.replace(/\banyPermission\(\s*(\[[^\]]*\])\s*\)/g, (_, array) => {
        const group = JSON.parse(array);
        assert.ok(Array.isArray(group) && group.length && group.every(key => keys.has(key)), `Unknown anyPermission key: ${id}`);
        anyOf.push(group);
        return "";
      }).replace(/\bpermission\(\s*"([^"]+)"\s*\)/g, (_, key) => {
        assert.ok(keys.has(key), `Unknown permission ${key}: ${id}`);
        allOf.push(key);
        return "";
      });
      const rest = remaining.split(",").map(value => value.trim()).filter(Boolean);
      const handler = rest.pop();
      assert.match(handler || "", /^[\w.]+$/, `Review handler: ${id}`);
      const auth = rest.includes("auth");
      for (const middleware of rest) {
        if (middleware === "auth" || nonAccessMiddleware.has(middleware)) continue;
        if (middleware === "requireReportExport" || middleware === "requireReportOptions") {
          const { REPORT_KEYS } = require("../src/modules/report/report-access");
          if (middleware === "requireReportOptions") anyOf.push(REPORT_KEYS.map(key => `reports.${key}.view`));
          for (const key of REPORT_KEYS) conditional.push({ when: `reportKey=${key}`, allOf: [`reports.${key}.view`, ...(middleware === "requireReportExport" ? [`reports.${key}.export`] : [])] });
        } else if (middleware === "requireProductPrint") {
          conditional.push({ when: "mode=barcode", allOf: ["products.print.barcode"] }, { when: "mode=qr", allOf: ["products.print.qr"] }, { when: "mode omitted", allOf: ["products.print.barcode", "products.print.qr"] });
        } else if (middleware === "requireLedgerPartyView") {
          assert.ok(["GET /ledgers/parties", "GET /ledgers/statement", "POST /ledgers/settlements"].includes(id));
          conditional.push({ when: "partyType=CUSTOMER", allOf: ["ledgers.customer.view"] }, { when: "partyType=SUPPLIER", allOf: ["ledgers.supplier.view"] });
        } else if (middleware === "requireLedgerSettlement") {
          assert.equal(id, "POST /ledgers/settlements");
          conditional.push(
            { when: "partyType=CUSTOMER and type=CUSTOMER_RECEIPT", allOf: ["ledgers.customer.receipt"] },
            { when: "partyType=CUSTOMER and type=CUSTOMER_REFUND", allOf: ["ledgers.customer.refund"] },
            { when: "partyType=CUSTOMER and type=ADJUSTMENT", allOf: ["ledgers.customer.adjust"] },
            { when: "partyType=SUPPLIER and type=SUPPLIER_PAYMENT", allOf: ["ledgers.supplier.payment"] },
            { when: "partyType=SUPPLIER and type=SUPPLIER_REFUND", allOf: ["ledgers.supplier.refund"] },
            { when: "partyType=SUPPLIER and type=ADJUSTMENT", allOf: ["ledgers.supplier.adjust"] }
          );
        } else if (middleware === "requireLedgerExport") {
          assert.equal(id, "GET /ledgers/statement");
          conditional.push({ when: "partyType=CUSTOMER and export=1", allOf: ["ledgers.customer.export"] }, { when: "partyType=SUPPLIER and export=1", allOf: ["ledgers.supplier.export"] });
        } else if (middleware === "requireExpenseExport" || middleware === "requireIncomeExport") {
          const resource = middleware === "requireExpenseExport" ? "expenses" : "income";
          assert.equal(id, `GET /finance/${resource}`);
          conditional.push({ when: "export=1", allOf: [`finance.${resource}.export`] });
        } else if (middleware === "requireBankExport" || middleware === "requireTransferExport") {
          const bank = middleware === "requireBankExport";
          assert.equal(id, `GET /finance/${bank ? "bank-accounts" : "money-transfer"}`);
          conditional.push({ when: "export=1", allOf: [`finance.${bank ? "bank" : "transfer"}.export`] });
        } else if (["requireBalanceSheetExport", "requireTrialBalanceExport", "requireCashFlowExport", "requireAccountStatementExport"].includes(middleware)) {
          const resource = { requireBalanceSheetExport: "balance-sheet", requireTrialBalanceExport: "trial-balance", requireCashFlowExport: "cash-flow", requireAccountStatementExport: "account-statement" }[middleware];
          assert.ok(id === `GET /finance/${resource}` || (resource === "account-statement" && id === "GET /finance/general-ledger"));
          conditional.push({ when: "export=1", allOf: [`finance.${resource}.export`] });
        } else if (middleware === "requireRuntimeSettingsView") {
          assert.equal(id, "GET /settings/runtime/{section}/{page}");
          anyOf.push(["settings.view", "settings.general.view", "settings.website.view", "settings.app.view", "settings.other.view"]);
        } else if (middleware === "requireSettingsView" || middleware === "requireSettingsUpdate") {
          const action = middleware === "requireSettingsView" ? "view" : "update";
          assert.ok(["GET /settings/{section}/{page}", "PUT /settings/{section}/{page}", "DELETE /settings/{section}/{page}"].includes(id));
          conditional.push({ when: "normalized section=financial or section=system and page=currency", allOf: [`settings.financial.${action}`] }, ...(["general", "website", "app", "other"].map(section => ({ when: `normalized section=${section}`, allOf: [`settings.${section}.${action}`] }))), { when: "normalized section=system and page in (security, maintenance)", allOf: [`settings.system.${action}`] }, { when: "normalized section=system and page=audit-log", allOf: [`settings.audit.${action}`] }, { when: "normalized section=system and page=backup", allOf: [`settings.backup.${action}`] }, { when: "normalized section=system and page=email", allOf: [`settings.email.${action}`] }, { when: "normalized section=system and page=cloudinary-usage", allOf: [`settings.cloudinary.${action}`] }, { when: "remaining legacy settings pages", allOf: [`settings.${action}`] });
        } else if (middleware === "requireProductExport") {
          conditional.push({ when: "export=1", allOf: ["products.export"] });
        } else {
          assert.fail(`Review unrecognized middleware ${middleware}: ${id}`);
        }
      }
      assert.ok(conditional.every(group => group.allOf.every(key => keys.has(key))));
      const authentication = auth ? "jwt" : id === "POST /pos/scan-sessions/{sessionId}/scans" ? "scanner-session-token" : "public";
      assert.ok(auth || (!allOf.length && !anyOf.length && !conditional.length), `Permission without auth: ${id}`);
      rows[id] = { authentication, allOf, anyOf, conditional };
    }
  }
  return Object.fromEntries(Object.entries(rows).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}

function renderAccessMap(rows) {
  return "{\n" + Object.entries(rows).map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(",\n") + "\n}\n";
}

function renderGuide(spec, existing) {
  const [intro] = existing.split("## Endpoint index\n");
  assert.notEqual(intro, existing, "Missing guide endpoint marker");
  const audit = spec["x-documentation-audit"];
  assert.equal(audit.routeAccessComplete, true, "Route access map and OpenAPI operations differ");
  const updated = intro
    .replace(/- Backend API version: [^\n]+/, `- Backend API version: ${spec.info.version}`)
    .replace(/- Documented route paths: \d+/, `- Documented route paths: ${audit.routePaths}`)
    .replace(/- Documented HTTP operations: \d+/, `- Documented HTTP operations: ${audit.routeOperations}`)
    .replace(/- Tags\/modules: \d+/, `- Tags/modules: ${audit.tags}`)
    .replace(/- Catalog permissions: \d+/, `- Catalog permissions: ${audit.catalogPermissions}`)
    .replace(/- Last synchronization: [^\n]+/, `- Last synchronization: ${audit.auditedAt}`);
  const cell = value => String(value || "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const tagRows = new Map(spec.tags.map(tag => [tag.name, []]));
  for (const [route, item] of Object.entries(spec.paths)) {
    for (const [method, operation] of Object.entries(item)) {
      if (!methods.has(method)) continue;
      const access = operation["x-route-access"];
      const formatKeys = values => values.map(key => `\`${key}\``).join(" AND ");
      const parts = [access.allOf.length ? formatKeys(access.allOf) : "", ...access.anyOf.map(group => "(" + group.map(key => `\`${key}\``).join(" OR ") + ")")].filter(Boolean);
      if (access.conditional.length) parts.push(...access.conditional.map(group => `${group.when}: ${formatKeys(group.allOf)}`));
      const auth = access.authentication === "jwt" ? "Cookie / Bearer JWT" : access.authentication === "scanner-session-token" ? "Scanner session token (body)" : "Public (no JWT)";
      const tag = operation.tags?.[0];
      assert.ok(tagRows.has(tag), `Missing tag: ${method} ${route}`);
      tagRows.get(tag).push([method.toUpperCase(), `\`${route}\``, auth, parts.join("; ") || "—", operation.summary || ""]);
    }
  }
  const sections = spec.tags.map(tag => {
    const rows = tagRows.get(tag.name).sort((a,b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[0].localeCompare(b[0]));
    return `### ${tag.name}\n\n${tag.description || ""}\n\n| Method | Endpoint | Authentication | Route permission gates | Summary |\n|---|---|---|---|---|\n` + rows.map(row => `| ${row.map(cell).join(" | ")} |`).join("\n");
  });
  return updated + "## Endpoint index\n\n" + sections.join("\n\n") + "\n\n## Source files\n\n- OpenAPI paths and schemas: `backend/src/docs/api.docs.js`\n- Swagger configuration: `backend/src/config/swagger.js`\n- Generated route access metadata: `backend/src/docs/route-access.generated.json`\n- Synchronization: `node backend/scripts/sync-api-docs.js --write` (from repository root)\n- Check without changes: `node backend/scripts/sync-api-docs.js --check`\n- Route/documentation coverage test: `backend/tests/critical/api-docs-route-coverage.test.js`\n";
}

function run(write) {
  const rows = collectRouteAccess();
  const serialized = renderAccessMap(rows);
  if (write) fs.writeFileSync(accessPath, serialized);
  else assert.equal(fs.readFileSync(accessPath, "utf8"), serialized, "Route access metadata is stale; run sync-api-docs.js --write");
  const spec = require("../src/config/swagger");
  const guide = renderGuide(spec, fs.readFileSync(guidePath, "utf8"));
  if (write) fs.writeFileSync(guidePath, guide);
  else assert.equal(fs.readFileSync(guidePath, "utf8"), guide, "Markdown API guide is stale; run sync-api-docs.js --write");
  console.log(`PASS: ${Object.keys(rows).length} route access entries and Markdown API guide synchronized`);
}
if (require.main === module) {
  assert.ok(["--write", "--check"].includes(process.argv[2]), "Use --write or --check");
  run(process.argv[2] === "--write");
}
module.exports = { collectRouteAccess, renderAccessMap, renderGuide };
