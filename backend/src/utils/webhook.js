const crypto = require("crypto");
const http = require("http");
const https = require("https");
const {
  normalizeRemoteImageUrl,
  resolvePublicAddress,
} = require("./remoteImage");
const { getSettingsValues, toBoolean } = require("./settingsPolicy");

const WEBHOOK_TIMEOUT_MS = 5_000;
const WEBHOOK_MAX_RESPONSE_BYTES = 64 * 1024;

const normalizeWebhookUrl = (value) => {
  try {
    return normalizeRemoteImageUrl(value);
  } catch (_error) {
    const error = new Error(
      "Webhook URL must be a public HTTP(S) URL using a standard port"
    );
    error.statusCode = 400;
    error.code = "INVALID_WEBHOOK_URL";
    throw error;
  }
};

const makeSignature = (body) => {
  const secret = String(process.env.WEBHOOK_SIGNING_SECRET || "");
  return secret
    ? crypto.createHmac("sha256", secret).update(body).digest("hex")
    : "";
};

const postWebhook = async (urlValue, payload) => {
  const url = normalizeWebhookUrl(urlValue);
  const resolved = await resolvePublicAddress(url.hostname);
  const body = JSON.stringify(payload);
  const signature = makeSignature(body);
  const client = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const request = client.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "User-Agent": "Zensoft-POS-Webhook/1.0",
          ...(signature ? { "X-Zensoft-Signature-256": `sha256=${signature}` } : {}),
        },
        lookup: (_hostname, options, callback) => {
          if (options?.all) {
            callback(null, [
              { address: resolved.address, family: resolved.family },
            ]);
            return;
          }
          callback(null, resolved.address, resolved.family);
        },
        timeout: WEBHOOK_TIMEOUT_MS,
      },
      (response) => {
        let responseBytes = 0;
        response.on("data", (chunk) => {
          responseBytes += chunk.length;
          if (responseBytes > WEBHOOK_MAX_RESPONSE_BYTES) response.destroy();
        });
        response.on("end", () => {
          const statusCode = Number(response.statusCode || 0);
          if (statusCode >= 200 && statusCode < 300) {
            resolve({ delivered: true, statusCode });
          } else {
            const error = new Error(`Webhook returned HTTP ${statusCode || "error"}`);
            error.statusCode = 502;
            reject(error);
          }
        });
      }
    );

    request.on("timeout", () => request.destroy(new Error("Webhook request timed out")));
    request.on("error", reject);
    request.end(body);
  });
};

const dispatchCompanyWebhook = async ({ companyId, event, data }) => {
  const integrations = await getSettingsValues({
    companyId,
    section: "other",
    page: "integrations",
    defaults: { enableWebhook: false, webhookUrl: "" },
  });

  if (
    !toBoolean(integrations.enableWebhook, false) ||
    !String(integrations.webhookUrl || "").trim()
  ) {
    return { delivered: false, reason: "disabled" };
  }

  return postWebhook(integrations.webhookUrl, {
    id: crypto.randomUUID(),
    event,
    createdAt: new Date().toISOString(),
    companyId,
    data,
  });
};

const scheduleCompanyWebhook = (payload) => {
  setImmediate(() => {
    dispatchCompanyWebhook(payload).catch((error) => {
      console.error(`Webhook ${payload.event} delivery failed:`, error.message);
    });
  });
};

module.exports = {
  WEBHOOK_MAX_RESPONSE_BYTES,
  WEBHOOK_TIMEOUT_MS,
  dispatchCompanyWebhook,
  normalizeWebhookUrl,
  postWebhook,
  scheduleCompanyWebhook,
};
