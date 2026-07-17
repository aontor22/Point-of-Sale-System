"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  MODEL_DEFINITIONS,
  buildExternalUrlWhere,
  getDeterministicPublicId,
  getOwnCloudinaryPrefixes,
  parseOptions,
  resolveSelectedModels,
} = require("../../scripts/migrate-external-image-urls-to-cloudinary");

test("external URL migration defaults to dry-run and all image models", () => {
  const options = parseOptions([]);

  assert.equal(options.dryRun, true);
  assert.equal(options.apply, false);
  assert.deepEqual(options.models, Object.keys(MODEL_DEFINITIONS));
});

test("external URL migration requires explicit apply mode", () => {
  const options = parseOptions([
    "--apply",
    "--models=product,brands",
    "--max-records=1",
  ]);

  assert.equal(options.apply, true);
  assert.equal(options.dryRun, false);
  assert.equal(options.maxRecords, 1);
  assert.deepEqual(options.models, ["product", "brand"]);
});

test("model aliases resolve without allowing unknown delegates", () => {
  assert.deepEqual(resolveSelectedModels("products,sub-categories,biller"), [
    "product",
    "subcategory",
    "biller",
  ]);

  assert.throws(() => resolveSelectedModels("product,unknown"), /Unknown model/);
});

test("database scan includes HTTP URLs but excludes this Cloudinary account", () => {
  assert.deepEqual(
    buildExternalUrlWhere({
      field: "image",
      companyId: "company-1",
      afterId: "record-1",
      cloudName: "demo-cloud",
    }),
    {
      companyId: "company-1",
      id: { gt: "record-1" },
      AND: [
        {
          OR: [
            { image: { startsWith: "http://", mode: "insensitive" } },
            { image: { startsWith: "https://", mode: "insensitive" } },
          ],
        },
        {
          NOT: {
            OR: [
              {
                image: {
                  startsWith: "https://res.cloudinary.com/demo-cloud/",
                  mode: "insensitive",
                },
              },
              {
                image: {
                  startsWith: "http://res.cloudinary.com/demo-cloud/",
                  mode: "insensitive",
                },
              },
            ],
          },
        },
      ],
    }
  );
});

test("own Cloudinary prefixes and deterministic IDs make reruns safe", () => {
  assert.deepEqual(getOwnCloudinaryPrefixes("demo-cloud"), [
    "https://res.cloudinary.com/demo-cloud/",
    "http://res.cloudinary.com/demo-cloud/",
  ]);
  assert.equal(
    getDeterministicPublicId({ modelKey: "product", recordId: "ABC-123" }),
    "external-product-abc-123"
  );
});
