const getPrisma = () => require("../config/prisma");
const {
  decryptSettingSecret,
  isSecretSetting,
} = require("./settingsSecrets");

const normalizeKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const normalizeSlug = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

const parseStoredValue = (value) => {
  if (value === null || value === undefined || value === "") return value;

  try {
    return JSON.parse(value);
  } catch (_error) {
    return value;
  }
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

const clampNumber = (value, fallback, minimum, maximum) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(Math.max(parsed, minimum), maximum);
};

const clampInteger = (value, fallback, minimum, maximum) =>
  Math.trunc(clampNumber(value, fallback, minimum, maximum));

const mergeSettings = (defaults = {}, rows = []) => {
  const stored = rows.reduce((acc, row) => {
    const key = normalizeKey(row.key);
    const parsed = parseStoredValue(row.value);
    acc[key] = isSecretSetting(key) ? decryptSettingSecret(parsed) : parsed;
    return acc;
  }, {});

  return Object.keys(defaults).reduce((acc, key) => {
    const normalized = normalizeKey(key);
    acc[key] = Object.prototype.hasOwnProperty.call(stored, normalized)
      ? stored[normalized]
      : defaults[key];
    return acc;
  }, {});
};

const getSettingsValues = async ({
  companyId,
  section,
  page,
  defaults = {},
  db,
}) => {
  if (!companyId) return { ...defaults };

  try {
    const client = db || getPrisma();
    const rows = await client.appSetting.findMany({
      where: {
        companyId,
        section: normalizeSlug(section),
        page: normalizeSlug(page),
      },
      select: { key: true, value: true },
    });

    return mergeSettings(defaults, rows);
  } catch (_error) {
    // Runtime settings must never make an otherwise healthy request crash.
    return { ...defaults };
  }
};

const getSettingsBundle = async ({ companyId, pages = [], db }) => {
  const normalizedPages = pages.map((item) => ({
    ...item,
    section: normalizeSlug(item.section),
    page: normalizeSlug(item.page),
  }));

  if (!companyId || normalizedPages.length === 0) {
    return normalizedPages.reduce((acc, item) => {
      acc[item.name || `${item.section}/${item.page}`] = { ...(item.defaults || {}) };
      return acc;
    }, {});
  }

  try {
    const client = db || getPrisma();
    const rows = await client.appSetting.findMany({
      where: {
        companyId,
        OR: normalizedPages.map(({ section, page }) => ({ section, page })),
      },
      select: { section: true, page: true, key: true, value: true },
    });

    return normalizedPages.reduce((acc, item) => {
      const matchingRows = rows.filter(
        (row) => row.section === item.section && row.page === item.page
      );
      acc[item.name || `${item.section}/${item.page}`] = mergeSettings(
        item.defaults || {},
        matchingRows
      );
      return acc;
    }, {});
  } catch (_error) {
    return normalizedPages.reduce((acc, item) => {
      acc[item.name || `${item.section}/${item.page}`] = { ...(item.defaults || {}) };
      return acc;
    }, {});
  }
};

const POS_POLICY_PAGES = Object.freeze([
  {
    name: "tax",
    section: "financial",
    page: "tax",
    defaults: {
      enableTax: true,
      defaultTaxRate: 5,
      taxName: "VAT",
      taxInclusive: false,
    },
  },
  {
    name: "paymentMethods",
    section: "financial",
    page: "payment-methods",
    defaults: {
      cashPayment: true,
      cardPayment: true,
      mobileBanking: true,
      bankTransfer: true,
    },
  },
  {
    name: "businessHours",
    section: "general",
    page: "business-hours",
    defaults: {
      openingTime: "09:00",
      closingTime: "21:00",
      weeklyHoliday: "Friday",
      allowAfterHoursSale: false,
    },
  },
  {
    name: "localization",
    section: "general",
    page: "localization",
    defaults: {
      timezone: "Asia/Dhaka",
      dateFormat: "MM/DD/YYYY",
      timeFormat: "12 Hour",
      language: "English (BD)",
    },
  },
  {
    name: "pos",
    section: "app",
    page: "pos-settings",
    defaults: {
      defaultPosMode: "POS 1",
      allowHoldBill: true,
      allowDiscountAtPos: true,
      requireCustomerForSale: false,
    },
  },
  {
    name: "mobile",
    section: "app",
    page: "mobile",
    defaults: {
      mobileLogin: true,
      cameraScanner: true,
      mobileReceipt: true,
      mobileAppVersion: "1.0.0",
    },
  },
  {
    name: "invoicePayment",
    section: "financial",
    page: "invoice-payment",
    defaults: {
      paymentDueDays: 7,
      lateFeeEnabled: false,
      lateFeePercent: 0,
      autoPaymentReminder: true,
    },
  },
  {
    name: "invoiceReceipt",
    section: "general",
    page: "invoice-receipt",
    defaults: {
      invoicePrefix: "INV",
      receiptPrefix: "RCPT",
      showTaxOnInvoice: true,
      receiptNote: "Goods once sold will not be returned without receipt.",
    },
  },
  {
    name: "customFields",
    section: "other",
    page: "custom-fields",
    defaults: {
      enableCustomFields: false,
      productCustomField: "",
      customerCustomField: "",
      invoiceCustomField: "",
    },
  },
  {
    name: "printer",
    section: "other",
    page: "printer",
    defaults: {
      paperSize: "80mm",
      defaultPrintTemplate: "Thermal Receipt",
      printCopies: 1,
      showQrOnPrint: true,
      autoPrintReceipt: false,
      printLogo: true,
    },
  },
]);

