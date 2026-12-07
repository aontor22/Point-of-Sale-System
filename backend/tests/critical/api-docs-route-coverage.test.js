"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const backendRoot = path.resolve(__dirname, "../..");
const routesIndexPath = path.join(backendRoot, "src/routes/index.js");
const apiDocs = require(path.join(backendRoot, "src/docs/api.docs.js"));
const swaggerSpec = require(path.join(backendRoot, "src/config/swagger.js"));

const HTTP_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

const toOpenApiPath = (expressPath) =>
  expressPath.replace(/:([A-Za-z0-9_]+)/g, "{$1}");

const joinRoute = (base, routePath) => {
  if (routePath === "/") return base;
  return `${base.replace(/\/$/, "")}/${routePath.replace(/^\//, "")}`;
};

const extractRouterOperations = (source) => {
  const operations = [];
  const routePattern = /router\.(get|post|put|patch|delete)\s*\(\s*["']([^"']+)["']/gms;
  let match;
  while ((match = routePattern.exec(source))) {
    operations.push({ method: match[1], path: match[2] });
  }
  return operations;
};

const getActualOperations = () => {
  const indexSource = fs.readFileSync(routesIndexPath, "utf8");
  const operations = extractRouterOperations(indexSource).map(({ method, path: routePath }) => ({
    method,
    path: toOpenApiPath(routePath),
  }));

  const mountPattern = /router\.use\(\s*["']([^"']+)["']\s*,\s*require\(\s*["']\.\.\/modules\/([^/]+)\/([^"']+\.routes)["']\s*\)\s*\)/gms;
  let mount;
  while ((mount = mountPattern.exec(indexSource))) {
    const [, basePath, moduleName, routeModule] = mount;
    const routeFile = path.join(backendRoot, "src/modules", moduleName, `${routeModule}.js`);
    const routeSource = fs.readFileSync(routeFile, "utf8");

    for (const operation of extractRouterOperations(routeSource)) {
      operations.push({
        method: operation.method,
        path: toOpenApiPath(joinRoute(basePath, operation.path)),
      });
    }
  }

  return operations;
};

const getDocumentedOperations = () => {
  const operations = [];
  for (const [routePath, pathItem] of Object.entries(apiDocs.paths || {})) {
    for (const method of Object.keys(pathItem || {})) {
      if (HTTP_METHODS.has(method)) operations.push({ method, path: routePath });
    }
  }
  return operations;
};

const operationKey = ({ method, path: routePath }) => `${method.toUpperCase()} ${routePath}`;

const collectSchemaRefs = (value, refs = []) => {
  if (Array.isArray(value)) {
    value.forEach((item) => collectSchemaRefs(item, refs));
    return refs;
  }
  if (!value || typeof value !== "object") return refs;

  if (typeof value.$ref === "string" && value.$ref.startsWith("#/components/schemas/")) {
    refs.push(value.$ref.slice("#/components/schemas/".length));
  }
  Object.values(value).forEach((item) => collectSchemaRefs(item, refs));
  return refs;
};

test("OpenAPI documents every mounted Express route exactly once", () => {
  const actual = getActualOperations().map(operationKey).sort();
  const documented = getDocumentedOperations().map(operationKey).sort();

  assert.equal(new Set(actual).size, actual.length, "Duplicate Express route operations found");
  assert.equal(new Set(documented).size, documented.length, "Duplicate documented operations found");
  assert.deepEqual(documented, actual);
  assert.equal(documented.length, 439);
  assert.equal(Object.keys(apiDocs.paths || {}).length, 313);
});

test("all local schema references resolve", () => {
  const schemas = apiDocs.components?.schemas || {};
  const missing = [...new Set(collectSchemaRefs(apiDocs))].filter((name) => !schemas[name]);
  assert.deepEqual(missing, []);
});

test("public routes override global bearer authentication", () => {
  assert.deepEqual(swaggerSpec.paths["/health"].get.security, []);
  assert.deepEqual(swaggerSpec.paths["/health/live"].get.security, []);
  assert.deepEqual(swaggerSpec.paths["/health/ready"].get.security, []);
  assert.deepEqual(swaggerSpec.paths["/auth/login"].post.security, []);
  assert.deepEqual(swaggerSpec.paths["/auth/login-preview"].get.security, []);
  assert.deepEqual(swaggerSpec.paths["/auth/logout"].post.security, []);
  assert.deepEqual(swaggerSpec.paths["/settings/public/website"].get.security, []);
});

test("managed-image entity create and update APIs document JSON and multipart inputs", () => {
  const entities = [
    ["/products", "/products/{id}"],
    ["/customers", "/customers/{id}"],
    ["/suppliers", "/suppliers/{id}"],
    ["/billers", "/billers/{id}"],
    ["/warehouses", "/warehouses/{id}"],
    ["/brands", "/brands/{id}"],
    ["/sub-categories", "/sub-categories/{id}"],
  ];

  for (const [collectionPath, itemPath] of entities) {
    for (const operation of [apiDocs.paths[collectionPath].post, apiDocs.paths[itemPath].put]) {
      const content = operation.requestBody?.content || {};
      assert.ok(content["application/json"], `${collectionPath} is missing JSON documentation`);
      assert.ok(content["multipart/form-data"], `${collectionPath} is missing multipart documentation`);
      assert.match(operation.description || "", /Cloudinary/i);
      assert.match(operation.description || "", /Base64/i);
    }
  }
});

test("report export API documents formats, permission errors and row limits", () => {
  const operation = apiDocs.paths["/reports/{reportKey}/export"]?.get;
  assert.ok(operation);
  assert.match(operation.description || "", /matching report view and export grants/i);
  assert.match(operation.description || "", /10,000/i);

  const format = operation.parameters.find((item) => item.name === "format");
  assert.deepEqual(format?.schema?.enum, ["pdf", "xlsx", "csv"]);
  assert.ok(operation.responses?.["403"]);
  assert.ok(operation.responses?.["413"]);
});

test("Swagger route access metadata matches mounted authentication and permission middleware", () => {
  const { collectRouteAccess, renderAccessMap } = require("../../scripts/sync-api-docs");
  const expected = collectRouteAccess();
  const generated = require("../../src/docs/route-access.generated.json");
  assert.deepEqual(generated, expected);
  assert.equal(fs.readFileSync(path.join(backendRoot, "src/docs/route-access.generated.json"), "utf8"), renderAccessMap(expected));
  for (const { method, path: routePath } of getActualOperations()) {
    const access = expected[`${method.toUpperCase()} ${routePath}`];
    const operation = swaggerSpec.paths[routePath][method];
    assert.deepEqual(operation["x-route-access"], access);
    if (access.authentication === "jwt") {
      assert.deepEqual(operation.security ?? swaggerSpec.security, [{ cookieAuth: [] }, { bearerAuth: [] }]);
      assert.ok(operation.responses["401"]);
      assert.ok(operation.responses["403"]);
    } else assert.deepEqual(operation.security, []);
  }
  const audit = swaggerSpec["x-documentation-audit"];
  assert.equal(audit.routeAccessComplete, true);
  assert.equal(audit.routeOperations, getActualOperations().length);
  assert.equal(audit.routePaths, Object.keys(swaggerSpec.paths).length);
  assert.equal(audit.tags, swaggerSpec.tags.length);
  assert.equal(audit.catalogPermissions, require("../../src/modules/role/permission-catalog").PERMISSION_CATALOG.length);
  assert.equal(swaggerSpec.components.securitySchemes.cookieAuth.name, process.env.AUTH_COOKIE_NAME || "zensoft_pos_token");
});

test("route access preserves AND, OR, conditional permissions and scanner session authentication", () => {
  const access = (route, method = "get") => swaggerSpec.paths[route][method]["x-route-access"];
  assert.deepEqual(access("/stock/manage/{id}", "put").allOf, ["products.update", "stock.manage.update"]);
  assert.deepEqual(access("/stock/batches/options").allOf, ["stock.batches.view"]);
  assert.deepEqual(access("/stock/batches/options").anyOf, [["stock.batches.create", "stock.batches.update"]]);
  assert.deepEqual(access("/manufacturing/options").anyOf, [["manufacturing.bom.view", "manufacturing.order.view"]]);
  assert.deepEqual(access("/products").conditional, [{ when: "export=1", allOf: ["products.export"] }]);
  assert.deepEqual(access("/products/barcode-qr/options").conditional, [
    { when: "mode=barcode", allOf: ["products.print.barcode"] },
    { when: "mode=qr", allOf: ["products.print.qr"] },
    { when: "mode omitted", allOf: ["products.print.barcode", "products.print.qr"] },
  ]);
  assert.equal(access("/pos/scan-sessions/{sessionId}/scans", "post").authentication, "scanner-session-token");
  assert.equal(access("/pos/scan-sessions", "post").authentication, "jwt");
  assert.deepEqual(access("/pos/scan-sessions", "post").allOf, ["pos.view", "pos.scanner.manage"]);
  assert.deepEqual(access("/customers/options").allOf, ["customers.view"]);
  assert.deepEqual(access("/suppliers/{id}", "delete").allOf, ["suppliers.delete"]);
  assert.deepEqual(access("/ledgers/options").anyOf, [["ledgers.customer.view", "ledgers.supplier.view"]]);
  assert.deepEqual(access("/ledgers/settlements", "post").allOf, []);
  assert.deepEqual(access("/ledgers/settlements", "post").conditional.slice(2), [
    { when: "partyType=CUSTOMER and type=CUSTOMER_RECEIPT", allOf: ["ledgers.customer.receipt"] },
    { when: "partyType=CUSTOMER and type=CUSTOMER_REFUND", allOf: ["ledgers.customer.refund"] },
    { when: "partyType=CUSTOMER and type=ADJUSTMENT", allOf: ["ledgers.customer.adjust"] },
    { when: "partyType=SUPPLIER and type=SUPPLIER_PAYMENT", allOf: ["ledgers.supplier.payment"] },
    { when: "partyType=SUPPLIER and type=SUPPLIER_REFUND", allOf: ["ledgers.supplier.refund"] },
    { when: "partyType=SUPPLIER and type=ADJUSTMENT", allOf: ["ledgers.supplier.adjust"] }
  ]);
  assert.deepEqual(access("/ledgers/parties").conditional, [{ when: "partyType=CUSTOMER", allOf: ["ledgers.customer.view"] }, { when: "partyType=SUPPLIER", allOf: ["ledgers.supplier.view"] }]);
  assert.deepEqual(access("/ledgers/statement").conditional.slice(2), [{ when: "partyType=CUSTOMER and export=1", allOf: ["ledgers.customer.export"] }, { when: "partyType=SUPPLIER and export=1", allOf: ["ledgers.supplier.export"] }]);
});

test("Markdown API index is synchronized with Swagger and uses the correct production server", () => {
  const { renderGuide } = require("../../scripts/sync-api-docs");
  const guide = fs.readFileSync(path.join(backendRoot, "../docs/API_DOCUMENTATION.md"), "utf8");
  assert.equal(guide, renderGuide(swaggerSpec, guide));
  assert.ok(guide.includes(swaggerSpec.servers[0].url));
  assert.equal([...guide.matchAll(/^\| (GET|POST|PUT|PATCH|DELETE) \| /gm)].length, getActualOperations().length);
  assert.match(guide, /Scanner session token \(body\)/);
});
