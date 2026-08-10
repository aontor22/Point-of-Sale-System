"use strict";

const prisma = require("../../config/prisma");
const {
  createScheduledBackupDownloadUrl,
  DEFAULT_MAX_BACKUP_BYTES,
} = require("./backup.storage");
const {
  FREQUENCIES,
  getNextDueAt,
  normalizeFrequency,
  toBoolean,
} = require("./backup.scheduler");
const { validateBackupPayload } = require("./backup.controller");

const RECOVERY_SETTING_KEYS = Object.freeze([
  "autobackup",
  "backupfrequency",
  "backupretentiondays",
]);

const RECOVERY_SETTING_QUERY_KEYS = Object.freeze([
  ...RECOVERY_SETTING_KEYS,
  "autoBackup",
  "backupFrequency",
  "backupRetentionDays",
]);

const RECOVERY_SETTING_FIELD_BY_KEY = Object.freeze({
  autobackup: "autoBackup",
  backupfrequency: "backupFrequency",
  backupretentiondays: "backupRetentionDays",
});

const DEFAULT_VERIFY_TIMEOUT_MS = 30_000;
const MIN_GRACE_MS = 15 * 60 * 1000;
const MAX_GRACE_MS = 24 * 60 * 60 * 1000;

const toPositiveInt = (value, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) => {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

const toIso = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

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

const buildSettingsMap = (rows = []) =>
  rows.reduce((result, row) => {
    const field = RECOVERY_SETTING_FIELD_BY_KEY[normalizeSettingKey(row?.key)];
    if (field) result[field] = parseStoredSettingValue(row.value);
    return result;
  }, {});

const getScheduleWindow = ({ lastSuccessAt, frequency }) => {
  if (!lastSuccessAt) {
    return {
      nextDueAt: null,
      staleAt: null,
      graceMs: null,
    };
  }

  const last = new Date(lastSuccessAt);
  const next = getNextDueAt({ lastRunAt: last, frequency });
  if (!next) return { nextDueAt: null, staleAt: null, graceMs: null };

  const intervalMs = Math.max(1, next.getTime() - last.getTime());
  const graceMs = Math.min(
    MAX_GRACE_MS,
    Math.max(MIN_GRACE_MS, Math.round(intervalMs * 0.25))
  );

  return {
    nextDueAt: next,
    staleAt: new Date(next.getTime() + graceMs),
    graceMs,
  };
};

const deriveRecoveryState = ({
  companyActive = true,
  autoBackup = false,
  lastSuccessAt = null,
  storedAvailable = true,
  frequency = FREQUENCIES.daily,
  verification = null,
  now = new Date(),
} = {}) => {
  const schedule = getScheduleWindow({ lastSuccessAt, frequency });
  const nowMs = new Date(now).getTime();
  const nextDueMs = schedule.nextDueAt?.getTime() || null;
  const staleMs = schedule.staleAt?.getTime() || null;
  const verificationStatus = String(verification?.status || "").toLowerCase();

  if (!companyActive) {
    return {
      status: "inactive",
      recoveryReady: false,
      ...schedule,
      recommendation: "Company is inactive; confirm retention requirements before cleanup.",
    };
  }

  if (!autoBackup) {
    return {
      status: "not-configured",
      recoveryReady: false,
      ...schedule,
      recommendation: "Enable scheduled backups before production go-live.",
    };
  }

  if (!lastSuccessAt) {
    return {
      status: "critical",
      recoveryReady: false,
      ...schedule,
      recommendation: "No successful stored backup exists. Run a scheduled backup now.",
    };
  }

  if (!storedAvailable) {
    return {
      status: "critical",
      recoveryReady: false,
      ...schedule,
      recommendation: "Latest scheduled backup history does not reference a recoverable stored asset. Create a fresh backup.",
    };
  }

  if (verificationStatus === "failed") {
    return {
      status: "critical",
      recoveryReady: false,
      ...schedule,
      recommendation: "The latest stored backup failed read-back verification. Create and verify a fresh backup.",
    };
  }

  if (staleMs && nowMs > staleMs) {
    return {
      status: "critical",
      recoveryReady: false,
      ...schedule,
      recommendation: "The latest stored backup is stale. Run and verify a fresh backup.",
    };
  }

  if (!verificationStatus || verificationStatus !== "verified") {
    return {
      status: "attention",
      recoveryReady: false,
      ...schedule,
      recommendation: "Stored backup exists but has not passed read-back verification.",
    };
  }

  if (nextDueMs && nowMs > nextDueMs) {
    return {
      status: "attention",
      recoveryReady: true,
      ...schedule,
      recommendation: "Backup is verified but the next scheduled run is due.",
    };
  }

  return {
    status: "healthy",
    recoveryReady: true,
    ...schedule,
    recommendation: "Latest stored backup is current and verified.",
  };
};

const getBackupRecoveryStatus = async ({ companyId, now = new Date() } = {}) => {
  if (!companyId) {
    const error = new Error("companyId is required for backup recovery status");
    error.code = "BACKUP_COMPANY_REQUIRED";
    error.statusCode = 400;
    throw error;
  }

  const [company, settingRows, latestStored, latestFailure, latestManual] = await Promise.all([
    prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true, name: true, status: true },
    }),
    prisma.appSetting.findMany({
      where: {
        companyId,
        section: "system",
        page: "backup",
        key: { in: RECOVERY_SETTING_QUERY_KEYS },
      },
      select: { key: true, value: true },
    }),
    prisma.auditLog.findFirst({
      where: {
        companyId,
        module: "backup",
        action: "scheduled_export",
        status: "SUCCESS",
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, metadata: true, createdAt: true },
    }),
    prisma.auditLog.findFirst({
      where: {
        companyId,
        module: "backup",
        action: "scheduled_export",
        status: "FAILED",
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, metadata: true, createdAt: true, description: true },
    }),
    prisma.auditLog.findFirst({
      where: {
        companyId,
        module: "backup",
        action: "export",
        status: "SUCCESS",
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, metadata: true, createdAt: true },
    }),
  ]);

  if (!company) {
    const error = new Error("Company not found");
    error.code = "COMPANY_NOT_FOUND";
    error.statusCode = 404;
    throw error;
  }

  const settings = buildSettingsMap(settingRows);
  const frequency = normalizeFrequency(settings.backupFrequency);
  const autoBackup = toBoolean(settings.autoBackup);
  const verification = latestStored?.metadata?.verification || null;
  const storedAvailable = Boolean(
    latestStored?.metadata?.publicId &&
      latestStored?.metadata?.storage === "cloudinary-authenticated-raw"
  );
  const companyActive = Boolean(company.status);
  const state = deriveRecoveryState({
    companyActive,
    autoBackup,
    lastSuccessAt: latestStored?.createdAt || null,
    storedAvailable,
    frequency,
    verification,
    now,
  });

  return {
    company: {
      id: company.id,
      name: company.name,
      active: companyActive,
    },
    status: state.status,
    recoveryReady: state.recoveryReady,
    recommendation: state.recommendation,
    schedule: {
      autoBackup,
      frequency,
      retentionDays: toPositiveInt(settings.backupRetentionDays, 30, 1, 365),
      nextDueAt: toIso(state.nextDueAt),
      staleAt: toIso(state.staleAt),
    },
    latestStoredBackup: latestStored
      ? {
          id: latestStored.id,
          createdAt: toIso(latestStored.createdAt),
          fileName: latestStored?.metadata?.fileName || null,
          bytes: Number(latestStored?.metadata?.bytes || 0) || null,
          checksum: latestStored?.metadata?.checksum || null,
          storageAvailable: storedAvailable,
          verification: verification
            ? {
                status: verification.status || null,
                verifiedAt: verification.verifiedAt || null,
                checksum: verification.actualChecksum || null,
                message: verification.message || null,
              }
            : null,
        }
      : null,
    latestManualBackup: latestManual
      ? {
          id: latestManual.id,
          createdAt: toIso(latestManual.createdAt),
          fileName: latestManual?.metadata?.fileName || null,
        }
      : null,
    latestScheduledFailure: latestFailure
      ? {
          id: latestFailure.id,
          createdAt: toIso(latestFailure.createdAt),
          message:
            latestFailure?.metadata?.message || latestFailure.description || "Scheduled backup failed",
        }
      : null,
    checkedAt: new Date(now).toISOString(),
  };
};

