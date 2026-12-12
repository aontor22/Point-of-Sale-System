import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getCurrencyState, saveCurrencyPreference } from "@/services/currencyService";
import { hasPermission } from "@/utils/permissions";
import { isAuthenticated, isAuthFreeRoute } from "@/services/authService";

const STORAGE_KEY = "zensoft_pos_currency";

const DEFAULT_CURRENCIES = [
  {
    countryCode: "BD",
    countryName: "Bangladesh",
    currencyCode: "BDT",
    currencyName: "Bangladeshi Taka",
    symbol: "৳",
    locale: "en-BD",
    rateFromBase: 1,
    decimalPlaces: 0,
  },
  {
    countryCode: "US",
    countryName: "United States",
    currencyCode: "USD",
    currencyName: "US Dollar",
    symbol: "$",
    locale: "en-US",
    rateFromBase: 0.0082,
    decimalPlaces: 2,
  },
  {
    countryCode: "GB",
    countryName: "United Kingdom",
    currencyCode: "GBP",
    currencyName: "British Pound",
    symbol: "£",
    locale: "en-GB",
    rateFromBase: 0.0061,
    decimalPlaces: 2,
  },
  {
    countryCode: "EU",
    countryName: "European Union",
    currencyCode: "EUR",
    currencyName: "Euro",
    symbol: "€",
    locale: "de-DE",
    rateFromBase: 0.0071,
    decimalPlaces: 2,
  },
  {
    countryCode: "IN",
    countryName: "India",
    currencyCode: "INR",
    currencyName: "Indian Rupee",
    symbol: "₹",
    locale: "en-IN",
    rateFromBase: 0.70,
    decimalPlaces: 2,
  },
  {
    countryCode: "AE",
    countryName: "United Arab Emirates",
    currencyCode: "AED",
    currencyName: "UAE Dirham",
    symbol: "د.إ",
    locale: "en-AE",
    rateFromBase: 0.030,
    decimalPlaces: 2,
  },
];

const CurrencyContext = createContext(null);

const safeCurrencyCode = (value, fallback = "BDT") => String(value || fallback).trim().toUpperCase();

const findCurrency = (currencies, code) => {
  const targetCode = safeCurrencyCode(code);
  return currencies.find((currency) => currency.currencyCode === targetCode) || currencies[0] || DEFAULT_CURRENCIES[0];
};

const getStoredCurrencyCode = () => {
  if (typeof window === "undefined") return "";
  return safeCurrencyCode(window.localStorage.getItem(STORAGE_KEY), "");
};

