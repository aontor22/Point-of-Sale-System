"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");
const exists = (relativePath) => fs.existsSync(path.join(root, relativePath));

test("frontend application files are isolated under the frontend directory", () => {
  for (const required of [
    "frontend/index.html",
    "frontend/public/sw.js",
    "frontend/src/App.jsx",
    "frontend/src/main.jsx",
    "frontend/components.json",
    "frontend/jsconfig.json",
  ]) {
    assert.equal(exists(required), true, `missing structured frontend file: ${required}`);
  }

  assert.equal(exists("src"), false, "legacy root src directory should not remain");
  assert.equal(exists("public"), false, "legacy root public directory should not remain");
  assert.equal(exists("index.html"), false, "legacy root index.html should not remain");
});

test("Vite keeps root-level commands and Vercel dist output compatible with the frontend directory", () => {
  const vite = read("vite.config.js");
  const vercel = JSON.parse(read("vercel.json"));
  const packageJson = JSON.parse(read("package.json"));

  assert.match(vite, /root:\s*path\.resolve\(__dirname,\s*["']\.\/frontend["']\)/);
  assert.match(vite, /envDir:\s*__dirname/);
  assert.match(vite, /["']@["']:\s*path\.resolve\(__dirname,\s*["']\.\/frontend\/src["']\)/);
  assert.match(vite, /outDir:\s*path\.resolve\(__dirname,\s*["']\.\/dist["']\)/);
  assert.equal(vercel.framework, "vite");
  assert.equal(vercel.buildCommand, "npm run build");
  assert.equal(vercel.outputDirectory, "dist");
  assert.equal(packageJson.scripts.build, "vite build");
  assert.equal(packageJson.scripts.dev, "vite");
});

test("project checks target the structured frontend paths", () => {
  const preflight = read("scripts/preflight.mjs");
  const security = read("scripts/security-check.mjs");
  const e2e = read("scripts/e2e-route-check.mjs");
  const eslint = read("eslint.config.js");

  assert.match(preflight, /frontend\/src\/App\.jsx/);
  assert.match(preflight, /frontend\/src\/services\/authService\.js/);
  assert.match(security, /walk\("frontend\/src"\)/);
  assert.match(security, /frontend\/src\/services\/authService\.js/);
  assert.match(e2e, /frontend\/src\/App\.jsx/);
  assert.match(e2e, /frontend\/src\/data\/SidebarData\.js/);
  assert.match(eslint, /frontend\/src\/\*\*\/\*\.\{js,jsx\}/);
  assert.match(eslint, /frontend\/public\/\*\*\/\*\.js/);
});

test("root markdown is reduced to the project README and operational docs live under docs", () => {
  const rootMarkdown = fs.readdirSync(root).filter((name) => name.endsWith(".md")).sort();
  assert.deepEqual(rootMarkdown, ["README.md"]);

  for (const doc of [
    "docs/API_DOCUMENTATION.md",
    "docs/migrations/CLOUDINARY_IMAGE_MIGRATION.md",
    "docs/operations/BACKUP_SCHEDULING.md",
    "docs/operations/DISASTER_RECOVERY_RUNBOOK.md",
    "docs/operations/GO_LIVE_CHECKLIST.md",
    "docs/operations/PRODUCTION_OPERATIONS.md",
  ]) {
    assert.equal(exists(doc), true, `missing consolidated documentation: ${doc}`);
  }
});
