const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");
const { notifySafely } = require("../../utils/notification.util");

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

const normalizeSlug = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

const safeJsonParse = (value, fallback = null) => {
  try {
    if (value === null || value === undefined || value === "") return fallback;
    return JSON.parse(value);
  } catch (_error) {
    return value;
  }
};

const normalizeRow = (row) => ({
  id: row.id,
  companyId: row.companyId,
  section: row.section,
  page: row.page,
  key: row.key,
  label: row.label,
  type: row.type,
  value: safeJsonParse(row.value, ""),
  meta: row.meta || {},
  updatedById: row.updatedById,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const buildSettingsMap = (rows = []) => {
  const settings = {};
  const fields = [];

  rows.forEach((row) => {
    const item = normalizeRow(row);
    settings[item.key] = item.value;
    fields.push(item);
  });

  return { settings, fields };
};

const getAllSettings = async (req, res, next) => {
  try {
    await ensureSettingsTable();

    const companyId = getCompanyScope(req);
    const { section = "", page = "" } = req.query;
    const values = [companyId];
    const conditions = [`"companyId" = $1`];

    if (section) {
      values.push(normalizeSlug(section));
      conditions.push(`"section" = $${values.length}`);
    }

    if (page) {
      values.push(normalizeSlug(page));
      conditions.push(`"page" = $${values.length}`);
    }

    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "AppSetting" WHERE ${conditions.join(" AND ")} ORDER BY "section", "page", "key"`,
      ...values
    );

    const grouped = rows.reduce((acc, row) => {
      const item = normalizeRow(row);
      if (!acc[item.section]) acc[item.section] = {};
      if (!acc[item.section][item.page]) acc[item.section][item.page] = {};
      acc[item.section][item.page][item.key] = item.value;
      return acc;
    }, {});

    res.status(200).json({
      success: true,
      message: "Settings fetched successfully",
      data: {
        settings: grouped,
        items: rows.map(normalizeRow),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSettingsPage = async (req, res, next) => {
  try {
    await ensureSettingsTable();

    const companyId = getCompanyScope(req);
    const section = normalizeSlug(req.params.section);
    const page = normalizeSlug(req.params.page);

    if (!section || !page) {
      return res.status(400).json({
        success: false,
        message: "Section and page are required",
      });
    }

    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "AppSetting" WHERE "companyId" = $1 AND "section" = $2 AND "page" = $3 ORDER BY "key"`,
      companyId,
      section,
      page
    );

    const { settings, fields } = buildSettingsMap(rows);

    res.status(200).json({
      success: true,
      message: "Settings page fetched successfully",
      data: {
        section,
        page,
        settings,
        fields,
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateSettingsPage = async (req, res, next) => {
  try {
    await ensureSettingsTable();

    const companyId = getCompanyScope(req);
    const section = normalizeSlug(req.params.section);
    const page = normalizeSlug(req.params.page);
    const settings = req.body?.settings || req.body?.values || {};
    const fieldMeta = Array.isArray(req.body?.fields) ? req.body.fields : [];

    if (!section || !page) {
      return res.status(400).json({
        success: false,
        message: "Section and page are required",
      });
    }

    if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
      return res.status(400).json({
        success: false,
        message: "Settings payload must be an object",
      });
    }

    const savedRows = [];

    for (const [rawKey, rawValue] of Object.entries(settings)) {
      const key = normalizeSlug(rawKey);
      if (!key) continue;

      const meta = fieldMeta.find((item) => normalizeSlug(item?.key) === key) || {};
      const label = meta.label || key;
      const type = meta.type || "text";
      const metaPayload = {
        options: Array.isArray(meta.options) ? meta.options : [],
        description: meta.description || "",
        group: meta.group || "",
      };

      const value = JSON.stringify(rawValue ?? "");
      const id = randomUUID();

      await prisma.$executeRawUnsafe(
        `INSERT INTO "AppSetting" ("id", "companyId", "section", "page", "key", "label", "type", "value", "meta", "updatedById", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, CURRENT_TIMESTAMP)
         ON CONFLICT ("companyId", "section", "page", "key")
         DO UPDATE SET
           "label" = EXCLUDED."label",
           "type" = EXCLUDED."type",
           "value" = EXCLUDED."value",
           "meta" = EXCLUDED."meta",
           "updatedById" = EXCLUDED."updatedById",
           "updatedAt" = CURRENT_TIMESTAMP`,
        id,
        companyId,
        section,
        page,
        key,
        label,
        type,
        value,
        JSON.stringify(metaPayload),
        req.user?.id || null
      );
    }

    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "AppSetting" WHERE "companyId" = $1 AND "section" = $2 AND "page" = $3 ORDER BY "key"`,
      companyId,
      section,
      page
    );

    rows.forEach((row) => savedRows.push(normalizeRow(row)));

    await notifySafely({
      companyId,
      title: "Settings Updated",
      message: `${section} / ${page} settings were updated.`,
      type: "SETTINGS",
      link: `/settings/${section}/${page}`,
      createdById: req.user?.id || null,
      permissionKeys: ["settings.view", "settings.update"],
      roleTypes: ["SUPER_ADMIN", "ADMIN"],
    });

    res.status(200).json({
      success: true,
      message: "Settings saved successfully",
      data: {
        section,
        page,
        settings: buildSettingsMap(rows).settings,
        fields: savedRows,
      },
    });
  } catch (error) {
    next(error);
  }
};

const resetSettingsPage = async (req, res, next) => {
  try {
    await ensureSettingsTable();

    const companyId = getCompanyScope(req);
    const section = normalizeSlug(req.params.section);
    const page = normalizeSlug(req.params.page);

    if (!section || !page) {
      return res.status(400).json({
        success: false,
        message: "Section and page are required",
      });
    }

    await prisma.$executeRawUnsafe(
      `DELETE FROM "AppSetting" WHERE "companyId" = $1 AND "section" = $2 AND "page" = $3`,
      companyId,
      section,
      page
    );

    await notifySafely({
      companyId,
      title: "Settings Reset",
      message: `${section} / ${page} settings were reset.`,
      type: "SETTINGS",
      link: `/settings/${section}/${page}`,
      createdById: req.user?.id || null,
      permissionKeys: ["settings.view", "settings.update"],
      roleTypes: ["SUPER_ADMIN", "ADMIN"],
    });

    res.status(200).json({
      success: true,
      message: "Settings reset successfully",
      data: { section, page, settings: {} },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllSettings,
  getSettingsPage,
  updateSettingsPage,
  resetSettingsPage,
};
