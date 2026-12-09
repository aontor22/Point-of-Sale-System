"use strict";

const EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/;
const fail = (message, statusCode = 503) => Object.assign(new Error(message), { statusCode });

// Server-only, explicitly scoped to one company. No database settings or browser secrets.
function getGmailConfig(companyId, isTest = false, env = process.env) {
  const mode = String(env.GMAIL_API_MODE || "off");
  if (!companyId || !env.GMAIL_API_COMPANY_ID || companyId !== env.GMAIL_API_COMPANY_ID || mode === "off") return null;
  if (!["test-only", "all"].includes(mode)) throw fail("Gmail API mode is invalid");
  if (mode === "test-only" && !isTest) return null;
  const config = {
    clientId: String(env.GMAIL_CLIENT_ID || "").trim(),
    clientSecret: String(env.GMAIL_CLIENT_SECRET || "").trim(),
    refreshToken: String(env.GMAIL_REFRESH_TOKEN || "").trim(),
    fromEmail: String(env.GMAIL_FROM_EMAIL || "").trim(),
  };
  if (!config.clientId || !config.clientSecret || !config.refreshToken || !EMAIL.test(config.fromEmail)) {
    throw fail("Gmail API configuration is incomplete");
  }
  return config;
}

async function requestJson(fetcher, url, options, stage) {
  try {
    const response = await fetcher(url, { ...options, redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!response.ok) {
      // Do not expose provider response bodies, headers, credentials or message content.
      throw fail(`${stage} failed (HTTP ${Number(response.status) || 0})`, 502);
    }
    return await response.json();
  } catch (error) {
    if (error?.statusCode === 502 && /^Gmail (OAuth|delivery) failed \(HTTP \d+\)$/.test(error.message)) throw error;
    throw fail(`${stage} failed`, 502);
  }
}

async function sendGmail({ config, to, subject, text, html, isTest = false }, { fetcher = globalThis.fetch, compose } = {}) {
  const recipient = isTest ? config.fromEmail : String(to || "").trim();
  if (!EMAIL.test(recipient)) throw fail("A valid recipient email is required", 400);
  // The authorized test endpoint sends a fixed synthetic message to the configured sender only.
  const message = isTest ? { subject: "Zensoft POS Gmail API test", text: "Zensoft POS Gmail API is working." } : { subject: String(subject || "Zensoft POS notification"), text: text || undefined, html: html || undefined };
  const build = compose || (async (mail) => {
    const transport = require("nodemailer").createTransport({ streamTransport: true, buffer: true, newline: "windows", disableFileAccess: true, disableUrlAccess: true });
    return (await transport.sendMail(mail)).message;
  });
  let raw;
  try {
    raw = await build({ from: { name: "Zensoft POS", address: config.fromEmail }, to: recipient, ...message, disableFileAccess: true, disableUrlAccess: true });
  } catch (_) { throw fail("Gmail message composition failed", 502); }
  if (!Buffer.isBuffer(raw) || !raw.length) throw fail("Gmail message composition failed", 502);
  const token = await requestJson(fetcher, "https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: config.refreshToken, grant_type: "refresh_token" }),
  }, "Gmail OAuth");
  if (typeof token?.access_token !== "string" || !token.access_token || /[\r\n]/.test(token.access_token)) throw fail("Gmail OAuth returned no usable access token", 502);
  const sent = await requestJson(fetcher, "https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST", headers: { Authorization: `Bearer ${token.access_token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: raw.toString("base64url") }),
  }, "Gmail delivery");
  if (typeof sent?.id !== "string" || !sent.id) throw fail("Gmail delivery returned no message ID", 502);
  return { sent: true, messageId: sent.id, accepted: [recipient] };
}
module.exports = { getGmailConfig, sendGmail };
