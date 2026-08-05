import { mergeRuntimeSettings } from "./runtimeSettings";

const DEFAULT_LOCALE_SETTINGS = Object.freeze({
  timezone: "Asia/Dhaka",
  dateFormat: "MM/DD/YYYY",
  timeFormat: "12 Hour",
  language: "English (BD)",
});

let localeSettings = { ...DEFAULT_LOCALE_SETTINGS };

const LANGUAGE_LOCALES = Object.freeze({
  "English (BD)": "en-BD",
  "English (US)": "en-US",
  "English (UK)": "en-GB",
  "English (EU)": "en-IE",
  "English (IN)": "en-IN",
  "English (AE)": "en-AE",
  "French (EU)": "fr-FR",
  "Hindi (IN)": "hi-IN",
  "Arabic (AE)": "ar-AE",
  "Russian (RU)": "ru-RU",
});

const getDateParts = (date) => {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: localeSettings.timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const read = (type) => parts.find((part) => part.type === type)?.value || "";

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
  };
};

export const setLocaleSettings = (settings = {}) => {
  localeSettings = mergeRuntimeSettings(
    settings || {},
    DEFAULT_LOCALE_SETTINGS
  );

  return { ...localeSettings };
};

export const getLocaleSettings = () => ({ ...localeSettings });

export const formatAppDate = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  try {
    const { year, month, day } = getDateParts(date);
    if (localeSettings.dateFormat === "DD/MM/YYYY") return `${day}/${month}/${year}`;
    if (localeSettings.dateFormat === "YYYY-MM-DD") return `${year}-${month}-${day}`;
    return `${month}/${day}/${year}`;
  } catch {
    return date.toLocaleDateString();
  }
};

export const formatAppTime = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  try {
    return new Intl.DateTimeFormat(
      LANGUAGE_LOCALES[localeSettings.language] || "en-BD",
      {
        timeZone: localeSettings.timezone,
        hour: "2-digit",
        minute: "2-digit",
        hour12: localeSettings.timeFormat !== "24 Hour",
      }
    ).format(date);
  } catch {
    return date.toLocaleTimeString();
  }
};

export const formatAppDateTime = (value = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${formatAppDate(date)} ${formatAppTime(date)}`.trim();
};
