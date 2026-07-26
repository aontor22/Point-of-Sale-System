const MAX_CUSTOM_FIELD_COUNT = 20;
const MAX_CUSTOM_FIELD_KEY_LENGTH = 100;
const MAX_CUSTOM_FIELD_VALUE_LENGTH = 1000;
const MAX_CUSTOM_FIELDS_BYTES = 16 * 1024;

const makeValidationError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const parseCustomFields = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      throw makeValidationError("Custom fields must be valid JSON");
    }
  }

  return value;
};

const normalizeCustomFields = (value) => {
  const parsed = parseCustomFields(value);
  if (parsed === undefined || parsed === null) return parsed;

  if (
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    Object.getPrototypeOf(parsed) !== Object.prototype
  ) {
    throw makeValidationError("Custom fields must be a JSON object");
  }

  const entries = Object.entries(parsed);
  if (entries.length > MAX_CUSTOM_FIELD_COUNT) {
    throw makeValidationError(
      `Custom fields cannot contain more than ${MAX_CUSTOM_FIELD_COUNT} values`
    );
  }

  const normalized = {};
  for (const [rawKey, rawValue] of entries) {
    const key = String(rawKey || "").trim();
    if (!key || key.length > MAX_CUSTOM_FIELD_KEY_LENGTH) {
      throw makeValidationError("Custom field labels must be 1-100 characters");
    }
    if (
      rawValue !== null &&
      !["string", "number", "boolean"].includes(typeof rawValue)
    ) {
      throw makeValidationError(
        "Custom field values must be text, numbers, booleans, or null"
      );
    }

    const normalizedValue =
      typeof rawValue === "string" ? rawValue.trim() : rawValue;
    if (
      typeof normalizedValue === "string" &&
      normalizedValue.length > MAX_CUSTOM_FIELD_VALUE_LENGTH
    ) {
      throw makeValidationError(
        `Custom field values cannot exceed ${MAX_CUSTOM_FIELD_VALUE_LENGTH} characters`
      );
    }
    normalized[key] = normalizedValue;
  }

  if (Buffer.byteLength(JSON.stringify(normalized)) > MAX_CUSTOM_FIELDS_BYTES) {
    throw makeValidationError("Custom fields payload is too large");
  }

  return normalized;
};

const normalizeConfiguredCustomFields = (
  value,
  { enabled = false, label = "", entityName = "record" } = {}
) => {
  const normalized = normalizeCustomFields(value);
  if (normalized === undefined || normalized === null) return normalized;

  const configuredLabel = String(label || "").trim();
  if (!enabled || !configuredLabel) {
    throw makeValidationError(
      `Custom fields are disabled for this ${entityName}`
    );
  }

  if (Object.keys(normalized).some((key) => key !== configuredLabel)) {
    throw makeValidationError(
      `Only the configured custom field "${configuredLabel}" is allowed`
    );
  }

  return normalized;
};

module.exports = {
  MAX_CUSTOM_FIELD_COUNT,
  MAX_CUSTOM_FIELDS_BYTES,
  normalizeConfiguredCustomFields,
  normalizeCustomFields,
  parseCustomFields,
};
