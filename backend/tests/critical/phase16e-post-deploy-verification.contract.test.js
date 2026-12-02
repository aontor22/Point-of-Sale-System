"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawn } = require("node:child_process");
const test = require("node:test");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const runVerifier = (port) =>
  new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [path.join(root, "scripts/post-deploy-check.mjs")],
      {
        cwd: root,
        env: {
          ...process.env,
          POST_DEPLOY_FRONTEND_URL: `http://127.0.0.1:${port}`,
          POST_DEPLOY_BACKEND_URL: `http://127.0.0.1:${port}`,
          ALLOW_INSECURE_POST_DEPLOY_URLS: "1",
          POST_DEPLOY_RETRIES: "1",
          POST_DEPLOY_RETRY_DELAY_MS: "0",
          POST_DEPLOY_REQUEST_TIMEOUT_MS: "2000",
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });

test("post-deployment workflow is manual, protected and non-deploying", () => {
  const workflow = read(".github/workflows/post-deploy-verify.yml");

  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /environment:\s*production/);
  assert.match(workflow, /permissions:\s*[\s\S]*contents:\s*read/);
  assert.match(workflow, /POST_DEPLOY_FRONTEND_URL:/);
  assert.match(workflow, /POST_DEPLOY_BACKEND_URL:/);
  assert.doesNotMatch(
    workflow,
    /\b(vercel\s+deploy|render\s+deploy|kubectl|docker\s+push|prisma\s+migrate\s+deploy)\b/i
  );
});

test("production post-deploy UAT is explicitly read-only", () => {
  const workflow = read(".github/workflows/post-deploy-verify.yml");

  assert.match(workflow, /E2E_MUTATIONS:\s*["']0["']/);
  assert.match(workflow, /Run read-only production UAT[\s\S]*npm run test:e2e/);
  assert.doesNotMatch(workflow, /run_mutations/);
});

test("workflow checks endpoints and route catalog before browser UAT", () => {
  const workflow = read(".github/workflows/post-deploy-verify.yml");
  const endpointIndex = workflow.indexOf("npm run verify:post-deploy");
  const routeIndex = workflow.indexOf("npm run check:e2e-routes");
  const uatIndex = workflow.indexOf("npm run test:e2e");

  assert.ok(endpointIndex >= 0);
  assert.ok(routeIndex > endpointIndex);
  assert.ok(uatIndex > routeIndex);
  assert.match(workflow, /npx playwright install --with-deps chromium/);
  assert.match(workflow, /if:\s*always\(\)/);
});

test("package exposes the post-deployment endpoint verifier", () => {
  const packageJson = JSON.parse(read("package.json"));
  const verifier = read("scripts/post-deploy-check.mjs");

  assert.equal(
    packageJson.scripts["verify:post-deploy"],
    "node scripts/post-deploy-check.mjs"
  );
  assert.match(verifier, /health\/\$\{probe\}/);
  assert.match(verifier, /verifyHealthProbe\(backend, "live"\)/);
  assert.match(verifier, /verifyHealthProbe\(backend, "ready"\)/);
  assert.match(verifier, /POST_DEPLOY_FRONTEND_URL/);
  assert.match(verifier, /POST_DEPLOY_BACKEND_URL/);
  assert.match(verifier, /must use https in post-deployment verification/);
});

test("endpoint verifier accepts healthy deployed services", async () => {
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/api/health/live") {
      return res.end(JSON.stringify({ success: true, data: { status: "ok" } }));
    }
    if (req.url === "/api/health/ready") {
      return res.end(JSON.stringify({ success: true, data: { status: "ready" } }));
    }
    res.setHeader("Content-Type", "text/html");
    return res.end("<!doctype html><title>POS</title>");
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;

  try {
    const result = await runVerifier(port);
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /Post-deployment endpoint verification passed/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("endpoint verifier blocks a non-ready backend", async () => {
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/api/health/live") {
      return res.end(JSON.stringify({ success: true, data: { status: "ok" } }));
    }
    if (req.url === "/api/health/ready") {
      res.statusCode = 503;
      return res.end(
        JSON.stringify({ success: false, data: { status: "not-ready" } })
      );
    }
    return res.end(JSON.stringify({ success: true }));
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;

  try {
    const result = await runVerifier(port);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Backend ready returned HTTP 503/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Phase 16E runbook and go-live checklist document the read-only post-deploy gate", () => {
  const phase = read("docs/operations/PRODUCTION_OPERATIONS.md");
  const goLive = read("docs/operations/GO_LIVE_CHECKLIST.md");
  const e2eReadme = read("tests/e2e/README.md");

  assert.match(phase, /Post-Deployment Production Verification Gate/);
  assert.match(phase, /does \*\*not\*\* deploy/i);
  assert.match(phase, /E2E_MUTATIONS=0/);
  assert.match(goLive, /POS Post-Deployment Verification/);
  assert.match(goLive, /Mutation UAT is forced off/i);
  assert.match(e2eReadme, /Phase 16E post-deployment gate/);
});
