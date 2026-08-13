"use strict";

const prisma = require("../../config/prisma");
const {
  deleteScheduledBackup,
  uploadScheduledBackup,
} = require("./backup.storage");
const { exportCompanyBackup } = require("./backup.controller");

const BACKUP_SETTING_KEYS = Object.freeze([
  "autobackup",
  "backupfrequency",
  "backupretentiondays",
  "backupemail",
]);

const BACKUP_SETTING_QUERY_KEYS = Object.freeze([
  ...BACKUP_SETTING_KEYS,
  "autoBackup",
  "backupFrequency",
  "backupRetentionDays",
  "backupEmail",
]);

const BACKUP_SETTING_FIELD_BY_KEY = Object.freeze({
  autobackup: "autoBackup",
  backupfrequency: "backupFrequency",
  backupretentiondays: "backupRetentionDays",
  backupemail: "backupEmail",
});

const FREQUENCIES = Object.freeze({
  hourly: "Hourly",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
});

const parseStoredSettingValue = (value) => {
  if (value === null || value === undefined || value === "") return value;
  if (typeof value !== "string") return value;

  try {
    return JSON.parse(value);
  } catch (_error) {
    return value;
  }
};

const normalizeSettingKey = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

const toBoolean = (value) =>
  ["1", "true", "yes", "on", "enabled"].includes(
    String(parseStoredSettingValue(value) || "").trim().toLowerCase()
  );

const toPositiveInt = (value, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const normalizeFrequency = (value) => {
  const key = String(parseStoredSettingValue(value) || "Daily")
    .trim()
    .toLowerCase();
  return FREQUENCIES[key] || FREQUENCIES.daily;
};

const groupBackupSettings = (rows = []) =>
  rows.reduce((companies, row) => {
    if (!row?.companyId) return companies;

    const normalizedKey = normalizeSettingKey(row.key);
    const field = BACKUP_SETTING_FIELD_BY_KEY[normalizedKey];
    if (!field) return companies;

    if (!companies.has(row.companyId)) {
      companies.set(row.companyId, {});
    }

    companies.get(row.companyId)[field] = parseStoredSettingValue(row.value);
    return companies;
  }, new Map());

const addMonths = (date, months) => {
  const next = new Date(date);
  const targetMonth = next.getUTCMonth() + months;
  next.setUTCDate(1);
  next.setUTCMonth(targetMonth);
  next.setUTCDate(
    Math.min(
      date.getUTCDate(),
      new Date(
        Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)
      ).getUTCDate()
    )
  );
  return next;
};

const getNextDueAt = ({ lastRunAt, frequency }) => {
  if (!lastRunAt) return null;

  const last = new Date(lastRunAt);
  if (Number.isNaN(last.getTime())) return null;

  switch (normalizeFrequency(frequency)) {
    case FREQUENCIES.hourly:
      return new Date(last.getTime() + 60 * 60 * 1000);
    case FREQUENCIES.weekly:
      return new Date(last.getTime() + 7 * 24 * 60 * 60 * 1000);
    case FREQUENCIES.monthly:
      return addMonths(last, 1);
    case FREQUENCIES.daily:
    default:
      return new Date(last.getTime() + 24 * 60 * 60 * 1000);
  }
};

const getUtcCalendarDay = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate()
  );
};

const isBackupDue = ({ lastRunAt, frequency, now = new Date(), force = false }) => {
  if (force || !lastRunAt) return true;

  const normalizedFrequency = normalizeFrequency(frequency);

  // GitHub-hosted scheduled jobs can start a little earlier or later than the
  // previous day's actual completion time. For Daily backups, requiring a full
  // 24-hour interval can therefore cause a fixed daily cron to skip an entire
  // day. Treat Daily as once per UTC calendar day instead: a successful backup
  // from a previous UTC date is due, while another backup on the same date is
  // skipped. Hourly/Weekly/Monthly schedules keep their interval semantics.
  if (normalizedFrequency === FREQUENCIES.daily) {
    const lastDay = getUtcCalendarDay(lastRunAt);
    const currentDay = getUtcCalendarDay(now);
    return lastDay === null || currentDay === null || lastDay < currentDay;
  }

  const nextDueAt = getNextDueAt({ lastRunAt, frequency: normalizedFrequency });
  return !nextDueAt || nextDueAt.getTime() <= new Date(now).getTime();
};

const parseContentDispositionFileName = (value = "") =>
  String(value || "").match(/filename="?([^";]+)"?/i)?.[1] || "";

