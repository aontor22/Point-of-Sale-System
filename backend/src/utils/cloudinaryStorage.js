const { randomUUID } = require("node:crypto");
const {
  configureCloudinary,
  getCloudinaryEnv,
} = require("../config/cloudinary");
const { downloadRemoteImage } = require("./remoteImage");

const DEFAULT_FOLDER_PREFIX = "zensoft-pos";
const DEFAULT_MAX_FILE_SIZE = 10 * 1024 * 1024;
const DEFAULT_UPLOAD_TIMEOUT_MS = 60_000;

const ENTITY_PROFILES = Object.freeze({
  products: { width: 1200, height: 1200 },
  warehouses: { width: 1200, height: 1200 },
  brands: { width: 800, height: 800 },
  subcategories: { width: 800, height: 800 },
  customers: { width: 600, height: 600 },
  suppliers: { width: 600, height: 600 },
  billers: { width: 600, height: 600 },
  users: { width: 500, height: 500 },
  employees: { width: 600, height: 600 },
  misc: { width: 1200, height: 1200 },
});

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const sanitizePathSegment = (value, fallback = "unknown") => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);

  return normalized || fallback;
};

const getFolderPrefix = () =>
  String(process.env.CLOUDINARY_FOLDER_PREFIX || DEFAULT_FOLDER_PREFIX)
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .map((segment) => sanitizePathSegment(segment))
    .join("/");

const buildCompanyFolder = ({ companyId, entity = "misc" } = {}) => {
  if (!companyId) {
    const error = new Error("companyId is required for Cloudinary uploads");
    error.code = "CLOUDINARY_COMPANY_REQUIRED";
    error.statusCode = 400;
    throw error;
  }

  return `${getFolderPrefix()}/companies/${sanitizePathSegment(
    companyId
  )}/${sanitizePathSegment(entity, "misc")}`;
};

const assertImageFile = (file) => {
  if (!file?.buffer || !Buffer.isBuffer(file.buffer)) {
    const error = new Error("A valid in-memory image file is required");
    error.code = "CLOUDINARY_FILE_REQUIRED";
    error.statusCode = 400;
    throw error;
  }

  if (!String(file.mimetype || "").toLowerCase().startsWith("image/")) {
    const error = new Error("Only image uploads are supported");
    error.code = "CLOUDINARY_INVALID_FILE_TYPE";
    error.statusCode = 400;
    throw error;
  }

  const maxBytes = toPositiveInt(
    process.env.CLOUDINARY_MAX_IMAGE_BYTES,
    DEFAULT_MAX_FILE_SIZE
  );

  if (file.buffer.length > maxBytes) {
    const error = new Error(
      `Image is too large. Maximum allowed size is ${Math.ceil(
        maxBytes / 1024 / 1024
      )} MB`
    );
    error.code = "CLOUDINARY_FILE_TOO_LARGE";
    error.statusCode = 413;
    throw error;
  }
};

const getEntityProfile = (entity) =>
  ENTITY_PROFILES[sanitizePathSegment(entity, "misc")] || ENTITY_PROFILES.misc;

const uploadImage = async ({
  file,
  companyId,
  entity = "misc",
  publicId,
  context = {},
} = {}) => {
  assertImageFile(file);

  const client = configureCloudinary();
  const folder = buildCompanyFolder({ companyId, entity });
  const profile = getEntityProfile(entity);
  const safePublicId = sanitizePathSegment(publicId || randomUUID(), randomUUID());
  const timeout = toPositiveInt(
    process.env.CLOUDINARY_UPLOAD_TIMEOUT_MS,
    DEFAULT_UPLOAD_TIMEOUT_MS
  );

  const result = await new Promise((resolve, reject) => {
    const uploadStream = client.uploader.upload_stream(
      {
        folder,
        public_id: safePublicId,
        resource_type: "image",
        overwrite: false,
        unique_filename: false,
        use_filename: false,
        timeout,
        transformation: [
          {
            width: profile.width,
            height: profile.height,
            crop: "limit",
            quality: "auto:good",
            fetch_format: "auto",
          },
        ],
        context: Object.entries(context || {}).reduce((acc, [key, value]) => {
          if (value !== null && value !== undefined && value !== "") {
            acc[sanitizePathSegment(key)] = String(value).slice(0, 500);
          }
          return acc;
        }, {}),
      },
      (error, response) => {
        if (error) {
          error.code = error.code || "CLOUDINARY_UPLOAD_FAILED";
          error.statusCode = error.http_code || 502;
          reject(error);
          return;
        }

        if (!response?.secure_url || !response?.public_id) {
          const invalidResponseError = new Error(
            "Cloudinary returned an invalid upload response"
          );
          invalidResponseError.code = "CLOUDINARY_INVALID_RESPONSE";
          invalidResponseError.statusCode = 502;
          reject(invalidResponseError);
          return;
        }

        resolve(response);
      }
    );

    uploadStream.on("error", reject);
    uploadStream.end(file.buffer);
  });

  return {
    secureUrl: result.secure_url,
    publicId: result.public_id,
    resourceType: result.resource_type || "image",
    bytes: Number(result.bytes || file.buffer.length),
    format: result.format || null,
    width: Number(result.width || 0) || null,
    height: Number(result.height || 0) || null,
    version: result.version || null,
  };
};


