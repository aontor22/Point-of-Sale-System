"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const {
  ENCRYPTED_PREFIX, SECRET_MASK, encryptSettingSecret, decryptSettingSecret,
  getSettingSecretStatus, isSecretSetting, shouldPreserveSecret,
} = require("../../src/utils/settingsSecrets");
const { mergeSettings, getSettingsValues, getSettingsBundle } = require("../../src/utils/settingsPolicy");

const primary = "fixture-key-old-only-for-local-tests";
const next = "fixture-key-new-only-for-local-tests";
const jwt = "fixture-jwt-only-for-local-tests";
const message = "fixture SMTP password: বাংলা 🔑";
const envNames = ["SETTINGS_ENCRYPTION_KEY", "SETTINGS_ENCRYPTION_PREVIOUS_KEY", "JWT_SECRET"];
const useKeys = (current, previous, fallback) => {
  for (const [i, value] of [current, previous, fallback].entries()) {
    if (value === undefined) delete process.env[envNames[i]];
    else process.env[envNames[i]] = value;
  }
};
const withKeys = (fn) => async () => {
  const saved = envNames.map((key) => process.env[key]);
  try { useKeys(); await fn(); } finally { useKeys(...saved); }
};
// Independent v1 fixture using exactly the old format and derivation.
const oldEncrypt = (secret, text = message) => {
  const key = crypto.createHash("sha256").update(`settings:${secret}`).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return `enc:v1:${iv.toString("base64url")}:${cipher.getAuthTag().toString("base64url")}:${ciphertext.toString("base64url")}`;
};
const readWith = (value, key) => {
  const [, , iv, tag, body] = value.split(":");
  const decipher = crypto.createDecipheriv("aes-256-gcm", crypto.createHash("sha256").update(`settings:${key}`).digest(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
};

test("legacy v1 ciphertext and existing plaintext remain readable", withKeys(() => {
  useKeys(primary);
  assert.equal(ENCRYPTED_PREFIX, "enc:v1");
  assert.equal(decryptSettingSecret(oldEncrypt(primary)), message);
  assert.equal(decryptSettingSecret(message), message);
  assert.equal(getSettingSecretStatus(message), "plaintext");
  assert.equal(decryptSettingSecret(null), "");
  assert.equal(getSettingSecretStatus(null), "empty");
}));
test("JWT-only configuration keeps exact previous v1 behavior", withKeys(() => {
  useKeys(undefined, undefined, jwt);
  assert.equal(decryptSettingSecret(oldEncrypt(jwt)), message);
  assert.equal(readWith(encryptSettingSecret(message), jwt), message);
}));
test("old dedicated key becomes explicit read-only fallback", withKeys(() => {
  useKeys(next, primary, jwt);
  assert.equal(decryptSettingSecret(oldEncrypt(primary)), message);
  assert.equal(getSettingSecretStatus(oldEncrypt(primary)), "previous");
  const stored = encryptSettingSecret(message);
  assert.equal(readWith(stored, next), message);
  assert.throws(() => readWith(stored, primary));
  assert.equal(getSettingSecretStatus(stored), "current");
}));
test("moving away from JWT-derived encryption requires explicit previous key", withKeys(() => {
  const stored = oldEncrypt(jwt);
  useKeys(next, undefined, jwt);
  assert.equal(decryptSettingSecret(stored), "");
  useKeys(next, jwt, jwt);
  assert.equal(decryptSettingSecret(stored), message);
  assert.equal(getSettingSecretStatus(stored), "previous");
}));
test("staged two-key deployment allows both generations to read new and old writes", withKeys(() => {
  useKeys(primary, next, jwt);
  const oldWrite = encryptSettingSecret(message);
  useKeys(next, primary, jwt);
  const newWrite = encryptSettingSecret(message);
  assert.equal(decryptSettingSecret(oldWrite), message);
  useKeys(primary, next, jwt);
  assert.equal(decryptSettingSecret(newWrite), message);
  assert.equal(getSettingSecretStatus(newWrite), "previous");
}));
test("previous-only configuration cannot save or decrypt when no current source exists", withKeys(() => {
  useKeys(undefined, primary);
  assert.throws(() => encryptSettingSecret(message), (error) => error.statusCode === 503);
  assert.equal(getSettingSecretStatus(oldEncrypt(primary)), "unreadable");
  assert.equal(decryptSettingSecret(oldEncrypt(primary)), "");
}));
test("wrong keys and tampering fail closed without exposing input", withKeys(() => {
  const stored = oldEncrypt(primary);
  useKeys(next, jwt);
  assert.equal(decryptSettingSecret(stored), "");
  assert.equal(getSettingSecretStatus(stored), "unreadable");
  useKeys(next, primary);
  for (const index of [2, 3, 4]) {
    const parts = stored.split(":");
    const bytes = Buffer.from(parts[index], "base64url");
    bytes[0] ^= 1;
    parts[index] = bytes.toString("base64url");
    assert.equal(decryptSettingSecret(parts.join(":")), "");
  }
}));
test("malformed v1 values fail closed including noncanonical encoding", withKeys(() => {
  useKeys(primary, next);
  const stored = oldEncrypt(primary);
  for (const value of ["enc:v1:", "enc:v1:a:b:c", stored+":extra", stored+"=", stored.replace(/^enc:v1:([^:]+):/, "enc:v1:$1!:")]) {
    assert.equal(getSettingSecretStatus(value), "unreadable");
    assert.equal(decryptSettingSecret(value), "");
  }
}));
test("duplicate keys, empty values, masking and normalized secret names stay compatible", withKeys(() => {
  useKeys(primary, primary);
  assert.equal(getSettingSecretStatus(oldEncrypt(primary)), "current");
  assert.equal(encryptSettingSecret(""), "");
  assert.equal(SECRET_MASK, "********");
  assert.equal(shouldPreserveSecret(SECRET_MASK), true);
  assert.equal(shouldPreserveSecret(""), true);
  assert.equal(shouldPreserveSecret(message), false);
  assert.equal(isSecretSetting("SMTP-Password"), true);
  assert.equal(isSecretSetting("smtpUsername"), false);
  assert.notEqual(encryptSettingSecret(message), encryptSettingSecret(message));
}));
test("real settings consumer decrypts both key generations and preserves ordinary values", withKeys(() => {
  useKeys(next, primary, jwt);
  const old = JSON.stringify(oldEncrypt(primary));
  const fresh = JSON.stringify(encryptSettingSecret(message));
  for (const value of [old, fresh]) {
    assert.deepEqual(mergeSettings({ smtpPassword: "", smtpHost: "" }, [{ key: "SMTP-password", value }, { key: "smtpHost", value: "mail.fixture.invalid" }]), { smtpPassword: message, smtpHost: "mail.fixture.invalid" });
  }
}));
test("tenant-scoped settings reads and bundle reads keep the old SMTP credential available", withKeys(async () => {
  useKeys(next, primary);
  const db = { appSetting: { findMany: async ({ where }) => {
    assert.equal(where.companyId, "fixture-company");
    return [{ section: "system", page: "email", key: "smtpPassword", value: JSON.stringify(oldEncrypt(primary)) }];
  } } };
  const defaults = { smtpPassword: "" };
  const values = await getSettingsValues({ companyId: "fixture-company", section: "system", page: "email", defaults, db, cache: false });
  assert.equal(values.smtpPassword, message);
  const bundle = await getSettingsBundle({ companyId: "fixture-company", pages: [{ name: "email", section: "system", page: "email", defaults }], db, cache: false });
  assert.equal(bundle.email.smtpPassword, message);
}));
test("offline readiness CLI exposes only aggregate categories and rejects unsafe retirement", withKeys(() => {
  useKeys(next, primary, jwt);
  const cli = path.resolve(__dirname, "../../scripts/check-settings-encryption.js");
  const old = oldEncrypt(primary), fresh = encryptSettingSecret(message);
  const input = JSON.stringify([JSON.stringify(old), JSON.stringify(fresh), "fixture-plaintext", null, "enc:v1:broken"]);
  const run = (values, args = []) => spawnSync(process.execPath, [cli, ...args], { input: values, encoding: "utf8", env: process.env });
  const mixed = run(input);
  assert.equal(mixed.status, 1);
  assert.deepEqual(JSON.parse(mixed.stdout), { total: 5, empty: 1, plaintext: 1, current: 1, previous: 1, unreadable: 1 });
  for (const secret of [primary, next, jwt, message, old, fresh, "fixture-plaintext"]) assert.ok(!(mixed.stdout + mixed.stderr).includes(secret));
  assert.equal(run(JSON.stringify([old, fresh])).status, 0);
  assert.equal(run(JSON.stringify([old, fresh]), ["--current-only"]).status, 1);
  assert.equal(run(JSON.stringify([fresh, null]), ["--current-only"]).status, 0);
  assert.equal(run(JSON.stringify([{ value: old }])).status, 2);
  assert.equal(run("invalid").status, 2);
  assert.equal(run(JSON.stringify(["false", "0", "{}", "null"]), ["--current-only"]).status, 1);
}));
test("actual SMTP config consumer receives both generations, without any mail or DB connection", withKeys(async () => {
  useKeys(next, primary, jwt);
  const Module = require("node:module");
  const { invalidateSettingsCache } = require("../../src/utils/settingsPolicy");
  const load = Module._load;
  const mailerPath = require.resolve("../../src/utils/mailer");
  const savedMailer = require.cache[mailerPath];
  const old = oldEncrypt(primary), fresh = encryptSettingSecret(message);
  const db = { appSetting: { findMany: async ({ where }) => {
    assert.ok(["rotation-fixture-old", "rotation-fixture-new"].includes(where.companyId));
    assert.equal(where.section, "system"); assert.equal(where.page, "email");
    return [
      { key: "smtpHost", value: "mail.fixture.invalid" },
      { key: "smtpUsername", value: "fixture@example.invalid" },
      { key: "smtpPassword", value: JSON.stringify(where.companyId.endsWith("old") ? old : fresh) },
      { key: "smtpFromEmail", value: "fixture@example.invalid" },
    ];
  } } };
  Module._load = function (request, parent, isMain) {
    if (request === "nodemailer" && parent?.filename === mailerPath) return { createTransport: () => { throw new Error("External transport forbidden in this test"); } };
    if (request === "../config/prisma" && parent?.filename === require.resolve("../../src/utils/settingsPolicy")) return db;
    return load.call(this, request, parent, isMain);
  };
  delete require.cache[mailerPath];
  invalidateSettingsCache();
  try {
    const { getCompanyMailerConfig } = require(mailerPath);
    for (const company of ["rotation-fixture-old", "rotation-fixture-new"]) {
      const config = await getCompanyMailerConfig(company);
      assert.equal(config.auth.pass, message);
      assert.equal(config.auth.user, "fixture@example.invalid");
      assert.equal(config.host, "mail.fixture.invalid");
    }
  } finally {
    Module._load = load;
    invalidateSettingsCache();
    if (savedMailer) require.cache[mailerPath] = savedMailer; else delete require.cache[mailerPath];
  }
}));
