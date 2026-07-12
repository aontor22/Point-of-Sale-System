const prisma = require("../../config/prisma");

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
    const companyId = getCompanyScope(req);
    const { section = "", page = "" } = req.query;
    const where = { companyId };

    if (section) where.section = normalizeSlug(section);
    if (page) where.page = normalizeSlug(page);

    const rows = await prisma.appSetting.findMany({
      where,
      orderBy: [{ section: "asc" }, { page: "asc" }, { key: "asc" }],
    });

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
    const companyId = getCompanyScope(req);
    const section = normalizeSlug(req.params.section);
    const page = normalizeSlug(req.params.page);

    if (!section || !page) {
      return res.status(400).json({
        success: false,
        message: "Section and page are required",
      });
    }

    const rows = await prisma.appSetting.findMany({
      where: { companyId, section, page },
      orderBy: { key: "asc" },
    });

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

      await prisma.appSetting.upsert({
        where: {
          companyId_section_page_key: {
            companyId,
            section,
            page,
            key,
          },
        },
        create: {
          companyId,
          section,
          page,
          key,
          label,
          type,
          value,
          meta: metaPayload,
          updatedById: req.user?.id || null,
        },
        update: {
          label,
          type,
          value,
          meta: metaPayload,
          updatedById: req.user?.id || null,
        },
      });
    }

    const rows = await prisma.appSetting.findMany({
      where: { companyId, section, page },
      orderBy: { key: "asc" },
    });

    const { settings: savedSettings, fields } = buildSettingsMap(rows);

    res.status(200).json({
      success: true,
      message: "Settings saved successfully",
      data: {
        section,
        page,
        settings: savedSettings,
        fields,
      },
    });
  } catch (error) {
    next(error);
  }
};

const resetSettingsPage = async (req, res, next) => {
  try {
    const companyId = getCompanyScope(req);
    const section = normalizeSlug(req.params.section);
    const page = normalizeSlug(req.params.page);

    if (!section || !page) {
      return res.status(400).json({
        success: false,
        message: "Section and page are required",
      });
    }

    await prisma.appSetting.deleteMany({
      where: { companyId, section, page },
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
