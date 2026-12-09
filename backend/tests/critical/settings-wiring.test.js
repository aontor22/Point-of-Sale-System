"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const {
  evaluateBusinessHours,
  getSettingsBundle,
  getSettingsValues,
  invalidateSettingsCache,
  isMaintenanceRecoveryRequest,
  isPaymentMethodEnabled,
  mergeSettings,
  normalizePosRuntimePolicy,
  validatePasswordAgainstPolicy,
} = require("../../src/utils/settingsPolicy");
const {
  normalizeConfiguredCustomFields,
  normalizeCustomFields,
} = require("../../src/utils/customFields");
const {
  decryptSettingSecret,
  encryptSettingSecret,
  shouldPreserveSecret,
} = require("../../src/utils/settingsSecrets");
const { normalizeWebhookUrl } = require("../../src/utils/webhook");
const { resolvePublicAddress } = require("../../src/utils/remoteImage");
const {
  normalizeTaxPolicy,
  resolvePromotionPricing,
} = require("../../src/modules/pos/pos.promotions");

const backendRoot = path.resolve(__dirname, "../..");

test("stored setting keys merge into canonical runtime defaults", () => {
  const settings = mergeSettings(
    {
      enableTax: true,
      defaultTaxRate: 5,
      taxName: "VAT",
    },
    [
      { key: "enable-tax", value: "false" },
      { key: "defaultTaxRate", value: "7.5" },
      { key: "tax_name", value: JSON.stringify("GST") },
    ],
  );

  assert.deepEqual(settings, {
    enableTax: false,
    defaultTaxRate: 7.5,
    taxName: "GST",
  });
});

test("settings bundles use one scoped query and preserve page defaults", async () => {
  const calls = [];
  const db = {
    appSetting: {
      findMany: async (query) => {
        calls.push(query);
        return [
          {
            section: "financial",
            page: "tax",
            key: "defaultTaxRate",
            value: "8",
          },
        ];
      },
    },
  };

  const bundle = await getSettingsBundle({
    companyId: "company-1",
    db,
    pages: [
      {
        name: "tax",
        section: "financial",
        page: "tax",
        defaults: { defaultTaxRate: 5, enableTax: true },
      },
      {
        name: "pos",
        section: "app",
        page: "pos-settings",
        defaults: { allowHoldBill: true },
      },
    ],
  });

  assert.equal(calls.length, 1);
  assert.deepEqual(bundle.tax, { defaultTaxRate: 8, enableTax: true });
  assert.deepEqual(bundle.pos, { allowHoldBill: true });
});

test("runtime settings cache avoids repeated reads and invalidates by page", async () => {
  invalidateSettingsCache();
  let calls = 0;
  const db = {
    appSetting: {
      findMany: async () => {
        calls += 1;
        return [{ key: "maintenanceMode", value: "true" }];
      },
    },
  };

  const input = {
    companyId: "cache-company",
    section: "system",
    page: "maintenance",
    defaults: { maintenanceMode: false },
    db,
    cache: true,
  };

  assert.equal((await getSettingsValues(input)).maintenanceMode, true);
  assert.equal((await getSettingsValues(input)).maintenanceMode, true);
  assert.equal(calls, 1);

  invalidateSettingsCache({
    companyId: "cache-company",
    section: "system",
    page: "maintenance",
  });
  await getSettingsValues(input);
  assert.equal(calls, 2);
  invalidateSettingsCache();
});

test("maintenance mode always leaves an admin-only recovery path", () => {
  assert.equal(
    isMaintenanceRecoveryRequest(
      { method: "PUT", originalUrl: "/api/settings/system/maintenance" },
      "ADMIN",
    ),
    true,
  );
  assert.equal(
    isMaintenanceRecoveryRequest(
      { method: "GET", originalUrl: "/api/settings/system/maintenance?companyId=1" },
      "ADMIN",
    ),
    true,
  );
  assert.equal(
    isMaintenanceRecoveryRequest(
      { method: "POST", originalUrl: "/api/settings/system/maintenance" },
      "ADMIN",
    ),
    false,
  );
  assert.equal(
    isMaintenanceRecoveryRequest(
      { method: "PUT", originalUrl: "/api/settings/system/maintenance" },
      "CASHIER",
    ),
    false,
  );
});