const normalizePosRuntimePolicy = (bundle = {}) => ({
  tax: {
    enableTax: toBoolean(bundle.tax?.enableTax, true),
    defaultTaxRate: clampNumber(bundle.tax?.defaultTaxRate, 5, 0, 100),
    taxName: String(bundle.tax?.taxName || "VAT").trim() || "VAT",
    taxInclusive: toBoolean(bundle.tax?.taxInclusive, false),
  },
  paymentMethods: {
    cashPayment: toBoolean(bundle.paymentMethods?.cashPayment, true),
    cardPayment: toBoolean(bundle.paymentMethods?.cardPayment, true),
    mobileBanking: toBoolean(bundle.paymentMethods?.mobileBanking, true),
    bankTransfer: toBoolean(bundle.paymentMethods?.bankTransfer, true),
  },
  businessHours: {
    openingTime: String(bundle.businessHours?.openingTime || "09:00"),
    closingTime: String(bundle.businessHours?.closingTime || "21:00"),
    weeklyHoliday: String(bundle.businessHours?.weeklyHoliday || "Friday"),
    allowAfterHoursSale: toBoolean(bundle.businessHours?.allowAfterHoursSale, false),
  },
  localization: {
    timezone: String(bundle.localization?.timezone || "Asia/Dhaka"),
    dateFormat: String(bundle.localization?.dateFormat || "MM/DD/YYYY"),
    timeFormat: String(bundle.localization?.timeFormat || "12 Hour"),
    language: String(bundle.localization?.language || "English (BD)"),
  },
  pos: {
    defaultPosMode: String(bundle.pos?.defaultPosMode || "POS 1"),
    allowHoldBill: toBoolean(bundle.pos?.allowHoldBill, true),
    allowDiscountAtPos: toBoolean(bundle.pos?.allowDiscountAtPos, true),
    requireCustomerForSale: toBoolean(bundle.pos?.requireCustomerForSale, false),
  },
  mobile: {
    mobileLogin: toBoolean(bundle.mobile?.mobileLogin, true),
    cameraScanner: toBoolean(bundle.mobile?.cameraScanner, true),
    mobileReceipt: toBoolean(bundle.mobile?.mobileReceipt, true),
    mobileAppVersion: String(bundle.mobile?.mobileAppVersion || "1.0.0"),
  },
  invoicePayment: {
    paymentDueDays: clampInteger(bundle.invoicePayment?.paymentDueDays, 7, 0, 3650),
    lateFeeEnabled: toBoolean(bundle.invoicePayment?.lateFeeEnabled, false),
    lateFeePercent: clampNumber(bundle.invoicePayment?.lateFeePercent, 0, 0, 100),
    autoPaymentReminder: toBoolean(bundle.invoicePayment?.autoPaymentReminder, true),
  },
  invoiceReceipt: {
    invoicePrefix: String(bundle.invoiceReceipt?.invoicePrefix || "INV"),
    receiptPrefix: String(bundle.invoiceReceipt?.receiptPrefix || "RCPT"),
    showTaxOnInvoice: toBoolean(bundle.invoiceReceipt?.showTaxOnInvoice, true),
    receiptNote: String(bundle.invoiceReceipt?.receiptNote || ""),
  },
  customFields: {
    enableCustomFields: toBoolean(
      bundle.customFields?.enableCustomFields,
      false
    ),
    productCustomField: String(
      bundle.customFields?.productCustomField || ""
    ).trim(),
    customerCustomField: String(
      bundle.customFields?.customerCustomField || ""
    ).trim(),
    invoiceCustomField: String(
      bundle.customFields?.invoiceCustomField || ""
    ).trim(),
  },
  printer: {
    paperSize: String(bundle.printer?.paperSize || "80mm"),
    defaultPrintTemplate: String(
      bundle.printer?.defaultPrintTemplate || "Thermal Receipt"
    ),
    printCopies: clampInteger(bundle.printer?.printCopies, 1, 1, 5),
    showQrOnPrint: toBoolean(bundle.printer?.showQrOnPrint, true),
    autoPrintReceipt: toBoolean(bundle.printer?.autoPrintReceipt, false),
    printLogo: toBoolean(bundle.printer?.printLogo, true),
  },
});

const getPosRuntimePolicy = async (companyId, db) => {
  const bundle = await getSettingsBundle({
    companyId,
    pages: POS_POLICY_PAGES,
    db,
  });

  return normalizePosRuntimePolicy(bundle);
};

