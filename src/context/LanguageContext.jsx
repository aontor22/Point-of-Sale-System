import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isAuthenticated } from "@/services/authService";
import { getLanguagePreference, saveLanguagePreference } from "@/services/languageService";

const STORAGE_KEY = "zensoft_pos_language";

export const DEFAULT_LANGUAGES = [
  {
    countryCode: "BD",
    countryName: "Bangladesh",
    languageCode: "en-BD",
    shortCode: "EN",
    languageName: "English (BD)",
    settingsLabel: "English (BD)",
    locale: "en-BD",
    direction: "ltr",
    aliases: ["BD", "English", "English (Bangladesh)"],
  },
  {
    countryCode: "US",
    countryName: "United States",
    languageCode: "en-US",
    shortCode: "EN",
    languageName: "English (US)",
    settingsLabel: "English (US)",
    locale: "en-US",
    direction: "ltr",
    aliases: ["US", "English (United States)"],
  },
  {
    countryCode: "GB",
    countryName: "United Kingdom",
    languageCode: "en-GB",
    shortCode: "EN",
    languageName: "English (UK)",
    settingsLabel: "English (UK)",
    locale: "en-GB",
    direction: "ltr",
    aliases: ["GB", "UK", "English (GB)", "English (United Kingdom)"],
  },
  {
    countryCode: "EU",
    countryName: "European Union",
    languageCode: "fr-EU",
    shortCode: "FR",
    languageName: "French (EU)",
    settingsLabel: "French (EU)",
    locale: "fr-FR",
    direction: "ltr",
    aliases: ["EU", "en-EU", "English (EU)", "French", "French (Europe)"],
  },
  {
    countryCode: "IN",
    countryName: "India",
    languageCode: "hi-IN",
    shortCode: "HI",
    languageName: "Hindi (IN)",
    settingsLabel: "Hindi (IN)",
    locale: "hi-IN",
    direction: "ltr",
    aliases: ["IN", "en-IN", "English (IN)", "Hindi", "Hindi (India)"],
  },
  {
    countryCode: "AE",
    countryName: "United Arab Emirates",
    languageCode: "ar-AE",
    shortCode: "AR",
    languageName: "Arabic (AE)",
    settingsLabel: "Arabic (AE)",
    locale: "ar-AE",
    direction: "ltr",
    aliases: ["AE", "UAE", "en-AE", "English (AE)", "Arabic", "Arabic (UAE)"],
  },
];

const LanguageContext = createContext(null);

const normalizeLanguageValue = (value = "") => String(value || "").trim();

const getStoredLanguageCode = () => {
  if (typeof window === "undefined") return "";
  return normalizeLanguageValue(window.localStorage.getItem(STORAGE_KEY));
};

export const findLanguage = (languages = DEFAULT_LANGUAGES, value = "") => {
  const target = normalizeLanguageValue(value).toLowerCase();
  if (!target) return languages[0] || DEFAULT_LANGUAGES[0];

  return (
    languages.find((language) => language.languageCode.toLowerCase() === target) ||
    languages.find((language) => language.settingsLabel.toLowerCase() === target) ||
    languages.find((language) => language.languageName.toLowerCase() === target) ||
    languages.find((language) => language.countryCode.toLowerCase() === target) ||
    languages.find((language) => (language.aliases || []).some((alias) => alias.toLowerCase() === target)) ||
    languages[0] ||
    DEFAULT_LANGUAGES[0]
  );
};

export function LanguageProvider({ children }) {
  const [languages] = useState(DEFAULT_LANGUAGES);
  const [selectedLanguageCode, setSelectedLanguageCode] = useState(() => getStoredLanguageCode() || "en-BD");
  const [loading, setLoading] = useState(false);

  const selectedLanguage = useMemo(
    () => findLanguage(languages, selectedLanguageCode),
    [languages, selectedLanguageCode]
  );

  const applyLanguage = useCallback((value) => {
    const language = findLanguage(languages, value);
    setSelectedLanguageCode(language.languageCode);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, language.languageCode);
      document.documentElement.lang = language.locale || language.languageCode;
      document.documentElement.dir = language.direction || "ltr";
      window.dispatchEvent(
        new CustomEvent("zensoft:language-changed", {
          detail: { languageCode: language.languageCode, language },
        })
      );
    }

    return language;
  }, [languages]);

  useEffect(() => {
    let isActive = true;

    const loadLanguageState = async () => {
      try {
        setLoading(true);
        const storedCode = getStoredLanguageCode();
        let backendLanguage = "";

        if (isAuthenticated()) {
          backendLanguage = await getLanguagePreference();
        }

        if (isActive) applyLanguage(storedCode || backendLanguage || "en-BD");
      } catch (_error) {
        if (isActive) applyLanguage(getStoredLanguageCode() || selectedLanguageCode || "en-BD");
      } finally {
        if (isActive) setLoading(false);
      }
    };

    loadLanguageState();

    return () => {
      isActive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLanguage = useCallback(async (value) => {
    const language = applyLanguage(value);

    try {
      if (isAuthenticated()) {
        await saveLanguagePreference(language.settingsLabel);
      }
    } catch (_error) {
      // Keep the local selection even if the backend preference save is unavailable.
    }

    return language;
  }, [applyLanguage]);

  const setLanguageByCountry = useCallback(async (countryCode) => {
    const language = languages.find((item) => item.countryCode === String(countryCode || "").toUpperCase()) || languages[0];
    return setLanguage(language.languageCode);
  }, [languages, setLanguage]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__zensoftLanguageState = {
      selectedLanguage,
      selectedLanguageCode: selectedLanguage.languageCode,
      languages,
    };
  }, [languages, selectedLanguage]);

  const value = useMemo(
    () => ({
      languages,
      selectedLanguage,
      selectedLanguageCode: selectedLanguage.languageCode,
      loading,
      setLanguage,
      setLanguageByCountry,
    }),
    [languages, selectedLanguage, loading, setLanguage, setLanguageByCountry]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside LanguageProvider");
  return ctx;
}
