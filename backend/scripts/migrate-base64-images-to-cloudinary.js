#!/usr/bin/env node

/**
 * One-time migration for legacy Base64 images stored in PostgreSQL.
 *
 * Safety defaults:
 * - dry-run unless --apply is explicitly provided
 * - updates only rows whose image value is still exactly the Base64 value read
 * - uploads are company-scoped
 * - a newly uploaded asset is rolled back if the database update fails
 * - reruns reuse a deterministic Cloudinary public ID when an asset already exists
 */

const fs = require("node:fs");
const path = require("node:path");

const DEFAULT_BATCH_SIZE = 20;
const DEFAULT_DELAY_MS = 50;

const MODEL_DEFINITIONS = Object.freeze({
  product: {
    delegate: "product",
    label: "Product",
    field: "image",
    entity: "products",
  },
  customer: {
    delegate: "customer",
    label: "Customer",
    field: "image",
    entity: "customers",
  },
  supplier: {
    delegate: "supplier",
    label: "Supplier",
    field: "image",
    entity: "suppliers",
  },
  biller: {
    delegate: "biller",
    label: "Biller",
    field: "image",
    entity: "billers",
  },
  warehouse: {
    delegate: "warehouse",
    label: "Warehouse",
    field: "image",
    entity: "warehouses",
  },
  brand: {
    delegate: "brand",
    label: "Brand",
    field: "image",
    entity: "brands",
  },
  subcategory: {
    delegate: "subCategory",
    label: "SubCategory",
    field: "image",
    entity: "subcategories",
  },
  user: {
    delegate: "user",
    label: "User",
    field: "avatar",
    entity: "users",
  },
  employee: {
    delegate: "employee",
    label: "Employee",
    field: "photo",
    entity: "employees",
  },
});

const MODEL_ALIASES = Object.freeze({
  products: "product",
  customers: "customer",
  suppliers: "supplier",
  billers: "biller",
  warehouses: "warehouse",
  brands: "brand",
  "sub-category": "subcategory",
  "sub-categories": "subcategory",
  subcategories: "subcategory",
  subcategory: "subcategory",
  users: "user",
  employees: "employee",
});

const DATA_URL_PATTERN = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\r\n]+)$/i;

const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, Math.max(0, milliseconds || 0)));

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const parseBooleanFlag = (args, name) => args.includes(`--${name}`);

const getArgValue = (args, name) => {
  const prefix = `--${name}=`;
  const inline = args.find((arg) => arg.startsWith(prefix));
  if (inline) return inline.slice(prefix.length);

  const index = args.indexOf(`--${name}`);
  if (index >= 0 && args[index + 1] && !args[index + 1].startsWith("--")) {
    return args[index + 1];
  }

  return undefined;
};

const normalizeModelKey = (value) => {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");

  return MODEL_DEFINITIONS[normalized]
    ? normalized
    : MODEL_ALIASES[normalized] || null;
};

const resolveSelectedModels = (rawModels) => {
  if (!rawModels || String(rawModels).trim().toLowerCase() === "all") {
    return Object.keys(MODEL_DEFINITIONS);
  }

  const selected = [];
  const invalid = [];

  for (const rawValue of String(rawModels).split(",")) {
    const modelKey = normalizeModelKey(rawValue);
    if (!modelKey) {
      invalid.push(rawValue.trim());
      continue;
    }
    if (!selected.includes(modelKey)) selected.push(modelKey);
  }

  if (invalid.length) {
    throw new Error(
      `Unknown model(s): ${invalid.join(", ")}. Allowed: ${Object.keys(
        MODEL_DEFINITIONS
      ).join(", ")}`
    );
  }

  if (!selected.length) {
    throw new Error("At least one migration model is required");
  }

  return selected;
};

const parseDataImageUrl = (value) => {
  const normalized = String(value || "").trim();
  const match = normalized.match(DATA_URL_PATTERN);

  if (!match) {
    const error = new Error("Value is not a supported Base64 image data URL");
    error.code = "INVALID_BASE64_IMAGE";
    throw error;
  }

  const mimetype = match[1].toLowerCase();
  const compactBase64 = match[2].replace(/\s+/g, "");
  const buffer = Buffer.from(compactBase64, "base64");

  if (!buffer.length) {
    const error = new Error("Base64 image decoded to an empty buffer");
    error.code = "EMPTY_BASE64_IMAGE";
    throw error;
  }

  // Reject badly truncated or malformed Base64 instead of silently uploading it.
  const normalizedInput = compactBase64.replace(/=+$/g, "");
  const normalizedRoundTrip = buffer.toString("base64").replace(/=+$/g, "");
  if (normalizedInput !== normalizedRoundTrip) {
    const error = new Error("Base64 image data is malformed");
    error.code = "MALFORMED_BASE64_IMAGE";
    throw error;
  }

  return {
    mimetype,
    buffer,
    bytes: buffer.length,
    file: {
      buffer,
      mimetype,
      originalname: "legacy-database-image",
    },
  };
};