test("POS policy parses booleans and clamps numeric settings", () => {
  const policy = normalizePosRuntimePolicy({
    tax: {
      enableTax: "false",
      defaultTaxRate: 150,
      taxInclusive: "true",
    },
    invoicePayment: {
      paymentDueDays: -4,
      lateFeePercent: 120,
    },
    customFields: {
      enableCustomFields: "true",
      invoiceCustomField: " Purchase order ",
    },
    printer: {
      paperSize: "58mm",
      defaultPrintTemplate: "A4 Invoice",
      printCopies: 99,
      showQrOnPrint: "false",
      autoPrintReceipt: "true",
      printLogo: "false",
    },
  });

  assert.equal(policy.tax.enableTax, false);
  assert.equal(policy.tax.defaultTaxRate, 100);
  assert.equal(policy.tax.taxInclusive, true);
  assert.equal(policy.invoicePayment.paymentDueDays, 0);
  assert.equal(policy.invoicePayment.lateFeePercent, 100);
  assert.equal(policy.customFields.enableCustomFields, true);
  assert.equal(policy.customFields.invoiceCustomField, "Purchase order");
  assert.equal(policy.printer.paperSize, "58mm");
  assert.equal(policy.printer.defaultPrintTemplate, "A4 Invoice");
  assert.equal(policy.printer.printCopies, 5);
  assert.equal(policy.printer.showQrOnPrint, false);
  assert.equal(policy.printer.autoPrintReceipt, true);
  assert.equal(policy.printer.printLogo, false);
});

test("business hours enforce timezone holidays and overnight schedules", () => {
  const holiday = evaluateBusinessHours({
    businessHours: {
      openingTime: "09:00",
      closingTime: "17:00",
      weeklyHoliday: "Sunday",
    },
    localization: { timezone: "UTC" },
    now: new Date("2026-07-26T10:00:00.000Z"),
  });
  assert.equal(holiday.allowed, false);
  assert.equal(holiday.reason, "weekly-holiday");

  const overnight = evaluateBusinessHours({
    businessHours: {
      openingTime: "22:00",
      closingTime: "06:00",
      weeklyHoliday: "None",
    },
    localization: { timezone: "UTC" },
    now: new Date("2026-07-27T23:15:00.000Z"),
  });
  assert.equal(overnight.allowed, true);
  assert.equal(overnight.reason, "within-hours");
});

test("disabled external payment methods are rejected while internal balances remain available", () => {
  const settings = {
    cashPayment: false,
    cardPayment: false,
    mobileBanking: false,
    bankTransfer: false,
  };

  assert.equal(isPaymentMethodEnabled("CASH", settings), false);
  assert.equal(isPaymentMethodEnabled("STRIPE", settings), false);
  assert.equal(isPaymentMethodEnabled("BKASH", settings), false);
  assert.equal(isPaymentMethodEnabled("BANK", settings), false);
  assert.equal(isPaymentMethodEnabled("GIFT_CARD", settings), true);
});

test("password policy enforces both length and configured complexity", () => {
  const policy = {
    minimumPasswordLength: 10,
    requireStrongPassword: true,
  };

  assert.match(validatePasswordAgainstPolicy("Short1!", policy), /at least 10/);
  assert.match(validatePasswordAgainstPolicy("longpassword", policy), /uppercase/);
  assert.equal(validatePasswordAgainstPolicy("StrongPass1!", policy), "");
});

test("custom fields accept safe scalar JSON and reject nested or oversized values", () => {
  assert.deepEqual(
    normalizeCustomFields('{"Purchase order":" PO-100 ","Priority":true}'),
    { "Purchase order": "PO-100", Priority: true },
  );
  assert.throws(
    () => normalizeCustomFields({ Nested: { unsafe: true } }),
    /text, numbers, booleans, or null/,
  );
  assert.throws(
    () => normalizeCustomFields({ Notes: "x".repeat(1001) }),
    /cannot exceed 1000/,
  );
  assert.deepEqual(
    normalizeConfiguredCustomFields(
      { "Purchase order": "PO-200" },
      {
        enabled: true,
        label: "Purchase order",
        entityName: "invoice",
      },
    ),
    { "Purchase order": "PO-200" },
  );
  assert.throws(
    () =>
      normalizeConfiguredCustomFields(
        { Unexpected: "value" },
        {
          enabled: true,
          label: "Purchase order",
          entityName: "invoice",
        },
      ),
    /Only the configured custom field/,
  );
  assert.throws(
    () =>
      normalizeConfiguredCustomFields(
        { "Purchase order": "PO-200" },
        {
          enabled: false,
          label: "Purchase order",
          entityName: "invoice",
        },
      ),
    /disabled/,
  );
});

