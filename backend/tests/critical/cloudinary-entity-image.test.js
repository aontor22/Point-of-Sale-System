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
  importImageFromUrl: async () => ({
    secureUrl:
      "https://res.cloudinary.com/demo/image/upload/v1/zensoft-pos/companies/company-a/products/imported-image.jpg",
    publicId: "zensoft-pos/companies/company-a/products/imported-image",
  }),
  extractManagedPublicId: (imageUrl) =>
    String(imageUrl || "").includes("/zensoft-pos/companies/")
      ? "zensoft-pos/companies/company-a/products/existing"
      : null,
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


test("external body image URLs are imported before database persistence", async () => {
  const events = [];
  const helper = loadHelper(
    makeStorageMock({
      importImageFromUrl: async ({ imageUrl, companyId, entity }) => {
        events.push(`import:${imageUrl}:${companyId}:${entity}`);
        return {
          secureUrl:
            "https://res.cloudinary.com/demo/image/upload/v1/zensoft-pos/companies/company-a/products/imported.jpg",
          publicId: "zensoft-pos/companies/company-a/products/imported",
        };
      },
    })
  );

  await helper.persistWithManagedImage({
    bodyImage: "https://images.example.org/item.png",
    existingImage: null,
    companyId: "company-a",
    entity: "products",
    persist: async ({ image, imageChanged }) => {
      events.push("persist");
      assert.equal(
        image,
        "https://res.cloudinary.com/demo/image/upload/v1/zensoft-pos/companies/company-a/products/imported.jpg"
      );
      assert.equal(imageChanged, true);
      return { image };
    },
  });

  assert.deepEqual(events, [
    "import:https://images.example.org/item.png:company-a:products",
    "persist",
  ]);
});

test("an existing managed Cloudinary URL is not downloaded again", async () => {
  let imported = false;
  const helper = loadHelper(
    makeStorageMock({
      importImageFromUrl: async () => {
        imported = true;
        throw new Error("should not import");
      },
    })
  );

  const managedUrl =
    "https://res.cloudinary.com/demo/image/upload/v1/zensoft-pos/companies/company-a/brands/brand.jpg";

  await helper.persistWithManagedImage({
    bodyImage: managedUrl,
    existingImage: managedUrl,
    companyId: "company-a",
    entity: "brands",
    persist: async ({ image, imageChanged }) => {
      assert.equal(image, managedUrl);
      assert.equal(imageChanged, false);
      return {};
    },
  });

  assert.equal(imported, false);
});

test("failed remote URL imports do not write to the database", async () => {
  let persisted = false;
  const helper = loadHelper(
    makeStorageMock({
      importImageFromUrl: async () => {
        const error = new Error("private host blocked");
        error.code = "REMOTE_IMAGE_PRIVATE_HOST";
        error.statusCode = 400;
        throw error;
      },
    })
  );

  await assert.rejects(
    helper.persistWithManagedImage({
      bodyImage: "http://127.0.0.1/image.png",
      companyId: "company-a",
      entity: "products",
      persist: async () => {
        persisted = true;
      },
    }),
    (error) =>
      error.code === "REMOTE_IMAGE_PRIVATE_HOST" && error.statusCode === 400
  );

  assert.equal(persisted, false);
});

test("non-HTTP image values are rejected", async () => {
  const helper = loadHelper(makeStorageMock());

  await assert.rejects(
    helper.persistWithManagedImage({
      bodyImage: "javascript:alert(1)",
      companyId: "company-a",
      entity: "products",
      persist: async () => ({}),
    }),
    (error) => error.code === "CLOUDINARY_INVALID_IMAGE_URL"
  );
});
