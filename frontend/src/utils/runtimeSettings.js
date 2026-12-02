export const normalizeSettingKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

export const readSetting = (settings = {}, key, fallback) => {
  if (Object.prototype.hasOwnProperty.call(settings, key)) return settings[key];
  const normalizedKey = normalizeSettingKey(key);
  const match = Object.entries(settings || {}).find(
    ([candidate]) => normalizeSettingKey(candidate) === normalizedKey
  );
  return match ? match[1] : fallback;
};

export const toSettingBoolean = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on", "enabled"].includes(normalized)) return true;
    if (["false", "0", "no", "off", "disabled", ""].includes(normalized)) return false;
  }
  return fallback;
};

export const toSettingNumber = (value, fallback, minimum, maximum) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, minimum), maximum);
};

export const mergeRuntimeSettings = (settings = {}, defaults = {}) =>
  Object.keys(defaults).reduce((acc, key) => {
    acc[key] = readSetting(settings, key, defaults[key]);
    return acc;
  }, {});

export const getDefaultLandingPath = (basicSettings = {}, posSettings = {}) => {
  const landing = String(readSetting(basicSettings, "defaultLanding", "Dashboard"));

  if (landing === "Products") return "/products";
  if (landing === "Reports") return "/reports/sales-report";
  if (landing === "POS") {
    const mode = String(readSetting(posSettings, "defaultPosMode", "POS 1"));
    if (mode === "POS 2") return "/sales/pos/pos-2";
    if (mode === "POS 3") return "/sales/pos/pos-3";
    return "/sales/pos/pos-1";
  }

  return "/dashboard/admin";
};
