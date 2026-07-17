const test = require("node:test");
const assert = require("node:assert/strict");

const {
  MODEL_DEFINITIONS,
  buildBase64Where,
  getDeterministicPublicId,
  getErrorDetails,
  parseDataImageUrl,
  parseOptions,
  resolveSelectedModels,
} = require("../../scripts/migrate-base64-images-to-cloudinary");

test("legacy migration defaults to dry-run and all Phase 2 image models", () => {
  const options = parseOptions([]);

  assert.equal(options.dryRun, true);
  assert.equal(options.apply, false);
  assert.deepEqual(options.models, Object.keys(MODEL_DEFINITIONS));
});

test("legacy migration requires explicit apply mode for database changes", () => {
  const options = parseOptions(["--apply", "--models=product,brands"]);

  assert.equal(options.apply, true);
  assert.equal(options.dryRun, false);
  assert.deepEqual(options.models, ["product", "brand"]);
});

test("legacy migration rejects conflicting run modes", () => {
  assert.throws(
    () => parseOptions(["--apply", "--dry-run"]),
    /either --apply or --dry-run/i
  );
});

test("model aliases resolve without allowing unknown database delegates", () => {
  assert.deepEqual(resolveSelectedModels("products,sub-categories,biller"), [
    "product",
    "subcategory",
    "biller",
  ]);

  assert.throws(() => resolveSelectedModels("product,unknown"), /Unknown model/);
});

test("a valid image data URL becomes an in-memory upload file", () => {
  const value = `data:image/png;base64,${Buffer.from("image-bytes").toString(
    "base64"
  )}`;
  const parsed = parseDataImageUrl(value);

  assert.equal(parsed.mimetype, "image/png");
  assert.equal(parsed.buffer.toString(), "image-bytes");
  assert.equal(parsed.file.buffer, parsed.buffer);
});

test("malformed or non-image data URLs are rejected", () => {
  assert.throws(
    () => parseDataImageUrl("https://example.com/image.png"),
    /not a supported Base64 image/i
  );
  assert.throws(
    () => parseDataImageUrl("data:text/plain;base64,SGVsbG8="),
    /not a supported Base64 image/i
  );
  assert.throws(
    () => parseDataImageUrl("data:image/png;base64,%%%%"),
    /not a supported Base64 image/i
  );
});

test("database scan remains limited to Base64 images and optional tenant", () => {
  assert.deepEqual(
    buildBase64Where({
      field: "image",
      companyId: "company-1",
      afterId: "record-1",
    }),
    {
      companyId: "company-1",
      id: { gt: "record-1" },
      image: { startsWith: "data:image/" },
    }
  );
});

test("deterministic public IDs make interrupted migrations resumable", () => {
  assert.equal(
    getDeterministicPublicId({ modelKey: "product", recordId: "ABC-123" }),
    "legacy-product-abc-123"
  );
});


test("Cloudinary nested 404 responses are recognized as not-found errors", () => {
  assert.deepEqual(
    getErrorDetails({
      error: {
        message: "Resource not found",
        http_code: 404,
      },
    }),
    {
      message: "Resource not found",
      statusCode: 404,
      code: "HTTP_404",
    }
  );
});

test("non-Error Cloudinary failures always produce a useful message", () => {
  assert.deepEqual(getErrorDetails({ error: { http_code: 401 } }), {
    message: "Unknown migration error",
    statusCode: 401,
    code: "HTTP_401",
  });

  assert.deepEqual(getErrorDetails("network timeout"), {
    message: "network timeout",
    statusCode: 0,
    code: null,
  });
});
