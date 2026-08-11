const FRONTEND_URL = String(process.env.POST_DEPLOY_FRONTEND_URL || "").trim();
const BACKEND_URL = String(process.env.POST_DEPLOY_BACKEND_URL || "").trim();
const ALLOW_INSECURE = /^(1|true|yes|on)$/i.test(
  String(process.env.ALLOW_INSECURE_POST_DEPLOY_URLS || "")
);

const RETRIES = Number.parseInt(process.env.POST_DEPLOY_RETRIES || "6", 10);
const RETRY_DELAY_MS = Number.parseInt(
  process.env.POST_DEPLOY_RETRY_DELAY_MS || "2000",
  10
);
const REQUEST_TIMEOUT_MS = Number.parseInt(
  process.env.POST_DEPLOY_REQUEST_TIMEOUT_MS || "15000",
  10
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const parseRequiredUrl = (value, label) => {
  if (!value) {
    throw new Error(`${label} is required`);
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} must be a valid absolute URL`);
  }

  if (!ALLOW_INSECURE && parsed.protocol !== "https:") {
    throw new Error(`${label} must use https in post-deployment verification`);
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`${label} must use http or https`);
  }

  parsed.hash = "";
  parsed.search = "";
  parsed.pathname = parsed.pathname.replace(/\/+$/, "") || "/";
  return parsed;
};

const buildBackendHealthUrl = (backend, probe) => {
  const url = new URL(backend.toString());
  let basePath = url.pathname.replace(/\/+$/, "");

  if (!basePath || basePath === "/") {
    basePath = "/api";
  } else if (!basePath.endsWith("/api")) {
    basePath += "/api";
  }

  url.pathname = `${basePath}/health/${probe}`;
  return url.toString();
};

const readJsonSafely = async (response) => {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const request = async (url, label) => {
  const response = await fetch(url, {
    method: "GET",
    redirect: "follow",
    headers: {
      "Cache-Control": "no-cache",
      "User-Agent": "zensoft-pos-post-deploy-verifier/1.0",
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const error = new Error(`${label} returned HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }

  return response;
};

const withRetry = async (label, action) => {
  const attempts = Number.isFinite(RETRIES) && RETRIES > 0 ? RETRIES : 1;
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      console.warn(`${label} attempt ${attempt}/${attempts} failed; retrying`);
      await sleep(Math.max(RETRY_DELAY_MS, 0));
    }
  }

  throw lastError;
};

const verifyFrontend = async (frontend) => {
  const response = await withRetry("Frontend reachability", () =>
    request(frontend.toString(), "Frontend")
  );

  const contentType = response.headers.get("content-type") || "";
  console.log(
    `PASS frontend reachable (${response.status}${
      contentType ? `, ${contentType.split(';')[0]}` : ""
    })`
  );
};

const verifyHealthProbe = async (backend, probe) => {
  const url = buildBackendHealthUrl(backend, probe);
  const response = await withRetry(`Backend ${probe}`, () =>
    request(url, `Backend ${probe}`)
  );
  const payload = await readJsonSafely(response);

  if (!payload || payload.success !== true) {
    throw new Error(`Backend ${probe} returned an unexpected health payload`);
  }

  if (probe === "live" && payload?.data?.status !== "ok") {
    throw new Error("Backend live probe did not report status=ok");
  }

  if (probe === "ready" && payload?.data?.status !== "ready") {
    throw new Error("Backend ready probe did not report status=ready");
  }

  console.log(`PASS backend ${probe} (${response.status})`);
};

const main = async () => {
  const frontend = parseRequiredUrl(
    FRONTEND_URL,
    "POST_DEPLOY_FRONTEND_URL"
  );
  const backend = parseRequiredUrl(BACKEND_URL, "POST_DEPLOY_BACKEND_URL");

  await verifyHealthProbe(backend, "live");
  await verifyHealthProbe(backend, "ready");
  await verifyFrontend(frontend);

  console.log("Post-deployment endpoint verification passed.");
};

main().catch((error) => {
  console.error(`Post-deployment verification failed: ${error?.message || error}`);
  process.exitCode = 1;
});
