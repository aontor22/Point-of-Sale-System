const crypto = require("crypto");

const SECRET_MASK = "********";
const ENCRYPTED_PREFIX = "enc:v1";
const SECRET_SETTING_KEYS = new Set(["smtppassword"]);

const normalizeKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const isSecretSetting = (key) => SECRET_SETTING_KEYS.has(normalizeKey(key));

const deriveKey = (secret) =>
  secret ? crypto.createHash("sha256").update(`settings:${secret}`).digest() : null;

const getEncryptionKey = () => {
  const secret = String(
    process.env.SETTINGS_ENCRYPTION_KEY || process.env.JWT_SECRET || ""
  );
  return deriveKey(secret);
};

const encryptSettingSecret = (value) => {
  const plaintext = String(value || "");
  if (!plaintext) return "";

  const key = getEncryptionKey();
  if (!key) {
    const error = new Error(
      "SETTINGS_ENCRYPTION_KEY or JWT_SECRET is required to save secret settings"
    );
    error.statusCode = 503;
    throw error;
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    ENCRYPTED_PREFIX,
    iv.toString("base64url"),
    authTag.toString("base64url"),
    encrypted.toString("base64url"),
  ].join(":");
};

// Keep v1 compatible with all ciphertext produced by earlier releases.
// A previous key is explicitly configured and can never encrypt new values.
const decodeSettingSecret = (value) => {
  const stored = String(value || "");
  if (!stored) return { status: "empty", plaintext: "" };
  if (!stored.startsWith(`${ENCRYPTED_PREFIX}:`)) {
    return { status: "plaintext", plaintext: stored };
  }

  const current = getEncryptionKey();
  const unreadable = { status: "unreadable", plaintext: "" };
  if (!current) return unreadable;

  const parts = stored.split(":");
  if (parts.length !== 5) return unreadable;
  const [, , ivValue, tagValue, encryptedValue] = parts;
  const canonical = (part) =>
    /^[A-Za-z0-9_-]+$/.test(part) &&
    Buffer.from(part, "base64url").toString("base64url") === part;
  if (![ivValue, tagValue, encryptedValue].every(canonical)) return unreadable;
  const iv = Buffer.from(ivValue, "base64url");
  const tag = Buffer.from(tagValue, "base64url");
  const encrypted = Buffer.from(encryptedValue, "base64url");
  if (iv.length !== 12 || tag.length !== 16) return unreadable;

  const keys = [["current", current]];
  const previous = deriveKey(String(process.env.SETTINGS_ENCRYPTION_PREVIOUS_KEY || ""));
  if (previous && !current.equals(previous)) keys.push(["previous", previous]);
  for (const [status, key] of keys) {
    try {
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(tag);
      const plaintext = Buffer.concat([
        decipher.update(encrypted),
        decipher.final(),
      ]).toString("utf8");
      return { status, plaintext };
    } catch (_error) {
      // Never log ciphertext, plaintext, keys or crypto error details.
    }
  }
  return unreadable;
};

const decryptSettingSecret = (value) => decodeSettingSecret(value).plaintext;

// Offline rotation readiness checks return a category, never the secret.
const getSettingSecretStatus = (value) => decodeSettingSecret(value).status;

const shouldPreserveSecret = (value) => {
  const normalized = String(value ?? "").trim();
  return !normalized || normalized === SECRET_MASK;
};

module.exports = {
  ENCRYPTED_PREFIX,
  SECRET_MASK,
  decryptSettingSecret,
  encryptSettingSecret,
  getSettingSecretStatus,
  isSecretSetting,
  shouldPreserveSecret,
};
