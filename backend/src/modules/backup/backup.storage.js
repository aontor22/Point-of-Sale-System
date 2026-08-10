"use strict";

const { randomUUID } = require("node:crypto");
const {
  configureCloudinary,
} = require("../../config/cloudinary");
const {
  buildCompanyFolder,
  getFolderPrefix,
  sanitizePathSegment,
} = require("../../utils/cloudinaryStorage");

const DEFAULT_MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const DEFAULT_UPLOAD_TIMEOUT_MS = 120_000;
const DEFAULT_DOWNLOAD_TTL_SECONDS = 300;

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const assertBackupBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const error = new Error("A non-empty JSON backup buffer is required");
    error.code = "BACKUP_FILE_REQUIRED";
    error.statusCode = 400;
    throw error;
  }

  const maxBytes = toPositiveInt(
    process.env.BACKUP_MAX_FILE_BYTES,
    DEFAULT_MAX_BACKUP_BYTES
  );

  if (buffer.length > maxBytes) {
    const error = new Error(
      `Backup is too large for scheduled storage. Maximum allowed size is ${Math.ceil(
        maxBytes / 1024 / 1024
      )} MB`
    );
    error.code = "BACKUP_FILE_TOO_LARGE";
    error.statusCode = 413;
    throw error;
  }
};

const getBackupPublicIdBase = ({ companyId, createdAt = new Date() } = {}) => {
  const timestamp = createdAt
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z")
    .replace(/[:]/g, "-");
  const suffix = randomUUID().slice(0, 8);

  return `scheduled-${sanitizePathSegment(companyId)}-${timestamp}-${suffix}`;
};

const uploadScheduledBackup = async ({
  buffer,
  companyId,
  createdAt = new Date(),
  context = {},
} = {}) => {
  assertBackupBuffer(buffer);

  if (!companyId) {
    const error = new Error("companyId is required for scheduled backups");
    error.code = "BACKUP_COMPANY_REQUIRED";
    error.statusCode = 400;
    throw error;
  }

  const client = configureCloudinary();
  const folder = buildCompanyFolder({ companyId, entity: "backups" });
  const publicId = `${getBackupPublicIdBase({ companyId, createdAt })}.json`;
  const timeout = toPositiveInt(
    process.env.BACKUP_UPLOAD_TIMEOUT_MS,
    DEFAULT_UPLOAD_TIMEOUT_MS
  );

  const response = await new Promise((resolve, reject) => {
    const uploadStream = client.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: "raw",
        type: "authenticated",
        overwrite: false,
        unique_filename: false,
        use_filename: false,
        timeout,
        context: Object.entries(context || {}).reduce((acc, [key, value]) => {
          if (value !== null && value !== undefined && value !== "") {
            acc[sanitizePathSegment(key)] = String(value).slice(0, 500);
          }
          return acc;
        }, {}),
      },
      (error, result) => {
        if (error) {
          error.code = error.code || "BACKUP_UPLOAD_FAILED";
          error.statusCode = error.http_code || 502;
          reject(error);
          return;
        }

        if (!result?.public_id) {
          const invalidResponseError = new Error(
            "Cloudinary returned an invalid scheduled-backup response"
          );
          invalidResponseError.code = "BACKUP_INVALID_STORAGE_RESPONSE";
          invalidResponseError.statusCode = 502;
          reject(invalidResponseError);
          return;
        }

        resolve(result);
      }
    );

    uploadStream.on("error", reject);
    uploadStream.end(buffer);
  });

  return {
    publicId: response.public_id,
    assetId: response.asset_id || null,
    bytes: Number(response.bytes || buffer.length),
    resourceType: response.resource_type || "raw",
    deliveryType: response.type || "authenticated",
    format: response.format || "json",
    version: response.version || null,
  };
};

const deleteScheduledBackup = async ({
  publicId,
  throwOnError = false,
} = {}) => {
  if (!publicId || typeof publicId !== "string") {
    return { deleted: false, reason: "missing-public-id" };
  }

  const managedPrefix = `${getFolderPrefix()}/companies/`;
  if (
    !publicId.startsWith(managedPrefix) ||
    !publicId.includes("/backups/")
  ) {
    return { deleted: false, reason: "outside-managed-backup-prefix" };
  }

  try {
    const client = configureCloudinary();
    const result = await client.uploader.destroy(publicId, {
      resource_type: "raw",
      type: "authenticated",
      invalidate: true,
    });

    return {
      deleted: ["ok", "not found"].includes(result?.result),
      publicId,
      result: result?.result || "unknown",
    };
  } catch (error) {
    if (throwOnError) throw error;

    return {
      deleted: false,
      publicId,
      reason: "delete-failed",
      error: error.message,
    };
  }
};

const createScheduledBackupDownloadUrl = ({
  publicId,
  expiresInSeconds,
} = {}) => {
  if (!publicId || typeof publicId !== "string") {
    const error = new Error("Stored backup asset is unavailable");
    error.code = "BACKUP_ASSET_MISSING";
    error.statusCode = 404;
    throw error;
  }

  const client = configureCloudinary();
  const ttlSeconds = toPositiveInt(
    expiresInSeconds || process.env.BACKUP_DOWNLOAD_URL_TTL_SECONDS,
    DEFAULT_DOWNLOAD_TTL_SECONDS
  );
  const expiresAt = Math.floor(Date.now() / 1000) + Math.min(ttlSeconds, 3600);
  // Cloudinary raw assets keep their file extension as part of the public ID.
  // Removing `.json` here points private_download_url at a different asset and
  // causes a 404 during scheduled-backup read-back verification.
  const format = publicId.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() || "json";

  return client.utils.private_download_url(
    publicId,
    format,
    {
      resource_type: "raw",
      type: "authenticated",
      expires_at: expiresAt,
      attachment: true,
    }
  );
};

module.exports = {
  DEFAULT_DOWNLOAD_TTL_SECONDS,
  DEFAULT_MAX_BACKUP_BYTES,
  assertBackupBuffer,
  createScheduledBackupDownloadUrl,
  deleteScheduledBackup,
  getBackupPublicIdBase,
  uploadScheduledBackup,
};
