import { getRuntimeSettingsPage, updateSettingsPage } from "@/services/settingsService";
import { readSetting } from "@/utils/runtimeSettings";

const LANGUAGE_FIELD = {
  key: "language",
  label: "Language",
  type: "select",
  defaultValue: "English (BD)",
  options: ["English (BD)", "English (US)", "English (UK)", "English (EU)", "English (IN)", "English (AE)"],
  group: "Region",
};

export const getLanguagePreference = async () => {
  const settings = await getLocalizationSettings();
  return readSetting(settings, "language", "");
};

export const getLocalizationSettings = async () => {
  const response = await getRuntimeSettingsPage("general", "localization");
  return response?.settings || {};
};

export const saveLanguagePreference = async (languageLabel) => {
  const response = await updateSettingsPage("general", "localization", {
    settings: { language: languageLabel },
    fields: [LANGUAGE_FIELD],
  });

  return readSetting(response?.settings || {}, "language", languageLabel);
};
