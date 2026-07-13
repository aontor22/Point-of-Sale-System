const express = require("express");
const multer = require("multer");
const memoryStorage = multer.memoryStorage();
const upload = multer({ storage: memoryStorage });
const productImageUpload = multer({
  storage: memoryStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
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
  getProductImportTemplate,
  previewProductImport,
  downloadProductImportErrors,
  importProducts,
} = require("./product.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("products.view"), getProducts);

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
  permission("products.view"),
  getBarcodeQrOptions
);

router.get(
  "/barcode-qr/products",
  auth,
  permission("products.view"),
  searchBarcodeQrProducts
);

router.get(
  "/reports/expired",
  auth,
  permission("products.view"),
  getExpiredProducts
);

router.get(
  "/reports/low-stock",
  auth,
  permission("products.view"),
  getLowStockProducts
);

router.get(
  "/import/template",
  auth,
  permission("products.create"),
  getProductImportTemplate
);

router.post(
  "/import/preview",
  auth,
  permission("products.create"),
  upload.single("file"),
  previewProductImport
);

router.post(
  "/import/error-report",
  auth,
  permission("products.create"),
  downloadProductImportErrors
);

router.post(
  "/import",
  auth,
  permission("products.create"),
  upload.single("file"),
  importProducts
);

router.get("/:id", auth, permission("products.view"), getProductById);

router.post("/", auth, permission("products.create"), productImageUpload.single("image"), createProduct);

router.put("/:id", auth, permission("products.update"), productImageUpload.single("image"), updateProduct);

router.delete("/:id", auth, permission("products.delete"), deleteProduct);

module.exports = router;
