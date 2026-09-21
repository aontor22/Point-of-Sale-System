import { createRequire } from "node:module";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const backendRoot = join(projectRoot, "backend");
const require = createRequire(import.meta.url);

const failures = [];
const notes = [];

const fail = (message) => failures.push(message);
const note = (message) => notes.push(message);

const readText = (filePath) => readFileSync(filePath, "utf8");

const walkFiles = (directory, predicate, items = []) => {
  if (!existsSync(directory)) return items;

  for (const entry of readdirSync(directory)) {
    if (["node_modules", ".git", "dist", "coverage", "uploads"].includes(entry)) continue;

    const fullPath = join(directory, entry);
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      walkFiles(fullPath, predicate, items);
    } else if (predicate(fullPath)) {
      items.push(fullPath);
    }
  }

  return items;
};

const normalizePath = (value = "") => {
  const withSlash = String(value || "").startsWith("/") ? String(value) : `/${value}`;
  const normalized = withSlash.replace(/\/+/g, "/").replace(/\/:([A-Za-z0-9_]+)/g, "/{$1}");
  return normalized.length > 1 ? normalized.replace(/\/$/, "") : normalized;
};

const joinRoutePath = (mountPath, childPath) => {
  const mount = mountPath === "/" ? "" : String(mountPath || "");
  const child = childPath === "/" ? "" : String(childPath || "");
  return normalizePath(`${mount}/${child}`);
};

const resolveRequiredRoute = (fromFile, requestPath) => {
  if (!requestPath.startsWith(".")) return null;

  const base = resolve(dirname(fromFile), requestPath);
  const candidates = [base, `${base}.js`, join(base, "index.js")];
  return candidates.find((candidate) => existsSync(candidate)) || null;
};

