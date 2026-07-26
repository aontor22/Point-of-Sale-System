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

const getEncryptionKey = () => {
  const secret = String(
    process.env.SETTINGS_ENCRYPTION_KEY || process.env.JWT_SECRET || ""
  );
  return secret ? crypto.createHash("sha256").update(`settings:${secret}`).digest() : null;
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

const decryptSettingSecret = (value) => {
  const stored = String(value || "");
  if (!stored) return "";
  if (!stored.startsWith(`${ENCRYPTED_PREFIX}:`)) return stored;

  const key = getEncryptionKey();
  if (!key) return "";

  try {
    const [, , ivValue, tagValue, encryptedValue] = stored.split(":");
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivValue, "base64url")
    );
    decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedValue, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch (_error) {
    return "";
  }
};

const shouldPreserveSecret = (value) => {
  const normalized = String(value ?? "").trim();
  return !normalized || normalized === SECRET_MASK;
};

module.exports = {
  ENCRYPTED_PREFIX,
  SECRET_MASK,
  decryptSettingSecret,
  encryptSettingSecret,
  isSecretSetting,
  shouldPreserveSecret,
};
