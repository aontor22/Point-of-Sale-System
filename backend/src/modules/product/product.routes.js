const express = require("express");
const multer = require("multer");
const memoryStorage = multer.memoryStorage();
const spreadsheetExtensions = new Set([".xlsx", ".xls", ".csv"]);
const spreadsheetMimeTypes = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
  "text/csv",
  "application/csv",
  "application/octet-stream",
]);
const upload = multer({
  storage: memoryStorage,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 10,
    parts: 11,
    fieldSize: 256 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const extension = require("path").extname(file.originalname || "").toLowerCase();
    const supported =
      spreadsheetExtensions.has(extension) &&
      spreadsheetMimeTypes.has(String(file.mimetype || "").toLowerCase());

    cb(supported ? null : new Error("Only XLSX, XLS, or CSV files are allowed"), supported);
  },
});
const productImageUpload = multer({
  storage: memoryStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 100,
    parts: 101,
    fieldSize: 256 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype || !file.mimetype.startsWith("image/")) {
      cb(new Error("Only image files are allowed for product image"));
      return;
    }

    cb(null, true);
  },
});
const {
  getProducts,
  getProductListOptions,
  getProductCreateOptions,
  getProductById,
  getBarcodeQrOptions,
  searchBarcodeQrProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  generateSku,
  generateItemCode,
  getExpiredProducts,
  getLowStockProducts,
  getLowStockOptions,
  getProductImportTemplate,
  previewProductImport,
  downloadProductImportErrors,
  importProducts,
} = require("./product.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const { requireProductPrint } = require("./product-print-access");

const { requireProductExport } = require("./product-export-access");

const router = express.Router();

router.get("/", auth, permission("products.view"), requireProductExport, getProducts);

router.get("/generate/sku", auth, permission("products.create"), generateSku);

router.get(
  "/generate/item-code",
  auth,
  permission("products.create"),
  generateItemCode
);

router.get(
  "/barcode-qr/options",
  auth,
  requireProductPrint,
  getBarcodeQrOptions
);

router.get(
  "/barcode-qr/products",
  auth,
  requireProductPrint,
  searchBarcodeQrProducts
);

router.get(
  "/reports/expired",
  auth,
  permission("products.expired.view"),
  requireProductExport,
  getExpiredProducts
);

router.get("/reports/low-stock/options", auth, permission("products.low-stock.view"), getLowStockOptions);

router.get(
  "/reports/low-stock",
  auth,
  permission("products.low-stock.view"),
  getLowStockProducts
);

router.get(
  "/import/template",
  auth,
  permission("products.import"),
  getProductImportTemplate
);

router.post(
  "/import/preview",
  auth,
  permission("products.import"),
  upload.single("file"),
  previewProductImport
);

router.post(
  "/import/error-report",
  auth,
  permission("products.import"),
  downloadProductImportErrors
);

router.post(
  "/import",
  auth,
  permission("products.import"),
  upload.single("file"),
  importProducts
);

router.get("/options/list", auth, permission("products.view"), getProductListOptions);
router.get("/options/create", auth, permission("products.create"), getProductCreateOptions);

router.get("/:id", auth, permission("products.view"), getProductById);

router.post("/", auth, permission("products.create"), productImageUpload.single("image"), createProduct);

router.put("/:id", auth, permission("products.update"), productImageUpload.single("image"), updateProduct);

router.delete("/:id", auth, permission("products.delete"), deleteProduct);

module.exports = router;