const captureCompanyBackup = async ({ companyId, companyName }) => {
  const captured = {
    headers: {},
    statusCode: 200,
    payload: null,
  };

  const req = {
    user: {
      id: null,
      companyId,
      fullName: "Scheduled Backup",
      email: null,
      roleType: "SYSTEM",
      role: { name: "SYSTEM" },
    },
    query: { companyId },
    method: "CRON",
    originalUrl: "/internal/scheduled-backup",
    ip: null,
    socket: {},
    get: () => "zensoft-pos-backup-scheduler",
    backupContext: {
      skipAudit: true,
    },
  };

  const res = {
    setHeader(name, value) {
      captured.headers[String(name).toLowerCase()] = value;
      return this;
    },
    status(code) {
      captured.statusCode = code;
      return this;
    },
    send(payload) {
      captured.payload = payload;
      return this;
    },
    json(payload) {
      captured.payload = JSON.stringify(payload);
      return this;
    },
  };

  let controllerError = null;
  await exportCompanyBackup(req, res, (error) => {
    controllerError = error;
  });

  if (controllerError) throw controllerError;

  if (captured.statusCode !== 200 || typeof captured.payload !== "string") {
    const error = new Error(
      `Failed to create scheduled backup for ${companyName || companyId}`
    );
    error.code = "BACKUP_CAPTURE_FAILED";
    error.statusCode = captured.statusCode || 500;
    throw error;
  }

  const buffer = Buffer.from(captured.payload, "utf8");
  const fileName =
    parseContentDispositionFileName(captured.headers["content-disposition"]) ||
    `zensoft-pos-scheduled-backup-${new Date().toISOString().slice(0, 10)}.json`;

  return {
    buffer,
    fileName,
    checksum: String(captured.headers["x-backup-checksum"] || ""),
  };
};

const getScheduledBackupConfigs = async ({
  companyId = "",
  maxCompanies = 25,
} = {}) => {
  const rows = await prisma.appSetting.findMany({
    where: {
      section: "system",
      page: "backup",
      key: { in: BACKUP_SETTING_QUERY_KEYS },
      ...(companyId ? { companyId } : {}),
    },
    orderBy: [{ companyId: "asc" }, { key: "asc" }],
    select: {
      companyId: true,
      key: true,
      value: true,
    },
  });

  const grouped = groupBackupSettings(rows);
  const enabledIds = [...grouped.entries()]
    .filter(([, settings]) => toBoolean(settings.autoBackup))
    .map(([id]) => id)
    .slice(0, toPositiveInt(maxCompanies, 25, 1, 100));

  if (!enabledIds.length) return [];

  const companies = await prisma.company.findMany({
    where: {
      id: { in: enabledIds },
      status: true,
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
    },
  });

  return companies.map((company) => {
    const settings = grouped.get(company.id) || {};
    return {
      company,
      frequency: normalizeFrequency(settings.backupFrequency),
      retentionDays: toPositiveInt(settings.backupRetentionDays, 30, 1, 365),
      backupEmail: String(settings.backupEmail || company.email || "").trim(),
    };
  });
};

const writeScheduledBackupAudit = async ({
  company,
  status,
  description,
  metadata,
} = {}) =>
  prisma.auditLog.create({
    data: {
      companyId: company.id,
      userId: null,
      userName: "Scheduled Backup",
      roleName: "SYSTEM",
      module: "backup",
      action: "scheduled_export",
      method: "CRON",
      path: "backend/scripts/run-scheduled-backups.js",
      status,
      statusCode: status === "SUCCESS" ? 200 : 500,
      entityType: "Company",
      entityId: company.id,
      description,
      metadata: metadata || {},
    },
  });

const expireOldScheduledBackups = async ({
  companyId,
  retentionDays,
  now = new Date(),
} = {}) => {
  const cutoff = new Date(
    now.getTime() - toPositiveInt(retentionDays, 30, 1, 365) * 24 * 60 * 60 * 1000
  );

  const expired = await prisma.auditLog.findMany({
    where: {
      companyId,
      module: "backup",
      action: "scheduled_export",
      status: "SUCCESS",
      createdAt: { lt: cutoff },
    },
    orderBy: { createdAt: "asc" },
    take: 100,
    select: {
      id: true,
      metadata: true,
    },
  });

  let deleted = 0;

  for (const item of expired) {
    const publicId = item?.metadata?.publicId;
    if (!publicId) continue;

    const result = await deleteScheduledBackup({ publicId });
    if (!result.deleted) continue;

    await prisma.auditLog.update({
      where: { id: item.id },
      data: {
        status: "EXPIRED",
        metadata: {
          ...(item.metadata || {}),
          expiredAt: now.toISOString(),
          storageDeleted: true,
        },
      },
    });
    deleted += 1;
  }

  return deleted;
};

