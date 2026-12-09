"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(projectRoot, file), "utf8");

test("Cloudinary usage route is authenticated and permission protected", () => {
  const source = read("backend/src/modules/settings/settings.routes.js");
  assert.match(
    source,
    /router\.get\("\/cloudinary\/usage",\s*auth,\s*permission\("settings\.cloudinary\.view"\),\s*getCloudinaryUsage\)/
  );
});

test("Cloudinary usage is tenant scoped and never returns API credentials", () => {
  const source = read("backend/src/modules/settings/settings.controller.js");
  assert.match(source, /req\.user\?\.companyId/);
  assert.match(source, /sanitizePathSegment\(companyId\)/);
  assert.match(source, /resource_type:\s*"image"/);
  assert.match(source, /resource_type:\s*"raw"/);
  assert.doesNotMatch(source, /apiSecret\s*:/);
  assert.doesNotMatch(source, /apiKey\s*:/);
});

test("Cloudinary Admin API reads have timeout, cache and scan bounds", () => {
  const source = read("backend/src/modules/settings/settings.controller.js");
  assert.match(source, /CLOUDINARY_ADMIN_TIMEOUT_MS\s*=\s*15_000/);
  assert.match(source, /CLOUDINARY_USAGE_CACHE_MS\s*=\s*60_000/);
  assert.match(source, /CLOUDINARY_MAX_PAGES\s*=\s*10/);
  assert.match(source, /withTimeout\(/);
});

test("Settings UI exposes a refreshable Cloudinary usage dashboard", () => {
  const config = read("frontend/src/pages/settings/settingsConfigs.js");
  const page = read("frontend/src/pages/settings/SettingsPage.jsx");
  const service = read("frontend/src/services/settingsService.js");
  assert.match(config, /key:\s*"cloudinary-usage"/);
  assert.match(page, /CloudinaryUsagePanel/);
  assert.match(page, /Usage by Folder/);
  assert.match(service, /\/settings\/cloudinary\/usage/);
  assert.match(service, /timeout:\s*20000/);
});
