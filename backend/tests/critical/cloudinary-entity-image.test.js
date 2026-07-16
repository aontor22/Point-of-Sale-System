"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const storagePath = path.resolve(
  backendRoot,
  "src/utils/cloudinaryStorage.js"
);
const helperPath = path.resolve(
  backendRoot,
  "src/utils/cloudinaryEntityImage.js"
);

const loadHelper = (storageMock) => {
  delete require.cache[helperPath];
  require.cache[storagePath] = {
    id: storagePath,
    filename: storagePath,
    loaded: true,
    exports: storageMock,
    children: [],
    paths: [],
  };

  return require(helperPath);
};

const makeStorageMock = (overrides = {}) => ({
  uploadImage: async () => ({
    secureUrl:
      "https://res.cloudinary.com/demo/image/upload/v1/zensoft-pos/companies/company-a/products/new-image.jpg",
    publicId: "zensoft-pos/companies/company-a/products/new-image",
  }),
  rollbackUpload: async () => ({ deleted: true }),
  deleteImage: async () => ({ deleted: true }),
  ...overrides,
});

test("base64 body images are rejected before database persistence", async () => {
  let persisted = false;
  const helper = loadHelper(makeStorageMock());

  await assert.rejects(
    helper.persistWithManagedImage({
      bodyImage: "data:image/png;base64,AAAA",
      companyId: "company-a",
      entity: "products",
      persist: async () => {
        persisted = true;
      },
    }),
    (error) =>
      error.code === "CLOUDINARY_BASE64_NOT_ALLOWED" &&
      error.statusCode === 400
  );

  assert.equal(persisted, false);
});



test("unchanged legacy base64 image is preserved until migration", async () => {
  const legacyImage = "data:image/png;base64,AAAA";
  const helper = loadHelper(makeStorageMock());

  await helper.persistWithManagedImage({
    bodyImage: legacyImage,
    existingImage: legacyImage,
    companyId: "company-a",
    entity: "customers",
    persist: async ({ image, imageChanged }) => {
      assert.equal(image, legacyImage);
      assert.equal(imageChanged, false);
      return {};
    },
  });
});

test("old managed image is deleted only after database save succeeds", async () => {
  const events = [];
  const helper = loadHelper(
    makeStorageMock({
      uploadImage: async () => {
        events.push("upload");
        return {
          secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/new.jpg",
          publicId: "zensoft-pos/companies/company-a/products/new",
        };
      },
      deleteImage: async ({ imageUrl }) => {
        events.push(`delete:${imageUrl}`);
        return { deleted: true };
      },
    })
  );

  const saved = await helper.persistWithManagedImage({
    file: {
      buffer: Buffer.from("image"),
      mimetype: "image/png",
    },
    existingImage: "https://res.cloudinary.com/demo/image/upload/v1/old.jpg",
    companyId: "company-a",
    entity: "products",
    persist: async ({ image, imageChanged }) => {
      events.push("persist");
      assert.equal(image, "https://res.cloudinary.com/demo/image/upload/v1/new.jpg");
      assert.equal(imageChanged, true);
      return { image };
    },
  });

  assert.equal(saved.image.endsWith("/new.jpg"), true);
  assert.deepEqual(events, [
    "upload",
    "persist",
    "delete:https://res.cloudinary.com/demo/image/upload/v1/old.jpg",
  ]);
});

test("failed database save rolls back the new upload and preserves the old image", async () => {
  const events = [];
  const helper = loadHelper(
    makeStorageMock({
      uploadImage: async () => {
        events.push("upload");
        return {
          secureUrl: "https://res.cloudinary.com/demo/image/upload/v1/new.jpg",
          publicId: "zensoft-pos/companies/company-a/products/new",
        };
      },
      rollbackUpload: async () => {
        events.push("rollback");
        return { deleted: true };
      },
      deleteImage: async () => {
        events.push("delete-old");
        return { deleted: true };
      },
    })
  );

  await assert.rejects(
    helper.persistWithManagedImage({
      file: {
        buffer: Buffer.from("image"),
        mimetype: "image/png",
      },
      existingImage: "https://res.cloudinary.com/demo/image/upload/v1/old.jpg",
      companyId: "company-a",
      entity: "products",
      persist: async () => {
        events.push("persist");
        throw new Error("database failed");
      },
    }),
    /database failed/
  );

  assert.deepEqual(events, ["upload", "persist", "rollback"]);
});

test("clearing an image persists null and cleans up the previous managed asset", async () => {
  const events = [];
  const helper = loadHelper(
    makeStorageMock({
      deleteImage: async () => {
        events.push("delete-old");
        return { deleted: true };
      },
    })
  );

  await helper.persistWithManagedImage({
    bodyImage: "",
    existingImage: "https://res.cloudinary.com/demo/image/upload/v1/old.jpg",
    companyId: "company-a",
    entity: "customers",
    persist: async ({ image, imageChanged }) => {
      events.push("persist");
      assert.equal(image, null);
      assert.equal(imageChanged, true);
      return {};
    },
  });

  assert.deepEqual(events, ["persist", "delete-old"]);
});

test("brand upload fields resolve the first available in-memory file", () => {
  const helper = loadHelper(makeStorageMock());
  const logoFile = { buffer: Buffer.from("logo"), mimetype: "image/png" };

  const file = helper.getUploadedFile(
    {
      files: {
        logoFile: [logoFile],
      },
    },
    ["logoFile", "brandLogo", "image"]
  );

  assert.equal(file, logoFile);
});
