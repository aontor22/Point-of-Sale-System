"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { Writable } = require("node:stream");

const {
  cloudinary,
} = require("../../src/config/cloudinary");
const {
  assertImageFile,
  buildCompanyFolder,
  deleteImage,
  extractManagedPublicId,
  uploadImage,
} = require("../../src/utils/cloudinaryStorage");

const originalEnv = {
  cloudName: process.env.CLOUDINARY_CLOUD_NAME,
  apiKey: process.env.CLOUDINARY_API_KEY,
  apiSecret: process.env.CLOUDINARY_API_SECRET,
  folderPrefix: process.env.CLOUDINARY_FOLDER_PREFIX,
};
const originalUploadStream = cloudinary.uploader.upload_stream;
const originalDestroy = cloudinary.uploader.destroy;

const setTestEnvironment = () => {
  process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
  process.env.CLOUDINARY_API_KEY = "demo-key";
  process.env.CLOUDINARY_API_SECRET = "demo-secret";
  process.env.CLOUDINARY_FOLDER_PREFIX = "zensoft-pos";
};

const restoreEnvironment = () => {
  const mapping = {
    CLOUDINARY_CLOUD_NAME: originalEnv.cloudName,
    CLOUDINARY_API_KEY: originalEnv.apiKey,
    CLOUDINARY_API_SECRET: originalEnv.apiSecret,
    CLOUDINARY_FOLDER_PREFIX: originalEnv.folderPrefix,
  };

  for (const [key, value] of Object.entries(mapping)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }

  cloudinary.uploader.upload_stream = originalUploadStream;
  cloudinary.uploader.destroy = originalDestroy;
};

test.afterEach(restoreEnvironment);

test("company upload folders are tenant scoped and sanitized", () => {
  process.env.CLOUDINARY_FOLDER_PREFIX = "Zensoft POS";

  assert.equal(
    buildCompanyFolder({ companyId: "Company A", entity: "Product Images" }),
    "zensoft-pos/companies/company-a/product-images"
  );
});

test("company ID is mandatory for every image upload folder", () => {
  assert.throws(
    () => buildCompanyFolder({ entity: "products" }),
    /companyId is required/i
  );
});

test("non-image files are rejected before Cloudinary is called", () => {
  assert.throws(
    () =>
      assertImageFile({
        mimetype: "application/pdf",
        buffer: Buffer.from("not-an-image"),
      }),
    /only image uploads/i
  );
});

test("managed Cloudinary URLs resolve to their public ID", () => {
  setTestEnvironment();

  const url =
    "https://res.cloudinary.com/demo-cloud/image/upload/v123456/zensoft-pos/companies/company-a/products/product-1.webp";

  assert.equal(
    extractManagedPublicId(url),
    "zensoft-pos/companies/company-a/products/product-1"
  );
  assert.equal(extractManagedPublicId("https://example.com/image.jpg"), null);
});

test("image upload returns Cloudinary metadata instead of a base64 value", async () => {
  setTestEnvironment();
  let receivedOptions;
  let receivedBytes = 0;

  cloudinary.uploader.upload_stream = (options, callback) => {
    receivedOptions = options;

    return new Writable({
      write(chunk, _encoding, done) {
        receivedBytes += chunk.length;
        done();
      },
      final(done) {
        callback(null, {
          secure_url:
            "https://res.cloudinary.com/demo-cloud/image/upload/v1/zensoft-pos/companies/company-a/products/item-1.webp",
          public_id: "zensoft-pos/companies/company-a/products/item-1",
          resource_type: "image",
          bytes: receivedBytes,
          format: "webp",
          width: 800,
          height: 600,
          version: 1,
        });
        done();
      },
    });
  };

  const result = await uploadImage({
    file: {
      mimetype: "image/png",
      buffer: Buffer.from("image-bytes"),
    },
    companyId: "company-a",
    entity: "products",
    publicId: "item-1",
  });

  assert.equal(receivedOptions.folder, "zensoft-pos/companies/company-a/products");
  assert.equal(receivedOptions.public_id, "item-1");
  assert.equal(result.publicId, "zensoft-pos/companies/company-a/products/item-1");
  assert.match(result.secureUrl, /^https:\/\/res\.cloudinary\.com\//);
  assert.equal(result.secureUrl.startsWith("data:"), false);
});

test("delete ignores external or unmanaged image URLs", async () => {
  let destroyCalled = false;
  cloudinary.uploader.destroy = async () => {
    destroyCalled = true;
    return { result: "ok" };
  };

  const result = await deleteImage({
    imageUrl: "https://example.com/image.jpg",
  });

  assert.equal(result.deleted, false);
  assert.equal(result.reason, "not-managed");
  assert.equal(destroyCalled, false);
});
