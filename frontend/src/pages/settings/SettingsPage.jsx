import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  DatabaseBackup,
  Cloud,
  HardDrive,
  Images,
  Archive,
  Activity,
  FileCheck2,
  History,
  MailCheck,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  Upload,
} from "lucide-react";
import { appToast } from "@/components/ui/AppToast";
import { createBackupGuard } from "@/utils/backupAccess";
import { can, isSuperAdmin } from "@/utils/permissions";
import { createScopedSettingsGuard, isScopedSettingsSection, settingsSectionPermission } from "@/utils/financialSettingsAccess";
import {
  flattenFields,
  getDefaultValues,
  getSettingsPageConfig,
  SETTINGS_SECTIONS,
} from "./settingsConfigs";
import {
  getSettingsPage,
  getCloudinaryUsage,
  resetSettingsPage,
  testSettingsEmail,
  updateSettingsPage,
} from "@/services/settingsService";
import { useCurrency } from "@/context/CurrencyContext";
import { saveCurrencyRates, resetCurrencyRates } from "@/services/currencyService";
import {
  downloadCompanyBackup,
  getBackupCompanies,
  getBackupHistory,
  getBackupRecoveryStatus,
  getStoredBackupDownload,
  previewBackupRestore,
  verifyStoredBackup,
} from "@/services/backupService";
import { useLanguage } from "@/context/LanguageContext";

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

const labelClass = "mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200";

const normalizeLookupKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const FOOTER_SETTINGS_STORAGE_KEY = "zensoft:settings:website:footer";

const toBooleanValue = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on", "enabled"].includes(normalized)) return true;
    if (["false", "0", "no", "off", "disabled", ""].includes(normalized)) return false;
  }
  return fallback;
};