const fetchBackupBuffer = async ({ publicId } = {}) => {
  const downloadUrl = createScheduledBackupDownloadUrl({ publicId });
  const timeoutMs = toPositiveInt(
    process.env.BACKUP_VERIFY_TIMEOUT_MS,
    DEFAULT_VERIFY_TIMEOUT_MS,
    1_000,
    120_000
  );
  const maxBytes = toPositiveInt(
    process.env.BACKUP_MAX_FILE_BYTES,
    DEFAULT_MAX_BACKUP_BYTES,
    1024,
    100 * 1024 * 1024
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();

  try {
    const response = await fetch(downloadUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      const error = new Error(`Stored backup download failed with HTTP ${response.status}`);
      error.code = "BACKUP_READBACK_FAILED";
      error.statusCode = 502;
      throw error;
    }

    const declaredLength = Number(response.headers.get("content-length") || 0);
    if (declaredLength > maxBytes) {
      const error = new Error("Stored backup exceeds the configured verification size limit");
      error.code = "BACKUP_TOO_LARGE";
      error.statusCode = 413;
      throw error;
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (!buffer.length || buffer.length > maxBytes) {
      const error = new Error(
        !buffer.length
          ? "Stored backup is empty"
          : "Stored backup exceeds the configured verification size limit"
      );
      error.code = !buffer.length ? "BACKUP_EMPTY" : "BACKUP_TOO_LARGE";
      error.statusCode = !buffer.length ? 422 : 413;
      throw error;
    }

    return buffer;
  } catch (error) {
    if (error?.name === "AbortError") {
      const timeoutError = new Error("Stored backup read-back verification timed out");
      timeoutError.code = "BACKUP_VERIFY_TIMEOUT";
      timeoutError.statusCode = 504;
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

const writeVerificationMetadata = async ({ record, verification }) =>
  prisma.auditLog.update({
    where: { id: record.id },
    data: {
      metadata: {
        ...(record.metadata || {}),
        verification,
      },
    },
    select: { id: true },
  });

const verifyStoredBackupRecord = async ({ backupId, companyId = "" } = {}) => {
  if (!backupId) {
    const error = new Error("Backup history ID is required");
    error.code = "BACKUP_ID_REQUIRED";
    error.statusCode = 400;
    throw error;
  }

  const record = await prisma.auditLog.findFirst({
    where: {
      id: backupId,
      module: "backup",
      action: "scheduled_export",
      status: "SUCCESS",
      ...(companyId ? { companyId } : {}),
    },
    select: {
      id: true,
      companyId: true,
      metadata: true,
      createdAt: true,
    },
  });

  const publicId = record?.metadata?.publicId;
  if (!record || record?.metadata?.storage !== "cloudinary-authenticated-raw" || !publicId) {
    const error = new Error("Stored scheduled backup not found");
    error.code = "BACKUP_NOT_FOUND";
    error.statusCode = 404;
    throw error;
  }

  const verifiedAt = new Date().toISOString();

  try {
    const buffer = await fetchBackupBuffer({ publicId });
    let backup;
    try {
      backup = JSON.parse(buffer.toString("utf8"));
    } catch (_error) {
      const error = new Error("Stored backup contains invalid JSON");
      error.code = "BACKUP_INVALID_JSON";
      error.statusCode = 422;
      throw error;
    }

    const validation = validateBackupPayload({
      backup,
      expectedCompanyId: record.companyId,
      allowAnyCompany: false,
    });
    const auditChecksum = String(record?.metadata?.checksum || "").trim().toLowerCase();
    const auditChecksumMatches =
      !auditChecksum || auditChecksum === validation.integrity.actualChecksum;
    const verified = validation.canRestore && auditChecksumMatches;
    const message = verified
      ? "Stored backup passed read-back and restore-compatibility verification"
      : !auditChecksumMatches
        ? "Stored backup checksum does not match the scheduler audit record"
        : validation.warnings.join("; ") || "Stored backup failed verification";

    const verification = {
      status: verified ? "verified" : "failed",
      verifiedAt,
      bytes: buffer.length,
      actualChecksum: validation.integrity.actualChecksum || null,
      auditChecksum: auditChecksum || null,
      message,
    };

    await writeVerificationMetadata({ record, verification });

    return {
      backupId: record.id,
      companyId: record.companyId,
      verified,
      verification,
      validation,
    };
  } catch (error) {
    try {
      await writeVerificationMetadata({
        record,
        verification: {
          status: "failed",
          verifiedAt,
          actualChecksum: null,
          auditChecksum: record?.metadata?.checksum || null,
          code: error.code || "BACKUP_VERIFY_FAILED",
          message: error.message,
        },
      });
    } catch (metadataError) {
      console.error(`Failed to persist backup verification failure: ${metadataError.message}`);
    }
    throw error;
  }
};

const listBackupRecoveryStatuses = async ({
  companyId = "",
  maxCompanies = process.env.BACKUP_RECOVERY_MAX_COMPANIES || 250,
  now = new Date(),
} = {}) => {
  if (companyId) {
    return [await getBackupRecoveryStatus({ companyId, now })];
  }

  const limit = toPositiveInt(maxCompanies, 250, 1, 1000);
  const activeCompanyCount = await prisma.company.count({ where: { status: true } });
  if (activeCompanyCount > limit) {
    const error = new Error(
      `Recovery readiness scope contains ${activeCompanyCount} active companies, above the configured limit ${limit}`
    );
    error.code = "BACKUP_RECOVERY_SCOPE_TOO_LARGE";
    error.statusCode = 422;
    throw error;
  }

  const companies = await prisma.company.findMany({
    where: { status: true },
    orderBy: { name: "asc" },
    take: limit,
    select: { id: true },
  });

  const results = [];
  for (const company of companies) {
    results.push(await getBackupRecoveryStatus({ companyId: company.id, now }));
  }
  return results;
};

module.exports = {
  DEFAULT_VERIFY_TIMEOUT_MS,
  RECOVERY_SETTING_KEYS,
  RECOVERY_SETTING_QUERY_KEYS,
  deriveRecoveryState,
  fetchBackupBuffer,
  getBackupRecoveryStatus,
  getScheduleWindow,
  normalizeSettingKey,
  parseStoredSettingValue,
  listBackupRecoveryStatuses,
  verifyStoredBackupRecord,
};