const getCustomFieldPolicy = async (companyId, entity, db) => {
  const values = await getSettingsValues({
    companyId,
    section: "other",
    page: "custom-fields",
    defaults: {
      enableCustomFields: false,
      productCustomField: "",
      customerCustomField: "",
      invoiceCustomField: "",
    },
    db,
  });
  const labelKeys = {
    product: "productCustomField",
    customer: "customerCustomField",
    invoice: "invoiceCustomField",
  };
  const labelKey = labelKeys[String(entity || "").toLowerCase()];

  return {
    enabled: toBoolean(values.enableCustomFields, false),
    label: labelKey ? String(values[labelKey] || "").trim() : "",
  };
};

const PAYMENT_METHOD_GROUPS = Object.freeze({
  CASH: "cashPayment",
  CARD: "cardPayment",
  PAYPAL: "cardPayment",
  STRIPE: "cardPayment",
  SCAN: "mobileBanking",
  BKASH: "mobileBanking",
  NAGAD: "mobileBanking",
  ROCKET: "mobileBanking",
  BANK: "bankTransfer",
  CHEQUE: "bankTransfer",
});

const isPaymentMethodEnabled = (paymentMethod, settings = {}) => {
  const normalized = String(paymentMethod || "").trim().toUpperCase();
  const settingKey = PAYMENT_METHOD_GROUPS[normalized];

  // POINTS, DEPOSIT and GIFT_CARD are internal balance instruments.
  return !settingKey || toBoolean(settings[settingKey], true);
};

const parseClockMinutes = (value) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || "").trim());
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
};

const getZonedClock = (date, timeZone) => {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const valueFor = (type) => parts.find((part) => part.type === type)?.value;

  return {
    weekday: valueFor("weekday"),
    minutes: Number(valueFor("hour")) * 60 + Number(valueFor("minute")),
  };
};

const evaluateBusinessHours = ({
  businessHours = {},
  localization = {},
  now = new Date(),
}) => {
  if (toBoolean(businessHours.allowAfterHoursSale, false)) {
    return { allowed: true, reason: "after-hours-enabled" };
  }

  const opening = parseClockMinutes(businessHours.openingTime);
  const closing = parseClockMinutes(businessHours.closingTime);
  if (opening === null || closing === null) {
    return { allowed: false, reason: "invalid-business-hours" };
  }

  let clock;
  try {
    clock = getZonedClock(now, localization.timezone || "Asia/Dhaka");
  } catch (_error) {
    clock = getZonedClock(now, "UTC");
  }

  const holiday = String(businessHours.weeklyHoliday || "None").trim().toLowerCase();
  if (holiday !== "none" && holiday === String(clock.weekday || "").toLowerCase()) {
    return { allowed: false, reason: "weekly-holiday", ...clock };
  }

  if (opening === closing) {
    return { allowed: true, reason: "open-all-day", ...clock };
  }

  const allowed =
    opening < closing
      ? clock.minutes >= opening && clock.minutes <= closing
      : clock.minutes >= opening || clock.minutes <= closing;

  return {
    allowed,
    reason: allowed ? "within-hours" : "outside-hours",
    ...clock,
  };
};

const getSecurityPolicy = async (companyId, db) => {
  const values = await getSettingsValues({
    companyId,
    section: "system",
    page: "security",
    defaults: {
      maxLoginAttempts: 5,
      loginLockoutMinutes: 15,
      minimumPasswordLength: 8,
      requireStrongPassword: true,
      twoFactorLogin: false,
    },
    db,
  });

  return {
    maxLoginAttempts: clampInteger(values.maxLoginAttempts, 5, 3, 20),
    loginLockoutMinutes: clampInteger(values.loginLockoutMinutes, 15, 1, 1440),
    minimumPasswordLength: clampInteger(values.minimumPasswordLength, 8, 6, 128),
    requireStrongPassword: toBoolean(values.requireStrongPassword, true),
    twoFactorLogin: toBoolean(values.twoFactorLogin, false),
  };
};

const validatePasswordAgainstPolicy = (password, policy) => {
  const value = String(password || "");
  if (value.length < policy.minimumPasswordLength) {
    return `Password must be at least ${policy.minimumPasswordLength} characters`;
  }

  if (
    policy.requireStrongPassword &&
    !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/.test(value)
  ) {
    return "Password must include uppercase, lowercase, number and special character";
  }

  return "";
};

module.exports = {
  PAYMENT_METHOD_GROUPS,
  POS_POLICY_PAGES,
  clampInteger,
  clampNumber,
  evaluateBusinessHours,
  getCustomFieldPolicy,
  getPosRuntimePolicy,
  getSecurityPolicy,
  getSettingsBundle,
  getSettingsValues,
  isPaymentMethodEnabled,
  mergeSettings,
  normalizeKey,
  normalizePosRuntimePolicy,
  normalizeSlug,
  parseClockMinutes,
  parseStoredValue,
  toBoolean,
  validatePasswordAgainstPolicy,
};
