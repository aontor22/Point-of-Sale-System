import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getSettingsPage } from "@/services/settingsService";

const DEFAULT_FOOTER = {
  footerText: "2014-2025 © ZensoftPOS. All Right Reserved",
  showPoweredBy: true,
};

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
    if (["false", "0", "no", "off", "disabled"].includes(normalized)) return false;
  }
  return fallback;
};

const Footer = () => {
  const [footerSettings, setFooterSettings] = useState(DEFAULT_FOOTER);

  const loadFooterSettings = useCallback(async () => {
    try {
      const response = await getSettingsPage("website", "footer");
      const settings = response?.settings || {};

      setFooterSettings({
        footerText: getSettingValue(
          settings,
          ["footerText", "footertext", "footer-text"],
          DEFAULT_FOOTER.footerText
        ),
        showPoweredBy: toBoolean(
          getSettingValue(
            settings,
            ["showPoweredBy", "showpoweredby", "show-powered-by"],
            DEFAULT_FOOTER.showPoweredBy
          ),
          DEFAULT_FOOTER.showPoweredBy
        ),
      });
    } catch (_error) {
      setFooterSettings(DEFAULT_FOOTER);
    }
  }, []);

  useEffect(() => {
    loadFooterSettings();

    const handleRefresh = () => loadFooterSettings();
    window.addEventListener("zensoft:settings-refresh", handleRefresh);

    return () => {
      window.removeEventListener("zensoft:settings-refresh", handleRefresh);
    };
  }, [loadFooterSettings]);

  const footerText = useMemo(
    () => footerSettings.footerText || DEFAULT_FOOTER.footerText,
    [footerSettings.footerText]
  );

  return (
    <div className="w-full h-9 px-6 py-2 bg-Brand-White dark:border-slate-700/50 border-t border-Transparent-Secondry-Transparent inline-flex justify-start items-center gap-4">
      <div className="flex-1 justify-start text-slate-500 dark:text-slate-300 text-xs font-normal font-['Nunito_Sans'] leading-5">
        {footerText}
      </div>

      {footerSettings.showPoweredBy ? (
        <div className="justify-start">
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
