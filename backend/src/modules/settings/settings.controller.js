const prisma = require("../../config/prisma");
const {
  configureCloudinary,
  getCloudinaryEnv,
  getMissingCloudinaryEnv,
  isCloudinaryConfigured,
} = require("../../config/cloudinary");
const { getFolderPrefix, sanitizePathSegment } = require("../../utils/cloudinaryStorage");

const CLOUDINARY_USAGE_CACHE_MS = 60_000;
const CLOUDINARY_ADMIN_TIMEOUT_MS = 15_000;
const CLOUDINARY_MAX_PAGES = 10;
const cloudinaryUsageCache = new Map();

const getCompanyScope = (req) => req.user?.companyId || "global";

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const withTimeout = (promise, timeoutMs) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new Error("Cloudinary usage request timed out");
      error.code = "CLOUDINARY_USAGE_TIMEOUT";
      error.statusCode = 504;
      reject(error);
    }, timeoutMs);

    promise.then(
      (result) => {
        clearTimeout(timer);
        resolve(result);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });

const fetchCloudinaryResources = async (client, options) => {
  const resources = [];
  let nextCursor;
  let page = 0;
  const timeoutMs = toPositiveInt(
    process.env.CLOUDINARY_ADMIN_TIMEOUT_MS,
    CLOUDINARY_ADMIN_TIMEOUT_MS
  );

  do {
    const result = await withTimeout(
      client.api.resources({
        ...options,
        max_results: 500,
        ...(nextCursor ? { next_cursor: nextCursor } : {}),
      }),
      timeoutMs
    );

    resources.push(...(Array.isArray(result?.resources) ? result.resources : []));
    nextCursor = result?.next_cursor || null;
    page += 1;
  } while (nextCursor && page < CLOUDINARY_MAX_PAGES);

  return { resources, truncated: Boolean(nextCursor) };
};

const normalizeQuota = (value = {}) => ({
  used: Number(value?.usage || value?.used || 0),
  limit: Number(value?.limit || 0),
  usedPercent: Number(value?.used_percent || value?.usedPercent || 0),
});

const summarizeCloudinaryResources = ({ imageResources, rawResources, prefix }) => {
  const byEntity = new Map();
  const allResources = [
    ...imageResources.map((resource) => ({ ...resource, resourceKind: "image" })),
    ...rawResources.map((resource) => ({ ...resource, resourceKind: "backup" })),
  ];

  allResources.forEach((resource) => {
    const relativeId = String(resource.public_id || "").startsWith(prefix)
      ? String(resource.public_id).slice(prefix.length)
      : String(resource.public_id || "");
    const entity = relativeId.split("/").filter(Boolean)[0] || resource.resourceKind || "other";
    const current = byEntity.get(entity) || { entity, assets: 0, bytes: 0 };
    current.assets += 1;
    current.bytes += Number(resource.bytes || 0);
    byEntity.set(entity, current);
  });

  const imageBytes = imageResources.reduce((sum, item) => sum + Number(item.bytes || 0), 0);
  const backupBytes = rawResources.reduce((sum, item) => sum + Number(item.bytes || 0), 0);

  return {
    assetCount: allResources.length,
    totalBytes: imageBytes + backupBytes,
    imageCount: imageResources.length,
    imageBytes,
    backupCount: rawResources.length,
    backupBytes,
    byEntity: Array.from(byEntity.values()).sort((a, b) => b.bytes - a.bytes),
  };
};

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

