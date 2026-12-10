import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { APP_ROUTE_PATTERNS, PUBLIC_SMOKE_ROUTES, PROTECTED_SMOKE_ROUTES } from "../e2e/route-catalog.js";
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("legal pages are lazy public routes with homepage links, auth-free context and browser coverage", () => {
  const app = read("frontend/src/App.jsx");
  const publicPart = app.slice(app.indexOf("<Routes>"), app.indexOf("{/* Protected dashboard/app pages */}"));
  assert.match(app, /const LegalPage = lazyPage\(/);
  const authFree = read("frontend/src/services/authService.js").match(/AUTH_FREE_ROUTES = new Set\(\[([\s\S]*?)\]\)/)?.[1];
  assert.ok(authFree);
  for (const [path, kind] of [["/privacy-policy", "privacy"], ["/terms-of-service", "terms"]]) {
    assert.ok(publicPart.includes(`<Route path="${path}" element={<LegalPage kind="${kind}" />} />`));
    assert.ok(authFree.includes(`"${path}"`));
    assert.ok(read("frontend/src/pages/LandingPage.jsx").split("{/* Footer */}")[1].includes(`to="${path}"`));
    assert.ok(APP_ROUTE_PATTERNS.includes(path));
    assert.ok(PUBLIC_SMOKE_ROUTES.some((r) => r.path === path));
    assert.ok(!PROTECTED_SMOKE_ROUTES.some((r) => r.path === path));
  }
  assert.match(app, /<Route element=\{<ProtectedRoute \/>\}>/);
});

test("public privacy content describes scoped Google send-only transport, storage and revocation", () => {
  const legal = read("frontend/src/pages/LegalPage.jsx");
  for (const fragment of ["gmail.send", "does not request permission to read", "test-only mode", "Limited Use", "backend environment", "Retention and deletion", "https://myaccount.google.com/connections", "data-no-translate"]) assert.ok(legal.includes(fragment), fragment);
  assert.doesNotMatch(legal, /dangerouslySetInnerHTML|localStorage|sessionStorage|fetch\(|GMAIL_CLIENT_SECRET|GMAIL_REFRESH_TOKEN/);
});