const collectExpressOperations = (filePath, mountPath = "", visited = new Set(), operations = new Map()) => {
  const visitKey = `${resolve(filePath)}::${mountPath}`;
  if (visited.has(visitKey)) return operations;
  visited.add(visitKey);

  const source = readText(filePath);

  const routeRegex = /router\.(get|post|put|patch|delete)\s*\(\s*["'`]([^"'`]+)["'`]/g;
  for (const match of source.matchAll(routeRegex)) {
    const method = match[1].toLowerCase();
    const path = joinRoutePath(mountPath, match[2]);
    operations.set(`${method.toUpperCase()} ${path}`, { method, path, filePath });
  }

  const nestedUseRegex = /router\.use\s*\(\s*["'`]([^"'`]+)["'`]\s*,\s*require\(\s*["'`]([^"'`]+)["'`]\s*\)\s*\)/g;
  for (const match of source.matchAll(nestedUseRegex)) {
    const childMount = joinRoutePath(mountPath, match[1]);
    const childFile = resolveRequiredRoute(filePath, match[2]);

    if (!childFile) {
      fail(`Unable to resolve mounted route module ${match[2]} from ${relative(projectRoot, filePath)}`);
      continue;
    }

    collectExpressOperations(childFile, childMount, visited, operations);
  }

  return operations;
};

const checkRequiredFiles = () => {
  const required = [
    "package.json",
    "package-lock.json",
    "vite.config.js",
    "vercel.json",
    "frontend/index.html",
    "frontend/public/sw.js",
    "frontend/src/App.jsx",
    "frontend/src/main.jsx",
    "backend/package.json",
    "backend/package-lock.json",
    "backend/prisma/schema.prisma",
    "backend/src/routes/index.js",
    "backend/src/docs/api.docs.js",
  ];

  for (const item of required) {
    if (!existsSync(join(projectRoot, item))) fail(`Missing required file: ${item}`);
  }
};

const checkJsonFiles = () => {
  for (const item of ["package.json", "package-lock.json", "backend/package.json", "backend/package-lock.json"]) {
    try {
      JSON.parse(readText(join(projectRoot, item)));
    } catch (error) {
      fail(`Invalid JSON in ${item}: ${error.message}`);
    }
  }
};

const checkBackendSyntax = () => {
  const jsFiles = walkFiles(join(backendRoot, "src"), (filePath) => filePath.endsWith(".js"));
  jsFiles.push(...walkFiles(join(backendRoot, "scripts"), (filePath) => filePath.endsWith(".js") || filePath.endsWith(".mjs")));
  jsFiles.push(...walkFiles(join(backendRoot, "prisma"), (filePath) => filePath.endsWith(".js")));

  for (const filePath of jsFiles) {
    const result = spawnSync(process.execPath, ["--check", filePath], { encoding: "utf8" });
    if (result.status !== 0) {
      fail(`Syntax error in ${relative(projectRoot, filePath)}: ${result.stderr.trim() || result.stdout.trim()}`);
    }
  }

  note(`Backend syntax checked: ${jsFiles.length} files`);
};

const checkMigrations = () => {
  const migrationsRoot = join(backendRoot, "prisma", "migrations");
  if (!existsSync(migrationsRoot)) {
    fail("Prisma migrations directory is missing");
    return;
  }

  const migrationDirectories = readdirSync(migrationsRoot)
    .filter((name) => statSync(join(migrationsRoot, name)).isDirectory())
    .sort();

  const duplicateNames = migrationDirectories.filter((name, index) => migrationDirectories.indexOf(name) !== index);
  if (duplicateNames.length) fail(`Duplicate Prisma migration directories: ${duplicateNames.join(", ")}`);

  for (const name of migrationDirectories) {
    const migrationFile = join(migrationsRoot, name, "migration.sql");
    if (!existsSync(migrationFile) || !readText(migrationFile).trim()) {
      fail(`Migration is missing migration.sql or is empty: ${name}`);
    }
  }

  const schema = readText(join(backendRoot, "prisma", "schema.prisma"));
  const models = [...schema.matchAll(/^model\s+(\w+)\s*\{/gm)].map((match) => match[1]);
  const duplicateModels = [...new Set(models.filter((name, index) => models.indexOf(name) !== index))];
  if (duplicateModels.length) fail(`Duplicate Prisma models: ${duplicateModels.join(", ")}`);

  const next20Models = [
    "BankAccount",
    "MoneyTransfer",
    "Shift",
    "LeaveRequest",
    "Holiday",
    "Payroll",
    "Coupon",
    "GiftCard",
    "Discount",
    "DeleteAccountRequest",
    "UserNotification",
    "UserMessage",
    "PosScanSession",
    "SuperAdminPackage",
    "SuperAdminDomain",
    "SuperAdminPurchaseTransaction",
    "SuperAdminActivityLog",
    "SuperAdminDeletedCompany",
  ];
  const missingModels = next20Models.filter((model) => !models.includes(model));
  if (missingModels.length) fail(`Missing normalized Prisma models: ${missingModels.join(", ")}`);

  note(`Prisma migrations checked: ${migrationDirectories.length}`);
  note(`Prisma models checked: ${models.length}`);
};


const checkE2ERouteCoverage = () => {
  const checker = join(projectRoot, "scripts", "e2e-route-check.mjs");
  if (!existsSync(checker)) {
    fail("Missing E2E route coverage checker: scripts/e2e-route-check.mjs");
    return;
  }

  const result = spawnSync(process.execPath, [checker], { encoding: "utf8" });
  if (result.status !== 0) {
    fail(`E2E route coverage failed: ${result.stderr.trim() || result.stdout.trim()}`);
    return;
  }

  const lines = String(result.stdout || "").trim().split(/\r?\n/).filter(Boolean);
  for (const line of lines) note(line.replace(/^✓\s*/, ""));
};

const checkApiDocumentation = () => {
  const routesIndex = join(backendRoot, "src", "routes", "index.js");
  const actualOperations = collectExpressOperations(routesIndex);

  const docsPath = join(backendRoot, "src", "docs", "api.docs.js");
  delete require.cache[require.resolve(docsPath)];
  const docs = require(docsPath);

  if (!docs || typeof docs !== "object" || !docs.paths || typeof docs.paths !== "object") {
    fail("API docs file does not export a valid OpenAPI paths object");
    return;
  }

  const documentedOperations = new Map();
  const supportedMethods = new Set(["get", "post", "put", "patch", "delete"]);

  for (const [rawPath, pathItem] of Object.entries(docs.paths)) {
    const path = normalizePath(rawPath);
    for (const [method, operation] of Object.entries(pathItem || {})) {
      if (!supportedMethods.has(method.toLowerCase())) continue;
      documentedOperations.set(`${method.toUpperCase()} ${path}`, operation);
    }
  }

  const missingDocs = [...actualOperations.keys()].filter((key) => !documentedOperations.has(key));
  const extraDocs = [...documentedOperations.keys()].filter((key) => !actualOperations.has(key));

  if (missingDocs.length) {
    fail(`API docs are missing ${missingDocs.length} operation(s):\n  ${missingDocs.join("\n  ")}`);
  }
  if (extraDocs.length) {
    fail(`API docs contain ${extraDocs.length} non-existing operation(s):\n  ${extraDocs.join("\n  ")}`);
  }

  const undocumentedSecurity = [...documentedOperations.entries()]
    .filter(([, operation]) => operation && operation.security === undefined && docs.security === undefined)
    .length;

  note(`Express API operations checked: ${actualOperations.size}`);
  note(`OpenAPI operations checked: ${documentedOperations.size}`);
  note(`OpenAPI unique paths checked: ${Object.keys(docs.paths).length}`);
  if (undocumentedSecurity) note(`Operations inheriting no explicit security declaration: ${undocumentedSecurity}`);
};

checkRequiredFiles();
checkJsonFiles();
checkBackendSyntax();
checkMigrations();
checkApiDocumentation();
checkE2ERouteCoverage();

console.log("\nProject integrity report");
console.log("========================");
for (const item of notes) console.log(`✓ ${item}`);

if (failures.length) {
  console.error("\nIntegrity checks failed");
  console.error("=======================");
  for (const item of failures) console.error(`✗ ${item}`);
  process.exit(1);
}

console.log("\n✓ All project integrity checks passed.");