const runScheduledBackups = async ({
  companyId = "",
  dryRun = false,
  force = false,
  maxCompanies = process.env.BACKUP_SCHEDULER_MAX_COMPANIES || 25,
  now = new Date(),
} = {}) => {
  const configs = await getScheduledBackupConfigs({
    companyId,
    maxCompanies,
  });

  const results = [];

  for (const config of configs) {
    const { company, frequency, retentionDays, backupEmail } = config;
    const lastSuccess = await prisma.auditLog.findFirst({
      where: {
        companyId: company.id,
        module: "backup",
        action: "scheduled_export",
        status: "SUCCESS",
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    const due = isBackupDue({
      lastRunAt: lastSuccess?.createdAt,
      frequency,
      now,
      force,
    });
    const nextDueAt = getNextDueAt({
      lastRunAt: lastSuccess?.createdAt,
      frequency,
    });

    if (!due) {
      results.push({
        companyId: company.id,
        companyName: company.name,
        frequency,
        status: "skipped",
        nextDueAt: nextDueAt?.toISOString() || null,
      });
      continue;
    }

    if (dryRun) {
      results.push({
        companyId: company.id,
        companyName: company.name,
        frequency,
        retentionDays,
        status: "due",
      });
      continue;
    }

    let uploadResult = null;

    try {
      const backup = await captureCompanyBackup({
        companyId: company.id,
        companyName: company.name,
      });

      uploadResult = await uploadScheduledBackup({
        buffer: backup.buffer,
        companyId: company.id,
        createdAt: now,
        context: {
          companyId: company.id,
          companyName: company.name,
          frequency,
          checksum: backup.checksum,
          backupType: "scheduled",
        },
      });

      let audit;
      try {
        audit = await writeScheduledBackupAudit({
          company,
          status: "SUCCESS",
          description: `Scheduled ${frequency.toLowerCase()} backup stored for ${company.name}`,
          metadata: {
            fileName: backup.fileName,
            checksum: backup.checksum,
            frequency,
            retentionDays,
            backupEmail: backupEmail || null,
            storage: "cloudinary-authenticated-raw",
            publicId: uploadResult.publicId,
            assetId: uploadResult.assetId,
            resourceType: uploadResult.resourceType,
            deliveryType: uploadResult.deliveryType,
            format: uploadResult.format,
            bytes: uploadResult.bytes,
            createdAt: now.toISOString(),
          },
        });
      } catch (auditError) {
        await deleteScheduledBackup({ publicId: uploadResult.publicId });
        throw auditError;
      }

      let expiredDeleted = 0;
      try {
        expiredDeleted = await expireOldScheduledBackups({
          companyId: company.id,
          retentionDays,
          now,
        });
      } catch (cleanupError) {
        console.error(
          `Scheduled backup retention cleanup failed for ${company.name}: ${cleanupError.message}`
        );
      }

      results.push({
        companyId: company.id,
        companyName: company.name,
        frequency,
        status: "success",
        auditId: audit.id,
        bytes: uploadResult.bytes,
        expiredDeleted,
      });
    } catch (error) {
      try {
        await writeScheduledBackupAudit({
          company,
          status: "FAILED",
          description: `Scheduled backup failed for ${company.name}`,
          metadata: {
            frequency,
            retentionDays,
            code: error.code || null,
            message: error.message,
            failedAt: now.toISOString(),
          },
        });
      } catch (auditError) {
        console.error(
          `Failed to write scheduled-backup failure audit for ${company.name}: ${auditError.message}`
        );
      }

      results.push({
        companyId: company.id,
        companyName: company.name,
        frequency,
        status: "failed",
        error: error.message,
      });
    }
  }

  return {
    checked: configs.length,
    due: results.filter((item) => ["due", "success", "failed"].includes(item.status)).length,
    succeeded: results.filter((item) => item.status === "success").length,
    failed: results.filter((item) => item.status === "failed").length,
    skipped: results.filter((item) => item.status === "skipped").length,
    dryRun,
    results,
  };
};

module.exports = {
  BACKUP_SETTING_KEYS,
  BACKUP_SETTING_QUERY_KEYS,
  FREQUENCIES,
  captureCompanyBackup,
  expireOldScheduledBackups,
  getNextDueAt,
  getScheduledBackupConfigs,
  groupBackupSettings,
  isBackupDue,
  normalizeFrequency,
  normalizeSettingKey,
  parseStoredSettingValue,
  runScheduledBackups,
  toBoolean,
};