const parseOptions = (argv = process.argv.slice(2)) => {
  const apply = parseBooleanFlag(argv, "apply");
  const explicitlyDryRun = parseBooleanFlag(argv, "dry-run");

  if (apply && explicitlyDryRun) {
    throw new Error("Use either --apply or --dry-run, not both");
  }

  return {
    apply,
    dryRun: !apply,
    batchSize: Math.min(
      toPositiveInt(getArgValue(argv, "batch-size"), DEFAULT_BATCH_SIZE),
      100
    ),
    delayMs: Math.min(
      toPositiveInt(getArgValue(argv, "delay-ms"), DEFAULT_DELAY_MS),
      10_000
    ),
    companyId: getArgValue(argv, "company-id") || null,
    models: resolveSelectedModels(getArgValue(argv, "models")),
    maxRecords: getArgValue(argv, "max-records")
      ? toPositiveInt(getArgValue(argv, "max-records"), null)
      : null,
    stopOnError: parseBooleanFlag(argv, "stop-on-error"),
    logFile: getArgValue(argv, "log-file") || null,
  };
};

const buildBase64Where = ({ field, companyId, afterId } = {}) => ({
  ...(companyId ? { companyId } : {}),
  ...(afterId ? { id: { gt: afterId } } : {}),
  [field]: { startsWith: "data:image/" },
});


const getErrorDetails = (error) => {
  const nestedError =
    error && typeof error === "object" && error.error
      ? error.error
      : null;

  const message =
    (typeof error === "string" && error.trim()) ||
    error?.message ||
    nestedError?.message ||
    "Unknown migration error";

  const statusCode = Number(
    error?.http_code ||
    error?.statusCode ||
    nestedError?.http_code ||
    nestedError?.statusCode ||
    0
  );

  const code =
    error?.code ||
    nestedError?.code ||
    (statusCode ? `HTTP_${statusCode}` : null);

  return {
    message,
    statusCode: Number.isFinite(statusCode) ? statusCode : 0,
    code,
  };
};

const toMigrationError = (error) => {
  if (error instanceof Error && error.message) return error;

  const details = getErrorDetails(error);
  const normalizedError = new Error(details.message);
  normalizedError.code = details.code;
  normalizedError.statusCode = details.statusCode || undefined;
  normalizedError.cause = error;
  return normalizedError;
};

const createJsonLineLogger = (customPath) => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const logPath = path.resolve(
    customPath ||
    path.join(
      process.cwd(),
      "migration-logs",
      `cloudinary-base64-migration-${timestamp}.jsonl`
    )
  );

  fs.mkdirSync(path.dirname(logPath), { recursive: true });

  return {
    path: logPath,
    write(event) {
      fs.appendFileSync(
        logPath,
        `${JSON.stringify({ timestamp: new Date().toISOString(), ...event })}\n`,
        "utf8"
      );
    },
  };
};

const getExistingCloudinaryAsset = async ({ publicId }) => {
  const { configureCloudinary } = require("../src/config/cloudinary");
  const client = configureCloudinary();

  try {
    const resource = await client.api.resource(publicId, {
      resource_type: "image",
    });

    if (!resource?.secure_url || !resource?.public_id) return null;

    return {
      secureUrl: resource.secure_url,
      publicId: resource.public_id,
      resourceType: resource.resource_type || "image",
      bytes: Number(resource.bytes || 0) || null,
      format: resource.format || null,
      width: Number(resource.width || 0) || null,
      height: Number(resource.height || 0) || null,
      version: resource.version || null,
      reused: true,
    };
  } catch (error) {
    const details = getErrorDetails(error);
    if (details.statusCode === 404) return null;
    throw toMigrationError(error);
  }
};

const getDeterministicPublicId = ({ modelKey, recordId }) =>
  `legacy-${modelKey}-${String(recordId || "").toLowerCase()}`;