const cacheFooterSettings = (settings = {}) => {
  try {
    window.localStorage.setItem(FOOTER_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Local storage is optional; the API remains the source of truth.
  }
};

const isFooterSettingsPage = (sectionKey, pageKey) => sectionKey === "website" && pageKey === "footer";
const isCurrencySettingsPage = (sectionKey, pageKey) => sectionKey === "financial" && pageKey === "currency";
const isLocalizationSettingsPage = (sectionKey, pageKey) => sectionKey === "general" && pageKey === "localization";
const isBackupSettingsPage = (sectionKey, pageKey) => sectionKey === "system" && pageKey === "backup";
const isCloudinaryUsagePage = (sectionKey, pageKey) => sectionKey === "system" && pageKey === "cloudinary-usage";
const isEmailSettingsPage = (sectionKey, pageKey) => sectionKey === "system" && pageKey === "email";

const formatBytes = (value) => {
  const bytes = Number(value || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const amount = bytes / 1024 ** index;
  return `${amount >= 10 || index === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[index]}`;
};

const formatQuotaValue = (quota = {}) => {
  const used = Number(quota?.used || 0);
  const limit = Number(quota?.limit || 0);
  return limit > 0 ? `${used.toLocaleString()} / ${limit.toLocaleString()}` : used.toLocaleString();
};

function CloudinaryUsagePanel({ usage, loading, error, onRefresh, t }) {
  if (loading && !usage) {
    return (
      <section className="flex min-h-64 items-center justify-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
        <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
      </section>
    );
  }

  if (error && !usage) {
    return (
      <section className="rounded-xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900/50 dark:bg-red-950/20">
        <AlertCircle className="mx-auto h-7 w-7 text-red-600" />
        <p className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>
        <button type="button" onClick={() => onRefresh(true)} className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white">
          {t("Retry")}
        </button>
      </section>
    );
  }

  if (!usage?.configured) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 dark:border-amber-900/50 dark:bg-amber-950/20">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">{t("Cloudinary is not fully configured")}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {t("Add the missing environment variables in the backend deployment, then refresh this page.")}
            </p>
            <p className="mt-3 font-mono text-xs text-amber-700 dark:text-amber-300">
              {(usage?.missingConfiguration || []).join(", ") || "Cloudinary configuration unavailable"}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const summary = usage.summary || {};
  const quotaItems = [
    { key: "storage", label: "Account Storage", value: formatBytes(usage.account?.storage?.used), detail: usage.account?.storage?.limit ? `${formatBytes(usage.account.storage.used)} / ${formatBytes(usage.account.storage.limit)}` : formatBytes(usage.account?.storage?.used), percent: usage.account?.storage?.usedPercent || 0 },
    { key: "bandwidth", label: "Bandwidth", value: formatBytes(usage.account?.bandwidth?.used), detail: usage.account?.bandwidth?.limit ? `${formatBytes(usage.account.bandwidth.used)} / ${formatBytes(usage.account.bandwidth.limit)}` : formatBytes(usage.account?.bandwidth?.used), percent: usage.account?.bandwidth?.usedPercent || 0 },
    { key: "transformations", label: "Transformations", value: Number(usage.account?.transformations?.used || 0).toLocaleString(), detail: formatQuotaValue(usage.account?.transformations), percent: usage.account?.transformations?.usedPercent || 0 },
    { key: "requests", label: "Requests", value: Number(usage.account?.requests?.used || 0).toLocaleString(), detail: formatQuotaValue(usage.account?.requests), percent: usage.account?.requests?.usedPercent || 0 },
  ];

  return (
    <div className="space-y-5">
      <section className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 p-5 dark:border-blue-900/50 dark:from-blue-950/20 dark:to-cyan-950/20">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white"><Cloud className="h-6 w-6" /></div>
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-slate-100">{t("Cloudinary Storage Monitor")}</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {usage.scope?.type === "company" ? t("Company-scoped managed assets") : t("All managed account assets")}{usage.cloudName ? ` · ${usage.cloudName}` : ""}
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {usage.cached ? t("Cached result") : t("Live result")} · {usage.scannedAt ? new Date(usage.scannedAt).toLocaleString() : "-"}
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Managed Assets", value: Number(summary.assetCount || 0).toLocaleString(), sub: formatBytes(summary.totalBytes), icon: HardDrive, tone: "blue" },
          { label: "Images", value: Number(summary.imageCount || 0).toLocaleString(), sub: formatBytes(summary.imageBytes), icon: Images, tone: "emerald" },
          { label: "Stored Backups", value: Number(summary.backupCount || 0).toLocaleString(), sub: formatBytes(summary.backupBytes), icon: Archive, tone: "amber" },
          { label: "Cloud Plan", value: usage.account?.plan || "-", sub: `${Number(usage.account?.resources || 0).toLocaleString()} resources`, icon: Activity, tone: "violet" },
        ].filter(item => item.label !== "Cloud Plan" || usage.account).map((item) => {
          const Icon = item.icon;
          const toneClass = { blue: "bg-blue-50 text-blue-600", emerald: "bg-emerald-50 text-emerald-600", amber: "bg-amber-50 text-amber-600", violet: "bg-violet-50 text-violet-600" }[item.tone];
          return (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${toneClass}`}><Icon className="h-5 w-5" /></div>
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{t(item.label)}</p>
              <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">{item.value}</p>
              <p className="mt-1 text-xs text-slate-400">{item.sub}</p>
            </div>
          );
        })}
      </div>

      {usage.account && <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <h2 className="font-semibold text-slate-900 dark:text-slate-100">{t("Account Quota")}</h2>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {quotaItems.map((item) => {
            const percent = Math.min(Math.max(Number(item.percent || 0), 0), 100);
            return (
              <div key={item.key}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-200">{t(item.label)}</span>
                  <span className="text-slate-500 dark:text-slate-400">{item.detail}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div className={`h-full rounded-full ${percent >= 85 ? "bg-red-500" : percent >= 65 ? "bg-amber-500" : "bg-blue-600"}`} style={{ width: `${percent}%` }} />
                </div>
                <p className="mt-1 text-right text-xs text-slate-400">{percent.toFixed(1)}%</p>
              </div>
            );
          })}
        </div>
      </section>}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800"><h2 className="font-semibold text-slate-900 dark:text-slate-100">{t("Usage by Folder")}</h2></div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {(usage.byEntity || []).length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">{t("No managed Cloudinary assets found.")}</div>
          ) : (usage.byEntity || []).map((item) => (
            <div key={item.entity} className="grid grid-cols-[1fr_auto_auto] items-center gap-4 px-5 py-3 text-sm">
              <span className="font-medium capitalize text-slate-700 dark:text-slate-200">{String(item.entity).replace(/-/g, " ")}</span>
              <span className="text-slate-500 dark:text-slate-400">{Number(item.assets || 0).toLocaleString()} {t("assets")}</span>
              <span className="min-w-20 text-right font-medium text-slate-700 dark:text-slate-200">{formatBytes(item.bytes)}</span>
            </div>
          ))}
        </div>
      </section>

      {usage.truncated && <p className="rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-700 dark:bg-amber-950/20 dark:text-amber-300">{t("Asset scan reached the safety limit. Totals show the scanned managed assets only.")}</p>}
    </div>
  );
}

const sha256Hex = async (value) => {
  const bytes = new TextEncoder().encode(value);
  const digest = await window.crypto.subtle.digest("SHA-256", bytes);

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

const formatBackupDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString();
};

const getRecoveryStatusPresentation = (status = "") => {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "healthy") {
    return {
      label: "Recovery Ready",
      badge: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
      border: "border-emerald-200 dark:border-emerald-900/60",
      icon: "text-emerald-600",
    };
  }

  if (normalized === "attention") {
    return {
      label: "Needs Attention",
      badge: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
      border: "border-amber-200 dark:border-amber-900/60",
      icon: "text-amber-600",
    };
  }

  if (normalized === "not-configured") {
    return {
      label: "Backup Not Configured",
      badge: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
      border: "border-slate-200 dark:border-slate-700",
      icon: "text-slate-500",
    };
  }

  return {
    label: normalized === "inactive" ? "Company Inactive" : "Recovery At Risk",
    badge: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300",
    border: "border-red-200 dark:border-red-900/60",
    icon: "text-red-600",
  };
};

const CURRENCY_RATE_FIELD_MAP = {
  usdRate: "USD",
  gbpRate: "GBP",
  eurRate: "EUR",
  inrRate: "INR",
  aedRate: "AED",
};

const getCurrencyRateFields = (currencies = []) => {
  return Object.entries(CURRENCY_RATE_FIELD_MAP).reduce((acc, [fieldKey, currencyCode]) => {
    const matchedCurrency = currencies.find((currency) => currency.currencyCode === currencyCode);
    acc[fieldKey] = matchedCurrency?.rateFromBase ?? "";
    return acc;
  }, {});
};

const getCurrencyRatesPayload = (values = {}) => {
  return Object.entries(CURRENCY_RATE_FIELD_MAP).reduce((acc, [fieldKey, currencyCode]) => {
    acc[currencyCode] = Number(values[fieldKey] || 0);
    return acc;
  }, { BDT: 1 });
};

const applyCurrencyDefaults = (settings = {}, currency = {}, currencies = []) => {
  if (!currency?.currencyCode) return settings;

  return {
    ...settings,
    currencyCode: currency.currencyCode,
    currencySymbol: currency.symbol ?? settings.currencySymbol,
    decimalPlaces: currency.decimalPlaces ?? settings.decimalPlaces,
    ...getCurrencyRateFields(currencies),
  };
};

const applyLanguageDefaults = (settings = {}, language = {}) => {
  if (!language?.settingsLabel) return settings;

  return {
    ...settings,
    language: language.settingsLabel,
  };
};


const normalizeSettingsForPage = (fields = [], settings = {}, defaults = {}) => {
  const normalizedSettings = Object.entries(settings || {}).reduce((acc, [key, value]) => {
    acc[normalizeLookupKey(key)] = value;
    return acc;
  }, {});

  return fields.reduce((acc, field) => {
    const fieldKey = field.key;
    const normalizedFieldKey = normalizeLookupKey(fieldKey);
    let nextValue = acc[fieldKey];

    if (Object.prototype.hasOwnProperty.call(settings || {}, fieldKey)) {
      nextValue = settings[fieldKey];
    } else if (Object.prototype.hasOwnProperty.call(normalizedSettings, normalizedFieldKey)) {
      nextValue = normalizedSettings[normalizedFieldKey];
    }

    acc[fieldKey] = normalizeValue(field, nextValue);
    return acc;
  }, { ...defaults });
};

const normalizeValue = (field, value) => {
  if (field.type === "switch") return toBooleanValue(value, Boolean(field.defaultValue));
  if (field.type === "number") return value === "" || value === null || value === undefined ? "" : Number(value);
  return value ?? "";
};

function SettingField({ field, value, onChange, disabled, t }) {
  const update = (newValue) => onChange(field.key, normalizeValue(field, newValue));
  const label = t(field.label);
  const placeholder = field.placeholder ? t(field.placeholder) : label;
  const shouldTranslateOptions = field.key !== "language" && field.key !== "currencyCode" && field.key !== "timezone" && field.key !== "dateFormat";


  if (field.type === "textarea") {
    return (
      <div>
        <label className={labelClass}>{label}</label>
        <textarea
          rows={4}
          value={value ?? ""}
          disabled={disabled}
          onChange={(event) => update(event.target.value)}
          className={`${inputClass} resize-none`}
          placeholder={placeholder}
        />
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div>
        <label className={labelClass}>{label}</label>
        <div className="relative">
          <select
            value={value ?? ""}
            disabled={disabled}
            onChange={(event) => update(event.target.value)}
            className={`${inputClass} appearance-none pr-9`}
          >
            {(field.options || []).map((option) => (
              <option key={option} value={option}>
                {shouldTranslateOptions ? t(option) : option}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
      </div>
    );
  }

  if (field.type === "switch") {
    const checked = toBooleanValue(value, Boolean(field.defaultValue));

    return (
      <div className="flex min-h-[74px] items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/60">
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{label}</p>
          {field.description && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t(field.description)}</p>
          )}
        </div>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={checked}
          onClick={() => update(!checked)}
          className={`relative h-6 w-11 rounded-full transition ${
            checked ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-700"
          } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <span
            className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${
              checked ? "left-6" : "left-1"
            }`}
          />
        </button>
      </div>
    );
  }

  if (field.type === "color") {
    return (
      <div>
        <label className={labelClass}>{label}</label>
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={value || field.defaultValue || "#2563eb"}
            disabled={disabled}
            onChange={(event) => update(event.target.value)}
            className="h-10 w-12 cursor-pointer rounded-md border border-slate-200 bg-white p-1 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            type="text"
            value={value ?? ""}
            disabled={disabled}
            onChange={(event) => update(event.target.value)}
            className={inputClass}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <label className={labelClass}>{label}</label>
      <input
        type={field.type || "text"}
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => update(event.target.value)}
        className={inputClass}
        placeholder={placeholder}
      />
    </div>
  );
}

export default function SettingsPage() {
  const params = useParams();
  const navigate = useNavigate();
  const sectionKey = String(params.section || "general").toLowerCase();
  const pageKey = params.page;
  const { section, page } = getSettingsPageConfig(sectionKey, pageKey);

  const { currencies, selectedCurrency, setCurrency, refreshCurrencyState } = useCurrency();
  const { languages, selectedLanguage, setLanguage, t } = useLanguage();
  const [values, setValues] = useState(() => getDefaultValues(page));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [backupCompanies, setBackupCompanies] = useState([]);
  const [selectedBackupCompanyId, setSelectedBackupCompanyId] = useState("");
  const [loadingBackupCompanies, setLoadingBackupCompanies] = useState(false);
  const [backupHistory, setBackupHistory] = useState([]);
  const [loadingBackupHistory, setLoadingBackupHistory] = useState(false);
  const [backupRecoveryStatus, setBackupRecoveryStatus] = useState(null);
  const [loadingBackupRecoveryStatus, setLoadingBackupRecoveryStatus] = useState(false);
  const [verifyingStoredBackupId, setVerifyingStoredBackupId] = useState("");
  const [downloadingBackupId, setDownloadingBackupId] = useState("");
  const [verifyingBackup, setVerifyingBackup] = useState(false);
  const [previewingRestore, setPreviewingRestore] = useState(false);
  const [restorePreview, setRestorePreview] = useState(null);
  const [cloudinaryUsage, setCloudinaryUsage] = useState(null);
  const [loadingCloudinaryUsage, setLoadingCloudinaryUsage] = useState(false);
  const [cloudinaryUsageError, setCloudinaryUsageError] = useState("");

  const scoped = isScopedSettingsSection(section.key, page.key);
  const updatePermission = settingsSectionPermission(section.key, "update", page.key);
  const [financialLoaded, setFinancialLoaded] = useState(false);
  const [financialGuard] = useState(() => createScopedSettingsGuard(section.key, undefined, page.key));
  const financialAuthorized = () => financialGuard("update");
  const canUpdateSettings = !isCloudinaryUsagePage(section.key, page.key) && (scoped ? financialAuthorized() : can(updatePermission));
  const [backupGuard] = useState(() => createBackupGuard());
  const backupAllowed = action => isBackupSettingsPage(section.key, page.key) && backupGuard(action);
  const emailTestAllowed = () => isEmailSettingsPage(section.key, page.key) && financialGuard("test");
  const canSavePage = canUpdateSettings && (!scoped || (financialLoaded && !loading && !saving));
  const superAdminAccount = isSuperAdmin();
  const fields = useMemo(() => flattenFields(page), [page]);

  useEffect(() => {
    if (!pageKey) {
      navigate(`/settings/${section.key}/${page.key}`, { replace: true });
    }
  }, [navigate, page.key, pageKey, section.key]);

  const loadSettings = async () => {
    if (isCloudinaryUsagePage(section.key, page.key)) return;
    try {
      setLoading(true);
      if (scoped) setFinancialLoaded(false);
      const defaults = getDefaultValues(page);
      if (scoped && !financialGuard("view")) return;
      const response = await getSettingsPage(section.key, page.key);
      if (scoped) {
        if (!financialGuard("view")) return;
        if (response?.section !== section.key || response?.page !== page.key ||
          !response.settings || typeof response.settings !== "object" || Array.isArray(response.settings)) {
          throw new Error("Invalid scoped settings response");
        }
      }
      const loadedValues = normalizeSettingsForPage(fields, response?.settings || {}, defaults);
      let nextValues = isCurrencySettingsPage(section.key, page.key)
        ? applyCurrencyDefaults(loadedValues, selectedCurrency, currencies)
        : loadedValues;

      if (isLocalizationSettingsPage(section.key, page.key)) {
        nextValues = applyLanguageDefaults(nextValues, selectedLanguage);
      }

      setValues(nextValues);
      if (scoped) setFinancialLoaded(true);

      if (isFooterSettingsPage(section.key, page.key)) {
        cacheFooterSettings(nextValues);
      }
    } catch (error) {
      console.error("Failed to load settings", error);
      setValues(getDefaultValues(page));
      appToast.error(error?.response?.data?.message || t("Failed to load settings"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.key, page.key]);

  const loadCloudinaryUsage = async (refresh = false, signal) => {
    if (!isCloudinaryUsagePage(section.key, page.key) || !financialGuard("view")) return;

    try {
      setLoadingCloudinaryUsage(true);
      setCloudinaryUsageError("");
      const data = await getCloudinaryUsage({ refresh, signal });
      if (!signal?.aborted && financialGuard("view")) setCloudinaryUsage(data);
    } catch (error) {
      if (signal?.aborted || error?.code === "ERR_CANCELED" || !financialGuard("view")) return;
      console.error("Failed to load Cloudinary usage", error);
      setCloudinaryUsageError(error?.response?.data?.message || t("Failed to load Cloudinary usage"));
    } finally {
      if (!signal?.aborted) setLoadingCloudinaryUsage(false);
    }
  };

  useEffect(() => {
    if (!isCloudinaryUsagePage(section.key, page.key)) return undefined;
    const controller = new AbortController();
    loadCloudinaryUsage(false, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.key, page.key]);

  useEffect(() => {
    if (!isCurrencySettingsPage(section.key, page.key) || !selectedCurrency?.currencyCode) return;

    setValues((previous) => applyCurrencyDefaults(previous, selectedCurrency, currencies));
  }, [section.key, page.key, selectedCurrency, currencies]);

  useEffect(() => {
    if (!isLocalizationSettingsPage(section.key, page.key) || !selectedLanguage?.settingsLabel) return;

    setValues((previous) => applyLanguageDefaults(previous, selectedLanguage));
  }, [section.key, page.key, selectedLanguage]);

  const handleChange = (key, value) => {
    setValues((previous) => {
      if (isCurrencySettingsPage(section.key, page.key) && key === "currencyCode") {
        const matchedCurrency = currencies.find((currency) => currency.currencyCode === value);

        return {
          ...previous,
          currencyCode: value,
          currencySymbol: matchedCurrency?.symbol ?? previous.currencySymbol,
          decimalPlaces: matchedCurrency?.decimalPlaces ?? previous.decimalPlaces,
          ...getCurrencyRateFields(currencies),
        };
      }

      if (isLocalizationSettingsPage(section.key, page.key) && key === "language") {
        return {
          ...previous,
          language: value,
        };
      }

      return { ...previous, [key]: value };
    });
  };

  const handleRefreshPage = () => {
    loadSettings();
    if (isCloudinaryUsagePage(section.key, page.key)) loadCloudinaryUsage(true);
    if (isBackupSettingsPage(section.key, page.key)) {
      loadBackupHistory();
      loadBackupRecoveryStatus();
    }
  };

  const loadBackupCompanies = async () => {
    if (!backupAllowed("companies")) return;

    try {
      setLoadingBackupCompanies(true);
      const data = await getBackupCompanies();
      if (!backupAllowed("companies")) return;
      const companies = Array.isArray(data?.companies) ? data.companies : [];
      const backendSelectedCompanyId = data?.selectedCompanyId || "";
      setBackupCompanies(companies);
      setSelectedBackupCompanyId((previous) => {
        if (previous && companies.some((company) => company.id === previous)) {
          return previous;
        }

        if (backendSelectedCompanyId && companies.some((company) => company.id === backendSelectedCompanyId)) {
          return backendSelectedCompanyId;
        }

        return companies.length === 1 ? companies[0].id : "";
      });
    } catch (error) {
      console.error("Failed to load backup companies", error);
      setBackupCompanies([]);
      setSelectedBackupCompanyId("");
      appToast.error(error?.response?.data?.message || t("Failed to load companies"));
    } finally {
      setLoadingBackupCompanies(false);
    }
  };

  useEffect(() => {
    loadBackupCompanies();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.key, page.key]);

  const loadBackupHistory = async () => {
    if (!backupAllowed("history")) return;

    if (superAdminAccount && !selectedBackupCompanyId) {
      setBackupHistory([]);
      return;
    }

    try {
      setLoadingBackupHistory(true);
      const data = await getBackupHistory(selectedBackupCompanyId);
      if (!backupAllowed("history")) return;
      setBackupHistory(Array.isArray(data?.history) ? data.history : []);
    } catch (error) {
      console.error("Failed to load backup history", error);
      setBackupHistory([]);
    } finally {
      setLoadingBackupHistory(false);
    }
  };

  useEffect(() => {
    loadBackupHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.key, page.key, selectedBackupCompanyId]);

  const loadBackupRecoveryStatus = async () => {
    if (!backupAllowed("history")) return;

    if (superAdminAccount && !selectedBackupCompanyId) {
      setBackupRecoveryStatus(null);
      return;
    }

    try {
      setLoadingBackupRecoveryStatus(true);
      const data = await getBackupRecoveryStatus(selectedBackupCompanyId);
      if (!backupAllowed("history")) return;
      setBackupRecoveryStatus(data?.status || null);
    } catch (error) {
      console.error("Failed to load backup recovery status", error);
      setBackupRecoveryStatus(null);
    } finally {
      setLoadingBackupRecoveryStatus(false);
    }
  };

  useEffect(() => {
    loadBackupRecoveryStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.key, page.key, selectedBackupCompanyId]);

  useEffect(() => {
    setRestorePreview(null);
  }, [selectedBackupCompanyId]);

  const handleVerifyStoredBackup = async (item) => {
    if (!backupAllowed("history") || !backupAllowed("verify") || !item?.id || !item?.downloadAvailable) return;

    try {
      setVerifyingStoredBackupId(item.id);
      const result = await verifyStoredBackup(item.id, selectedBackupCompanyId);
      if (!backupAllowed("history") || !backupAllowed("verify")) return;
      if (result?.verified) {
        appToast.success(t("Stored backup verified successfully"));
      } else {
        appToast.warning(
          result?.verification?.message || t("Stored backup verification completed with warnings")
        );
      }
      await Promise.all([loadBackupHistory(), loadBackupRecoveryStatus()]);
    } catch (error) {
      console.error("Failed to verify stored backup", error);
      appToast.error(
        error?.response?.data?.message ||
          error?.message ||
          t("Failed to verify stored backup")
      );
      await Promise.all([loadBackupHistory(), loadBackupRecoveryStatus()]);
    } finally {
      setVerifyingStoredBackupId("");
    }
  };

  const handleDownloadStoredBackup = async (item) => {
    if (!backupAllowed("history") || !backupAllowed("download") || !item?.id || !item?.downloadAvailable) return;

    try {
      setDownloadingBackupId(item.id);
      const data = await getStoredBackupDownload(
        item.id,
        selectedBackupCompanyId
      );

      if (!backupAllowed("download")) return;
      if (!data?.downloadUrl) {
        throw new Error("Scheduled backup download link was not returned");
      }

      const link = document.createElement("a");
      link.href = data.downloadUrl;
      link.rel = "noopener";
      link.target = "_blank";
      link.download =
        data.fileName || item?.metadata?.fileName || "zensoft-pos-backup.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      appToast.success(t("Scheduled backup download started"));
    } catch (error) {
      console.error("Failed to download scheduled backup", error);
      appToast.error(
        error?.response?.data?.message ||
          error?.message ||
          t("Failed to download scheduled backup")
      );
    } finally {
      setDownloadingBackupId("");
    }
  };

  const handleVerifyBackup = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || !backupAllowed("verify")) return;

    try {
      setVerifyingBackup(true);
      const text = await file.text();
      if (!backupAllowed("verify")) return;
      const backup = JSON.parse(text);

      if (backup?.format !== "zensoft-pos-company-backup" || !backup?.data) {
        throw new Error("This is not a valid Zensoft POS backup file");
      }

      const expectedChecksum = String(backup?.integrity?.sha256 || "").trim().toLowerCase();

      if (!expectedChecksum) {
        appToast.warning(t("Backup file is valid, but it was created before integrity verification was added"));
        return;
      }

      const actualChecksum = await sha256Hex(JSON.stringify(backup.data));
      if (!backupAllowed("verify")) return;

      if (actualChecksum !== expectedChecksum) {
        throw new Error("Backup integrity check failed. The file may have been changed or damaged");
      }

      appToast.success(
        `${t("Backup verified successfully")}: ${backup?.targetCompany?.name || backup?.data?.company?.name || file.name}`
      );
    } catch (error) {
      console.error("Failed to verify backup file", error);
      appToast.error(error?.message || t("Failed to verify backup file"));
    } finally {
      setVerifyingBackup(false);
    }
  };

  const handlePreviewRestore = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file || !backupAllowed("preview")) return;

    try {
      setPreviewingRestore(true);
      const preview = await previewBackupRestore(file);
      if (!backupAllowed("preview")) return;
      setRestorePreview(preview);

      if (preview?.canRestore) {
        appToast.success(t("Backup passed restore compatibility checks"));
      } else {
        appToast.warning(t("Backup preview completed with warnings"));
      }
    } catch (error) {
      console.error("Failed to preview backup restore", error);
      setRestorePreview(null);
      appToast.error(error?.response?.data?.message || t("Failed to preview backup restore"));
    } finally {
      setPreviewingRestore(false);
    }
  };

  const handleDownloadBackup = async () => {
    if (!backupAllowed("export")) {
      appToast.error(t("You do not have permission to create backups"));
      return;
    }

    if (superAdminAccount && !selectedBackupCompanyId) {
      appToast.warning(t("Select a company before creating the backup"));
      return;
    }

    try {
      setBackingUp(true);
      const { blob, fileName } = await downloadCompanyBackup(selectedBackupCompanyId);
      if (!backupAllowed("export")) return;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      await Promise.all([loadBackupHistory(), loadBackupRecoveryStatus()]);
      appToast.success(t("Company backup downloaded successfully"));
    } catch (error) {
      console.error("Failed to download company backup", error);
      appToast.error(error?.response?.data?.message || t("Failed to download company backup"));
    } finally {
      setBackingUp(false);
    }
  };

  const handleSave = async () => {
    if (!canSavePage || (scoped && !financialAuthorized())) {
      appToast.error(t("You do not have permission to update settings"));
      return;
    }

    try {
      setSaving(true);
      const payloadValues = normalizeSettingsForPage(fields, values, getDefaultValues(page));
      const response = await updateSettingsPage(section.key, page.key, {
        settings: payloadValues,
        fields,
      });

      if (scoped && !financialAuthorized()) return;
      let updatedCurrencyState = null;

      if (isCurrencySettingsPage(section.key, page.key) && payloadValues.currencyCode) {
        updatedCurrencyState = await saveCurrencyRates(getCurrencyRatesPayload(payloadValues));
        if (!financialAuthorized()) return;
        await refreshCurrencyState(payloadValues.currencyCode);
        if (!financialAuthorized()) return;
        await setCurrency(payloadValues.currencyCode);
        if (!financialAuthorized()) return;
      }

      if (isLocalizationSettingsPage(section.key, page.key) && payloadValues.language) {
        await setLanguage(payloadValues.language);
        if (scoped && !financialAuthorized()) return;
      }

      const loadedNextValues = normalizeSettingsForPage(fields, response?.settings || payloadValues, getDefaultValues(page));
      const latestCurrencies = updatedCurrencyState?.currencies || currencies;
      let nextValues = isCurrencySettingsPage(section.key, page.key)
        ? applyCurrencyDefaults(
            loadedNextValues,
            latestCurrencies.find((currency) => currency.currencyCode === payloadValues.currencyCode) || selectedCurrency,
            latestCurrencies
          )
        : loadedNextValues;

      if (isLocalizationSettingsPage(section.key, page.key)) {
        const matchedLanguage = languages.find((language) => language.settingsLabel === payloadValues.language || language.languageCode === payloadValues.language) || selectedLanguage;
        nextValues = applyLanguageDefaults(nextValues, matchedLanguage);
      }

      setValues(nextValues);

      if (isFooterSettingsPage(section.key, page.key)) {
        cacheFooterSettings(nextValues);
      }

      window.dispatchEvent(new CustomEvent("zensoft:settings-refresh", {
        detail: { section: section.key, page: page.key, settings: nextValues },
      }));
      appToast.success(t("Settings saved successfully"));
    } catch (error) {
      console.error("Failed to save settings", error);
      appToast.error(error?.response?.data?.message || t("Failed to save settings"));
    } finally {
      setSaving(false);
    }
  };

  const handleTestEmail = async (saveFirst = false) => {
    if (!emailTestAllowed() || (saveFirst && (!canSavePage || !financialAuthorized()))) {
      appToast.error(t("You do not have permission to test email settings"));
      return;
    }
    if (!financialLoaded || loading || saving || testingEmail) return;
    try {
      setTestingEmail(true);
      if (saveFirst) {
        const payloadValues = normalizeSettingsForPage(fields, values, getDefaultValues(page));
        if (!emailTestAllowed() || !financialAuthorized()) return;
        const response = await updateSettingsPage(section.key, page.key, { settings: payloadValues, fields });
        if (!emailTestAllowed() || !financialAuthorized()) return;
        setValues(normalizeSettingsForPage(fields, response?.settings || payloadValues, getDefaultValues(page)));
      }
      if (!emailTestAllowed() || (saveFirst && !financialAuthorized())) return;
      await testSettingsEmail();
      if (!emailTestAllowed() || (saveFirst && !financialAuthorized())) return;
      appToast.success(t(saveFirst ? "Email settings saved and test email sent" : "Test email sent successfully"));
    } catch (error) {
      if (!emailTestAllowed()) return;
      console.error("Failed to test email settings", error);
      appToast.error(error?.response?.data?.message || t("Failed to send test email"));
    } finally {
      setTestingEmail(false);
    }
  };

  const handleReset = async () => {
    if (!canSavePage || (scoped && !financialAuthorized())) {
      appToast.error(t("You do not have permission to reset settings"));
      return;
    }

    if (!window.confirm(t("Reset this settings page to default values?"))) return;

    try {
      setSaving(true);
      if (scoped && !financialAuthorized()) return;
      await resetSettingsPage(section.key, page.key);
      if (scoped && !financialAuthorized()) return;
      const rawDefaultValues = getDefaultValues(page);

      let resetCurrencyState = null;

      if (isCurrencySettingsPage(section.key, page.key) && rawDefaultValues.currencyCode) {
        resetCurrencyState = await resetCurrencyRates();
        if (!financialAuthorized()) return;
        await refreshCurrencyState(rawDefaultValues.currencyCode);
        if (!financialAuthorized()) return;
        await setCurrency(rawDefaultValues.currencyCode);
        if (!financialAuthorized()) return;
      }

      if (isLocalizationSettingsPage(section.key, page.key) && rawDefaultValues.language) {
        await setLanguage(rawDefaultValues.language);
        if (scoped && !financialAuthorized()) return;
      }

      const resetCurrencies = resetCurrencyState?.currencies || currencies;
      const defaultCurrency = resetCurrencies.find((currency) => currency.currencyCode === rawDefaultValues.currencyCode) || selectedCurrency;
      let defaultValues = isCurrencySettingsPage(section.key, page.key)
        ? applyCurrencyDefaults(rawDefaultValues, defaultCurrency, resetCurrencies)
        : rawDefaultValues;

      if (isLocalizationSettingsPage(section.key, page.key)) {
        const defaultLanguage = languages.find((language) => language.settingsLabel === rawDefaultValues.language || language.languageCode === rawDefaultValues.language) || selectedLanguage;
        defaultValues = applyLanguageDefaults(defaultValues, defaultLanguage);
      }

      setValues(defaultValues);

      if (isFooterSettingsPage(section.key, page.key)) {
        cacheFooterSettings(defaultValues);
      }

      window.dispatchEvent(new CustomEvent("zensoft:settings-refresh", {
        detail: { section: section.key, page: page.key, settings: defaultValues },
      }));
      appToast.success(t("Settings reset successfully"));
    } catch (error) {
      console.error("Failed to reset settings", error);
      appToast.error(error?.response?.data?.message || t("Failed to reset settings"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span>{t("Settings")}</span>
            <span>/</span>
            <span>{t(section.title)}</span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{t(page.title)}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t(page.description)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {backupAllowed("preview") && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-blue-200 bg-white px-4 py-2 text-sm font-medium text-blue-700 shadow-sm transition hover:bg-blue-50 dark:border-blue-900/60 dark:bg-slate-900">
              <Upload className="h-4 w-4" />
              {previewingRestore ? t("Checking...") : t("Preview Restore")}
              <input
                type="file"
                accept=".json,application/json"
                disabled={previewingRestore}
                onChange={handlePreviewRestore}
                className="hidden"
              />
            </label>
          )}

          {emailTestAllowed() && (
            <button
              type="button"
              onClick={() => handleTestEmail(canUpdateSettings)}
              disabled={!financialLoaded || loading || saving || testingEmail}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-4 py-2 text-sm font-medium text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-900/60 dark:bg-slate-900"
            >
              <MailCheck className={`h-4 w-4 ${testingEmail ? "animate-pulse" : ""}`} />
              {testingEmail ? t("Testing email...") : t(canUpdateSettings ? "Save & Test Email" : "Test Saved Email")}
            </button>
          )}

          {emailTestAllowed() && canUpdateSettings && (
            <button
              type="button"
              onClick={() => handleTestEmail(false)}
              disabled={!financialLoaded || loading || saving || testingEmail}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-4 py-2 text-sm font-medium text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-900/60 dark:bg-slate-900"
            >
              <MailCheck className="h-4 w-4" />
              {t("Test Saved Email")}
            </button>
          )}

          {backupAllowed("verify") && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 bg-white px-4 py-2 text-sm font-medium text-emerald-700 shadow-sm transition hover:bg-emerald-50 dark:border-emerald-900/60 dark:bg-slate-900">
              <FileCheck2 className="h-4 w-4" />
              {verifyingBackup ? t("Verifying...") : t("Verify Backup")}
              <input
                type="file"
                accept=".json,application/json"
                disabled={verifyingBackup}
                onChange={handleVerifyBackup}
                className="hidden"
              />
            </label>
          )}

          {backupAllowed("export") && (
            <button
              type="button"
              onClick={handleDownloadBackup}
              disabled={loading || saving || backingUp || loadingBackupCompanies || (superAdminAccount && !selectedBackupCompanyId)}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {backingUp ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {backingUp ? t("Creating Backup...") : t("Download Backup")}
            </button>
          )}

          <button
            type="button"
            onClick={handleRefreshPage}
            disabled={loading || saving}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            {t("Refresh")}
          </button>
          {canUpdateSettings && !isCloudinaryUsagePage(section.key, page.key) && (
            <button
              type="button"
              onClick={handleReset}
              disabled={loading || saving || !canSavePage}
              className="inline-flex items-center gap-2 rounded-lg border border-red-100 bg-white px-4 py-2 text-sm font-medium text-red-600 shadow-sm transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900/40 dark:bg-slate-900"
            >
              <RotateCcw className="h-4 w-4" />
              {t("Reset")}
            </button>
          )}
          {canUpdateSettings && !isCloudinaryUsagePage(section.key, page.key) && (
            <button
              type="button"
              onClick={handleSave}
              disabled={loading || saving || !canSavePage}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? t("Saving...") : t("Save Settings")}
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-blue-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/40">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{t("Current Section")}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">{t(section.title)}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{t(isCloudinaryUsagePage(section.key, page.key) ? "Managed Assets" : "Config Fields")}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">{isCloudinaryUsagePage(section.key, page.key) ? Number(cloudinaryUsage?.summary?.assetCount || 0).toLocaleString() : fields.length}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-orange-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/40">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{t("Permission")}</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">{canUpdateSettings ? t("Editable") : t("View Only")}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">{t("Settings Menu")}</p>
          <div className="space-y-2">
            {SETTINGS_SECTIONS.filter((item) => item.pages.some((p) => can(settingsSectionPermission(item.key, "view", p.key)))).map((item) => (
              <div key={item.key} className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                <p className="px-2 py-1 text-sm font-semibold text-slate-700 dark:text-slate-200">{t(item.title)}</p>
                <div className="mt-1 space-y-1">
                  {item.pages.filter((p) => can(settingsSectionPermission(item.key, "view", p.key))).map((settingsPage) => {
                    const active = item.key === section.key && settingsPage.key === page.key;
                    return (
                      <button
                        key={settingsPage.key}
                        type="button"
                        onClick={() => navigate(`/settings/${item.key}/${settingsPage.key}`)}
                        className={`w-full rounded-md px-2 py-2 text-left text-sm transition ${
                          active
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:bg-white hover:text-blue-600 dark:text-slate-300 dark:hover:bg-slate-900"
                        }`}
                      >
                        {t(settingsPage.title)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="space-y-5">
          {isCloudinaryUsagePage(section.key, page.key) && (
            <CloudinaryUsagePanel
              usage={cloudinaryUsage}
              loading={loadingCloudinaryUsage}
              error={cloudinaryUsageError}
              onRefresh={loadCloudinaryUsage}
              t={t}
            />
          )}

          {backupAllowed("companies") && (
            <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-emerald-600 shadow-sm dark:bg-slate-900">
                    <DatabaseBackup className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-slate-900 dark:text-slate-100">{t("Manual Company Backup")}</h2>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {t("Download a JSON backup of company settings, inventory, sales, purchases, stock, finance and HRM data.")}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      {t("User passwords are excluded and sensitive setting values are redacted for safety.")}
                    </p>
                  </div>
                </div>

                <div className="w-full xl:max-w-sm">
                  <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200">
                    {superAdminAccount ? t("Select Company") : t("Backup Company")}
                  </label>
                  <div className="relative">
                    <select
                      value={selectedBackupCompanyId}
                      onChange={(event) => setSelectedBackupCompanyId(event.target.value)}
                      disabled={!superAdminAccount || loadingBackupCompanies || backingUp}
                      className={`${inputClass} appearance-none pr-9`}
                    >
                      {superAdminAccount && (
                        <option value="">{t("Select a company")}</option>
                      )}
                      {backupCompanies.map((company) => (
                        <option key={company.id} value={company.id}>
                          {company.name}{company.status ? "" : " (Inactive)"}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  </div>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    {superAdminAccount
                      ? t("Only the selected company's data will be included.")
                      : t("Only your own company's data will be included.")}
                  </p>
                </div>
              </div>
            </section>
          )}

          {backupAllowed("history") && (
            <section className={`overflow-hidden rounded-xl border bg-white shadow-sm dark:bg-slate-900 ${
              getRecoveryStatusPresentation(backupRecoveryStatus?.status).border
            }`}>
              <div className="flex flex-col gap-4 px-5 py-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-3">
                  {backupRecoveryStatus?.recoveryReady ? (
                    <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${getRecoveryStatusPresentation(backupRecoveryStatus?.status).icon}`} />
                  ) : (
                    <AlertCircle className={`mt-0.5 h-5 w-5 shrink-0 ${getRecoveryStatusPresentation(backupRecoveryStatus?.status).icon}`} />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t("Recovery Readiness")}</h2>
                      {backupRecoveryStatus && (
                        <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${getRecoveryStatusPresentation(backupRecoveryStatus.status).badge}`}>
                          {t(getRecoveryStatusPresentation(backupRecoveryStatus.status).label)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {loadingBackupRecoveryStatus
                        ? t("Checking stored backup recovery readiness...")
                        : backupRecoveryStatus?.recommendation ||
                          (superAdminAccount && !selectedBackupCompanyId
                            ? t("Select a company to check recovery readiness.")
                            : t("Recovery readiness is not available yet."))}
                    </p>
                  </div>
                </div>

                {backupAllowed("verify") && (
                <button
                  type="button"
                  onClick={() => {
                    const latestId = backupRecoveryStatus?.latestStoredBackup?.id;
                    if (latestId) {
                      handleVerifyStoredBackup({ id: latestId, downloadAvailable: true });
                    }
                  }}
                  disabled={
                    loadingBackupRecoveryStatus ||
                    !backupRecoveryStatus?.latestStoredBackup?.id ||
                    backupRecoveryStatus?.latestStoredBackup?.storageAvailable === false ||
                    Boolean(verifyingStoredBackupId)
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-emerald-900/60 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                >
                  <FileCheck2 className={`h-4 w-4 ${verifyingStoredBackupId ? "animate-pulse" : ""}`} />
                  {verifyingStoredBackupId ? t("Verifying Stored Backup...") : t("Verify Latest Stored Backup")}
                </button>
                )}
              </div>

              {backupRecoveryStatus && (
                <div className="grid gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-800">
                  {[
                    [t("Schedule"), backupRecoveryStatus.schedule?.autoBackup ? backupRecoveryStatus.schedule?.frequency : t("Off")],
                    [t("Latest Stored Backup"), formatBackupDate(backupRecoveryStatus.latestStoredBackup?.createdAt)],
                    [t("Last Verified"), formatBackupDate(backupRecoveryStatus.latestStoredBackup?.verification?.verifiedAt)],
                    [t("Next Due"), formatBackupDate(backupRecoveryStatus.schedule?.nextDueAt)],
                  ].map(([label, value]) => (
                    <div key={label} className="bg-white px-4 py-3 dark:bg-slate-900">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">{value || "-"}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {backupAllowed("history") && (
            <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-blue-600" />
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t("Recent Backup History")}</h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{t("Latest successful manual and scheduled backups for the selected company.")}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={loadBackupHistory}
                  disabled={loadingBackupHistory || (superAdminAccount && !selectedBackupCompanyId)}
                  className="rounded-lg border px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {loadingBackupHistory ? t("Loading...") : t("Refresh History")}
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {loadingBackupHistory && (
                  <div className="flex items-center justify-center gap-2 px-5 py-8 text-sm text-slate-500">
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    {t("Loading backup history...")}
                  </div>
                )}

                {!loadingBackupHistory && backupHistory.length === 0 && (
                  <div className="px-5 py-8 text-center text-sm text-slate-500">
                    {superAdminAccount && !selectedBackupCompanyId
                      ? t("Select a company to view backup history.")
                      : t("No backup history found yet.")}
                  </div>
                )}

                {!loadingBackupHistory &&
                  backupHistory.slice(0, 10).map((item) => (
                    <div key={item.id} className="grid gap-2 px-5 py-4 md:grid-cols-[1fr_auto] md:items-center">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                          {item?.metadata?.fileName || item.description || t("Company backup")}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {item.userName || t("User")} · {formatBackupDate(item.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 md:justify-end">
                        <div className="text-left md:text-right">
                          <p className="text-xs font-medium text-emerald-600">
                            {item.backupType === "scheduled"
                              ? t("Scheduled backup")
                              : t("Verified export")}
                          </p>
                          {item?.metadata?.checksum && (
                            <p className="mt-1 font-mono text-[10px] text-slate-400">
                              {String(item.metadata.checksum).slice(0, 12)}…
                            </p>
                          )}
                        </div>
                        {item.downloadAvailable && backupAllowed("verify") && (
                          <button
                            type="button"
                            onClick={() => handleVerifyStoredBackup(item)}
                            disabled={verifyingStoredBackupId === item.id}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-200 px-2.5 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-900/60 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                          >
                            {verifyingStoredBackupId === item.id ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <FileCheck2 className="h-3.5 w-3.5" />
                            )}
                            {t("Verify")}
                          </button>
                        )}
                        {item.downloadAvailable && backupAllowed("download") && (
                          <button
                            type="button"
                            onClick={() => handleDownloadStoredBackup(item)}
                            disabled={downloadingBackupId === item.id}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 px-2.5 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-50 disabled:opacity-60 dark:border-blue-900/60 dark:text-blue-300 dark:hover:bg-blue-950/30"
                          >
                            {downloadingBackupId === item.id ? (
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            {t("Download")}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {backupAllowed("preview") && restorePreview && (
            <section className={`overflow-hidden rounded-xl border bg-white shadow-sm dark:bg-slate-900 ${
              restorePreview.canRestore
                ? "border-emerald-200 dark:border-emerald-900/60"
                : "border-amber-200 dark:border-amber-900/60"
            }`}>
              <div className={`flex flex-col gap-3 border-b px-5 py-4 md:flex-row md:items-center md:justify-between ${
                restorePreview.canRestore
                  ? "border-emerald-100 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/20"
                  : "border-amber-100 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20"
              }`}>
                <div className="flex items-start gap-3">
                  {restorePreview.canRestore ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {restorePreview.canRestore
                        ? t("Restore Compatibility Passed")
                        : t("Restore Preview Has Warnings")}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {restorePreview?.file?.name || t("Backup file")}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setRestorePreview(null)}
                  className="self-start rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-white dark:border-slate-700 dark:text-slate-300"
                >
                  {t("Clear Preview")}
                </button>
              </div>

              <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <p className="text-xs uppercase tracking-wide text-slate-400">{t("Company")}</p>
                  <p className="mt-2 truncate text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {restorePreview?.targetCompany?.name || "-"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <p className="text-xs uppercase tracking-wide text-slate-400">{t("Exported At")}</p>
                  <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {formatBackupDate(restorePreview?.exportedAt)}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <p className="text-xs uppercase tracking-wide text-slate-400">{t("Checksum")}</p>
                  <p className={`mt-2 text-sm font-semibold ${
                    restorePreview?.integrity?.status === "valid"
                      ? "text-emerald-600"
                      : "text-amber-600"
                  }`}>
                    {restorePreview?.integrity?.status || "-"}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                  <p className="text-xs uppercase tracking-wide text-slate-400">{t("Checked Records")}</p>
                  <p className="mt-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {restorePreview?.recordCounts?.total || 0}
                  </p>
                </div>
              </div>

              <div className="grid gap-5 border-t border-slate-100 p-5 dark:border-slate-800 lg:grid-cols-[1fr_1.25fr]">
                <div>
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t("Record Summary")}</h3>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {Object.entries(restorePreview?.recordCounts?.actual || {}).map(([key, value]) => (
                      <div key={key} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/70">
                        <span className="truncate text-slate-500 dark:text-slate-400">{key}</span>
                        <span className="ml-2 font-semibold text-slate-800 dark:text-slate-200">{value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t("Compatibility Warnings")}</h3>
                  {restorePreview?.warnings?.length ? (
                    <div className="mt-3 space-y-2">
                      {restorePreview.warnings.map((warning) => (
                        <div key={warning} className="flex items-start gap-2 rounded-md border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
                          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          <span>{warning}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-3 flex items-start gap-2 rounded-md border border-emerald-100 bg-emerald-50 px-3 py-3 text-xs text-emerald-700 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-300">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{t("No compatibility problems were found. No data has been changed.")}</span>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {page.groups.map((group) => (
            <section key={group.title} className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{t(group.title)}</h2>
              </div>
              <div className="grid gap-5 p-5 md:grid-cols-2">
                {group.fields.map((field) => (
                  <SettingField
                    key={field.key}
                    field={field}
                    value={values[field.key]}
                    onChange={handleChange}
                    disabled={!canUpdateSettings || loading || saving || (scoped && !financialLoaded)}
                    t={t}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
