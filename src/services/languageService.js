import { getSettingsPage, updateSettingsPage } from "@/services/settingsService";

const LANGUAGE_FIELD = {
  key: "language",
  label: "Language",
  type: "select",
  defaultValue: "English (BD)",
  options: ["English (BD)", "English (US)", "English (UK)", "English (EU)", "English (IN)", "English (AE)"],
  group: "Region",
};

export const getLanguagePreference = async () => {
  const response = await getSettingsPage("general", "localization");
  return response?.settings?.language || "";
};

export const saveLanguagePreference = async (languageLabel) => {
  const response = await updateSettingsPage("general", "localization", {
    settings: { language: languageLabel },
    fields: [LANGUAGE_FIELD],
  });

  return response?.settings?.language || languageLabel;
};