const migrateRecord = async ({
  prisma,
  modelKey,
  definition,
  record,
  logger,
} = {}) => {
  const { buildCompanyFolder, rollbackUpload, uploadImage } = require(
    "../src/utils/cloudinaryStorage"
  );

  const delegate = prisma[definition.delegate];
  const originalImage = record[definition.field];
  const parsedImage = parseDataImageUrl(originalImage);
  const shortPublicId = getDeterministicPublicId({
    modelKey,
    recordId: record.id,
  });
  const fullPublicId = `${buildCompanyFolder({
    companyId: record.companyId,
    entity: definition.entity,
  })}/${shortPublicId}`;

  let uploadResult = await getExistingCloudinaryAsset({
    publicId: fullPublicId,
  });
  let uploadedNow = false;

  if (!uploadResult) {
    uploadResult = await uploadImage({
      file: parsedImage.file,
      companyId: record.companyId,
      entity: definition.entity,
      publicId: shortPublicId,
      context: {
        migration: "legacy-base64",
        model: definition.label,
        recordId: record.id,
      },
    });
    uploadedNow = true;
  }

  try {
    const updateResult = await delegate.updateMany({
      where: {
        id: record.id,
        companyId: record.companyId,
        [definition.field]: originalImage,
      },
      data: {
        [definition.field]: uploadResult.secureUrl,
      },
    });

    if (updateResult.count !== 1) {
      const conflictError = new Error(
        "Record changed while migration was running; database update skipped"
      );
      conflictError.code = "MIGRATION_WRITE_CONFLICT";
      throw conflictError;
    }

    logger.write({
      level: "info",
      event: "migrated",
      model: definition.label,
      recordId: record.id,
      companyId: record.companyId,
      bytes: parsedImage.bytes,
      cloudinaryPublicId: uploadResult.publicId,
      reusedAsset: Boolean(uploadResult.reused),
    });

    return {
      migrated: true,
      bytes: parsedImage.bytes,
      reusedAsset: Boolean(uploadResult.reused),
    };
  } catch (error) {
    if (uploadedNow) {
      await rollbackUpload(uploadResult);
    }
    throw error;
  }
};

const countPendingForModel = async ({ prisma, definition, companyId }) => {
  const delegate = prisma[definition.delegate];
  return delegate.count({
    where: buildBase64Where({
      field: definition.field,
      companyId,
    }),
  });
};

const migrateModel = async ({
  prisma,
  modelKey,
  definition,
  options,
  logger,
  remainingLimit,
} = {}) => {
  const delegate = prisma[definition.delegate];
  const pending = await countPendingForModel({
    prisma,
    definition,
    companyId: options.companyId,
  });

  console.log(`${definition.label}: ${pending} legacy Base64 image(s) found`);
  logger.write({
    level: "info",
    event: "model-scan",
    model: definition.label,
    pending,
    companyId: options.companyId,
  });

  if (options.dryRun || pending === 0 || remainingLimit === 0) {
    return {
      pending,
      migrated: 0,
      failed: 0,
      skipped: 0,
      bytes: 0,
      remainingLimit,
    };
  }

  let afterId = null;
  let migrated = 0;
  let failed = 0;
  let skipped = 0;
  let bytes = 0;
  let currentLimit = remainingLimit;

  while (currentLimit === null || currentLimit > 0) {
    const take = currentLimit === null
      ? options.batchSize
      : Math.min(options.batchSize, currentLimit);

    const rows = await delegate.findMany({
      where: buildBase64Where({
        field: definition.field,
        companyId: options.companyId,
        afterId,
      }),
      orderBy: { id: "asc" },
      take,
      select: {
        id: true,
        companyId: true,
        [definition.field]: true,
      },
    });

    if (!rows.length) break;

    for (const record of rows) {
      afterId = record.id;

      try {
        const result = await migrateRecord({
          prisma,
          modelKey,
          definition,
          record,
          logger,
        });
        migrated += 1;
        bytes += result.bytes;
        console.log(
          `  ✓ ${definition.label} ${record.id} → Cloudinary${result.reusedAsset ? " (reused existing asset)" : ""
          }`
        );
      } catch (error) {
        failed += 1;
        const details = getErrorDetails(error);
        console.error(
          `  ✗ ${definition.label} ${record.id}: ${details.message}`
        );
        logger.write({
          level: "error",
          event: "migration-failed",
          model: definition.label,
          recordId: record.id,
          companyId: record.companyId,
          code: details.code,
          statusCode: details.statusCode || null,
          message: details.message,
        });

        if (options.stopOnError) throw toMigrationError(error);
      }

      if (currentLimit !== null) {
        currentLimit -= 1;
        if (currentLimit <= 0) break;
      }

      await sleep(options.delayMs);
    }

    if (rows.length < take) break;
  }

  return {
    pending,
    migrated,
    failed,
    skipped,
    bytes,
    remainingLimit: currentLimit,
  };
};

