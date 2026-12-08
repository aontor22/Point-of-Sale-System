import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getRuntimeSettingsPage } from "@/services/settingsService";

const DEFAULT_FOOTER = {
  footerText: `2014-${new Date().getFullYear()} © ZensoftPOS. All Rights Reserved`,
  showPoweredBy: false,
};

const FOOTER_SETTINGS_STORAGE_KEY = "zensoft:settings:website:footer";

const normalizeKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const getSettingValue = (settings = {}, keys = [], fallback = "") => {
  const normalizedMap = Object.entries(settings || {}).reduce((acc, [key, value]) => {
    acc[normalizeKey(key)] = value;
    return acc;
  }, {});

  for (const key of keys) {
    const normalizedKey = normalizeKey(key);
    if (Object.prototype.hasOwnProperty.call(settings, key)) return settings[key];
    if (Object.prototype.hasOwnProperty.call(normalizedMap, normalizedKey)) {
      return normalizedMap[normalizedKey];
    }
  }

  return fallback;
};

const toBoolean = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on", "enabled"].includes(normalized)) return true;
    if (["false", "0", "no", "off", "disabled", ""].includes(normalized)) return false;
  }
  return fallback;
};

const normalizeFooterSettings = (settings = {}) => ({
  footerText: getSettingValue(
    settings,
    ["footerText", "footertext", "footer-text", "footer_text"],
    DEFAULT_FOOTER.footerText
  ),
  showPoweredBy: toBoolean(
    getSettingValue(
      settings,
      ["showPoweredBy", "showpoweredby", "show-powered-by", "show_powered_by"],
      DEFAULT_FOOTER.showPoweredBy
    ),
    DEFAULT_FOOTER.showPoweredBy
  ),
});

const readCachedFooterSettings = () => {
  try {
    const cached = window.localStorage.getItem(FOOTER_SETTINGS_STORAGE_KEY);
    return cached ? normalizeFooterSettings(JSON.parse(cached)) : null;
  } catch (_error) {
    return null;
  }
};

const writeCachedFooterSettings = (settings) => {
  try {
    window.localStorage.setItem(
      FOOTER_SETTINGS_STORAGE_KEY,
      JSON.stringify(normalizeFooterSettings(settings))
    );
  } catch (_error) {
    // Local storage can be blocked in private/incognito modes. The API value still works.
  }
};

const Footer = () => {
  const [footerSettings, setFooterSettings] = useState(() => readCachedFooterSettings() || DEFAULT_FOOTER);

  const applyFooterSettings = useCallback((settings = {}) => {
    const normalizedSettings = normalizeFooterSettings(settings);
    setFooterSettings(normalizedSettings);
    writeCachedFooterSettings(normalizedSettings);
  }, []);

  const loadFooterSettings = useCallback(async () => {
    try {
      const response = await getRuntimeSettingsPage("website", "footer");
      applyFooterSettings(response?.settings || {});
    } catch (_error) {
      setFooterSettings(readCachedFooterSettings() || DEFAULT_FOOTER);
    }
  }, [applyFooterSettings]);

  useEffect(() => {
    loadFooterSettings();

    const handleRefresh = (event) => {
      const detail = event?.detail || {};
      if (detail.section && detail.page && (detail.section !== "website" || detail.page !== "footer")) return;

      if (detail.settings) {
        applyFooterSettings(detail.settings);
        return;
      }

      loadFooterSettings();
    };

    const handleStorage = (event) => {
      if (event.key !== FOOTER_SETTINGS_STORAGE_KEY) return;
      setFooterSettings(readCachedFooterSettings() || DEFAULT_FOOTER);
    };

    window.addEventListener("zensoft:settings-refresh", handleRefresh);
    window.addEventListener("storage", handleStorage);

    return () => {
      window.removeEventListener("zensoft:settings-refresh", handleRefresh);
      window.removeEventListener("storage", handleStorage);
    };
  }, [applyFooterSettings, loadFooterSettings]);

  const footerText = useMemo(
    () => footerSettings.footerText || DEFAULT_FOOTER.footerText,
    [footerSettings.footerText]
  );

  return (
    <div className="inline-flex min-h-9 w-full items-center justify-start gap-4 border-t border-slate-200 bg-white px-3 py-2 dark:border-slate-700/50 dark:bg-slate-900 sm:px-6">
      <div className="flex-1 justify-start text-slate-500 dark:text-slate-300 text-xs font-normal font-['Nunito_Sans'] leading-5">
        {footerText}
      </div>

      {footerSettings.showPoweredBy ? (
        <div className="justify-start whitespace-nowrap">
          <span className="text-slate-500 dark:text-slate-300 text-sm font-normal font-['Nunito_Sans'] leading-5">
            Designed & Developed By{" "}
          </span>
          <span className="text-blue-500 text-sm font-normal font-['Nunito_Sans'] leading-5">Zensoft</span>
        </div>
      ) : null}
    </div>
  );
};

export default Footer;