const importImageFromUrl = async ({
  imageUrl,
  companyId,
  entity = "misc",
  publicId,
  context = {},
} = {}) => {
  const downloaded = await downloadRemoteImage({ imageUrl });
  const uploadResult = await uploadImage({
    file: downloaded.file,
    companyId,
    entity,
    publicId,
    context: {
      ...context,
      sourceHost: new URL(downloaded.sourceUrl).hostname,
      sourceType: "remote-url",
    },
  });

  return {
    ...uploadResult,
    sourceUrl: downloaded.sourceUrl,
    sourceBytes: downloaded.bytes,
  };
};

const extractManagedPublicId = (imageUrl) => {
  if (!imageUrl || typeof imageUrl !== "string") return null;

  try {
    const url = new URL(imageUrl);
    const { cloudName } = getCloudinaryEnv();

    if (url.hostname !== "res.cloudinary.com") return null;

    const segments = url.pathname
      .split("/")
      .filter(Boolean)
      .map((segment) => decodeURIComponent(segment));

    if (cloudName && segments[0] !== cloudName) return null;

    const uploadIndex = segments.indexOf("upload");
    if (uploadIndex < 0) return null;

    const afterUpload = segments.slice(uploadIndex + 1);
    const versionIndex = afterUpload.findIndex((segment) => /^v\d+$/.test(segment));
    const assetSegments =
      versionIndex >= 0 ? afterUpload.slice(versionIndex + 1) : afterUpload;

    if (!assetSegments.length) return null;

    const finalSegment = assetSegments[assetSegments.length - 1].replace(
      /\.[a-z0-9]+$/i,
      ""
    );
    const publicId = [...assetSegments.slice(0, -1), finalSegment].join("/");
    const managedPrefix = `${getFolderPrefix()}/companies/`;

    return publicId.startsWith(managedPrefix) ? publicId : null;
  } catch (_error) {
    return null;
  }
};

const deleteImage = async ({ publicId, imageUrl, throwOnError = false } = {}) => {
  const managedPublicId = publicId || extractManagedPublicId(imageUrl);
  if (!managedPublicId) {
    return { deleted: false, reason: "not-managed" };
  }

  const managedPrefix = `${getFolderPrefix()}/companies/`;
  if (!managedPublicId.startsWith(managedPrefix)) {
    return { deleted: false, reason: "outside-managed-prefix" };
  }

  try {
    const client = configureCloudinary();
    const result = await client.uploader.destroy(managedPublicId, {
      resource_type: "image",
      invalidate: true,
    });

    return {
      deleted: ["ok", "not found"].includes(result?.result),
      publicId: managedPublicId,
      result: result?.result || "unknown",
    };
  } catch (error) {
    if (throwOnError) throw error;
    return {
      deleted: false,
      publicId: managedPublicId,
      reason: "delete-failed",
      error: error.message,
    };
  }
};

const rollbackUpload = async (uploadResult) => {
  if (!uploadResult?.publicId) {
    return { deleted: false, reason: "missing-public-id" };
  }

  return deleteImage({
    publicId: uploadResult.publicId,
    throwOnError: false,
  });
};

module.exports = {
  ENTITY_PROFILES,
  assertImageFile,
  buildCompanyFolder,
  deleteImage,
  extractManagedPublicId,
  getFolderPrefix,
  importImageFromUrl,
  rollbackUpload,
  sanitizePathSegment,
  uploadImage,
};