const runMigration = async (options = parseOptions()) => {
  require("dotenv").config();
  const prisma = require("../src/config/prisma");
  const logger = createJsonLineLogger(options.logFile);

  const summary = {
    mode: options.dryRun ? "dry-run" : "apply",
    models: {},
    pending: 0,
    migrated: 0,
    failed: 0,
    skipped: 0,
    bytes: 0,
    logFile: logger.path,
  };

  console.log("Legacy Base64 → Cloudinary migration");
  console.log("====================================");
  console.log(`Mode: ${summary.mode}`);
  console.log(`Models: ${options.models.join(", ")}`);
  console.log(`Company filter: ${options.companyId || "all companies"}`);
  console.log(`Batch size: ${options.batchSize}`);
  console.log(`Log: ${logger.path}`);

  logger.write({
    level: "info",
    event: "migration-start",
    options: {
      ...options,
      // Avoid logging secrets accidentally if options are expanded later.
      databaseUrl: undefined,
    },
  });

  let remainingLimit = options.maxRecords;

  try {
    for (const modelKey of options.models) {
      if (remainingLimit === 0) break;

      const result = await migrateModel({
        prisma,
        modelKey,
        definition: MODEL_DEFINITIONS[modelKey],
        options,
        logger,
        remainingLimit,
      });

      remainingLimit = result.remainingLimit;
      summary.models[modelKey] = result;
      summary.pending += result.pending;
      summary.migrated += result.migrated;
      summary.failed += result.failed;
      summary.skipped += result.skipped;
      summary.bytes += result.bytes;
    }

    logger.write({
      level: "info",
      event: "migration-complete",
      summary,
    });
  } finally {
    await prisma.$disconnect();
  }

  console.log("\nSummary");
  console.log("=======");
  console.log(`Pending found: ${summary.pending}`);
  console.log(`Migrated: ${summary.migrated}`);
  console.log(`Failed: ${summary.failed}`);
  console.log(`Decoded image bytes moved: ${summary.bytes}`);
  console.log(`Log file: ${summary.logFile}`);

  if (options.dryRun) {
    console.log("\nDry-run only. No database rows or Cloudinary assets were changed.");
    console.log("Run again with --apply after taking a fresh database backup.");
  }

  if (!options.dryRun && summary.failed > 0) {
    process.exitCode = 2;
  }

  return summary;
};

const printHelp = () => {
  console.log(`
Usage:
  node scripts/migrate-base64-images-to-cloudinary.js --dry-run [options]
  node scripts/migrate-base64-images-to-cloudinary.js --apply [options]

Options:
  --models=product,brand     Models to process; default: all Phase 2 models
  --company-id=<uuid>        Limit migration to one company
  --batch-size=20            Database rows per batch, maximum 100
  --max-records=5            Stop after checking/migrating N rows
  --delay-ms=50              Delay between uploads
  --stop-on-error            Stop immediately on the first failed row
  --log-file=<path>          Custom JSONL log path
  --help                     Show this help

Examples:
  npm run cloudinary:migrate-images:dry-run
  npm run cloudinary:migrate-images -- --models=product --max-records=1
  npm run cloudinary:migrate-images -- --models=product,brand --company-id=<uuid>
`);
};

if (require.main === module) {
  if (process.argv.includes("--help")) {
    printHelp();
  } else {
    runMigration().catch((error) => {
      const details = getErrorDetails(error);
      console.error(`Migration stopped: ${details.message}`);
      process.exitCode = 1;
    });
  }
}

module.exports = {
  DATA_URL_PATTERN,
  MODEL_DEFINITIONS,
  buildBase64Where,
  getDeterministicPublicId,
  getErrorDetails,
  normalizeModelKey,
  parseDataImageUrl,
  parseOptions,
  resolveSelectedModels,
  runMigration,
};
