import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
} from "lucide-react";
import { appToast } from "@/components/ui/AppToast";
import { can } from "@/utils/permissions";
import {
  flattenFields,
  getDefaultValues,
  getSettingsPageConfig,
  SETTINGS_SECTIONS,
} from "./settingsConfigs";
import {
  getSettingsPage,
  resetSettingsPage,
  updateSettingsPage,
} from "@/services/settingsService";

const inputClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

const labelClass = "mb-2 block text-sm font-medium text-slate-700 dark:text-slate-200";

const normalizeBoolean = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on"].includes(normalized)) return true;
    if (["false", "0", "no", "off", ""].includes(normalized)) return false;
  }
  return Boolean(value);
};

const normalizeValue = (field, value) => {
  if (field.type === "switch") return normalizeBoolean(value);
  if (field.type === "number") return value === "" || value === null || value === undefined ? "" : Number(value);
  return value ?? "";
};

const normalizeSettingKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const normalizeIncomingSettings = (settings = {}, fields = []) => {
  const normalized = {};
  const source = settings && typeof settings === "object" && !Array.isArray(settings) ? settings : {};

  fields.forEach((field) => {
    const directValue = Object.prototype.hasOwnProperty.call(source, field.key) ? source[field.key] : undefined;
    const matchedKey = Object.keys(source).find(
      (key) => normalizeSettingKey(key) === normalizeSettingKey(field.key)
    );
    const rawValue = directValue !== undefined ? directValue : matchedKey ? source[matchedKey] : undefined;

    if (rawValue !== undefined) {
      normalized[field.key] = normalizeValue(field, rawValue);
    }
  });

  return normalized;
};

function SettingField({ field, value, onChange, disabled }) {
  const update = (newValue) => onChange(field.key, normalizeValue(field, newValue));

  if (field.type === "textarea") {
    return (
      <div>
        <label className={labelClass}>{field.label}</label>
        <textarea
          rows={4}
          value={value ?? ""}
          disabled={disabled}
          onChange={(event) => update(event.target.value)}
          className={`${inputClass} resize-none`}
          placeholder={field.placeholder || field.label}
        />
      </div>
    );
  }

  if (field.type === "select") {
    return (
      <div>
        <label className={labelClass}>{field.label}</label>
        <div className="relative">
          <select
            value={value ?? ""}
            disabled={disabled}
            onChange={(event) => update(event.target.value)}
            className={`${inputClass} appearance-none pr-9`}
          >
            {(field.options || []).map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </div>
      </div>
    );
  }

  if (field.type === "switch") {
    return (
      <div className="flex min-h-[74px] items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/60">
        <div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">{field.label}</p>
          {field.description && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{field.description}</p>
          )}
        </div>
        <button
          type="button"
          disabled={disabled}
          onClick={() => update(!normalizeBoolean(value))}
          className={`relative h-6 w-11 rounded-full transition ${
            normalizeBoolean(value) ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-700"
          } ${disabled ? "cursor-not-allowed opacity-60" : ""}`}
        >
          <span
            className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow transition ${
              normalizeBoolean(value) ? "left-6" : "left-1"
            }`}
          />
        </button>
      </div>
    );
  }

  if (field.type === "color") {
    return (
      <div>
        <label className={labelClass}>{field.label}</label>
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
      <label className={labelClass}>{field.label}</label>
      <input
        type={field.type || "text"}
        value={value ?? ""}
        disabled={disabled}
        onChange={(event) => update(event.target.value)}
        className={inputClass}
        placeholder={field.placeholder || field.label}
      />
    </div>
  );
}

export default function SettingsPage() {
  const params = useParams();
  const navigate = useNavigate();
  const sectionKey = params.section || "general";
  const pageKey = params.page;
  const { section, page } = getSettingsPageConfig(sectionKey, pageKey);

  const [values, setValues] = useState(() => getDefaultValues(page));
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const canUpdateSettings = can("settings.update");
  const fields = useMemo(() => flattenFields(page), [page]);

  useEffect(() => {
    if (!pageKey) {
      navigate(`/settings/${section.key}/${page.key}`, { replace: true });
    }
  }, [navigate, page.key, pageKey, section.key]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const defaults = getDefaultValues(page);
      const response = await getSettingsPage(section.key, page.key);
      setValues({ ...defaults, ...normalizeIncomingSettings(response?.settings, fields) });
    } catch (error) {
      console.error("Failed to load settings", error);
      setValues(getDefaultValues(page));
      appToast.error(error?.response?.data?.message || "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.key, page.key]);

  const handleChange = (key, value) => {
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const handleSave = async () => {
    if (!canUpdateSettings) {
      appToast.error("You do not have permission to update settings");
      return;
    }

    try {
      setSaving(true);
      const response = await updateSettingsPage(section.key, page.key, {
        settings: values,
        fields,
      });
      setValues({
        ...getDefaultValues(page),
        ...values,
        ...normalizeIncomingSettings(response?.settings || values, fields),
      });
      appToast.success("Settings saved successfully");
    } catch (error) {
      console.error("Failed to save settings", error);
      appToast.error(error?.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!canUpdateSettings) {
      appToast.error("You do not have permission to reset settings");
      return;
    }

    if (!window.confirm("Reset this settings page to default values?")) return;

    try {
      setSaving(true);
      await resetSettingsPage(section.key, page.key);
      setValues(getDefaultValues(page));
      appToast.success("Settings reset successfully");
    } catch (error) {
      console.error("Failed to reset settings", error);
      appToast.error(error?.response?.data?.message || "Failed to reset settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span>Settings</span>
            <span>/</span>
            <span>{section.title}</span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{page.title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{page.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={loadSettings}
            disabled={loading || saving}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          {canUpdateSettings && (
            <button
              type="button"
              onClick={handleReset}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-lg border border-red-100 bg-white px-4 py-2 text-sm font-medium text-red-600 shadow-sm transition hover:bg-red-50 disabled:opacity-60 dark:border-red-900/40 dark:bg-slate-900"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </button>
          )}
          {canUpdateSettings && (
            <button
              type="button"
              onClick={handleSave}
              disabled={loading || saving}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save Settings"}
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
              <p className="text-sm text-slate-500 dark:text-slate-400">Current Section</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">{section.title}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Config Fields</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">{fields.length}</p>
            </div>
          </div>
        </div>
        <div className="rounded-xl border border-orange-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-50 text-orange-600 dark:bg-orange-950/40">
              <AlertCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">Permission</p>
              <p className="font-semibold text-slate-900 dark:text-slate-100">{canUpdateSettings ? "Editable" : "View Only"}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
        <aside className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Settings Menu</p>
          <div className="space-y-2">
            {SETTINGS_SECTIONS.map((item) => (
              <div key={item.key} className="rounded-lg bg-slate-50 p-2 dark:bg-slate-800/60">
                <p className="px-2 py-1 text-sm font-semibold text-slate-700 dark:text-slate-200">{item.title}</p>
                <div className="mt-1 space-y-1">
                  {item.pages.map((settingsPage) => {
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
                        {settingsPage.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="space-y-5">
          {page.groups.map((group) => (
            <section key={group.title} className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{group.title}</h2>
              </div>
              <div className="grid gap-5 p-5 md:grid-cols-2">
                {group.fields.map((field) => (
                  <SettingField
                    key={field.key}
                    field={field}
                    value={values[field.key]}
                    onChange={handleChange}
                    disabled={!canUpdateSettings || loading || saving}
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
