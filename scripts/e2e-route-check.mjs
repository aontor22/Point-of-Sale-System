import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { APP_ROUTE_PATTERNS, PROTECTED_SMOKE_ROUTES, PUBLIC_SMOKE_ROUTES } from "../tests/e2e/route-catalog.js";

const root = resolve(import.meta.dirname, "..");
const appSource = readFileSync(resolve(root, "frontend/src/App.jsx"), "utf8");
const sidebarSource = readFileSync(resolve(root, "frontend/src/data/SidebarData.js"), "utf8");

const registered = [];
const routePattern = /<Route\s+(?:[^>]*?\s)?path=["']([^"']+)["']/gs;
for (const match of appSource.matchAll(routePattern)) {
  if (!registered.includes(match[1])) registered.push(match[1]);
}

const catalog = [...new Set(APP_ROUTE_PATTERNS)];
const missingFromCatalog = registered.filter((path) => !catalog.includes(path));
const staleCatalog = catalog.filter((path) => !registered.includes(path));

const concreteProtected = new Set(PROTECTED_SMOKE_ROUTES.map((item) => item.path));
const staticProtectedRoutes = registered.filter((path) => {
  if (["/", "/logout", "/login", "/coming-soon", "/maintenance", "/subscription-required", "/privacy-policy", "/terms-of-service"].includes(path)) return false;
  if (path === "/pos/remote-scanner/:sessionId" || path === "*") return false;
  if (path.includes(":")) return false;
  return true;
});
const missingProtectedSmoke = staticProtectedRoutes.filter((path) => !concreteProtected.has(path));

const settingsSidebarPaths = [...sidebarSource.matchAll(/path:\s*["'](\/settings(?:\/[^"']*)?)["']/g)]
  .map((match) => match[1]);
const uniqueSettingsSidebarPaths = [...new Set(settingsSidebarPaths)];
const missingSettingsSmoke = uniqueSettingsSidebarPaths.filter((path) => !concreteProtected.has(path));

const failures = [];
for (const path of ["/privacy-policy", "/terms-of-service"]) {
  if (!registered.includes(path) || !PUBLIC_SMOKE_ROUTES.some((route) => route.path === path)) failures.push(`Missing legal public route: ${path}`);
}
if (missingFromCatalog.length) failures.push(`Routes missing from APP_ROUTE_PATTERNS: ${missingFromCatalog.join(", ")}`);
if (staleCatalog.length) failures.push(`Stale APP_ROUTE_PATTERNS entries: ${staleCatalog.join(", ")}`);
if (missingProtectedSmoke.length) failures.push(`Protected pages missing from smoke coverage: ${missingProtectedSmoke.join(", ")}`);
if (missingSettingsSmoke.length) failures.push(`Settings sidebar pages missing from smoke coverage: ${missingSettingsSmoke.join(", ")}`);

if (failures.length) {
  console.error("E2E route coverage check failed");
  for (const failure of failures) console.error(`✗ ${failure}`);
  process.exit(1);
}

console.log(`✓ Registered app route patterns covered: ${registered.length}`);
console.log(`✓ Static protected pages covered by browser smoke tests: ${staticProtectedRoutes.length}`);
console.log(`✓ Concrete settings sidebar pages covered: ${uniqueSettingsSidebarPaths.length}`);
