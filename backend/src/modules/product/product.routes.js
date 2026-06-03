const express = require("express");
const multer = require("multer");
const upload = multer({ storage: multer.memoryStorage() });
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

router.post(
  "/import",
  auth,
  permission("products.create"),
  upload.single("file"),
  importProducts
);

router.get("/:id", auth, permission("products.view"), getProductById);

router.post("/", auth, permission("products.create"), createProduct);

router.put("/:id", auth, permission("products.update"), updateProduct);

router.delete("/:id", auth, permission("products.delete"), deleteProduct);

module.exports = router;