test("SMTP secrets are encrypted, decrypted and safely preserved", { concurrency: false }, () => {
  const previousKey = process.env.SETTINGS_ENCRYPTION_KEY;
  process.env.SETTINGS_ENCRYPTION_KEY = "settings-wiring-test-key";

  try {
    const encrypted = encryptSettingSecret("smtp-secret-value");
    assert.match(encrypted, /^enc:v1:/);
    assert.notEqual(encrypted, "smtp-secret-value");
    assert.equal(decryptSettingSecret(encrypted), "smtp-secret-value");
    assert.equal(shouldPreserveSecret("********"), true);
    assert.equal(shouldPreserveSecret(""), true);
  } finally {
    if (previousKey === undefined) delete process.env.SETTINGS_ENCRYPTION_KEY;
    else process.env.SETTINGS_ENCRYPTION_KEY = previousKey;
  }
});

test("webhook validation blocks local targets before dispatch", async () => {
  assert.throws(() => normalizeWebhookUrl("http://localhost/hook"), /public HTTP/);
  assert.throws(
    () => normalizeWebhookUrl("https://user:pass@example.org/hook"),
    /public HTTP/,
  );
  await assert.rejects(
    resolvePublicAddress("127.0.0.1"),
    /Private, local or reserved/,
  );
});

test("POS tax calculation uses configured inclusive and disabled policies", async () => {
  assert.deepEqual(normalizeTaxPolicy({ enableTax: "false", defaultTaxRate: 15 }), {
    enabled: false,
    rate: 0,
    inclusive: false,
    name: "VAT",
  });

  const inclusive = await resolvePromotionPricing(
    {},
    {
      companyId: "company-1",
      saleItems: [{ productId: "product-1", subtotal: 105 }],
      productMap: new Map(),
      taxSettings: {
        enableTax: true,
        defaultTaxRate: 5,
        taxInclusive: true,
        taxName: "VAT",
      },
    },
  );

  assert.equal(inclusive.tax, 5);
  assert.equal(inclusive.grandTotal, 105);
});

test("critical settings routes keep public reads ahead of authenticated dynamic routes", () => {
  const source = fs.readFileSync(
    path.join(backendRoot, "src/modules/settings/settings.routes.js"),
    "utf8",
  );

  assert.ok(source.indexOf('router.get("/public/website"') >= 0);
  assert.ok(
    source.indexOf('router.get("/public/website"') <
      source.indexOf('router.get("/:section/:page"'),
  );
  assert.match(
    source,
    /router\.post\("\/system\/email\/test", auth, permission\("settings\.email\.test"\)/,
  );
});

test("settings saves are atomic and reminder notifications are per-user", () => {
  const controllerSource = fs.readFileSync(
    path.join(backendRoot, "src/modules/settings/settings.controller.js"),
    "utf8",
  );
  const schedulerSource = fs.readFileSync(
    path.join(backendRoot, "src/modules/sale/paymentReminder.scheduler.js"),
    "utf8",
  );
  const authSource = fs.readFileSync(
    path.join(backendRoot, "src/middleware/auth.middleware.js"),
    "utf8",
  );

  assert.match(controllerSource, /prisma\.\$transaction\(async \(tx\) =>/);
  assert.match(controllerSource, /invalidateSettingsCache\(\{ companyId, section, page \}\)/);
  assert.match(schedulerSource, /userId,/);
  assert.doesNotMatch(schedulerSource, /userId:\s*null,/);
  assert.match(schedulerSource, /status:\s*"ACTIVE"/);
  assert.match(authSource, /isMaintenanceRecoveryRequest/);
});