const formatWithIntl = (amount, currency) => {
  const decimalPlaces = Number(currency.decimalPlaces ?? (currency.currencyCode === "BDT" ? 0 : 2));

  return new Intl.NumberFormat(currency.locale || "en-US", {
    style: "currency",
    currency: currency.currencyCode || "BDT",
    currencyDisplay: "symbol",
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(amount);
};

const formatCompactWithIntl = (amount, currency) => {
  const absAmount = Math.abs(Number(amount || 0));
  const decimalPlaces = absAmount >= 1000 ? 1 : Number(currency.decimalPlaces ?? 2);

  return new Intl.NumberFormat(currency.locale || "en-US", {
    style: "currency",
    currency: currency.currencyCode || "BDT",
    currencyDisplay: "symbol",
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits: decimalPlaces,
  }).format(Number(amount || 0));
};

export function CurrencyProvider({ children }) {
  const [currencies, setCurrencies] = useState(DEFAULT_CURRENCIES);
  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState(() => getStoredCurrencyCode() || "BDT");
  const [baseCurrencyCode, setBaseCurrencyCode] = useState("BDT");
  const [rateSettings, setRateSettings] = useState(null);
  const [loading, setLoading] = useState(false);

  const selectedCurrency = useMemo(
    () => findCurrency(currencies, selectedCurrencyCode),
    [currencies, selectedCurrencyCode]
  );

  const applyCurrency = useCallback((code, nextCurrencies = currencies) => {
    const currency = findCurrency(nextCurrencies, code);
    setSelectedCurrencyCode(currency.currencyCode);

    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, currency.currencyCode);
      window.dispatchEvent(
        new CustomEvent("zensoft:currency-changed", {
          detail: { currencyCode: currency.currencyCode, currency },
        })
      );
    }

    return currency;
  }, [currencies]);

  const applyCurrencyState = useCallback((data = {}, preferredCode = "") => {
    const nextCurrencies = Array.isArray(data?.currencies) && data.currencies.length
      ? data.currencies
      : DEFAULT_CURRENCIES;
    const storedCode = getStoredCurrencyCode();
    const backendCode = data?.selectedCurrencyCode || data?.selectedCurrency?.currencyCode;
    const nextCode = preferredCode || storedCode || backendCode || selectedCurrencyCode || "BDT";

    setCurrencies(nextCurrencies);
    setBaseCurrencyCode(data?.baseCurrencyCode || "BDT");
    setRateSettings(data?.rateSettings || null);
    return applyCurrency(nextCode, nextCurrencies);
  }, [applyCurrency, selectedCurrencyCode]);

  const refreshCurrencyState = useCallback(async (preferredCode = "") => {
    const data = await getCurrencyState();
    applyCurrencyState(data, preferredCode);
    return data;
  }, [applyCurrencyState]);


  useEffect(() => {
    let isActive = true;

    const applyLocalCurrency = () => {
      if (!isActive) return;
      applyCurrency(
        getStoredCurrencyCode() || selectedCurrencyCode || "BDT",
        DEFAULT_CURRENCIES
      );
    };

    const loadCurrencyState = async ({ forceAuthenticated = false } = {}) => {
      if (!forceAuthenticated && isAuthFreeRoute()) {
        applyLocalCurrency();
        if (isActive) setLoading(false);
        return;
      }

      if (!isAuthenticated()) {
        applyLocalCurrency();
        if (isActive) setLoading(false);
        return;
      }

      try {
        setLoading(true);
        await refreshCurrencyState();
      } catch (_error) {
        applyLocalCurrency();
      } finally {
        if (isActive) setLoading(false);
      }
    };

    const handleAuthChanged = (event) => {
      if (event?.detail?.authenticated) {
        loadCurrencyState({ forceAuthenticated: true });
        return;
      }

      applyLocalCurrency();
      if (isActive) setLoading(false);
    };

    loadCurrencyState();
    window.addEventListener("zensoft:auth-changed", handleAuthChanged);

    return () => {
      isActive = false;
      window.removeEventListener("zensoft:auth-changed", handleAuthChanged);
    };
    // This bootstrap intentionally reacts to auth events instead of rerunning
    // for every local currency state change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setCurrency = useCallback(async (currencyCode) => {
    const currency = applyCurrency(currencyCode);
    // Display selection is local unless the actor may change company settings.
    if (!hasPermission("settings.financial.update")) return;

    try {
      const data = await saveCurrencyPreference(currency.currencyCode);
      const nextCurrencies = Array.isArray(data?.currencies) && data.currencies.length ? data.currencies : currencies;
      setCurrencies(nextCurrencies);
      setBaseCurrencyCode(data?.baseCurrencyCode || baseCurrencyCode || "BDT");
      setRateSettings(data?.rateSettings || rateSettings || null);
      applyCurrency(data?.selectedCurrencyCode || currency.currencyCode, nextCurrencies);
    } catch (_error) {
      // Keep local selection even if backend preference save is temporarily unavailable.
    }
  }, [applyCurrency, currencies, baseCurrencyCode, rateSettings]);

  const convertFromBase = useCallback(
    (amount) => Number(amount || 0) * Number(selectedCurrency.rateFromBase || 1),
    [selectedCurrency]
  );

  const formatMoney = useCallback(
    (amount, options = {}) => {
      const converted = convertFromBase(amount);
      if (options.compact) return formatCompactWithIntl(converted, selectedCurrency);
      return formatWithIntl(converted, selectedCurrency);
    },
    [convertFromBase, selectedCurrency]
  );

  const formatCompactMoney = useCallback(
    (amount) => formatMoney(amount, { compact: true }),
    [formatMoney]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.__zensoftFormatMoney = formatMoney;
    window.__zensoftCurrencyState = {
      baseCurrencyCode,
      selectedCurrency,
      selectedCurrencyCode: selectedCurrency.currencyCode,
      currencies,
      rateSettings,
    };
  }, [baseCurrencyCode, currencies, rateSettings, selectedCurrency, formatMoney]);

  const value = useMemo(
    () => ({
      baseCurrencyCode,
      currencies,
      selectedCurrency,
      selectedCurrencyCode: selectedCurrency.currencyCode,
      rateSettings,
      loading,
      setCurrency,
      refreshCurrencyState,
      convertFromBase,
      formatMoney,
      formatCompactMoney,
    }),
    [baseCurrencyCode, currencies, selectedCurrency, rateSettings, loading, setCurrency, refreshCurrencyState, convertFromBase, formatMoney, formatCompactMoney]
  );

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error("useCurrency must be used inside CurrencyProvider");
  return ctx;
}
