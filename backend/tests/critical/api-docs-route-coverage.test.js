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
  assert.equal(documented.length, 275);
  assert.equal(Object.keys(apiDocs.paths || {}).length, 174);
});

test("all local schema references resolve", () => {
  const schemas = apiDocs.components?.schemas || {};
  const missing = [...new Set(collectSchemaRefs(apiDocs))].filter((name) => !schemas[name]);
  assert.deepEqual(missing, []);
});

test("public routes override global bearer authentication", () => {
  assert.deepEqual(swaggerSpec.paths["/health"].get.security, []);
  assert.deepEqual(swaggerSpec.paths["/auth/login"].post.security, []);
  assert.deepEqual(swaggerSpec.paths["/auth/login-preview"].get.security, []);
});

test("managed-image create and update APIs document JSON and multipart inputs", () => {
  const operations = [
    ["POST /products", apiDocs.paths["/products"].post],
    ["PUT /products/{id}", apiDocs.paths["/products/{id}"].put],
    ["POST /customers", apiDocs.paths["/customers"].post],
    ["PUT /customers/{id}", apiDocs.paths["/customers/{id}"].put],
    ["POST /suppliers", apiDocs.paths["/suppliers"].post],
    ["PUT /suppliers/{id}", apiDocs.paths["/suppliers/{id}"].put],
    ["POST /billers", apiDocs.paths["/billers"].post],
    ["PUT /billers/{id}", apiDocs.paths["/billers/{id}"].put],
    ["POST /warehouses", apiDocs.paths["/warehouses"].post],
    ["PUT /warehouses/{id}", apiDocs.paths["/warehouses/{id}"].put],
    ["POST /brands", apiDocs.paths["/brands"].post],
    ["PUT /brands/{id}", apiDocs.paths["/brands/{id}"].put],
    ["POST /sub-categories", apiDocs.paths["/sub-categories"].post],
    ["PUT /sub-categories/{id}", apiDocs.paths["/sub-categories/{id}"].put],
    ["POST /users", apiDocs.paths["/users"].post],
    ["PUT /users/{id}", apiDocs.paths["/users/{id}"].put],
    ["PUT /profile", apiDocs.paths["/profile"].put],
    ["POST /hrm/employees", apiDocs.paths["/hrm/employees"].post],
    ["PUT /hrm/employees/{id}", apiDocs.paths["/hrm/employees/{id}"].put],
  ];

  for (const [label, operation] of operations) {
    const content = operation.requestBody?.content || {};
    assert.ok(content["application/json"], `${label} is missing JSON documentation`);
    assert.ok(content["multipart/form-data"], `${label} is missing multipart documentation`);
    assert.match(operation.description || "", /Cloudinary/i);
    assert.match(operation.description || "", /Base64/i);
  }
});
