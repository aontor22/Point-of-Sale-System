const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");

const BASE_CURRENCY_CODE = "BDT";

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
    rateFromBase: 0.0064,
    decimalPlaces: 2,
  },
  {
    countryCode: "EU",
    countryName: "European Union",
    currencyCode: "EUR",
    currencyName: "Euro",
    symbol: "€",
    locale: "de-DE",
    rateFromBase: 0.0075,
    decimalPlaces: 2,
  },
  {
    countryCode: "IN",
    countryName: "India",
    currencyCode: "INR",
    currencyName: "Indian Rupee",
    symbol: "₹",
    locale: "en-IN",
    rateFromBase: 0.68,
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

let tableReady = false;

const ensureSettingsTable = async () => {
  if (tableReady) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "AppSetting" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "section" TEXT NOT NULL,
      "page" TEXT NOT NULL,
      "key" TEXT NOT NULL,
      "label" TEXT,
      "type" TEXT NOT NULL DEFAULT 'text',
      "value" TEXT,
      "meta" JSONB NOT NULL DEFAULT '{}'::jsonb,
      "updatedById" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE ("companyId", "section", "page", "key")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "AppSetting_company_section_page_idx"
    ON "AppSetting" ("companyId", "section", "page");
  `);

  tableReady = true;
};

const getCompanyScope = (req) => req.user?.companyId || "global";

const safeJsonParse = (value, fallback = null) => {
  try {
    if (value === null || value === undefined || value === "") return fallback;
    return JSON.parse(value);
  } catch (_error) {
    return value;
  }
};

const normalizeCurrencyCode = (value = "") => String(value || "").trim().toUpperCase();

const getRateOverrides = () => {
  try {
    const raw = process.env.CURRENCY_RATES_JSON;
    if (!raw) return {};

    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

    return parsed;
  } catch (_error) {
    return {};
  }
};

const getCurrencies = () => {
  const overrides = getRateOverrides();

  return DEFAULT_CURRENCIES.map((currency) => {
    const override = overrides[currency.currencyCode];
    const nextRate = typeof override === "object" ? override.rateFromBase : override;
    const rateFromBase = Number(nextRate);

    return {
      ...currency,
      ...(typeof override === "object" && override ? override : {}),
      rateFromBase: Number.isFinite(rateFromBase) && rateFromBase > 0 ? rateFromBase : currency.rateFromBase,
    };
  });
};

const findCurrency = (currencyCode) => {
  const code = normalizeCurrencyCode(currencyCode);
  return getCurrencies().find((currency) => currency.currencyCode === code);
};

const readSelectedCurrencyCode = async (req) => {
  await ensureSettingsTable();

  const companyId = getCompanyScope(req);
  const rows = await prisma.$queryRawUnsafe(
    `SELECT "value" FROM "AppSetting" WHERE "companyId"=$1 AND "section"='system' AND "page"='currency' AND "key"='selected-currency' LIMIT 1`,
    companyId
  );

  const savedCode = normalizeCurrencyCode(safeJsonParse(rows?.[0]?.value, ""));
  return findCurrency(savedCode) ? savedCode : BASE_CURRENCY_CODE;
};

const saveSelectedCurrencyCode = async (req, currencyCode) => {
  await ensureSettingsTable();

  const companyId = getCompanyScope(req);
  const id = randomUUID();

  await prisma.$executeRawUnsafe(
    `INSERT INTO "AppSetting" ("id", "companyId", "section", "page", "key", "label", "type", "value", "meta", "updatedById", "updatedAt")
     VALUES ($1, $2, 'system', 'currency', 'selected-currency', 'Selected Currency', 'select', $3, $4::jsonb, $5, CURRENT_TIMESTAMP)
     ON CONFLICT ("companyId", "section", "page", "key")
     DO UPDATE SET
       "value" = EXCLUDED."value",
       "meta" = EXCLUDED."meta",
       "updatedById" = EXCLUDED."updatedById",
       "updatedAt" = CURRENT_TIMESTAMP`,
    id,
    companyId,
    JSON.stringify(currencyCode),
    JSON.stringify({ source: "header-country-selector" }),
    req.user?.id || null
  );
};

const makeCurrencyState = async (req, selectedCode = null) => {
  const currencies = getCurrencies();
  const selectedCurrencyCode = selectedCode || (await readSelectedCurrencyCode(req));
  const selectedCurrency = findCurrency(selectedCurrencyCode) || currencies[0];

  return {
    baseCurrencyCode: BASE_CURRENCY_CODE,
    selectedCurrencyCode: selectedCurrency.currencyCode,
    selectedCurrency,
    currencies,
  };
};

const getCurrencyState = async (req, res, next) => {
  try {
    const data = await makeCurrencyState(req);

    res.status(200).json({
      success: true,
      message: "Currency options fetched successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const updateCurrencyPreference = async (req, res, next) => {
  try {
    const currencyCode = normalizeCurrencyCode(req.body?.currencyCode || req.body?.selectedCurrencyCode);
    const selectedCurrency = findCurrency(currencyCode);

    if (!selectedCurrency) {
      return res.status(400).json({
        success: false,
        message: "Unsupported currency selected",
      });
    }

    await saveSelectedCurrencyCode(req, selectedCurrency.currencyCode);
    const data = await makeCurrencyState(req, selectedCurrency.currencyCode);

    res.status(200).json({
      success: true,
      message: "Currency preference saved successfully",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const convertCurrency = async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount || 0);
    const currencyCode = normalizeCurrencyCode(req.body?.currencyCode || (await readSelectedCurrencyCode(req)));
    const target = findCurrency(currencyCode);

    if (!target) {
      return res.status(400).json({
        success: false,
        message: "Unsupported currency selected",
      });
    }

    const convertedAmount = amount * Number(target.rateFromBase || 1);

    res.status(200).json({
      success: true,
      message: "Currency converted successfully",
      data: {
        baseCurrencyCode: BASE_CURRENCY_CODE,
        amount,
        currencyCode: target.currencyCode,
        rateFromBase: target.rateFromBase,
        convertedAmount,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCurrencyState,
  updateCurrencyPreference,
  convertCurrency,
};
