"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const backendRoot = path.resolve(__dirname, "../..");
const modules = {
  product: "products",
  customer: "customers",
  supplier: "suppliers",
  biller: "billers",
  warehouse: "warehouses",
  brand: "brands",
  subCategory: "subcategories",
};

const readController = (moduleName) =>
  fs.readFileSync(
    path.join(
      backendRoot,
      "src/modules",
      moduleName,
      `${moduleName}.controller.js`
    ),
    "utf8"
  );

test("image-enabled controllers use the shared Cloudinary lifecycle", () => {
  for (const [moduleName, entity] of Object.entries(modules)) {
    const source = readController(moduleName);

    assert.match(source, /cloudinaryEntityImage/);
    assert.match(source, /persistWithManagedImage\s*\(/);
    assert.match(source, new RegExp(`entity:\\s*["']${entity}["']`));
    assert.match(source, /deleteManagedImageAfterRecordDelete\s*\(/);
  }
});

test("image-enabled controllers no longer persist uploaded files as base64", () => {
  for (const moduleName of Object.keys(modules)) {
    const source = readController(moduleName);

    assert.doesNotMatch(source, /toString\(["']base64["']\)/);
    assert.doesNotMatch(source, /data:\$\{[^}]+\};base64/);
    assert.doesNotMatch(source, /fileToDataUrl|getUploadedImageAsDataUrl/);
  }
});

test("product uploads no longer write a local filesystem cache", () => {
  const source = readController("product");

  assert.doesNotMatch(source, /fs\.writeFileSync/);
  assert.doesNotMatch(source, /uploads["'],\s*["']products/);
});

test("all seven existing multipart routes remain connected", () => {
  const routeExpectations = {
    product: /productImageUpload\.single\(["']image["']\)/,
    customer: /peopleImageUpload\.single\(["']image["']\)/,
    supplier: /peopleImageUpload\.single\(["']image["']\)/,
    biller: /peopleImageUpload\.single\(["']image["']\)/,
    warehouse: /peopleImageUpload\.single\(["']image["']\)/,
    brand: /brandLogoFields/,
    subCategory: /subCategoryImageUpload\.single\(["']image["']\)/,
  };

  for (const [moduleName, expectation] of Object.entries(routeExpectations)) {
    const source = fs.readFileSync(
      path.join(
        backendRoot,
        "src/modules",
        moduleName,
        `${moduleName}.routes.js`
      ),
      "utf8"
    );

    assert.match(source, expectation);
  }
});