const getCloudinaryUsage = async (req, res, next) => {
  try {
    const configured = isCloudinaryConfigured();
    const { cloudName } = getCloudinaryEnv();

    if (!configured) {
      return res.status(200).json({
        success: true,
        message: "Cloudinary usage status fetched successfully",
        data: {
          configured: false,
          cloudName: cloudName || null,
          missingConfiguration: getMissingCloudinaryEnv(),
          summary: {
            assetCount: 0,
            totalBytes: 0,
            imageCount: 0,
            imageBytes: 0,
            backupCount: 0,
            backupBytes: 0,
          },
          byEntity: [],
          account: null,
          scannedAt: new Date().toISOString(),
          cached: false,
          truncated: false,
        },
      });
    }

    const roleType = String(req.user?.roleType || "").toUpperCase();
    const isSuperAdmin = roleType === "SUPER_ADMIN";
    const requestedCompanyId = String(req.query?.companyId || "").trim();
    const companyId = req.user?.companyId || (isSuperAdmin ? requestedCompanyId : "");

    if (!companyId && !isSuperAdmin) {
      return res.status(403).json({
        success: false,
        message: "A company account is required to view Cloudinary usage",
      });
    }

    const rootPrefix = `${getFolderPrefix()}/companies/`;
    const prefix = companyId
      ? `${rootPrefix}${sanitizePathSegment(companyId)}/`
      : rootPrefix;
    const cacheKey = prefix;
    const forceRefresh = String(req.query?.refresh || "").toLowerCase() === "true";
    const cached = cloudinaryUsageCache.get(cacheKey);

    if (!forceRefresh && cached && Date.now() - cached.createdAt < CLOUDINARY_USAGE_CACHE_MS) {
      return res.status(200).json({
        success: true,
        message: "Cloudinary usage fetched successfully",
        data: { ...cached.data, cached: true },
      });
    }

    const client = configureCloudinary();
    const timeoutMs = toPositiveInt(
      process.env.CLOUDINARY_ADMIN_TIMEOUT_MS,
      CLOUDINARY_ADMIN_TIMEOUT_MS
    );
    const [imageResult, rawResult, accountUsage] = await Promise.all([
      fetchCloudinaryResources(client, {
        resource_type: "image",
        type: "upload",
        prefix,
      }),
      fetchCloudinaryResources(client, {
        resource_type: "raw",
        type: "authenticated",
        prefix,
      }),
      withTimeout(client.api.usage(), timeoutMs),
    ]);

    const resourceSummary = summarizeCloudinaryResources({
      imageResources: imageResult.resources,
      rawResources: rawResult.resources,
      prefix,
    });
    const data = {
      configured: true,
      cloudName: cloudName || null,
      missingConfiguration: [],
      scope: {
        type: companyId ? "company" : "account",
        companyId: companyId || null,
        prefix,
      },
      summary: {
        assetCount: resourceSummary.assetCount,
        totalBytes: resourceSummary.totalBytes,
        imageCount: resourceSummary.imageCount,
        imageBytes: resourceSummary.imageBytes,
        backupCount: resourceSummary.backupCount,
        backupBytes: resourceSummary.backupBytes,
      },
      byEntity: resourceSummary.byEntity,
      account: {
        plan: accountUsage?.plan || null,
        storage: normalizeQuota(accountUsage?.storage),
        bandwidth: normalizeQuota(accountUsage?.bandwidth),
        transformations: normalizeQuota(accountUsage?.transformations),
        requests: normalizeQuota(accountUsage?.requests),
        resources: Number(accountUsage?.resources || 0),
        derivedResources: Number(accountUsage?.derived_resources || 0),
      },
      scannedAt: new Date().toISOString(),
      cached: false,
      truncated: imageResult.truncated || rawResult.truncated,
    };

    cloudinaryUsageCache.set(cacheKey, { createdAt: Date.now(), data });
    if (cloudinaryUsageCache.size > 100) {
      const oldestKey = cloudinaryUsageCache.keys().next().value;
      cloudinaryUsageCache.delete(oldestKey);
    }

    return res.status(200).json({
      success: true,
      message: "Cloudinary usage fetched successfully",
      data,
    });
  } catch (error) {
    if (error?.http_code) error.statusCode = error.http_code;
    next(error);
  }
};

module.exports = {
  getAllSettings,
  getSettingsPage,
  updateSettingsPage,
  resetSettingsPage,
  getCloudinaryUsage,
};
